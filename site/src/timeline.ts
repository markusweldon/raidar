/** What the Relive view shows at any moment. No drawing here, so it can be tested. */
import type { Json } from './cards.ts';

export type State = 'seen' | 'tried' | 'finding' | 'decoy' | 'open' | 'full';
export interface Event { group: number; state: State; count: number; skip: number; from: number; to: number; lost: boolean; unsent?: boolean; via?: number }
interface Part { step: number; start: number; hold: number; run: number; at: number; next: number }

const ms = (iso: string) => Date.parse(iso);
const words = (s: string) => s.split(/\s+/).length;

/** Each step is held long enough to read, then the clock runs on to the next one. */
export function schedule(r: Json): { parts: Part[]; total: number } {
  let start = 0;
  const parts = r.steps.map((s: Json, i: number): Part => {
    const next = r.steps[i + 1], part = { step: i, start, hold: 2.2 + words(`${s.title} ${s.text}`) * 0.24, run: next ? r.relive.runs[i] : 0, at: ms(s.at), next: ms(next?.at ?? s.at) };
    start += part.hold + part.run;
    return part;
  });
  return { parts, total: start };
}

/** Seconds into the show, to the step on screen and the time on the attack's clock. */
export function at(parts: Part[], seconds: number): { step: number; time: number; running: boolean } {
  const p = parts.findLast((x) => seconds >= x.start) ?? parts[0]!;
  const k = p.run ? Math.min(1, Math.max(0, (seconds - p.start - p.hold) / p.run)) : 0;
  return { step: p.step, time: p.at + (p.next - p.at) * k, running: k > 0 && k < 1 };
}

export function events(r: Json): Event[] {
  return r.relive.groups.flatMap((g: Json, group: number) => g.events.map((e: Json): Event => ({
    group, state: e.state, count: e.count, skip: e.skip ?? 0, from: ms(e.from), to: ms(e.to ?? e.from), lost: e.state === 'open', unsent: e.unsent, via: e.via,
  })));
}

/** How many of an event's machines have changed by `time`. The first changes at `from`, the last at `to`. */
export function done(e: Event, time: number): number {
  if (time < e.from) return 0;
  return time >= e.to ? e.count : Math.min(e.count, 1 + Math.floor(((time - e.from) / (e.to - e.from)) * (e.count - 1)));
}

/** When the machine with this rank changes. */
export const turns = (e: Event, rank: number) => (e.count > 1 ? e.from + ((e.to - e.from) * rank) / (e.count - 1) : e.from);

/** When the visitor's own machine falls. Its rank counts across all of its group's events. */
export function falls(list: Event[], { group, rank }: { group: number; rank: number }): number {
  const e = list.find((x) => x.group === group && x.lost && rank >= x.skip && rank < x.skip + x.count)!;
  return turns(e, rank - e.skip);
}

/** Who a line in the attack log is about. Only the last two are good news. */
export const WHO = { order: 'ORDER', agent: 'AGENT', action: 'ACTION', result: 'RESULT', stopped: 'STOPPED', defender: 'DEFENDER', refused: 'REFUSED' };

/** Whether the AI is refusing: its last word since `from` was a no, and it hasn't gone back to work. */
export const refusing = (log: Json[], from: number): boolean => log.findLast((l) => ms(l.at) >= from && ['refused', 'agent', 'action'].includes(l.who))?.who === 'refused';

export const lost = (list: Event[], time: number) => list.filter((e) => e.lost).reduce((n, e) => n + done(e, time), 0);

export function span(milliseconds: number): string {
  const mins = Math.max(0, Math.round(milliseconds / 6e4)), days = Math.floor(mins / 1440), hours = Math.floor(mins / 60);
  const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (days >= 2) return say(days, 'day');
  return hours ? `${say(hours, 'hour')}${mins % 60 ? ` ${say(mins % 60, 'minute')}` : ''}` : say(mins, 'minute');
}
