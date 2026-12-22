import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SIGN_IN_TIMEOUT_MS, TURN_PATIENCE_MS } from "@/api/http";
import { storageKey } from "@/store/persist";

/**
 * Two people signing in on one page, the first's answer late: A sends a form,
 * the server doesn't answer, and B, on the same form or the other one, gets
 * in after `TURN_PATIENCE_MS`. Whatever comes of A's then has no say in who
 * is signed in.
 *
 * Cancelling a request says nothing about what the server did with it, nor,
 * for certain, that its answer won't come. So each case is played twice: with
 * a cancelled answer dropped, as browsers do, and with it delivered anyway.
 */

const CALL = { signIn: "POST /auth/sessions", register: "POST /users" };
type Form = keyof typeof CALL;
const forms: Form[] = ["signIn", "register"];

let sent: string[];
let cookie: string | null;
let issued: number;
/** Whether cancelling keeps an answer from arriving. */
let cancelling: boolean;
let holds: Map<string, { there: () => void; gate: Promise<void> }>;
let refused: Set<string>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const refuse = (code: string) => json({ error: { code, message: code } }, 401);
const cancelled = () => new DOMException("Aborted", "AbortError");
const whose = (token: string | null) => token?.split(":")[1] ?? null;

const session = (who: string) => {
  const setCookie = `refresh:${who}:${++issued}`;
  const user = { user_id: who, username: who, name: who, role: "chief" };
  const body = { access_token: `access:${who}:${issued}`, user };
  return { response: json(body), setCookie };
};

const browser = async (input: string, init: RequestInit = {}) => {
  if (init.signal?.aborted) throw cancelled();
  const call = `${init.method} ${String(input).replace(/^\/api/, "")}`;
  const token =
    (init.headers as Record<string, string> | undefined)?.Authorization?.slice(
      7,
    ) ?? null;
  const who = init.body
    ? (JSON.parse(init.body as string) as { username: string }).username
    : null;
  sent.push(who ? `${call} ${who}` : `${call} as ${whose(token)}`);

  let answer: { response: Response; setCookie?: string };
  if (Object.values(CALL).includes(call))
    answer = refused.has(who!)
      ? { response: refuse("invalid_credentials") }
      : session(who!);
  else if (call === "POST /auth/refresh")
    answer = cookie
      ? session(whose(cookie)!)
      : { response: refuse("refresh_token_invalid") };
  else
    answer = {
      response: token?.endsWith(":old")
        ? refuse("token_expired")
        : json({ served: whose(token) }),
    };

  const hold = who === null ? undefined : holds.get(who);
  if (hold) {
    hold.there();
    await new Promise<void>((arrive, drop) => {
      void hold.gate.then(arrive);
      init.signal?.addEventListener("abort", () => {
        if (cancelling) drop(cancelled());
      });
    });
  }
  if (answer.setCookie) cookie = answer.setCookie;
  return answer.response;
};
/** `who`'s sign-in reaches the server, and its answer is kept on the way. */
const hold = (who: string) => {
  let there!: () => void;
  let letGo!: () => void;
  const arrived = new Promise<void>((r) => (there = r));
  holds.set(who, { there, gate: new Promise<void>((r) => (letGo = r)) });
  return { arrived, letGo };
};

const openPage = async () => {
  vi.resetModules();
  const { useAuthStore } = await import("@/store/authStore");
  const client = await import("@/api/http");
  const state = () => useAuthStore.getState();
  return {
    enter: (form: Form, who: string) =>
      form === "signIn"
        ? state().signIn(who, "pw")
        : state().register({ username: who } as never),
    who: () => state().userId,
    token: () => whose(client.getAccessToken()),
    remembered: () =>
      JSON.parse(localStorage.getItem(storageKey("auth"))!).state.userId,
    expire: () =>
      client.setAccessToken(`access:${state().userId}:old`, state().userId!),
    ask: () =>
      client.http.get<{ served: string }>("/x").then(
        (r) => r.served,
        (e: { code: string }) => e.code,
      ),
  };
};
type Page = Awaited<ReturnType<typeof openPage>>;
const isIn = (page: Page, who: string | null) =>
  expect({
    page: page.who(),
    token: page.token(),
    remembered: page.remembered(),
  }).toEqual({ page: who, token: who, remembered: who });
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const REFUSED = { ok: false, error: expect.anything() };

beforeEach(() => {
  localStorage.clear();
  sent = [];
  cookie = null;
  issued = 0;
  cancelling = true;
  holds = new Map();
  refused = new Set();
  vi.stubGlobal("fetch", vi.fn(browser));
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

for (const older of forms)
  for (const newer of forms)
    describe(`A's ${older} unanswered, then B's ${newer}`, () => {
      const overlap = async () => {
        const page = await openPage();
        const late = hold("A");
        const first = page.enter(older, "A");
        await late.arrived;
        return { page, late, first };
      };

      it("A's answer after B is in: B stays in, and A's form isn't told it worked", async () => {
        const { page, late, first } = await overlap();
        const second = page.enter(newer, "B");
        await wait(TURN_PATIENCE_MS);
        expect(await second).toEqual({ ok: true });
        isIn(page, "B");
        late.letGo();
        expect(await first).toEqual(REFUSED);
        await wait(0);
        isIn(page, "B");
        expect(whose(cookie)).toBe("B");
        expect(sent).toEqual([`${CALL[older]} A`, `${CALL[newer]} B`]);
        // B's next requests, and the refresh they need, are B's.
        expect(await page.ask()).toBe("B");
        page.expire();
        expect(await page.ask()).toBe("B");
        isIn(page, "B");
      });

      it("…even delivered though it was cancelled", async () => {
        cancelling = false;
        const { page, late, first } = await overlap();
        const second = page.enter(newer, "B");
        await wait(TURN_PATIENCE_MS);
        expect(await second).toEqual({ ok: true });
        late.letGo();
        expect(await first).toEqual(REFUSED);
        await wait(0);
        isIn(page, "B");
        expect(await page.ask()).toBe("B");
      });

      for (const drops of [true, false])
        it(`A's answer while B's is awaited (cancelled ones ${drops ? "dropped" : "delivered"}): nobody is in until B is`, async () => {
          cancelling = drops;
          const { page, late, first } = await overlap();
          const mine = hold("B");
          const second = page.enter(newer, "B");
          await wait(TURN_PATIENCE_MS);
          await mine.arrived;
          late.letGo();
          expect(await first).toEqual(REFUSED);
          await wait(0);
          expect(page.who()).toBeNull();
          expect(page.token()).toBeNull();
          mine.letGo();
          expect(await second).toEqual({ ok: true });
          isIn(page, "B");
          expect(whose(cookie)).toBe("B");
        });

      it("B refused: A's late answer doesn't sign A in either", async () => {
        cancelling = false;
        refused.add("B");
        const { page, late, first } = await overlap();
        const second = page.enter(newer, "B");
        await wait(TURN_PATIENCE_MS);
        expect(await second).toEqual(REFUSED);
        late.letGo();
        expect(await first).toEqual(REFUSED);
        await wait(0);
        expect(page.who()).toBeNull();
        expect(page.token()).toBeNull();
      });

      it("control: A's answer within its time limit, both go in the order sent and B is in", async () => {
        const { page, late, first } = await overlap();
        const second = page.enter(newer, "B");
        await wait(SIGN_IN_TIMEOUT_MS - 1);
        expect(sent).toEqual([`${CALL[older]} A`]);
        late.letGo();
        expect(await first).toEqual({ ok: true });
        expect(await second).toEqual({ ok: true });
        await wait(TURN_PATIENCE_MS * 2);
        expect(sent).toEqual([`${CALL[older]} A`, `${CALL[newer]} B`]);
        isIn(page, "B");
        expect(whose(cookie)).toBe("B");
      });
    });

it("A's answer begun but not finished, then B: B is in, and stays in", async () => {
  const page = await openPage();
  let rest!: () => void;
  vi.mocked(fetch).mockImplementationOnce(async (_input, init) => {
    // Its headers are here, so its cookie is too.
    const { response, setCookie } = session("A");
    cookie = setCookie;
    const whole = await response.arrayBuffer();
    return new Response(
      new ReadableStream({
        start(body) {
          rest = () => {
            body.enqueue(new Uint8Array(whole));
            body.close();
          };
          init!.signal?.addEventListener("abort", () => {
            rest = () => {};
            body.error(cancelled());
          });
        },
      }),
    );
  });
  const first = page.enter("signIn", "A");
  await wait(0);
  const second = page.enter("signIn", "B");
  await wait(TURN_PATIENCE_MS);
  expect(await second).toEqual({ ok: true });
  rest();
  expect(await first).toEqual(REFUSED);
  isIn(page, "B");
  expect(whose(cookie)).toBe("B");
});

it("three in a row, the first two unanswered: the last one is in", async () => {
  cancelling = false;
  const page = await openPage();
  const [a, b] = [hold("A"), hold("B")];
  const first = page.enter("signIn", "A");
  await a.arrived;
  const second = page.enter("register", "B");
  await wait(TURN_PATIENCE_MS);
  await b.arrived;
  const third = page.enter("signIn", "C");
  await wait(TURN_PATIENCE_MS);
  expect(await third).toEqual({ ok: true });
  b.letGo();
  a.letGo();
  expect(await second).toEqual(REFUSED);
  expect(await first).toEqual(REFUSED);
  await wait(0);
  isIn(page, "C");
});

// Slower than `SIGN_IN_TIMEOUT_MS`, it's given up on: see stuckSignIn.test.ts.
it("control: one sign-in, slow but within its time limit, isn't cancelled", async () => {
  const page = await openPage();
  const slow = hold("A");
  const first = page.enter("signIn", "A");
  await slow.arrived;
  await wait(SIGN_IN_TIMEOUT_MS - 1);
  slow.letGo();
  expect(await first).toEqual({ ok: true });
  isIn(page, "A");
});
