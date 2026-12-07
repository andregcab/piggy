# Improvements: monthly routine

Work list from the December 2026 live review, scoped to small and medium items. Every change is
test-first and has its own commit (see `git log`). Status: `[ ]` todo, `[x]` done.

## 1. Safe import
- [x] Decode HTML entities in descriptions at import (`&amp;` → `&`); clean existing rows
- [x] Parse dates explicitly as UTC calendar days; prefer Chase's Post Date explicitly
- [x] Overlap-safe dedupe: fingerprint = account, post date, description, amount, nth occurrence that day;
      backfill fingerprints for existing imported rows
- [x] Import result reports imported / skipped / possible duplicates of hand-entered rows
- [x] Import page: lasting result summary, import history, accurate help text

## 2. Month review (Transactions)
- [x] "To date" includes the whole last day
- [x] Search by description
- [x] Total for the filtered rows
- [x] Up to 250 rows per page
- [x] Month picker (previous / next month)
- [x] Change a category straight from the row (no edit mode)
- [x] Readable merchant names (raw bank text on hover)
- [x] Splits shown as "your share of total"

## 3. Dashboard you can trust
- [x] Trends start at the first month with data
- [x] Change vs last month per category
- [x] "Data through … · N uncategorized" line
- [x] Planned (entered) vs actual fixed bills labelled

## 4. Safety rails
- [x] "Delete all for this month" scoped to the selected account, shows the count, type to confirm
- [x] Deleting an account: shows the transaction count, type the name to confirm

## 5. Categories that stick
- [x] Keywords match whole words only (no more "fun" in FUND, "spa" in GLASSPANE)
- [x] A category's name counts as a keyword (as the Categories page already claims)
- [x] Merchant rules: "remember for this merchant" when changing a category, applied on import
- [x] "Apply to similar uncategorized transactions"
- [x] Rules list on the Categories page (view / delete)

## 6. Subscriptions
- [x] Detect recurring charges (merchant seen in recent months at a steady amount)
- [x] Dashboard card: monthly total, new this month, price changes

## 7. Polish
- [x] Accessible labels on icon-only buttons: checked, already labelled (browser audit found no unlabeled buttons); the new category picker has its own label
- [x] Phone: collapsible filters, "Per page" overflow, fixed-bills rows. The chart was fine: bars render once the animation finishes (verified by reading canvas pixels)
- [x] CSV export of the filtered transactions

## Not in this round
- Splits ledger with a partner (large)
- Netting refunds against their category (changes dashboard math; needs a decision)

## Follow-ups outside the repo
- [x] piggy-import skill: uses the same fingerprints (`fp1-`) and entity decoding as the app, verified byte-for-byte; matching decodes both sides, so it is safe before and after the deploy
