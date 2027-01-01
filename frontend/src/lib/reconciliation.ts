export type CardEntry = {
  id: string;
  day: string;
  description: string;
  cents: number;
  myCents: number | null;
  type: string;
  category: string | null;
  categoryId?: string | null;
  omitted: boolean;
};

export function reconciliationRow(row: CardEntry) {
  const payment =
    /^(payment|card payment|credit card payment)$/i.test(row.type.trim()) ||
    (row.cents > 0 &&
      /^(?:automatic |autopay |online )?payment(?:\s*[-–,]?\s*thank you| received| to chase|$)/i.test(
        row.description.trim(),
      ));
  const excluded = row.omitted || payment;
  const fromShared = row.omitted && !payment;
  const share = row.myCents === null ? null : Math.abs(row.myCents);
  // Report spending as positive and shared refunds as negative. Always use the recorded
  // share, including a custom split or the odd cent left over from a half split.
  const total = -row.cents;
  const invalid = !excluded && share !== null && share > Math.abs(total);
  const mine = share === null ? total : Math.sign(total) * share;
  const shared = share !== null && !excluded && !invalid;
  const unclassifiedCredit =
    total < 0 &&
    !excluded &&
    !shared &&
    !/^(refund|return)$/i.test(row.type.trim()) &&
    !/\brefund\b/i.test(row.description);
  return {
    ...row,
    total,
    mine,
    other: total - mine,
    payment,
    fromShared,
    excluded,
    invalid,
    shared,
    unclassifiedCredit,
  };
}

export function reconcile(entries: CardEntry[]) {
  const rows = entries.map(reconciliationRow);
  const shared = rows.filter((row) => row.shared);
  const omitted = rows.filter((row) => row.fromShared);
  const fromShared = omitted.reduce((sum, row) => sum + row.total, 0);
  const total = shared.reduce((sum, row) => sum + row.total, 0);
  const mine = shared.reduce((sum, row) => sum + row.mine, 0);
  return {
    rows,
    omitted,
    fromShared,
    shared,
    total,
    mine,
    other: total - mine,
    invalid: rows.filter((r) => r.invalid && !r.excluded).length,
  };
}

export function settlement(other: number, owedCents: number) {
  const net = other - owedCents;
  return {
    net,
    label: net > 0 ? 'She owes me' : net < 0 ? 'I owe her' : 'Even',
  };
}

// Fixed bills already on this card are included in my card costs. Only add
// expected amounts for categories with no posted personal charge.
export function savingsEstimate(
  report: ReturnType<typeof reconcile>,
  income: number,
  bills: { id: string; budget: number }[],
  owedCents: number,
) {
  const charged = new Set<string>();
  let cardCosts = 0;
  for (const row of report.rows) {
    if (row.excluded || row.invalid || row.unclassifiedCredit) continue;
    if (row.total > 0 && row.categoryId) charged.add(row.categoryId);
    cardCosts += row.mine;
  }
  const fixed = bills.reduce(
    (sum, b) => sum + (charged.has(b.id) ? 0 : Math.round(b.budget * 100)),
    0,
  );
  return {
    cardCosts,
    fixed,
    remaining: income - cardCosts - fixed - owedCents,
  };
}

export function reconciliationText(
  period: string,
  report: ReturnType<typeof reconcile>,
  owedCents: number,
) {
  const money = (cents: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(cents / 100);
  const { net } = settlement(report.other, owedCents);
  return [
    'Card splits · ' + period,
    ...report.shared.map(
      (row) => row.day + ' · ' + row.description + ' · ' + money(row.total),
    ),
    '',
    'Split purchases ' + money(report.total),
    'My share ' + money(report.mine),
    'Your share ' + money(report.other),
    'My share of your purchases ' + money(owedCents),
    net > 0
      ? 'You owe me ' + money(net)
      : net < 0
        ? 'I owe you ' + money(-net)
        : 'We’re even',
  ].join('\n');
}
