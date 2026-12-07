import { describe, expect, it } from 'vitest';
import { displayMerchant } from './merchant-name';

describe('displayMerchant', () => {
  it.each([
    ['SQ *% ESPRESSO 12 PARK', '% Espresso 12 Park'],
    ['TST*BO KA BO', 'BO KA BO'],
    ['TST* ORBIT', 'Orbit'],
    ['PAR*JUICE PLACE JP0001', 'Juice Place'],
    ['BEANERY STORE 10101', 'Beanery Store'],
    ['GROCERMART #120', 'Grocermart'],
    ['CABCO   *ECONOMY 11-22', 'Cabco *Economy'],
    ['SP MAPLE GOODS', 'Maple Goods'],
    // Three-letter words stay as written: indistinguishable from acronyms like ABC or NYC.
    ['THE HARBOR BAY @ABC 705', 'The Harbor BAY @ABC'],
    ['A&B HARDWARE STORE', 'A&B Hardware Store'],
    ['TRANSIT*CITY PAYGO', 'TRANSIT*CITY Paygo'],
    ['GOOGLE *NoteApp by Acme', 'Google *NoteApp by Acme'],
  ])('%s → %s', (raw, shown) => {
    expect(displayMerchant(raw)).toBe(shown);
  });

  it('leaves mixed-case and code-like names alone', () => {
    expect(displayMerchant('Deliverly - Noodle Bar - H')).toBe('Deliverly - Noodle Bar - H');
    expect(displayMerchant('HotelMarigold')).toBe('HotelMarigold');
    expect(displayMerchant('Rentco QX7ABC12')).toBe('Rentco QX7ABC12');
  });

  it('never returns an empty name', () => {
    expect(displayMerchant('SQ *')).toBe('SQ *');
    expect(displayMerchant('#1234')).toBe('#1234');
  });
});
