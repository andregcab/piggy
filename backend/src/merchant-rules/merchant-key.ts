/** Card-processor prefixes that come before the merchant's name ("SQ *", "TST*", "PAR*"…). */
const PREFIX = /^(sq ?\*|tst\* ?|par\*|py ?\*|sp |dd |sunday\*)\s*/;
/** Trailing store numbers ("#327", "10358", "sk0941") or dates ("11-22"). */
const TRAILING = /\s+(#?[a-z]{0,3}\d{3,}|#\d+|\d{1,2}-\d{1,2})$/;

/**
 * The merchant part of a bank description, stable across store numbers, processor prefixes and
 * spacing: "BEANERY STORE 10101" and "BEANERY STORE 22222" → "beanery store",
 * "TST* ORBIT" and "TST*ORBIT" → "orbit". Merchant rules are keyed by it.
 */
export function merchantKey(description: string): string {
  const raw = description.toLowerCase().replace(/\s+/g, ' ').trim();
  let key = raw.replace(PREFIX, '');
  let previous: string;
  do {
    previous = key;
    key = key.replace(TRAILING, '');
  } while (key !== previous);
  return key.trim() || raw;
}
