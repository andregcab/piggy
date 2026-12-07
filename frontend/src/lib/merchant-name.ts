/** Card-processor prefixes that come before the merchant's name in bank descriptions. */
const PREFIX = /^(SQ ?\*|TST\* ?|PAR\*|PY ?\*|SP |DD )\s*/i;
/** Trailing store numbers ("#327", "10358", "SK0941") or dates ("11-22"). */
const TRAILING = /\s+(#?[A-Z]{0,3}\d{3,}|#\d+|\d{1,2}-\d{1,2})$/i;
const SMALL_WORDS = new Set(['THE', 'AND', 'OF', 'FOR', 'AT']);

function titleCase(word: string): string {
  return word.charAt(0) + word.slice(1).toLowerCase();
}

/**
 * A readable version of a bank description for display: processor prefixes and store numbers
 * removed, all-caps words of four or more letters (optionally after a "*", and a few small words)
 * title-cased. Short
 * all-caps words (ABC, NYC, A&B) and anything with digits or symbols stay as they are. The raw
 * description is still what's stored, matched and searched.
 */
export function displayMerchant(description: string): string {
  let name = description.replace(/\s+/g, ' ').trim().replace(PREFIX, '');
  let previous;
  do {
    previous = name;
    name = name.replace(TRAILING, '');
  } while (name !== previous);
  name = name
    .split(' ')
    .map((w) => {
      if (SMALL_WORDS.has(w)) return titleCase(w);
      const m = /^(\*?)([A-Z]{4,})$/.exec(w);
      return m ? m[1] + titleCase(m[2]) : w;
    })
    .join(' ')
    .trim();
  return name || description;
}
