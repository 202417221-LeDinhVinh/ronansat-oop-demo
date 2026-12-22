/**
 * Resolves a stored answer string (option text, letter A-D, or "choice_n")
 * to a 0-based index within `choices`. Returns -1 when no match is found.
 */
export function resolveChoiceIndex(
  storedAnswer: string | undefined | null,
  choices: readonly string[] | undefined | null
): number {
  if (!storedAnswer || !choices || choices.length === 0) {
    return -1;
  }

  const trimmed = storedAnswer.trim();
  if (!trimmed) {
    return -1;
  }

  // 1. Exact / case-insensitive option text match
  const normalized = trimmed.toLowerCase();
  const textIndex = choices.findIndex((c) => c.trim().toLowerCase() === normalized);
  if (textIndex !== -1) {
    return textIndex;
  }

  // 2. "choice_0", "choice_1", ... format
  const codeMatch = trimmed.match(/^choice_(\d+)$/i);
  if (codeMatch) {
    const idx = Number(codeMatch[1]);
    if (idx >= 0 && idx < choices.length) {
      return idx;
    }
  }

  // 3. Single option letter "A".."Z"
  if (/^[a-z]$/i.test(trimmed)) {
    const idx = trimmed.toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && idx < choices.length) {
      return idx;
    }
  }

  return -1;
}
