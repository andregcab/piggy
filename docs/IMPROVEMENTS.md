# Improvements: monthly routine

Work list from the December 2026 live review, scoped to small and medium items. Every change is
test-first; each line links to the commit(s) once done. Status: `[ ]` todo, `[x]` done.

## 1. Safe import
- [ ] Decode HTML entities in descriptions at import (`&amp;` → `&`); clean existing rows
- [ ] Parse dates explicitly as UTC calendar days; prefer Chase's Post Date explicitly
- [ ] Overlap-safe dedupe: fingerprint = account, post date, description, amount, nth occurrence that day;
      backfill fingerprints for existing imported rows
- [ ] Import result reports imported / skipped / possible duplicates of hand-entered rows
- [ ] Import page: lasting result summary, import history, accurate help text

## 2. Month review (Transactions)
- [ ] "To date" includes the whole last day
- [ ] Search by description
- [ ] Total for the filtered rows
- [ ] Up to 250 rows per page
- [ ] Month picker (previous / next month)
- [ ] Change a category straight from the row (no edit mode)
- [ ] Readable merchant names (raw bank text on hover)
- [ ] Splits shown as "your share of total"

## 3. Dashboard you can trust
- [ ] Trends start at the first month with data
- [ ] Change vs last month per category
- [ ] "Data through … · N uncategorized" line
- [ ] Planned (entered) vs actual fixed bills labelled

## 4. Safety rails
- [ ] "Delete all for this month" scoped to the selected account, shows the count, type to confirm
- [ ] Deleting an account: shows the transaction count, type the name to confirm

## 5. Categories that stick
- [ ] Keywords match whole words only (no more "fun" in FUND, "spa" in GLASSPANE)
- [ ] A category's name counts as a keyword (as the Categories page already claims)
- [ ] Merchant rules: "remember for this merchant" when changing a category, applied on import
- [ ] "Apply to similar uncategorized transactions"
- [ ] Rules list on the Categories page (view / delete)

## 6. Subscriptions
- [ ] Detect recurring charges (merchant seen in recent months at a steady amount)
- [ ] Dashboard card: monthly total, new this month, price changes

## 7. Polish
- [ ] Accessible labels on icon-only buttons
- [ ] Phone: collapsible filters, "Per page" overflow, chart labels, fixed-bills rows
- [ ] CSV export of the filtered transactions

## Not in this round
- Splits ledger with a partner (large)
- Netting refunds against their category (changes dashboard math; needs a decision)

## Follow-ups outside the repo
- [ ] piggy-import skill: use the same fingerprints and entity decoding as the app
