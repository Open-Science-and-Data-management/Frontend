import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import type { AddressInfo } from "node:net";
import net from "node:net";
import os from "node:os";
import path from "node:path";

/**
 * HTTPS in front of the e2e app, for specs about tabs (two-tabs.spec.ts).
 *
 * The app on `http://web:5173` isn't a secure context, so Chromium gives it
 * no Web Locks, and the tabs' turns for the refresh cookie go untested. This
 * serves it at `https://localhost:<port>` instead: a secure context, and,
 * told the request came over HTTPS, the backend marks its cookie `Secure`,
 * as in production. It runs in the test's own process so the test can hold
 * an answer on the way, after the server has acted on the request: whole, or
 * with only its headers (and so its cookie) let through. And it notes in
 * order when each request arrived, was answered, or was cancelled by the
 * browser, so a test can check the order things happened in instead of
 * timing them.
 */

/** Where the app is, as the other specs reach it. */
const upstream = new URL(process.env.E2E_BASE_URL ?? "http://localhost:5173");

/**
 * What to do with the next request to one call, e.g. `POST /api/auth/refresh`:
 * keep its answer on the way, whole (`hold`) or all but its body
 * (`headers`), once the server has acted on it; or lose the request on the
 * way, so the server never sees it (`lose`).
 */
type Plan = "hold" | "headers" | "lose";

export interface Held {
  /** The server has answered; the answer is kept here. */
  arrived: Promise<void>;
  /** Lets the rest of the answer go, if the browser still wants it. */
  release: () => void;
}

/** A self-signed certificate for localhost, made for this run only. */
const makeCertificate = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tabs-proxy-"));
  const key = path.join(dir, "key.pem");
  const cert = path.join(dir, "cert.pem");
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      key,
      "-out",
      cert,
      "-days",
      "1",
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=DNS:localhost",
    ],
    { stdio: "ignore" },
  );
  const pair = { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
  fs.rmSync(dir, { recursive: true, force: true });
  return pair;
};

export const startTabsProxy = async () => {
  const plans = new Map<
    string,
    Array<{ plan: Plan; held: Held; there: () => void; gate: Promise<void> }>
  >();
  const releases: Array<() => void> = [];
  const counts = new Map<string, number>();
  /** In order: `<call>#<n> arrived|answered|cancelled`. */
  const events: string[] = [];
  /** When each event was noted. */
  const times = new Map<string, number>();
  const note = (event: string) => {
    events.push(event);
    times.set(event, performance.now());
  };

  const server = https.createServer(makeCertificate(), (req, res) => {
    const call = `${req.method} ${req.url?.split("?")[0]}`;
    const n = (counts.get(call) ?? 0) + 1;
    counts.set(call, n);
    const name = `${call}#${n}`;
    note(`${name} arrived`);
    const planned = plans.get(call)?.shift();
    res.on("close", () => {
      note(`${name} ${res.writableEnded ? "answered" : "cancelled"}`);
    });
    if (planned?.plan === "lose") {
      req.resume();
      releases.push(() => res.destroy());
      planned.there();
      return;
    }

    const up = http.request(
      {
        host: upstream.hostname,
        port: upstream.port,
        method: req.method,
        path: req.url,
        // A connection of its own: one kept alive can be closed by Vite just
        // as it's reused, and the browser, retrying, gives up on the page.
        agent: false,
        headers: {
          ...req.headers,
          host: upstream.host,
          "x-forwarded-proto": "https",
        },
      },
      (answer) => {
        const chunks: Buffer[] = [];
        answer.on("data", (chunk: Buffer) => chunks.push(chunk));
        answer.on("end", () => {
          const body = Buffer.concat(chunks);
          // The browser may have gone by now: writing to it then does nothing.
          const safely = (write: () => void) => {
            if (res.destroyed) return;
            try {
              write();
            } catch {
              /* gone */
            }
          };
          const head = () =>
            safely(() => {
              res.writeHead(answer.statusCode!, answer.headers);
              res.flushHeaders();
              res.write(body.subarray(0, 1));
            });
          const rest = () => safely(() => res.end(body.subarray(1)));
          if (!planned) return (head(), rest());
          if (planned.plan === "headers") head();
          const release =
            planned.plan === "hold" ? () => (head(), rest()) : rest;
          let released = false;
          const once = () => {
            if (released) return;
            released = true;
            release();
          };
          releases.push(once);
          void planned.gate.then(once);
          planned.there();
        });
      },
    );
    up.on("error", (error: NodeJS.ErrnoException) => {
      note(`${name} upstream failed: ${error.code ?? error.message}`);
      res.destroy();
    });
    req.pipe(up);
  });

  // Vite's live reload, over its websocket.
  server.on("upgrade", (req, socket, head) => {
    const s = net.connect(Number(upstream.port), upstream.hostname, () => {
      const lines = Object.entries({
        ...req.headers,
        host: upstream.host,
      }).flatMap(([k, v]) =>
        ([] as string[]).concat(v ?? []).map((x) => `${k}: ${x}`),
      );
      s.write(
        `${req.method} ${req.url} HTTP/1.1\r\n${lines.join("\r\n")}\r\n\r\n`,
      );
      s.write(head);
      s.pipe(socket);
      socket.pipe(s);
    });
    s.on("error", () => socket.destroy());
    socket.on("error", () => s.destroy());
  });

  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
  const { port } = server.address() as AddressInfo;

  return {
    origin: `https://localhost:${port}`,
    events,
    /**
     * What becomes of the next request to `call` (see `Plan`), until
     * released. `arrived` once the server has answered it, or once it's
     * lost.
     */
    next: (call: string, plan: Plan): Held => {
      let there!: () => void;
      let release!: () => void;
      const arrived = new Promise<void>((resolve) => (there = resolve));
      const gate = new Promise<void>((resolve) => (release = resolve));
      const held = { arrived, release };
      plans.set(call, [
        ...(plans.get(call) ?? []),
        { plan, held, there, gate },
      ]);
      return held;
    },
    /**
     * How long after `first` the proxy noted `then`, in milliseconds, or
     * undefined if it noted either not at all. Two connections' events can
     * reach the proxy a little out of the order they happened in.
     */
    after: (first: string, then: string) => {
      const a = times.get(first);
      const b = times.get(then);
      return a === undefined || b === undefined ? undefined : b - a;
    },
    /** Lets every kept answer go, and closes every connection: after each test. */
    close: async () => {
      plans.clear();
      releases.splice(0).forEach((release) => release());
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
};
export type TabsProxy = Awaited<ReturnType<typeof startTabsProxy>>;

/**
 * Whose session a refresh cookie is, asked of the backend directly. It uses
 * the token up, so it's for the end of a test.
 */
export const ownerOf = async (token: string | null) => {
  if (!token) return "no cookie";
  const res = await fetch(new URL("/api/auth/refresh", upstream), {
    method: "POST",
    headers: { cookie: `refresh_token=${token}` },
  });
  const body = (await res.json().catch(() => ({}))) as {
    user?: { name?: string };
    error?: { code?: string };
  };
  return res.ok ? body.user?.name : `refused: ${body.error?.code}`;
};
