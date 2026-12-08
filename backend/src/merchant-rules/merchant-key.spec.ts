import { merchantKey } from './merchant-key';

describe('merchantKey', () => {
  it.each([
    ['SQ *NORTHSIDE COFFEE', 'northside coffee'],
    ['TST* ORBIT', 'orbit'],
    ['TST*ORBIT', 'orbit'],
    ['PAR*JUICE PLACE JP0001', 'juice place'],
    ['BEANERY STORE 10101', 'beanery store'],
    ['GROCERMART #120', 'grocermart'],
    ['CABCO   *ECONOMY 11-22', 'cabco *economy'],
    ['Deliverly - Noodle Bar - H', 'deliverly - noodle bar - h'],
  ])('%s → %s', (description, key) => {
    expect(merchantKey(description)).toBe(key);
  });

  it('gives the same key to the same merchant at different stores', () => {
    expect(merchantKey('BEANERY STORE 10101')).toBe(
      merchantKey('BEANERY STORE 22222'),
    );
  });

  it('never returns an empty key', () => {
    expect(merchantKey('SQ *')).toBe('sq *');
    expect(merchantKey('#1234')).toBe('#1234');
  });
});
