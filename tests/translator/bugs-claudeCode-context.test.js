// Bug: Claude Code sends context that gets polluted/lost on OpenAI intermediate.
import { describe, it, expect } from "vitest";
import "./registerAll.js";
import { translateRequest } from "../../open-sse/translator/index.js";
import { FORMATS } from "../../open-sse/translator/formats.js";

describe("Claude Code context bugs", () => {
  it("system prompt survives Claude → OpenAI → Claude round-trip", () => {
    const body = {
      system: "You are a coding assistant.",
      messages: [{ role: "user", content: "hello" }],
    };
    const out = translateRequest(FORMATS.CLAUDE, FORMATS.CLAUDE, "claude-sonnet-4.5", body, true, null, "claude");
    expect(JSON.stringify(out)).toContain("You are a coding assistant.");
  });
});
