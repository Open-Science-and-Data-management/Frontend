import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/http";
import { streamAiAction } from "@/api/aiStream";
import { AiError } from "@/api/aiContract";

const frame = (event: Record<string, unknown>) =>
  `data: ${JSON.stringify(event)}\n\n`;

/** A 200 SSE response whose body arrives in the given chunks. */
const sse = (chunks: string[], onCancel?: () => void) => {
  const encoder = new TextEncoder();
  let i = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (i < chunks.length) controller.enqueue(encoder.encode(chunks[i++]));
      else controller.close();
    },
    cancel() {
      onCancel?.();
    },
  });
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
};

const serve = (response: Response) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response),
  );

beforeEach(() => setAccessToken("token-1"));
afterEach(() => vi.unstubAllGlobals());

describe("reading an AI stream", () => {
  it("collects deltas, proposals and the done event", async () => {
    serve(
      sse([
        frame({ event: "status", text: "thinking" }),
        frame({ event: "delta", text: "Hel" }),
        // A frame split across chunks.
        'data: {"event":"delta",',
        '"text":"lo"}\n\n',
        frame({ event: "proposal", proposal: { key: "a" } }),
        frame({
          event: "done",
          entry_id: "e-1",
          dmp_id: "d-1",
          usage: { input_tokens: 3, output_tokens: 2 },
        }),
      ]),
    );
    const deltas: string[] = [];
    const result = await streamAiAction("/x", {}, {
      onDelta: (t) => deltas.push(t),
    });
    expect(result.text).toBe("Hello");
    expect(deltas).toEqual(["Hel", "Hello"]);
    expect(result.proposals).toEqual([{ key: "a" }]);
    expect(result.entryId).toBe("e-1");
    expect(result.dmpId).toBe("d-1");
    expect(result.usage).toEqual({
      input_tokens: 3,
      output_tokens: 2,
      cached_input_tokens: 0,
    });
  });

  it("accepts a final done frame without the trailing blank line", async () => {
    serve(sse([frame({ event: "delta", text: "ok" }), 'data: {"event":"done"}']));
    expect((await streamAiAction("/x", {})).text).toBe("ok");
  });

  it("throws the backend's error event", async () => {
    serve(
      sse([
        frame({ event: "delta", text: "partial" }),
        frame({ event: "error", code: "ai_rate_limited", message: "Slow down" }),
      ]),
    );
    const err = await streamAiAction("/x", {}).catch((e) => e);
    expect(err).toBeInstanceOf(AiError);
    expect(err.code).toBe("rate_limited");
    expect(err.retryable).toBe(true);
  });

  it("treats a stream that ends without done or error as dropped", async () => {
    serve(
      sse([
        frame({ event: "delta", text: "half an ans" }),
        frame({ event: "proposal", proposal: { key: "a" } }),
      ]),
    );
    const err = await streamAiAction("/x", {}).catch((e) => e);
    expect(err).toBeInstanceOf(AiError);
    expect(err.code).toBe("network");
    expect(err.retryable).toBe(true);
  });

  it("treats an empty stream as dropped", async () => {
    serve(sse([]));
    const err = await streamAiAction("/x", {}).catch((e) => e);
    expect(err).toBeInstanceOf(AiError);
    expect(err.code).toBe("network");
  });

  it("stops reading once the run has ended", async () => {
    const cancel = vi.fn();
    serve(
      sse(
        [
          frame({ event: "error", code: "model_error", message: "x" }),
          frame({ event: "delta", text: "never read" }),
        ],
        cancel,
      ),
    );
    await expect(streamAiAction("/x", {})).rejects.toBeInstanceOf(AiError);
    expect(cancel).toHaveBeenCalled();
  });
});
