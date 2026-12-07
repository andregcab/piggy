/** Account - full shape from API */
export type Account = {
  id: string;
  name: string;
  type?: string;
  institution?: string | null;
  isDefault?: boolean;
  createdAt?: string;
};

/** Category - minimal shape (id, name) used in dropdowns and transactions */
export type CategoryMinimal = {
  id: string;
  name: string;
};

/** Category - full shape from API for category management */
export type Category = CategoryMinimal & {
  isDefault?: boolean;
  isActive?: boolean;
  isFixed?: boolean;
  keywords?: string[];
  userId?: string | null;
};

/** Category budget from API */
export type CategoryBudget = {
  categoryId: string;
  categoryName: string;
  amount: number;
};

/** Transaction row from API */
export type TransactionRow = {
  id: string;
  date: string;
  description: string;
  amount: string;
  myShare: string | null;
  type: string;
  category: CategoryMinimal | null;
  notes: string | null;
  isExcluded: boolean;
};

/** Monthly summary from analytics API */
export type MonthlySummary = {
  year: number;
  month: number;
  totalSpend: number;
  totalRevenue: number;
  savings: number;
  /** Non-omitted rows this month with no category or Uncategorized. */
  uncategorizedCount: number;
  /** Date (YYYY-MM-DD) of the most recent transaction, or null without any. */
  dataThrough: string | null;
  byCategory: {
    id: string;
    name: string;
    total: number;
    /** Same category's spending last month. */
    previousTotal: number;
    budget: number;
    isFixed: boolean;
  }[];
};

/** Single point in trends (one month) from analytics trends API */
export type TrendsPoint = {
  year: number;
  month: number;
  savings: number;
};

/** Trends API response: array of points, oldest first */
export type TrendsResponse = TrendsPoint[];

/** Additional income item from revenue API */
export type AdditionalIncomeItem = {
  id: string;
  amount: number;
  description: string | null;
};

/** Expected fixed expense item */
export type ExpectedFixedItem = {
  id: string;
  categoryId: string;
  categoryName: string;
  amount: number;
};

/** Paginated transactions response */
export type TransactionsResponse = {
  items: TransactionRow[];
  total: number;
  page: number;
  limit: number;
  /** Total of the filtered rows (my share for splits, omitted rows left out), e.g. "-1234.56". */
  sum: string;
};

/** Import result from CSV import */
export type ImportRowSummary = {
  id: string;
  date: string;
  description: string;
  amount: string;
};

export type ImportResult = {
  jobId: string;
  imported: number;
  skipped: number;
  errors: number;
  /** New rows that may be the same purchase as a row typed in by hand. */
  possibleDuplicates: { imported: ImportRowSummary; existing: ImportRowSummary }[];
};

export type ImportJob = {
  id: string;
  filename: string;
  status: string;
  createdAt: string;
  summary: {
    imported?: number;
    skipped?: number;
    total?: number;
    possibleDuplicates?: number;
  } | null;
  account: { id: string; name: string };
};

/** A recurring charge from GET /analytics/subscriptions. */
export type SubscriptionItem = {
  name: string;
  categoryName: string | null;
  thisMonth: number;
  previousMonth: number;
  lastCharged: string;
  isNew: boolean;
  priceChanged: boolean;
};

export type SubscriptionsResponse = {
  items: SubscriptionItem[];
  totalThisMonth: number;
};
