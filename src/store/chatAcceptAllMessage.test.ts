import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiThreadApi } from "@/api/aiThreadApi";
import { useAiThread, type ThreadTurn } from "@/store/aiThread";
import { useChatStore } from "@/store/chatStore";
import { useDmpStore } from "@/store/dmpStore";
import { useToastStore } from "@/store/toastStore";
import { translate, useLocaleStore, type MessageKey } from "@/i18n";
import type { ChatProposal } from "@/store/chatTools";

/**
 * F11 phase 2C: "N changes not applied" after accepting all of a chat
 * message's changes is a message with its count, in the chosen language.
 * When it shows, and which changes apply, are as before.
 */

const proposal = (id: string, beforeValue: string): ChatProposal => ({
  id,
  kind: "field",
  label: "Description",
  before: beforeValue,
  after: "From the chat",
  value: "From the chat",
  beforeValue,
  path: "description",
  needsHumanConfirm: false,
  status: "pending",
});
const turn = (proposals: ChatProposal[]): ThreadTurn => ({
  id: "msg-1",
  kind: "assistant",
  text: "Here are changes",
  at: new Date(),
  proposals,
});
const toasts = () => useToastStore.getState().toasts;

beforeEach(() => {
  vi.spyOn(aiThreadApi, "decide").mockResolvedValue({} as never);
  useToastStore.setState({ toasts: [] });
  useDmpStore.setState({
    openDmpId: "dmp-1",
    draft: { description: "About A" },
    status: "draft",
  });
});
afterEach(() => {
  useDmpStore.getState().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, draft: {} });
  useAiThread.setState({ threads: {} });
  vi.restoreAllMocks();
});

const acceptAll = (proposals: ChatProposal[]) => {
  useAiThread.setState({ threads: { "dmp-1": [turn(proposals)] } });
  useChatStore.getState().acceptAll("dmp-1", "msg-1");
};

describe("accepting all of a message's changes", () => {
  it("all applied: no toast, as before", () => {
    acceptAll([proposal("p1", "About A")]);
    expect(toasts()).toEqual([]);
  });

  it("one not applied: a message with its count, the same English as before", () => {
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    acceptAll([proposal("p1", "Something else")]);
    expect(toast.mock.calls).toEqual([
      [
        {
          title: { key: "chatAction.notAppliedOne", vars: { count: 1 } },
          description: { key: "chatAction.notAppliedBody" },
        },
      ],
    ]);
    expect(toasts().map((t) => [t.title, t.description])).toEqual([
      ["1 change not applied", "The plan moved on since they were suggested."],
    ]);
  });

  it("two not applied: the plural, the same English as before", () => {
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    acceptAll([
      proposal("p1", "Something else"),
      proposal("p2", "Something older"),
    ]);
    expect(toast.mock.calls[0][0].title).toEqual({
      key: "chatAction.notAppliedOther",
      vars: { count: 2 },
    });
    expect(toasts()[0].title).toBe("2 changes not applied");
  });

  it("in Thai when chosen, with the count", () => {
    useLocaleStore.setState({ locale: "th" });
    acceptAll([
      proposal("p1", "Something else"),
      proposal("p2", "Something older"),
    ]);
    expect(toasts()[0].title).toMatch(/2/);
    expect(toasts()[0].title).toMatch(/[\u0E00-\u0E7F]/);
    expect(translate("chatAction.notAppliedBody" as MessageKey)).toMatch(
      /[\u0E00-\u0E7F]/,
    );
  });
});
