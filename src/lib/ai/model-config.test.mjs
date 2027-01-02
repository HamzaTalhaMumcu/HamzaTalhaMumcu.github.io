import assert from "node:assert/strict";
import test from "node:test";
import { getGeminiModelCandidates } from "./model-config.ts";

test("keeps a configured Gemini model and provides the supported model as fallback", () => {
  assert.deepEqual(
    getGeminiModelCandidates("gemini-2.5-flash-lite"),
    ["gemini-2.5-flash-lite", "gemini-3.5-flash-lite"],
  );
});

test("uses one current model when configuration is blank or already current", () => {
  assert.deepEqual(getGeminiModelCandidates("  "), ["gemini-3.5-flash-lite"]);
  assert.deepEqual(
    getGeminiModelCandidates("gemini-3.5-flash-lite"),
    ["gemini-3.5-flash-lite"],
  );
});
