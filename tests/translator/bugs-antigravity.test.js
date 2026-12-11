// Regression tests for Antigravity-specific translation bugs.
import { describe, it, expect } from "vitest";
import "./registerAll.js";
import { translateRequest, translateResponse, initState } from "../../open-sse/translator/index.js";
import { FORMATS } from "../../open-sse/translator/formats.js";

describe("Antigravity bugs", () => {
  it("preserves system prompt in Antigravity format", () => {
    const out = translateRequest(FORMATS.OPENAI, FORMATS.OPENAI, "gemini-3-pro", {
      messages: [
        { role: "system", content: "You are helpful" },
        { role: "user", content: "hi" },
      ],
    }, true, null, "antigravity");
    expect(JSON.stringify(out)).toContain("You are helpful");
  });

  it("handles empty content gracefully", () => {
    const out = translateRequest(FORMATS.OPENAI, FORMATS.OPENAI, "gemini-3-pro", {
      messages: [{ role: "user", content: "" }],
    }, true, null, "antigravity");
    expect(out).toBeTruthy();
  });
});
