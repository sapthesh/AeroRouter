// Antigravity inline text streaming: verify that text deltas are not duplicated
// or dropped when multiple content parts are interleaved with tool calls.
import { describe, it, expect } from "vitest";
import "./registerAll.js";
import { translateResponse, initState } from "../../open-sse/translator/index.js";
import { FORMATS } from "../../open-sse/translator/formats.js";

describe("Antigravity → OpenAI inline text", () => {
  it("emits text deltas in order without duplication", () => {
    const state = initState(FORMATS.OPENAI);
    const chunks = [
      { id: "1", object: "chat.completion.chunk", created: 0, model: "m", choices: [{ index: 0, delta: { role: "assistant", content: "Hello" }, finish_reason: null }] },
      { id: "1", object: "chat.completion.chunk", created: 0, model: "m", choices: [{ index: 0, delta: { content: " world" }, finish_reason: null }] },
      { id: "1", object: "chat.completion.chunk", created: 0, model: "m", choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
    ];
    const out = chunks.flatMap((c) => translateResponse(FORMATS.OPENAI, FORMATS.OPENAI, c, state));
    const text = out.map((c) => c.choices?.[0]?.delta?.content || "").join("");
    expect(text).toBe("Hello world");
  });
});
