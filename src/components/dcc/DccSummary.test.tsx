import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { DCC_CHECKLIST } from "@/config/dcc";
import { t, type DccAnswer } from "@/config/dcc/types";
import { useDccStore } from "@/store/dccStore";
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
        variant={variant}
        mode={s.mode}
        answers={s.answers}
        loaded={s.dmpId === "d1"}
      />
    </MemoryRouter>,
  );
};

const seed = (mode: "server" | "local", answers: Record<string, DccAnswer>) =>
  useDccStore.setState({
    dmpId: "d1",
    mode,
    answers,
    status: "ready",
    load: vi.fn().mockResolvedValue(undefined),
  });

describe("DccSummary", () => {
  beforeEach(() => seed("local", {}));

  it("rail variant shows the count and link", () => {
    seed("local", { [choiceItem.id]: answer({}) });
    const out = html("rail");
    expect(out).toContain("DCC checklist: 1/33 answered");
    expect(out).toContain("Open checklist");
    expect(out).toContain('href="/dmp/dcc"');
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
});
