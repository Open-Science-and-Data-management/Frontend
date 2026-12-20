import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import * as aiStream from "@/api/aiStream";
import { AiError } from "@/api/aiContract";
import { setSessionUserId } from "@/config/current-user";
import { useChatStore } from "@/store/chatStore";
import { useDmpStore } from "@/store/dmpStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";
import { translate, useLocaleStore, type MessageKey } from "@/i18n";

/**
 * F11 phase 3: two notices from stores with no screen to answer to. Edits
 * recovered from an ended session, and the chat's failure to draft changes,
 * toast messages in the chosen language. When they toast is as before.
 */

const plan = (
  draft: Record<string, unknown> = { title: "Plan A" },
): ServerDmp =>
  ({
    object: "dmp",
    dmp_id: "dmp-1",
    project_id: "p1",
    title: "Plan A",
    description: "",
    language: "eng",
    status: "draft",
    plan_mode: "institutional",
    active_version: null,
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2025-01-02T00:00:00.000Z",
    archived_at: null,
    researcher: { user_id: "u1", name: "Aran" },
    draft,
    draft_revision: 3,
    versions: [],
  }) as ServerDmp;

const store = () => useDmpStore.getState();
const openPlan = async () => {
  store().openDmp("dmp-1");
  await vi.waitFor(() => expect(store().opening).toBe(false));
};

beforeEach(() => {
  localStorage.clear();
  useToastStore.setState({ toasts: [] });
  vi.spyOn(dmpsApi, "get").mockResolvedValue(plan());
});
afterEach(() => {
  store().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, conflict: null, draft: {} });
  setSessionUserId(null);
  vi.restoreAllMocks();
});

describe("edits recovered from an ended session", () => {
  const recover = async () => {
    setSessionUserId("u1");
    await openPlan();
    store().setField("dmp-1", "description", "Typed before expiry");
    setSessionUserId(null);
    setSessionUserId("u1");
    useDmpStore.setState({ dmps: [] });
    vi.spyOn(dmpsApi, "saveDraft").mockResolvedValue({
      draft_revision: 4,
      draft: {},
    });
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    await openPlan();
    await vi.waitFor(() => expect(toast).toHaveBeenCalled());
    return toast;
  };

  it("are announced once, as a message", async () => {
    const toast = await recover();
    expect(store().draft.description).toBe("Typed before expiry");
    expect(toast.mock.calls).toEqual([
      [
        {
          title: { key: "planNotice.recoveredTitle" },
          description: { key: "planNotice.recoveredBody" },
        },
      ],
    ]);
  });

  it("in the same English as before, and in Thai when chosen", async () => {
    await recover();
    expect(
      useToastStore.getState().toasts.map((t) => [t.title, t.description]),
    ).toEqual([
      [
        "Unsaved changes recovered",
        "Changes you made before your session ended are back, and are being saved.",
      ],
    ]);
    useLocaleStore.setState({ locale: "th" });
    expect(translate("planNotice.recoveredTitle" as MessageKey)).toMatch(
      /[\u0E00-\u0E7F]/,
    );
    expect(translate("planNotice.recoveredBody" as MessageKey)).toMatch(
      /[\u0E00-\u0E7F]/,
    );
  });
});

describe("the chat failing to draft changes", () => {
  it("toasts its own title as a message, with Try again", async () => {
    vi.spyOn(useQuotaStore.getState(), "refresh").mockResolvedValue(undefined);
    await openPlan();
    vi.spyOn(aiStream, "runAiAction").mockRejectedValueOnce(
      new AiError({
        code: "model_error",
        retryable: true,
        userMessage: "Nothing came back.",
      }),
    );
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    expect(
      await useChatStore.getState().suggestChanges({
        dmpId: "dmp-1",
        source: "proposal",
        direction: "",
      } as never),
    ).toBeNull();
    expect(toast).toHaveBeenCalledOnce();
    expect(toast.mock.calls[0][0]).toMatchObject({
      title: { key: "aiAction.draftChangesFailed" },
      description: "Nothing came back.",
      action: { label: { key: "aiAction.tryAgain" } },
    });
    expect(useToastStore.getState().toasts[0].title).toBe(
      "Couldn't draft the changes",
    );
  });
});
