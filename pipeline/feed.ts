import { isCandidate } from './match.ts';
import { parseFeed } from './parse.ts';

export interface Source {
  name: string;
  url: string;
  /** Hosts this source may link to. Anything else is dropped. */
  hosts: string[];
}
export interface FeedItem {
  title: string;
  url: string;
  source: string;
  published: string;
  status: 'unreviewed';
}
export interface Feed {
  version: 1;
  checkedAt: string;
  sources: { name: string; ok: boolean; error?: string }[];
  items: FeedItem[];
}

export const KEEP_DAYS = 45;
export const MAX_ITEMS = 60;
const DAY = 86_400_000;

/** A link we are willing to show: https, on one of the source's own hosts, without tracking tags. */
export function safeLink(link: string, hosts: string[]): string | null {
  if (!URL.canParse(link)) return null;
  const url = new URL(link);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !hosts.includes(url.hostname)) return null;
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) if (key.startsWith('utm_')) url.searchParams.delete(key);
  return url.href;
}

export function readSource(source: Source, xml: string, now: Date): FeedItem[] {
  const items: FeedItem[] = [];
  for (const raw of parseFeed(xml)) {
    const url = safeLink(raw.link, source.hosts);
    const time = Date.parse(raw.date);
    if (!url || !raw.title || Number.isNaN(time)) continue;
    if (time > now.getTime() + DAY || time < now.getTime() - KEEP_DAYS * DAY) continue;
    if (!isCandidate(raw.title, raw.summary)) continue;
    const title = raw.title.length > 160 ? `${raw.title.slice(0, 157).trimEnd()}…` : raw.title;
    items.push({ title, url, source: source.name, published: new Date(time).toISOString(), status: 'unreviewed' });
  }
  return items;
}

/** Joins this run with the last one, so a source that is down for an hour doesn't empty its links. */
export function merge(fresh: FeedItem[], previous: FeedItem[], sources: Source[], now: Date): FeedItem[] {
  const byName = new Map(sources.map((s) => [s.name, s]));
  const oldest = now.getTime() - KEEP_DAYS * DAY;
  const seen = new Map<string, FeedItem>();
  for (const item of [...fresh, ...previous]) {
    const source = byName.get(item.source);
    // Earlier links are checked again: the published file is input like any other.
    if (!source || safeLink(item.url, source.hosts) !== item.url || Date.parse(item.published) < oldest) continue;
    if (!seen.has(item.url)) seen.set(item.url, item);
  }
  return [...seen.values()]
    .sort((a, b) => b.published.localeCompare(a.published) || a.url.localeCompare(b.url))
    .slice(0, MAX_ITEMS);
}
