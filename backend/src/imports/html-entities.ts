const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#39': "'",
  '#039': "'",
};

/**
 * Bank exports (Chase in particular) HTML-encode some characters in descriptions, e.g.
 * "A&amp;B HARDWARE". Decode the entities they use, in a single pass. The migration
 * 20261207000000_decode_description_entities applies the same rules to existing rows.
 */
export function decodeHtmlEntities(text: string): string {
  return text.replace(
    /&(amp|lt|gt|quot|apos|#0?39);/gi,
    (match, name: string) => ENTITIES[name.toLowerCase()] ?? match,
  );
}
