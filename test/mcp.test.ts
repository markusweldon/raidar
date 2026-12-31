import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attacks, csv, files, flaws, replays, software } from '../api/_records.js';
import { DELETE, GET, OPTIONS, POST } from '../api/mcp.js';
import { loadAll } from '../pipeline/validate.ts';

type Json = Record<string, any>;
const ADDRESS = 'https://raidar.dev/mcp', NEW = '2026-07-28';
const REPORTS = { items: [
  { title: 'AI agents hit Jenkins\u0007 again', url: 'https://example.org/a', source: 'Example', published: '2026-12-30T10:00:00.000Z' },
  { title: 'Jenkins trap', url: 'javascript:alert(1)', source: 'Example', published: '2026-12-30T11:00:00.000Z' },
] };
globalThis.fetch = async () => Response.json(REPORTS);

const post = (body: unknown, headers: Record<string, string> = {}) => POST(new Request(ADDRESS, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers }));
const read = async (res: Response) => await res.json() as Json;
/** A tool call from an older client. */
async function ask(name: string, args: Json = {}) {
  const { result } = await read(await post({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }));
  return { error: result.isError, text: result.content[0].text, get data() { return JSON.parse(result.content[0].text) as Json; } };
}
/** A request from a client that uses the current protocol. */
const modern = (method: string, params: Json = {}, headers: Record<string, string> = {}, version = NEW) => post(
  { jsonrpc: '2.0', id: 7, method, params: { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': version, 'io.modelcontextprotocol/clientCapabilities': {} } } },
  { 'MCP-Protocol-Version': version, 'Mcp-Method': method, ...(params.name && { 'Mcp-Name': params.name }), ...headers },
);

test('the open data has every reviewed record, and every reference in it resolves', () => {
  const [c, p, r] = loadAll(), all = JSON.parse(files['raidar.json']!);
  assert.deepEqual([all.attacks.length, all.software.length, all.replays.length], [c.length, p.length, r.length]);
  assert.deepEqual(new Set(replays.map((x) => x.id)), new Set(r.map((x) => x.id)));
  const has = (list: Json[], ids: string[]) => ids.every((id) => list.some((x) => x.id === id));
  for (const a of attacks) assert.ok(a.sources.length && has(software, a.software) && has(flaws, a.flaws) && has(replays, a.replays), a.id);
  for (const s of software) assert.ok(has(attacks, s.attacks) && has(flaws, s.flaws), s.id);
  for (const f of flaws) assert.ok(has(attacks, f.attacks) && has(software, [f.software]), f.id);
});

test('a step the report gives no exact time for is not given one', () => {
  const steps = replays.flatMap((r) => r.steps);
  assert.ok(steps.some((s) => s.label));
  for (const s of steps) assert.equal(s.at === null, Boolean(s.label), s.title);
});

test('the spreadsheet has a row for each attack and never runs a formula', () => {
  assert.equal(files['attacks.csv']!.match(/\r\n/g)?.length, attacks.length + 1);
  assert.equal(csv([{ a: '=1+1', b: 'say "hi"' }], ['a', 'b']), '"a","b"\r\n"\'=1+1","say ""hi"""\r\n');
});

test('older clients can connect', async () => {
  for (const version of ['2025-11-25', '2025-06-18', '2025-03-26']) {
    const { result } = await read(await post({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: version, capabilities: {}, clientInfo: { name: 't', version: '1' } } }));
    assert.equal(result.protocolVersion, version);
    const list = await post({ jsonrpc: '2.0', id: 'a', method: 'tools/list' }, { 'MCP-Protocol-Version': version });
    assert.equal((await read(list)).result.tools.length, 5);
  }
  const hello = await post({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.deepEqual([hello.status, await hello.text()], [202, '']);
  assert.deepEqual((await read(await post({ jsonrpc: '2.0', id: 1, method: 'ping' }))).result, {});
  // A 404 would tell them that their session ended.
  const missing = await post({ jsonrpc: '2.0', id: 1, method: 'resources/list' });
  assert.deepEqual([missing.status, (await read(missing)).error.code], [200, -32601]);
});

test('only the oldest version may send several messages at once', async () => {
  const both = [{ jsonrpc: '2.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/initialized' }];
  assert.equal((await (await post(both)).json() as Json[]).length, 1);
  assert.equal((await post(both, { 'MCP-Protocol-Version': '2025-11-25' })).status, 400);
  assert.equal((await post(Array(21).fill(both[0]))).status, 400);
});

test('current clients get what their protocol version asks for', async () => {
  const { result } = await read(await modern('server/discover'));
  assert.ok(result.supportedVersions.includes(NEW) && result.capabilities.tools && result.ttlMs && result.cacheScope);
  const list = (await read(await modern('tools/list'))).result;
  assert.deepEqual([list.resultType, list.cacheScope, list.tools.length], ['complete', 'public', 5]);
  assert.equal((await read(await modern('tools/call', { name: 'search_attacks', arguments: {} }))).result.isError, false);
  for (const [res, status, code] of [
    [await modern('ping'), 404, -32601],
    [await modern('tools/list', {}, { 'Mcp-Method': 'tools/call' }), 400, -32020],
    [await modern('tools/call', { name: 'get_attack' }, { 'Mcp-Name': 'other' }), 400, -32020],
    [await modern('tools/list', {}, {}, '1900-01-01'), 400, -32022],
    [await post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { 'MCP-Protocol-Version': NEW }), 400, -32602],
  ] as const) assert.deepEqual([res.status, (await read(res)).error.code], [status, code]);
});

test('bad requests are refused without a crash', async () => {
  for (const body of ['{', '[]', 'null', '5', '{}', '{"jsonrpc":"2.0","id":{},"method":"ping"}', `"${'x'.repeat(60_000)}"`]) {
    const res = await post(body);
    assert.ok([400, 413].includes(res.status), body.slice(0, 40));
    assert.ok((await read(res)).error.code < 0);
  }
  for (const params of ['x', [], 5]) assert.equal((await read(await post({ jsonrpc: '2.0', id: 1, method: 'tools/call', params }))).error.code, -32602);
  for (const name of ['toString', undefined]) assert.equal((await read(await post({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name } }))).error.code, -32602);
});

test('wrong arguments get an answer the assistant can act on', async () => {
  for (const [tool, args] of [['check_software', {}], ['check_software', { names: [] }], ['check_software', { names: [5] }], ['search_attacks', { limit: 0 }], ['search_attacks', { nope: 1 }], ['get_attack', { id: 'nope' }], ['look_up_flaw', { cve: 'log4shell' }], ['latest_reports', { limit: 1.5 }]] as const) {
    assert.equal((await ask(tool, args)).error, true, `${tool} ${JSON.stringify(args)}`);
  }
});

test('software is found by the names people use, and nothing found is never called safe', async () => {
  const { data } = await ask('check_software', { names: ['Exchange', 'Microsoft Exchange Server 2019', 'jenkins', 'Made-up App', '!'] });
  const names = data.results.map((r: Json) => r.software.map((s: Json) => s.name));
  assert.deepEqual(names, [['Microsoft Exchange'], ['Microsoft Exchange'], ['Jenkins'], [], []]);
  assert.match(data.results[3].note, /doesn’t mean it’s safe/);
  assert.ok(data.results[2].software[0].attacks[0].sources[0].url.startsWith('https://'));
  for (const s of software) assert.ok((await ask('check_software', { names: [s.name] })).data.results[0].software.some((x: Json) => x.name === s.name), s.name);
});

test('new reports are marked as not reviewed and cleaned', async () => {
  const { newReports } = (await ask('check_software', { names: ['Jenkins'] })).data;
  assert.match(newReports.warning, /Nobody has reviewed/);
  assert.deepEqual(newReports.reports.map((r: Json) => r.title), ['AI agents hit Jenkins  again']);
  assert.equal((await ask('latest_reports')).data.reports.length, 1);
});

test('search, one attack and one flaw', async () => {
  assert.equal((await ask('search_attacks', { limit: 50 })).data.attacks.length, attacks.length);
  assert.ok((await ask('search_attacks', { query: 'papercut' })).data.attacks.some((a: Json) => a.id === 'papercut-mass-break-in'));
  assert.equal((await ask('search_attacks', { query: 'zzzz' })).data.total, 0);
  const one = (await ask('get_attack', { id: 'us-government-servers' })).data;
  assert.ok(one.claims.length && one.replays[0].steps.length && one.unknown);
  const flaw = (await ask('look_up_flaw', { cve: 'cve-2026-142748' })).data;
  assert.ok(flaw.found && flaw.cverdict.explanation && flaw.attacks.length);
  assert.equal((await ask('look_up_flaw', { cve: 'CVE-2099-0001' })).data.found, false);
});

test('a browser is sent to the page about it, and other reads are refused', () => {
  assert.equal(GET(new Request(ADDRESS, { headers: { Accept: 'text/html,*/*' } })).headers.get('location'), '/data#assistants');
  assert.equal(GET(new Request(ADDRESS, { headers: { Accept: 'text/event-stream' } })).status, 405);
  assert.equal(DELETE().status, 405);
  assert.equal(OPTIONS().status, 204);
});
