import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/http";
import { analyzeProposalStream } from "@/api/aiStream";
import { contractDone } from "@/test/analyzeDccContract";

const frame = (event: Record<string, unknown>) =>
  `data: ${JSON.stringify(event)}\n\n`;

const serve = (events: Record<string, unknown>[]) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(events.map(frame).join(""), {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        }),
    ),
  );

beforeEach(() => setAccessToken("token-1"));
afterEach(() => vi.unstubAllGlobals());

describe("the done event of Analyze a proposal", () => {
  it("hands on its dcc and provenance as they came", async () => {
    const extra = contractDone();
    serve([{ event: "done", dmp_id: "d-1", ...extra }]);
    const result = await analyzeProposalStream({
      project_id: "p1",
      file_id: "file-30",
    });
    expect(result.dmpId).toBe("d-1");
    expect(result.dcc).toEqual(extra.dcc);
    expect(result.provenance).toEqual(extra.provenance);
  });

  it("a done without them hands on nothing", async () => {
    serve([{ event: "done", dmp_id: "d-1" }]);
    const result = await analyzeProposalStream({
      project_id: "p1",
      file_id: "file-30",
    });
    expect(result.dcc).toBeUndefined();
    expect(result.provenance).toBeUndefined();
    expect("dcc" in result).toBe(false);
    expect("provenance" in result).toBe(false);
  });

  it("a dcc in an earlier event is not taken", async () => {
    serve([
      { event: "status", dcc: contractDone().dcc },
      { event: "done", dmp_id: "d-1" },
    ]);
    const result = await analyzeProposalStream({
      project_id: "p1",
      file_id: "file-30",
    });
    expect(result.dcc).toBeUndefined();
  });
});
