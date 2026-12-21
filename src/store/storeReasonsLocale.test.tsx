import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiError } from "@/api/aiContract";
import { aiThreadApi } from "@/api/aiThreadApi";
import { fileApi } from "@/api/fileApi";
import { dmpsApi } from "@/api/dmpsApi";
import { ApiError } from "@/api/http";
import { AutosaveIndicator } from "@/components/ui/autosave-indicator";
import { Toaster } from "@/components/ui/toast";
import { useLocaleStore, type Locale } from "@/i18n";
import { describeAiError, reportAiError } from "@/store/aiErrors";
import {
  AnalyzeProposalError,
  type AnalyzeProposalFailure,
} from "@/store/aiFailures";
import { useAiThread } from "@/store/aiThread";
import { useChatStore } from "@/store/chatStore";
import { useDmpStore } from "@/store/dmpStore";
import {
  describeHeld,
  refusedPart,
  withoutRefused,
  type Refusals,
} from "@/store/heldBack";
import { useProjectStore } from "@/store/projectStore";
import { useToastStore } from "@/store/toastStore";
import type { DmpDraft } from "@/types/dmp";

/**
 * Reasons that stores put into words themselves, on screens already in the
 * chosen language: a spent AI budget, an analysis that stopped, a failed
 * upload, and the parts of a plan not saved yet. English as it was, word for
 * word, but for one approved change: an upload whose connection dropped now
 * says "Couldn't reach the server...", as every other request does.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const speak = (locale: Locale) =>
  act(() => useLocaleStore.setState({ locale }));

beforeEach(() => {
  useLocaleStore.setState({ locale: "en" });
  useToastStore.setState({ toasts: [] });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<Toaster />));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useLocaleStore.setState({ locale: "en" });
  vi.restoreAllMocks();
});

/** What the toast on screen says: its title and reason. */
const toastSays = () =>
  [...document.body.querySelectorAll("p")].map((p) => p.textContent);
const report = (err: unknown) =>
  act(() => void reportAiError(err, { title: "upload.analyzeFailed" }));

describe("a spent AI budget", () => {
  const resets = new Date(2027, 0, 5);
  const spent = (resets_at: Date | null) =>
    new AiError({
      code: "quota_exceeded",
      retryable: false,
      userMessage: "Budget used.",
      resets_at,
    });

  it("in English: as before, with and without a reset date", () => {
    report(spent(resets));
    expect(toastSays()).toEqual([
      "Couldn't analyze the proposal",
      `You've used your AI budget. It resets on ${resets.toLocaleDateString()}. You can keep editing by hand meanwhile.`,
    ]);
    useToastStore.setState({ toasts: [] });
    report(spent(null));
    expect(toastSays()[1]).toBe(
      "You've used your AI budget. You can keep editing by hand.",
    );
  });

  it("in Thai: with the reset date in Thai, and without one", () => {
    speak("th");
    report(spent(resets));
    expect(toastSays()[1]).toBe(
      "คุณใช้งบ AI หมดแล้ว งบจะรีเซ็ตวันที่ 5 ม.ค. 2570 ระหว่างนี้คุณยังแก้ไขเองได้",
    );
    act(() => useToastStore.setState({ toasts: [] }));
    report(spent(null));
    expect(toastSays()[1]).toBe("คุณใช้งบ AI หมดแล้ว คุณยังแก้ไขเองได้");
  });

  it("under a title still in English (the plan store's, by decision): the same words as before, in either language", () => {
    for (const locale of ["en", "th"] as const) {
      speak(locale);
      for (const at of [null, resets]) {
        act(() => useToastStore.setState({ toasts: [] }));
        act(() => void reportAiError(spent(at), { what: "regenerate Title" }));
        expect(toastSays()).toEqual([
          "Couldn't regenerate Title",
          describeAiError(spent(at)),
        ]);
      }
    }
  });

  it("a reset date that can't be read: still told, in both languages", () => {
    const unreadable = new Date("nonsense");
    report(spent(unreadable));
    expect(toastSays()[1]).toContain("It resets on Invalid Date.");
    act(() => useToastStore.setState({ toasts: [] }));
    speak("th");
    report(spent(unreadable));
    expect(toastSays()[1]).toContain("คุณใช้งบ AI หมดแล้ว");
  });

  it("the chat's own words for it are left as they are", () => {
    speak("th");
    expect(
      describeAiError(
        new AiError({
          code: "model_error",
          retryable: true,
          userMessage: "Nothing came back.",
        }),
      ),
    ).toBe("Nothing came back.");
    expect(describeAiError(spent(null))).toBe(
      "You've used your AI budget. You can keep editing by hand.",
    );
    expect(describeAiError(spent(resets))).toBe(
      `You've used your AI budget. It resets on ${resets.toLocaleDateString()}. You can keep editing by hand meanwhile.`,
    );
  });
});

describe("an analysis that stopped before it had a plan", () => {
  const reasons: [AnalyzeProposalFailure, string, string][] = [
    [
      "not_saved",
      "Your changes weren't saved, so the plan wasn't redrafted.",
      "การแก้ไขของคุณยังไม่ได้บันทึก จึงไม่ได้ร่างแผนใหม่",
    ],
    [
      "closed",
      "The plan was closed, so it wasn't redrafted.",
      "แผนถูกปิดไปแล้ว จึงไม่ได้ร่างใหม่",
    ],
    [
      "no_plan",
      "The analysis didn't produce a plan.",
      "การวิเคราะห์ไม่ได้สร้างแผนขึ้นมา",
    ],
  ];

  it.each(reasons)(
    "%s: in each language, the error itself unchanged",
    (code, en, th) => {
      const err = new AnalyzeProposalError(code, en);
      report(err);
      expect(toastSays()).toEqual(["Couldn't analyze the proposal", en]);
      act(() => useToastStore.setState({ toasts: [] }));
      speak("th");
      report(err);
      expect(toastSays()[1]).toBe(th);
      expect(err.message).toBe(en);
      expect(err.code).toBe(code);
    },
  );

  it("decided by its code, never by its words", () => {
    speak("th");
    report(new AnalyzeProposalError("closed", "Something else."));
    expect(toastSays()[1]).toBe(reasons[1][2]);
  });
});

describe("an upload that failed", () => {
  const api = (status: number, code: string, message: string) =>
    new ApiError({ status, code, message });
  const upload = async (err: unknown, signal?: AbortSignal) => {
    vi.spyOn(fileApi, "upload").mockRejectedValueOnce(err);
    let thrown: unknown;
    await act(async () => {
      await useProjectStore
        .getState()
        .uploadFile({
          file: new File(["x"], "p.pdf"),
          projectId: "p1",
          purpose: "proposal",
          signal,
        })
        .catch((e: unknown) => (thrown = e));
    });
    expect(thrown).toBe(err); // the page still gets the error as it was
    expect(useProjectStore.getState().uploadingFor).toBeNull();
  };
  const network =
    "Couldn't reach the server. Check your connection and try again.";

  const cases: [string, unknown, string, string][] = [
    [
      "the server out of reach",
      api(0, "network", network),
      network,
      "ติดต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง",
    ],
    [
      // Approved: was "The connection dropped. Check your connection and try again."
      "the connection dropped part-way",
      api(
        0,
        "network",
        "The connection dropped. Check your connection and try again.",
      ),
      network,
      "ติดต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง",
    ],
    [
      "signed out",
      api(
        401,
        "not_signed_in",
        "Your session has ended. Please sign in again.",
      ),
      "Your session has ended. Please sign in again.",
      "เซสชันของคุณสิ้นสุดแล้ว โปรดเข้าสู่ระบบอีกครั้ง",
    ],
    [
      "a reply the app can't read",
      api(
        200,
        "invalid_response",
        "The server sent a response the app couldn't read.",
      ),
      "The server sent a response the app couldn't read.",
      "เซิร์ฟเวอร์ส่งข้อมูลที่แอปอ่านไม่ได้",
    ],
    [
      "the server refusing: its own words, in either language",
      api(413, "file_too_large", "The file is over 20 MB."),
      "The file is over 20 MB.",
      "The file is over 20 MB.",
    ],
    [
      "any other error: its own words",
      new Error("Disk full."),
      "Disk full.",
      "Disk full.",
    ],
    ["not an error at all", "nope", "Please try again.", "โปรดลองอีกครั้ง"],
  ];

  it.each(cases)(
    "%s: in English, in Thai, and as it changes",
    async (_, err, en, th) => {
      await upload(err);
      expect(toastSays()).toEqual(["Upload failed", en]);
      speak("th"); // while it's on screen
      expect(toastSays()).toEqual(["อัปโหลดไม่สำเร็จ", th]);
      speak("en");
      expect(toastSays()).toEqual(["Upload failed", en]);
      expect(useToastStore.getState().toasts[0]).toMatchObject({
        title: "Upload failed",
        description: en,
        variant: "destructive",
      });
    },
  );

  it("stopped on purpose: nothing said, as before", async () => {
    const stop = new AbortController();
    stop.abort();
    await upload(new DOMException("Stopped", "AbortError"), stop.signal);
    expect(useToastStore.getState().toasts).toEqual([]);
  });
});

describe("parts of a plan not saved yet", () => {
  const held = (
    draft: Record<string, unknown>,
    param: string,
    message = "String must contain at least 1 character(s)",
  ) => {
    const refused: Refusals = new Map();
    const part = refusedPart(
      draft as DmpDraft,
      new ApiError({ status: 400, code: "field_invalid", param, message }),
    )!;
    refused.set(part.key, { field: part.field, message: part.message });
    return describeHeld(draft as DmpDraft, refused);
  };
  const other = "Invalid";
  const cases: [Record<string, unknown>, string, string, string, string][] = [
    // draft, what the server points at, its words, English, Thai
    [
      { contributor: [{ name: "" }] },
      "/draft/contributor/0/name",
      "Required",
      "Contributor 1: add a name",
      "ผู้ร่วมโครงการ 1: เพิ่ม ชื่อ",
    ],
    [
      { contributor: [{}, { role: "" }] },
      "/draft/contributor/1/role",
      "Must be at least 1",
      "Contributor 2: add a role",
      "ผู้ร่วมโครงการ 2: เพิ่ม บทบาท",
    ],
    [
      { contributor: [{ email: "x" }] },
      "/draft/contributor/0/email",
      other,
      "Contributor 1: check the email",
      "ผู้ร่วมโครงการ 1: ตรวจสอบ อีเมล",
    ],
    [
      { contributor: [{ orcid: "x" }] },
      "/draft/contributor/0/orcid",
      other,
      "Contributor 1: check the orcid",
      "ผู้ร่วมโครงการ 1: ตรวจสอบ ORCID",
    ],
    [
      { cost: [{ title: "" }] },
      "/draft/cost/0/title",
      "Required",
      "Cost 1: add a title",
      "ค่าใช้จ่าย 1: เพิ่ม ชื่อรายการ",
    ],
    [
      { cost: [{ value: -1 }] },
      "/draft/cost/0/value",
      other,
      "Cost 1: check the value",
      "ค่าใช้จ่าย 1: ตรวจสอบ จำนวนเงิน",
    ],
    [
      { dataset: [{ title: "" }] },
      "/draft/dataset/0/title",
      "Required",
      "Research output 1: add a title",
      "ผลผลิตงานวิจัย 1: เพิ่ม ชื่อเรื่อง",
    ],
    [
      { dataset: [{ protection_level: "" }] },
      "/draft/dataset/0/protection_level",
      "Required",
      "Research output 1: add a protection level",
      "ผลผลิตงานวิจัย 1: เพิ่ม ระดับการคุ้มครอง",
    ],
    [
      { dataset: [{ repository_url: "x" }] },
      "/draft/dataset/0/repository_url",
      other,
      "Research output 1: check the repository url",
      "ผลผลิตงานวิจัย 1: ตรวจสอบ URL ของคลังโค้ด",
    ],
    [
      { dataset: [{ domain_metadata: {} }] },
      "/draft/dataset/0/domain_metadata/method",
      "Required",
      "Research output 1: add a domain metadata",
      "ผลผลิตงานวิจัย 1: เพิ่ม รายละเอียดตามสาขา",
    ],
    [
      { begin_date: "x" },
      "/draft/begin_date",
      other,
      "begin date: check the begin date",
      "วันเริ่มต้น: ตรวจสอบ วันเริ่มต้น",
    ],
    // A field the app has no name for: the server's, in either language.
    [
      { dataset: [{ made_up: 1 }] },
      "/draft/dataset/0/made_up",
      other,
      "Research output 1: check the made up",
      "ผลผลิตงานวิจัย 1: ตรวจสอบ made up",
    ],
  ];
  const text = (items: ReturnType<typeof describeHeld>) =>
    items.map((i) => `${i.label}: ${i.reason}`).join("\n");

  it.each(cases)("%j at %s", (draft, param, message, en, th) => {
    const read = () => text(held(draft, param, message));
    expect(read()).toBe(en);
    speak("th");
    expect(read()).toBe(th);
  });

  it("on screen: one language in the sentence and its tooltip", () => {
    const show = () =>
      act(() =>
        root.render(
          <AutosaveIndicator
            state="saved"
            heldBack={held(
              { contributor: [{ name: "" }] },
              "/draft/contributor/0/name",
            )}
            onRetry={() => {}}
          />,
        ),
      );
    show();
    expect(host.textContent).toBe("Saved, except Contributor 1 (add a name)");
    speak("th");
    show();
    expect(host.textContent).toBe(
      "บันทึกแล้ว ยกเว้น ผู้ร่วมโครงการ 1 (เพิ่ม ชื่อ)",
    );
    expect(host.querySelector("[title]")?.getAttribute("title")).toBe(
      "ผู้ร่วมโครงการ 1: เพิ่ม ชื่อ",
    );
  });
});

describe("what's sent to the server", () => {
  const reason =
    'This changed after I suggested it and now reads "New". Ask again if you still want the change.';

  it.each(["en", "th"] as const)(
    "a suggestion that no longer applies, in %s: the same reason as before",
    (locale) => {
      speak(locale);
      const decide = vi
        .spyOn(aiThreadApi, "decide")
        .mockResolvedValue({ entry_id: "e1" } as never);
      useDmpStore.setState({
        openDmpId: "dmp-1",
        status: "draft",
        draft: { title: "New" },
      } as never);
      useAiThread.setState({
        decided: {},
        threads: {
          "dmp-1": [
            {
              id: "e1",
              kind: "assistant",
              text: "",
              at: new Date(),
              proposals: [
                {
                  id: "e1:0",
                  kind: "field",
                  label: "Title",
                  path: "title",
                  value: "Better",
                  beforeValue: "Old",
                  status: "pending",
                },
              ],
            },
          ],
        },
      } as never);
      useChatStore.getState().acceptProposal("dmp-1", "e1", "e1:0");
      expect(decide.mock.calls).toEqual([["dmp-1", "e1", "stale", reason]]);
    },
  );

  it.each(["en", "th"] as const)(
    "saving with a part held back, in %s: the same draft, with no words of ours in it",
    (locale) => {
      speak(locale);
      const draft = {
        title: "Plan",
        contributor: [{ name: "" }, { name: "Aran" }],
      } as unknown as DmpDraft;
      const refused: Refusals = new Map();
      const part = refusedPart(
        draft,
        new ApiError({
          status: 400,
          code: "field_invalid",
          param: "/draft/contributor/0/name",
          message: "Required",
        }),
      )!;
      // Recognised by its content, and kept with the server's own words.
      expect(part).toEqual({
        key: 'contributor:{"name":""}',
        field: "name",
        message: "Required",
      });
      refused.set(part.key, part);
      describeHeld(draft, refused);
      expect(withoutRefused(draft, refused)).toEqual({
        title: "Plan",
        contributor: [{ name: "Aran" }],
      });
    },
  );
});

/**
 * Known limits, kept on purpose: these words are put together when the
 * failure happens (existing tests hold them as strings), so a change of
 * language doesn't reach the ones already there, only the next.
 */
describe("words already there when the language changes", () => {
  it("an AI failure's reason stays; its title changes; the next is in the new one", () => {
    const err = new AnalyzeProposalError(
      "closed",
      "The plan was closed, so it wasn't redrafted.",
    );
    report(err);
    speak("th");
    expect(toastSays()).toEqual([
      "วิเคราะห์ข้อเสนอโครงการไม่สำเร็จ",
      "The plan was closed, so it wasn't redrafted.",
    ]);
    act(() => useToastStore.setState({ toasts: [] }));
    report(err);
    expect(toastSays()[1]).toBe("แผนถูกปิดไปแล้ว จึงไม่ได้ร่างใหม่");
  });

  it("a part held back stays as worded until the next save", async () => {
    vi.spyOn(dmpsApi, "get").mockResolvedValue({
      dmp_id: "dmp-1",
      title: "Plan",
      status: "draft",
      draft: { title: "Plan" },
      draft_revision: 0,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    } as never);
    let revision = 0;
    const sent: unknown[] = [];
    vi.spyOn(dmpsApi, "saveDraft").mockImplementation((async (
      _id: string,
      draft: { contributor?: { name?: string }[] },
    ) => {
      sent.push(draft);
      if ((draft.contributor ?? []).some((c) => !c.name))
        throw new ApiError({
          status: 400,
          code: "field_invalid",
          param: "/draft/contributor/0/name",
          message: "Required",
        });
      revision += 1;
      return { draft_revision: revision, draft: {} };
    }) as never);
    const plan = useDmpStore.getState;
    const words = () => plan().heldBack.map((h) => `${h.label}: ${h.reason}`);
    useDmpStore.setState({ openDmpId: null } as never);
    plan().openDmp("dmp-1");
    await vi.waitFor(() => expect(plan().opening).toBe(false));

    plan().addContributor("dmp-1");
    await plan().flushDraft("dmp-1");
    expect(words()).toEqual(["Contributor 1: add a name"]);
    speak("th");
    expect(words()).toEqual(["Contributor 1: add a name"]);
    plan().setField("dmp-1", "description", "More typing");
    await plan().flushDraft("dmp-1");
    expect(words()).toEqual(["ผู้ร่วมโครงการ 1: เพิ่ม ชื่อ"]);
    // What was sent has the plan only: the held part left out, no words of ours.
    expect(JSON.stringify(sent.at(-1))).not.toMatch(/[\u0E00-\u0E7F]/);
    expect(sent.at(-1)).toMatchObject({ description: "More typing" });
    expect(sent.at(-1)).not.toHaveProperty("contributor");
  });
});
