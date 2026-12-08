import {
  buildCategoryMatchInput,
  matchCategory,
  normalizeForMatch,
} from './category-matcher';

describe('normalizeForMatch', () => {
  it('lowercases and collapses & to and', () => {
    expect(normalizeForMatch('Food & Drink')).toBe('food and drink');
    expect(normalizeForMatch('Food and Drink')).toBe('food and drink');
  });

  it('collapses whitespace', () => {
    expect(normalizeForMatch('  Food   &   Drink  ')).toBe('food and drink');
  });

  it('returns empty for blank input', () => {
    expect(normalizeForMatch('')).toBe('');
    expect(normalizeForMatch('   ')).toBe('');
  });

  it('strips surrounding CSV-style quotes', () => {
    expect(normalizeForMatch('"Home"')).toBe('home');
    expect(normalizeForMatch("'Travel'")).toBe('travel');
  });
});

describe('buildCategoryMatchInput', () => {
  it('indexes names, uses the name as a keyword, and cleans up keywords', () => {
    const input = buildCategoryMatchInput([
      {
        id: 'a',
        name: 'Dining Out',
        keywords: [' Cafe', 'cafe', '', 'COFFEE'],
      },
      { id: 'b', name: 'Gym', keywords: null },
    ]);
    expect(input.categoryByName.get('dining out')).toBe('a');
    expect(input.categoriesWithKeywords).toEqual([
      { id: 'a', keywords: ['dining out', 'cafe', 'coffee'] },
      { id: 'b', keywords: ['gym'] },
    ]);
  });
});

describe('matchCategory', () => {
  const categoryByName = new Map([
    ['restaurants', 'cat-restaurants'],
    ['groceries', 'cat-groceries'],
    ['travel', 'cat-travel'],
  ]);
  const categoriesWithKeywords = [
    { id: 'cat-restaurants', keywords: ['restaurant', 'food and drink'] },
    { id: 'cat-groceries', keywords: ['grocery', 'food'] },
    { id: 'cat-travel', keywords: ['travel', 'uber'] },
  ];
  const input = { categoryByName, categoriesWithKeywords };

  it('matches Food & Drink via keyword (normalization)', () => {
    expect(matchCategory('Food & Drink', input)).toBe('cat-restaurants');
    expect(matchCategory('Food and Drink', input)).toBe('cat-restaurants');
  });

  it('matches exact category name', () => {
    expect(matchCategory('Restaurants', input)).toBe('cat-restaurants');
  });

  it('matches via keyword', () => {
    expect(matchCategory('Restaurant visit', input)).toBe('cat-restaurants');
  });

  it('prefers longest keyword match', () => {
    // "food and drink" (14) vs "food" in Groceries (4)
    expect(matchCategory('Food & Drink', input)).toBe('cat-restaurants');
  });

  it('matches merchant names in description', () => {
    const input2 = {
      categoryByName,
      categoriesWithKeywords: [
        {
          id: 'cat-restaurants',
          keywords: ['starbucks', 'coffee', 'food and drink'],
        },
        { id: 'cat-groceries', keywords: ['grocery', 'whole foods'] },
      ],
    };
    expect(matchCategory('STARBUCKS #12345', input2)).toBe('cat-restaurants');
  });

  it('returns null for unknown', () => {
    expect(matchCategory('Unknown Category', input)).toBeNull();
  });
});

describe('keyword matching is whole-word', () => {
  // Keywords from a real account that used to match inside other words.
  const ids = [
    'entertainment',
    'gas',
    'transfer',
    'personal',
    'rent',
    'dining',
    'travel',
    'shopping',
  ];
  const categoriesWithKeywords = [
    { id: 'entertainment', keywords: ['fun', 'movies'] },
    { id: 'gas', keywords: ['gas', 'fuel'] },
    { id: 'transfer', keywords: ['payment', 'ach', 'transfer'] },
    { id: 'personal', keywords: ['spa', 'gym'] },
    { id: 'rent', keywords: ['rent', 'home'] },
    { id: 'dining', keywords: ['cafe', '*eats', 'food and drink'] },
    { id: 'travel', keywords: ['uber', 'lyft'] },
    { id: 'shopping', keywords: ['amazon', 'cvs'] },
  ];
  const input = {
    categoryByName: new Map<string, string>(),
    categoriesWithKeywords,
  };
  const match = (text: string) => matchCategory(text, input);

  it.each([
    ['YOGASTUDIO', null],
    ['RIVER HIST. FUND', null],
    ['STUDIOAPP PAYMENTS', null],
    ['GLASSPANE* MONTHLY', null],
    ['COACH OUTLET', null],
    ['SPINACH MARKET', null],
    ['CURRENT FINANCIAL', null],
    ['HOMEGOODS', null],
  ])('%s matches nothing', (text, expected) => {
    expect(match(text)).toBe(expected);
  });

  it.each([
    ['Payment Thank You - Web', 'transfer'],
    ['SHELL GAS 123', 'gas'],
    ['CORNER CAFE', 'dining'],
    ['UBER   *EATS', 'dining'],
    ['UBER *TRIP', 'travel'],
    ['AMAZON MKTPL*X1Y2Z3W4', 'shopping'],
    ['CVS/PHARMACY #123', 'shopping'],
    ['Food & Drink', 'dining'],
    ['THE HOME DEPOT', 'rent'],
  ])('%s → %s', (text, expected) => {
    expect(match(text)).toBe(expected);
  });

  it('still prefers the longest matching keyword', () => {
    expect(ids).toContain('dining');
    expect(match('UBER *EATS')).toBe('dining');
  });
});

describe('category names count as keywords', () => {
  it('matches a category by its name as a whole word', () => {
    const input = buildCategoryMatchInput([
      { id: 'gym', name: 'Gym', keywords: [] },
      { id: 'rent', name: 'Rent', keywords: [] },
    ]);
    expect(matchCategory('BROOKLYN GYM', input)).toBe('gym');
    expect(matchCategory('RENT PAYMENT', input)).toBe('rent');
    expect(matchCategory('CURRENT', input)).toBeNull();
  });
});
