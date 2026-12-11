// Bug: Codex CLI Responses API format translation issues.
import { describe, it, expect } from "vitest";
import "./registerAll.js";
import { translateRequest, translateResponse, initState } from "../../open-sse/translator/index.js";
import { FORMATS } from "../../open-sse/translator/formats.js";

describe("Codex CLI Responses bugs", () => {
  it("translates OpenAI Responses input to chat messages", () => {
    const out = translateRequest(FORMATS.OPENAI_RESPONSES, FORMATS.OPENAI, "gpt-5", {
      input: [{ role: "user", content: "hello" }],
    }, true, null, "codex");
    expect(out.messages).toBeTruthy();
    expect(out.messages[0].content).toContain("hello");
  });

  it("handles reasoning effort in responses format", () => {
    const out = translateRequest(FORMATS.OPENAI_RESPONSES, FORMATS.OPENAI, "gpt-5", {
      input: [{ role: "user", content: "think" }],
      reasoning: { effort: "high" },
    }, true, null, "codex");
    expect(out).toBeTruthy();
  });
});
