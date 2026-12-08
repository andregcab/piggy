import { decodeHtmlEntities } from './html-entities';

describe('decodeHtmlEntities', () => {
  it('decodes the entities bank exports use, case-insensitively', () => {
    expect(decodeHtmlEntities('A&amp;B &AMP; CO')).toBe('A&B & CO');
    expect(
      decodeHtmlEntities('&quot;A&quot; &lt;b&gt; O&#39;N O&#039;N &apos;'),
    ).toBe("\"A\" <b> O'N O'N '");
  });

  it('decodes in a single pass, like the cleanup migration', () => {
    expect(decodeHtmlEntities('&amp;lt;')).toBe('&lt;');
  });

  it('leaves other text and unknown entities alone', () => {
    expect(decodeHtmlEntities('TRANSIT*CITY PAYGO')).toBe('TRANSIT*CITY PAYGO');
    expect(decodeHtmlEntities('A &eacute; B & C')).toBe('A &eacute; B & C');
  });
});
