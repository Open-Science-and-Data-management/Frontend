import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLocaleStore } from "@/i18n";
import { HelpGuide } from "@/pages/help/HelpGuide";
import englishBefore from "./helpEnglish.fixture.json";

/**
 * Help localization. The English it showed before was recorded from the
 * code before this change (helpEnglish.fixture.json); in English it must
 * stay word for word. In Thai, every word of its own is Thai: what stays
 * is the product's name, acronyms, and technical names (a standard, a file
 * format, a size).
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const RECORD = process.env.WRITE_HELP_FIXTURE === "1";
const THAI = /[\u0E00-\u0E7F]/;

const DATA = ["DMP-Researcher", "maDMP", ".docx", "20MB"];
const englishIn = (entry: string) => {
  let rest = entry.slice(entry.indexOf(":") + 1);
  for (const d of [...DATA].sort((x, y) => y.length - x.length))
    rest = rest.split(d).join(" ");
  rest = rest.replace(/\b[A-Z]{2,}\b/g, " ");
  return /[A-Za-z]{2,}/.test(rest);
};
const notThai = (entries: string[]) => entries.filter(englishIn);

let host: HTMLDivElement;
let root: Root;

/** Every text, aria-label, title and placeholder on the page; an element's text runs read as one piece. */
const seen = () => {
  const out: string[] = [];
  const walk = (el: Element) => {
    if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
    for (const a of ["aria-label", "title", "placeholder"]) {
      const v = el.getAttribute(a);
      if (v) out.push(`${a}:${v}`);
    }
    let run = "";
    const flush = () => {
      const t = run.replace(/\s+/g, " ").trim();
      if (t) out.push(`text:${t}`);
      run = "";
    };
    el.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) run += node.textContent ?? "";
      else if (node instanceof Element) {
        flush();
        walk(node);
      }
    });
    flush();
  };
  walk(document.body);
  return out;
};

const show = () =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <MemoryRouter>
          <HelpGuide />
        </MemoryRouter>
      </HelmetProvider>,
    ),
  );

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  useLocaleStore.setState({ locale: "en" });
  vi.restoreAllMocks();
});

const before = englishBefore as Record<string, string[]>;

describe("Help", () => {
  it("in English, every word as before", async () => {
    await show();
    if (RECORD)
      fs.writeFileSync(
        path.join(process.cwd(), "src/pages/help/helpEnglish.fixture.json"),
        JSON.stringify({ page: seen() }, null, 1) + "\n",
      );
    else expect(seen()).toEqual(before.page);
  });

  it("in Thai, every word of its own in Thai, in the same places", async () => {
    useLocaleStore.setState({ locale: "th" });
    await show();
    expect(notThai(seen())).toEqual([]);
    expect(seen().length).toBe((before.page ?? []).length);
  });

  it("follows a change of language while it shows", async () => {
    await show();
    act(() => useLocaleStore.getState().setLocale("th"));
    expect(notThai(seen())).toEqual([]);
    act(() => useLocaleStore.getState().setLocale("en"));
    expect(seen()).toEqual(before.page);
  });

  it("the welcome page link still goes to /welcome, in Thai", async () => {
    useLocaleStore.setState({ locale: "th" });
    await show();
    const link = document.querySelector('a[href="/welcome"]');
    expect(link?.textContent).toMatch(THAI);
  });

  it("the page title, in both languages", async () => {
    await show();
    await vi.waitFor(() =>
      expect(document.title).toBe("Help & Guide | DMP-Researcher"),
    );
    act(() => useLocaleStore.getState().setLocale("th"));
    await vi.waitFor(() => expect(document.title).toMatch(THAI));
    expect(document.title.endsWith(" | DMP-Researcher")).toBe(true);
  });
});
