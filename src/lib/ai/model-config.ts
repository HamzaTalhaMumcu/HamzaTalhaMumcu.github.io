export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function getGeminiModelCandidates(configuredModel?: string | null): string[] {
  const configured = configuredModel?.trim() || DEFAULT_GEMINI_MODEL;
  return Array.from(new Set([configured, DEFAULT_GEMINI_MODEL]));
}
