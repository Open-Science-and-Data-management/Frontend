import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { DCC_CHECKLIST } from "@/config/dcc";
import { t, type DccAnswer } from "@/config/dcc/types";
import { useDccStore } from "@/store/dccStore";
import { useLocaleStore } from "@/i18n";
import { DccSummaryView } from "./DccSummary";

const choiceItem = DCC_CHECKLIST.find((i) => i.kind === "choice" && i.options?.length)!;
const skippedItem = DCC_CHECKLIST.find((i) => i.id !== choiceItem.id)!;

const answer = (over: Partial<DccAnswer>): DccAnswer => ({
  item_id: choiceItem.id,
  status: "answered",
  option_ids: [choiceItem.options![0].id],
  answered_by: "u1",
  answered_at: "2026-12-13T00:00:00Z",
  ...over,
});

// renderToStaticMarkup makes zustand return the store's initial state, not what
// a test seeds, so the view is rendered with the seeded state passed as props.
const html = (variant: "rail" | "review" | "committee") => {
  const s = useDccStore.getState();
  return renderToStaticMarkup(
    <MemoryRouter>
      <DccSummaryView
        dmpId="dmp-1"
        variant={variant}
        mode={s.mode}
        status={s.status}
        answers={s.answers}
        suggestions={s.suggestions}
        loaded={s.dmpId === "d1"}
        onRetry={() => {}}
      />
    </MemoryRouter>,
  );
};

const seed = (mode: "server" | "local", answers: Record<string, DccAnswer>) =>
  useDccStore.setState({
    dmpId: "d1",
    mode,
    answers,
    suggestions: {},
    status: "ready",
    load: vi.fn().mockResolvedValue(undefined),
  });

describe("DccSummary", () => {
  beforeEach(() => {
    // These checks read the English copy; one test below covers Thai.
    useLocaleStore.setState({ locale: "en" });
    seed("local", {});
  });

  it("speaks Thai when Thai is chosen", () => {
    useLocaleStore.setState({ locale: "th" });
    expect(html("rail")).toContain("DCC Checklist: ตอบแล้ว 0/33");
    expect(html("rail")).toContain("เปิด Checklist");
  });

  it("rail variant shows the count and link", () => {
    seed("local", { [choiceItem.id]: answer({}) });
    const out = html("rail");
    expect(out).toContain("DCC checklist: 1/33 answered");
    expect(out).toContain("Open checklist");
    expect(out).toContain('href="/dmp/dmp-1/dcc"');
  });

  it("committee variant shows the not-on-server note in local mode", () => {
    seed("local", { [choiceItem.id]: answer({}) });
    const out = html("committee");
    expect(out).toContain(
      "The researcher&#x27;s checklist answers aren&#x27;t on the server yet.",
    );
    expect(out).not.toContain(t(choiceItem.prompt));
  });

  it("committee variant lists answers by section in server mode", () => {
    seed("server", {
      [choiceItem.id]: answer({}),
      [skippedItem.id]: answer({
        item_id: skippedItem.id,
        status: "skipped",
        option_ids: [],
      }),
    });
    const out = html("committee");
    expect(out).toContain(t(choiceItem.prompt));
    expect(out).toContain(t(choiceItem.options![0].label));
    expect(out).toContain("Skipped");
    expect(out).not.toContain("aren&#x27;t on the server");
  });

  it("shows loading in every variant until the answers are ready", () => {
    seed("server", { [choiceItem.id]: answer({}) });
    useDccStore.setState({ status: "loading" });
    expect(html("rail")).toContain("DCC checklist: …/33 answered");
    expect(html("review")).toContain("…/33");
    const out = html("committee");
    expect(out).toContain("Loading…");
    expect(out).not.toContain("aren&#x27;t on the server");
    expect(out).not.toContain(t(choiceItem.prompt));
  });

  it("shows loading while another plan's answers are still in the store", () => {
    seed("server", {});
    useDccStore.setState({ dmpId: "other" });
    expect(html("committee")).toContain("Loading…");
    expect(html("rail")).toContain("…/33");
  });

  it("shows an error with a retry button when loading failed", () => {
    seed("server", {});
    useDccStore.setState({ status: "error" });
    const out = html("committee");
    expect(out).toContain("Couldn&#x27;t load the checklist");
    expect(out).toContain("Try again");
    expect(out).not.toContain("not answered");
    expect(html("rail")).toContain("…/33");
  });

  it("names an AI-suggested option by its label", () => {
    useLocaleStore.setState({ locale: "th" });
    seed("server", { "3.1": answer({ item_id: "3.1", option_ids: ["ai-1"] }) });
    useDccStore.setState({
      suggestions: {
        "3.1": {
          item_id: "3.1",
          options: [
            {
              id: "ai-1",
              label: { th: "แบบฟอร์มของโครงการ", en: "Project form" },
              summary: { th: "", en: "" },
              pros: [],
              cons: [],
            },
          ],
        },
      },
    });
    expect(html("committee")).toContain("แบบฟอร์มของโครงการ");
  });
});
