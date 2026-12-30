/**
 * Reads RSS and Atom. Feeds are untrusted input, so this never builds a DOM, never expands
 * custom entities and gives back plain text only. Anything it can't read is skipped.
 */
export interface RawItem {
  title: string;
  link: string;
  date: string;
  summary: string;
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' };

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (whole, ref: string) => {
    if (ref[0] !== '#') return NAMED[ref.toLowerCase()] ?? whole;
    const code = ref[1]?.toLowerCase() === 'x' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
    return code > 31 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : ' ';
  });
}

/** Text of a tag's contents: CDATA unwrapped, entities decoded twice (feeds double-encode), markup removed. */
export function plainText(s: string): string {
  const unwrapped = s.replaceAll('<![CDATA[', '').replaceAll(']]>', '');
  const strip = (t: string) => t.replace(/<[^<>]*>/g, ' ');
  return strip(decode(strip(decode(unwrapped))))
    // Control and text-direction characters can disguise what a title says.
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function between(block: string, tag: string): string {
  const open = new RegExp(`<${tag}(?:\\s[^<>]*)?>`, 'i').exec(block);
  if (!open) return '';
  const start = open.index + open[0].length;
  const end = block.indexOf(`</${tag}>`, start);
  return end < 0 ? '' : block.slice(start, end);
}

function atomLink(block: string): string {
  let fallback = '';
  for (const [tag] of block.matchAll(/<link\s[^<>]*>/gi)) {
    const href = /\shref\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1] ?? '';
    const rel = /\srel\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1] ?? 'alternate';
    if (rel === 'alternate') return decode(href);
    fallback ||= href;
  }
  return decode(fallback);
}

export function parseFeed(xml: string): RawItem[] {
  const items: RawItem[] = [];
  const tag = /<item[\s>]/i.test(xml) ? 'item' : 'entry';
  const opener = new RegExp(`<${tag}(?:\\s[^<>]*)?>`, 'gi');
  for (let m = opener.exec(xml); m; m = opener.exec(xml)) {
    const start = m.index + m[0].length;
    const end = xml.indexOf(`</${tag}>`, start);
    if (end < 0) break;
    const block = xml.slice(start, end);
    opener.lastIndex = end;
    items.push({
      title: plainText(between(block, 'title')),
      link: plainText(between(block, 'link')) || atomLink(block),
      date: plainText(between(block, 'pubDate') || between(block, 'published') || between(block, 'updated') || between(block, 'dc:date')),
      summary: plainText(between(block, 'description') || between(block, 'summary')).slice(0, 600),
    });
  }
  return items;
}
