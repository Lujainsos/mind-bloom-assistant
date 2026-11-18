import { describe, expect, it } from "vitest";
import { CHAT_RESPONSE_TOKENS } from "../../supabase/functions/gemini-chat/chat-response-policy.ts";

describe("chat response token budgets", () => {
  it("gives light replies enough room to finish a complete thought", () => {
    expect(CHAT_RESPONSE_TOKENS.light).toBe(512);
  });

  it("provides room for a complete standard reply", () => {
    expect(CHAT_RESPONSE_TOKENS.standard).toBe(768);
  });

  it("provides room for a complete deep reply", () => {
    expect(CHAT_RESPONSE_TOKENS.deep).toBe(1200);
  });
});