import { clientIp } from './client-ip';

describe('clientIp', () => {
  it('prefers Cloudflare, then nginx, then the socket address', () => {
    expect(
      clientIp({
        headers: { 'cf-connecting-ip': '1.1.1.1', 'x-real-ip': '2.2.2.2' },
        ip: '3.3.3.3',
      }),
    ).toBe('1.1.1.1');
    expect(
      clientIp({ headers: { 'x-real-ip': '2.2.2.2' }, ip: '3.3.3.3' }),
    ).toBe('2.2.2.2');
    expect(clientIp({ headers: {}, ip: '3.3.3.3' })).toBe('3.3.3.3');
    expect(clientIp({})).toBe('unknown');
  });

  it('takes the first entry of a list and ignores blanks', () => {
    expect(clientIp({ headers: { 'x-real-ip': ' 4.4.4.4, 5.5.5.5' } })).toBe(
      '4.4.4.4',
    );
    expect(
      clientIp({ headers: { 'cf-connecting-ip': '' }, ip: '6.6.6.6' }),
    ).toBe('6.6.6.6');
  });
});
