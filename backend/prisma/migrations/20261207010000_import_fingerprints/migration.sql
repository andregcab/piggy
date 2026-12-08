-- Overlap-safe import dedupe. Each imported row's externalId becomes a fingerprint of
-- (account, post date, description, amount, nth identical row of that day), the value
-- fingerprint() in src/imports/bank-csv.parser.ts computes for new imports, so a later export
-- that overlaps these rows is recognized. Rows typed in by hand (externalId NULL) are untouched.
-- Identical rows are numbered by creation order; which one gets which number doesn't matter.
WITH numbered AS (
  SELECT
    id,
    "accountId",
    to_char(date, 'YYYY-MM-DD') AS day,
    description,
    amount,
    row_number() OVER (
      PARTITION BY "accountId", date::date, description, amount
      ORDER BY "createdAt", id
    ) - 1 AS occurrence
  FROM "Transaction"
  WHERE "externalId" IS NOT NULL
)
UPDATE "Transaction" t
SET "externalId" = 'fp1-' || encode(
  sha256(convert_to(
    n."accountId" || '|' || n.day || '|' || n.description || '|' || n.amount::text || '|' || n.occurrence,
    'UTF8'
  )),
  'hex'
)
FROM numbered n
WHERE t.id = n.id;
