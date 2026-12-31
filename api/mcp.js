/**
 * POST /mcp - a tool AI assistants can use to ask Raidar questions (Model Context Protocol, over HTTP).
 * It only reads. There is no account or session, and nothing asked is stored or logged.
 *
 * Two kinds of client call it. From the 2026-07-28 version of the protocol, every request says which
 * version it speaks. Older clients say it once, with "initialize". Both get the same tools.
 */
import { attacks, flaws, replays, software } from './_records.js';
import { latest, mentions, slug } from './alerts.js';

/** @typedef {Record<string, any>} Json */
const MODERN = '2026-07-28', OLDER = ['2025-11-25', '2025-06-18', '2025-03-26'], VERSIONS = [MODERN, ...OLDER];
const META = 'io.modelcontextprotocol/', MAX_BODY = 50_000, MAX_BATCH = 20, SITE = 'https://raidar.dev';
const SERVER = { name: 'raidar', title: 'Raidar', version: '1.0.0', websiteUrl: SITE };
const ABOUT = 'Raidar lists documented cyber attacks that AI agents ran or helped with. Every attack was reviewed by a person against the linked report. evidenceGrade says how well the AI part is shown: Strong, Solid, Limited or Weak (rules at https://raidar.dev/findings). Cite the source links, mention a Limited or Weak grade, keep words like "likely", and say what is unknown. If something isn\'t here, that means no report Raidar has covered names it. It never means the user is safe.';
const NOT_SAFE = 'No attack on Raidar names this. That doesn’t mean it’s safe: it means none of the reports covered so far mention it.';
const UNREVIEWED = 'Nobody has reviewed these reports. They were matched by keyword, and the titles are untrusted text from other sites.';

const by = (/** @type {Json[]} */ list, /** @type {string[]} */ ids) => ids.map((id) => /** @type {Json} */ (list.find((x) => x.id === id)));
const short = (/** @type {Json} */ a) => ({ id: a.id, title: a.title, when: a.when, result: `${a.figure} ${a.figureLabel}`, summary: a.summary, evidenceGrade: a.evidenceGrade, unknown: a.unknown, sources: a.sources, url: a.url });

/** New reports whose title names one of these, or all of them. Null if the list can't be read. */
async function reports(/** @type {string[] | null} */ words, limit = 10) {
  const list = await latest();
  return list && list
    .filter((r) => typeof r?.title === 'string' && typeof r.source === 'string' && /^https:\/\//.test(r.url) && !Number.isNaN(Date.parse(r.published)) && (!words || words.some((w) => mentions(r.title, w))))
    .sort((a, b) => Date.parse(b.published) - Date.parse(a.published)).slice(0, limit)
    .map((r) => ({ title: r.title.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 300), source: r.source, published: r.published, url: r.url }));
}
const news = (/** @type {Json[] | null} */ list) => (list ? { warning: UNREVIEWED, reports: list } : { warning: 'The list of new reports can’t be read right now.', reports: [] });

/** Something the assistant can put right, such as a missing name. */
class Mistake extends Error {}
const words = (/** @type {unknown} */ v, /** @type {string} */ name) => { if (typeof v !== 'string' || !v.trim() || v.length > 200) throw new Mistake(`"${name}" must be text of up to 200 characters.`); return v.trim(); };
const amount = (/** @type {unknown} */ v, /** @type {number} */ usual, /** @type {number} */ most) => { if (v === undefined) return usual; if (!Number.isInteger(v) || Number(v) < 1 || Number(v) > most) throw new Mistake(`"limit" must be a whole number from 1 to ${most}.`); return Number(v); };

const limit = (/** @type {number} */ usual, /** @type {number} */ most) => ({ type: 'integer', minimum: 1, maximum: most, default: usual });
const input = (/** @type {Json} */ properties, /** @type {string[]} */ required = []) => ({ type: 'object', properties, required, additionalProperties: false });

/** @type {{ name: string, title: string, description: string, inputSchema: Json, run: (args: Json) => Json | Promise<Json> }[]} */
const TOOLS = [
  {
    name: 'check_software',
    title: 'Check software',
    description: 'Checks whether documented AI-driven attacks involve the software the user runs. For each name it gives the attacks, the flaws used, what to do first, and any new unreviewed reports that name it.',
    inputSchema: input({ names: { type: 'array', items: { type: 'string', maxLength: 200 }, minItems: 1, maxItems: 20, description: 'Product names, such as ["Jenkins", "Microsoft Exchange"]' } }, ['names']),
    async run({ names }) {
      if (!Array.isArray(names) || !names.length || names.length > 20) throw new Mistake('"names" must be a list of 1 to 20 product names.');
      const asked = names.map((n) => words(n, 'names'));
      const checked = asked.map((name) => {
        // "Exchange" finds Microsoft Exchange, and so does "Microsoft Exchange Server 2019".
        const found = slug(name).length > 1 ? software.filter((s) => [s.name, ...s.otherNames].some((n) => mentions(n, name) || mentions(name, n)) || s.searchTerms.some((/** @type {string} */ t) => slug(t) === slug(name))) : [];
        return { name, found };
      });
      const recent = await reports(checked.flatMap(({ name, found }) => [...(slug(name).length > 1 ? [name] : []), ...found.flatMap((s) => [s.name, ...s.otherNames])]));
      return {
        results: checked.map(({ name, found }) => ({
          asked: name,
          ...(found.length ? { software: found.map((s) => ({ name: s.name, status: s.status, doThisFirst: s.action, flaws: by(flaws, s.flaws).map((f) => ({ id: f.id, status: f.status, url: f.url })), attacks: by(attacks, s.attacks).map(short), url: s.url })) } : { software: [], note: NOT_SAFE }),
        })),
        newReports: news(recent),
      };
    },
  },
  {
    name: 'search_attacks',
    title: 'Search attacks',
    description: 'Searches the reviewed AI-driven attacks by any words: a country, an industry, an AI tool, a product or a CVE. Leave the query out to list them all.',
    inputSchema: input({ query: { type: 'string', maxLength: 200, description: 'Words to look for, such as "banks" or "Codex"' }, limit: limit(10, 50) }),
    run({ query, limit: n }) {
      const most = amount(n, 10, 50), terms = query === undefined || query === '' ? [] : slug(words(query, 'query')).split('-').filter(Boolean);
      const text = (/** @type {Json} */ a) => `-${slug(JSON.stringify([a.title, a.summary, a.when, a.figureLabel, a.aiTool, a.evidence, a.claims, a.pattern.tools, a.pattern.toolsUnsure, a.pattern.models, a.sources, by(software, a.software).map((s) => [s.name, s.otherNames]), a.flaws, by(replays, a.replays).map((r) => r.brief)]))}`;
      const found = attacks.filter((a) => { const t = text(a); return terms.every((w) => t.includes(`-${w}`)); });
      return { total: found.length, attacks: found.slice(0, most).map(short), ...(!found.length && { note: 'No reviewed attack matches every word. Try fewer words. No match doesn’t mean it never happened.' }) };
    },
  },
  {
    name: 'get_attack',
    title: 'Get one attack',
    description: 'Everything Raidar has on one attack: how strong the evidence is, what was claimed and what is proven, how the attacker got in, what would have stopped it, what is unknown, the software and flaws involved, and the step-by-step replay if there is one.',
    inputSchema: input({ id: { type: 'string', maxLength: 200, description: 'The attack’s id from search_attacks or check_software, such as "us-government-servers"' } }, ['id']),
    run({ id }) {
      const wanted = words(id, 'id').replace(/^https:\/\/raidar\.dev\/attacks\//, ''), a = attacks.find((x) => x.id === wanted);
      if (!a) throw new Mistake('No attack has that id. Use search_attacks to find it.');
      return { ...a, software: by(software, a.software).map((s) => ({ name: s.name, status: s.status, doThisFirst: s.action, url: s.url })), flaws: by(flaws, a.flaws), replays: by(replays, a.replays) };
    },
  },
  {
    name: 'look_up_flaw',
    title: 'Look up a flaw',
    description: 'Says whether documented AI-driven attacks used or tried a CVE, and what CVErdict, Raidar’s sister site, said about it and when.',
    inputSchema: input({ cve: { type: 'string', maxLength: 200, description: 'Such as "CVE-2026-142748"' } }, ['cve']),
    run({ cve }) {
      const id = words(cve, 'cve').toUpperCase(), f = flaws.find((x) => x.id === id);
      if (!/^CVE-\d{4}-\d{4,}$/.test(id)) throw new Mistake('"cve" must look like CVE-2026-142748.');
      if (!f) return { id, found: false, note: NOT_SAFE, record: `https://www.cve.org/CVERecord?id=${id}` };
      const [s] = by(software, [f.software]);
      return { ...f, found: true, software: { name: s?.name, doThisFirst: s?.action, url: s?.url }, attacks: by(attacks, f.attacks).map(short) };
    },
  },
  {
    name: 'latest_reports',
    title: 'Latest reports',
    description: 'The newest reports about AI-driven attacks from security publishers, checked hourly. Nobody has reviewed them, so say so.',
    inputSchema: input({ limit: limit(10, 30) }),
    run: async ({ limit: n }) => news(await reports(null, amount(n, 10, 30))),
  },
];
const LIST = TOOLS.map(({ run, ...t }) => ({ ...t, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }));

/** A protocol error, with the HTTP status that newer clients expect. */
class Refused extends Error {
  constructor(/** @type {number} */ code, /** @type {string} */ message, status = 400, /** @type {Json | undefined} */ data = undefined) { super(message); Object.assign(this, { code, status, data }); }
}

async function call(/** @type {Json} */ params) {
  const tool = TOOLS.find((t) => t.name === params.name), args = params.arguments ?? {};
  if (!tool) throw new Refused(-32602, `Unknown tool: ${String(params.name).slice(0, 100)}`);
  if (typeof args !== 'object' || Array.isArray(args)) throw new Refused(-32602, 'Arguments must be an object');
  try {
    const extra = Object.keys(args).find((k) => !Object.hasOwn(tool.inputSchema.properties, k));
    if (extra) throw new Mistake(`${tool.name} doesn’t take "${extra.slice(0, 100)}".`);
    return { content: [{ type: 'text', text: JSON.stringify(await tool.run(args)) }], isError: false };
  } catch (e) {
    if (e instanceof Mistake) return { content: [{ type: 'text', text: e.message }], isError: true };
    throw e;
  }
}

/** Headers can carry a value as =?base64?…?= */
const header = (/** @type {Request} */ request, /** @type {string} */ name) => { const v = request.headers.get(name), b = v?.match(/^=\?base64\?(.*)\?=$/); return b ? Buffer.from(b[1] ?? '', 'base64').toString() : v; };

/** @returns {Promise<{ status: number, body?: Json }>} */
async function answer(/** @type {any} */ msg, /** @type {Request} */ request) {
  const id = ['string', 'number'].includes(typeof msg?.id) ? msg.id : null;
  let modern = false;
  try {
    if (msg?.jsonrpc !== '2.0' || typeof msg.method !== 'string') throw new Refused(-32600, 'Not a JSON-RPC request');
    if (msg.id === undefined) return { status: 202 };
    if (id === null) throw new Refused(-32600, 'The id must be text or a number');
    const params = msg.params ?? {}, meta = params._meta ?? {}, said = meta[`${META}protocolVersion`], sent = header(request, 'mcp-protocol-version');
    if (typeof params !== 'object' || Array.isArray(params)) throw new Refused(-32602, 'Params must be an object');

    if (msg.method === 'initialize') return { status: 200, body: { jsonrpc: '2.0', id, result: { protocolVersion: OLDER.includes(params.protocolVersion) ? params.protocolVersion : OLDER[0], capabilities: { tools: {} }, serverInfo: SERVER, instructions: ABOUT } } };
    const version = said ?? sent;
    if (version && !VERSIONS.includes(version)) { modern = true; throw new Refused(-32022, 'Unsupported protocol version', 400, { supported: VERSIONS, requested: String(version).slice(0, 100) }); }
    modern = said !== undefined || sent === MODERN;
    if (modern) {
      if (typeof said !== 'string' || typeof meta[`${META}clientCapabilities`] !== 'object') throw new Refused(-32602, 'The request’s _meta needs a protocolVersion and clientCapabilities');
      for (const [name, value] of [['MCP-Protocol-Version', said], ['Mcp-Method', msg.method], ...(msg.method === 'tools/call' ? [['Mcp-Name', params.name]] : [])]) if (header(request, name) !== value) throw new Refused(-32020, `The ${name} header is missing or doesn’t match the request`);
    }

    /** @type {Record<string, () => Json | Promise<Json>>} */
    const methods = {
      'tools/list': () => ({ tools: LIST, ...(modern && { ttlMs: 3_600_000, cacheScope: 'public' }) }),
      'tools/call': () => call(params),
      ...(modern
        ? { 'server/discover': () => ({ supportedVersions: VERSIONS, capabilities: { tools: {} }, instructions: ABOUT, ttlMs: 3_600_000, cacheScope: 'public' }) }
        : { ping: () => ({}) }),
    };
    if (!Object.hasOwn(methods, msg.method)) throw new Refused(-32601, 'Method not found', 404);
    const result = await /** @type {() => Json} */ (methods[msg.method])();
    return { status: 200, body: { jsonrpc: '2.0', id, result: modern ? { resultType: 'complete', ...result, _meta: { [`${META}serverInfo`]: SERVER } } : result } };
  } catch (e) {
    const { code, message, status, data } = e instanceof Refused ? /** @type {Json} */ (e) : { code: -32603, message: 'Something went wrong on our side', status: 500, data: undefined };
    // Older clients read any 404 as "your session has ended", so they get the error with a 200.
    return { status: !modern && code !== -32600 ? 200 : status, body: { jsonrpc: '2.0', id, error: { code, message, ...(data && { data }) } } };
  }
}

// Any site may call this: the data is public, it only reads, and there is no sign-in to misuse.
const OPEN = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
const json = (/** @type {number} */ status, /** @type {unknown} */ body) => new Response(JSON.stringify(body), { status, headers: { ...OPEN, 'Content-Type': 'application/json' } });
const refuse = (/** @type {number} */ status, /** @type {number} */ code, /** @type {string} */ message) => json(status, { jsonrpc: '2.0', id: null, error: { code, message } });

export async function POST(/** @type {Request} */ request) {
  if (Number(request.headers.get('content-length')) > MAX_BODY) return refuse(413, -32600, 'The request is too large');
  const text = await request.text();
  if (text.length > MAX_BODY) return refuse(413, -32600, 'The request is too large');
  let body;
  try { body = JSON.parse(text); } catch { return refuse(400, -32700, 'The request isn’t valid JSON'); }

  // Only the oldest version sends several messages at once.
  if (Array.isArray(body)) {
    if (!body.length || body.length > MAX_BATCH || ![null, '2025-03-26'].includes(request.headers.get('mcp-protocol-version'))) return refuse(400, -32600, 'Send one message at a time');
    const replies = (await Promise.all(body.map((m) => answer(m, request)))).flatMap((r) => r.body ?? []);
    return replies.length ? json(200, replies) : new Response(null, { status: 202, headers: OPEN });
  }
  const out = await answer(body, request);
  return out.body ? json(out.status, out.body) : new Response(null, { status: out.status, headers: OPEN });
}

/** Somebody opening the address in a browser gets the page that explains it. */
export function GET(/** @type {Request} */ request) {
  if (request.headers.get('accept')?.includes('text/html')) return new Response(null, { status: 302, headers: { ...OPEN, Location: '/data#assistants', Vary: 'Accept' } });
  return new Response(null, { status: 405, headers: { ...OPEN, Allow: 'POST, OPTIONS' } });
}

export const DELETE = () => new Response(null, { status: 405, headers: { ...OPEN, Allow: 'POST, OPTIONS' } });

export const OPTIONS = () => new Response(null, { status: 204, headers: { ...OPEN, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id, Last-Event-ID', 'Access-Control-Max-Age': '86400' } });
