-- Bank exports HTML-encode some characters in descriptions ("A&amp;B HARDWARE"); the importer now
-- decodes them (src/imports/html-entities.ts). Clean existing rows with the same rules.
-- &amp; is replaced last so the result matches a single decoding pass.
UPDATE "Transaction"
SET description = regexp_replace(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            regexp_replace(description, '&lt;', '<', 'gi'),
          '&gt;', '>', 'gi'),
        '&quot;', '"', 'gi'),
      '&(apos|#0?39);', '''', 'gi'),
    '&amp;', '&', 'gi')
WHERE description ~* '&(amp|lt|gt|quot|apos|#0?39);';
