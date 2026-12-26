// Тесты Telegram-бота, вход в Mini App и PWA-файлов. Telegram подменён и записывает все вызовы.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const db = new DatabaseSync(':memory:');
class Stmt {
  constructor(s) { this.sql = s; this.args = []; }
  bind(...a) { const s = new Stmt(this.sql); s.args = a.map((x) => (x === undefined ? null : typeof x === 'boolean' ? (x ? 1 : 0) : x)); return s; }
  _exec() { const st = db.prepare(this.sql); if (st.columns().length) { const r = st.all(...this.args).map((x) => ({ ...x })); return { results: r, meta: { changes: r.length } }; } const r = st.run(...this.args); return { results: [], meta: { changes: Number(r.changes) } }; }
  async first() { return this._exec().results[0] ?? null; } async all() { return this._exec(); } async run() { return this._exec(); }
}
const DB = { prepare: (s) => new Stmt(s), async batch(a) { db.exec('BEGIN'); try { const o = a.map((s) => s._exec()); db.exec('COMMIT'); return o; } catch (e) { db.exec('ROLLBACK'); throw e; } } };


// Урезание часов, прошедшие дни, публикация изменений в группу, аватарки, ставка
const calls = [];
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (u.includes('/file/bot')) return new Response(new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } });
  const method = u.split('/').pop();
  const body = init.body instanceof FormData ? Object.fromEntries(init.body.entries()) : JSON.parse(init.body || '{}');
  calls.push({ method, ...body });
  if (method === 'getUserProfilePhotos') return new Response(JSON.stringify({ ok: true, result: { photos: body.user_id === 555 ? [[{ file_id: 's', width: 160 }, { file_id: 'b', width: 640 }]] : [] } }));
  if (method === 'getFile') return new Response(JSON.stringify({ ok: true, result: { file_path: 'photos/a.jpg' } }));
  return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }));
};
const worker = (await import('../worker.js')).default;
const env = { DB, TELEGRAM_BOT_TOKEN: '123456789:AAtestTokenForBotTests_abcdefghijklmn' };
const BASE = 'https://grafik.example.workers.dev';
async function req(path, { body, token } = {}) {
  const h = {}; if (token) h.authorization = 'Bearer ' + token;
  const init = { headers: h, method: body !== undefined ? 'POST' : 'GET' };
  if (body !== undefined) { h['content-type'] = 'application/json'; init.body = JSON.stringify(body); }
  const res = await worker.fetch(new Request(BASE + path, init), env);
  const ct = res.headers.get('content-type') || '';
  const j = ct.includes('json') ? await res.json() : await res.arrayBuffer();
  return { status: res.status, j, headers: res.headers };
}
const api = (p, b, t) => req('/api/' + p, { body: b, token: t });
let passed = 0;
async function t(name, fn) { try { await fn(); passed++; console.log('  ✓', name); } catch (e) { console.log('  ✗', name, '\n    ', e.stack.split('\n').slice(0, 2).join(' ')); process.exitCode = 1; } }
const tz = 'Asia/Yekaterinburg';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const add = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const Y = add(today, -1), Y2 = add(today, -2), D1 = add(today, 1);

const boss = (await api('setup', { name: 'Сайфулла', login: 'boss', password: 'boss123' })).j.token;
const mk = async (name, login, perms) => { await api('admin/users/create', { name, login, password: 'pass1', perms }, boss); return (await api('login', { login, password: 'pass1' })).j.token; };
const alima = await mk('Алима', 'alima', ['book', 'cancel']);
const olia = await mk('Олиана', 'olia', ['book', 'cancel']);
const senior = await mk('Старшая', 'senior', ['book', 'cancel', 'cut', 'past']);
const uid = (l) => db.prepare('SELECT id FROM users WHERE login = ?').get(l).id;
const sid = (date, slot) => db.prepare('SELECT id FROM shifts WHERE date = ? AND slot_type_id = ?').get(date, slot).id;
const groupMsgs = () => calls.filter((c) => c.method === 'sendMessage' && String(c.chat_id) === '-5096610552');

await t('право «урезать часы» и «прошедшие дни» есть в списке прав', async () => {
  const r = await api('me', undefined, boss); assert.ok(r.j.perms_catalog.cut); assert.ok(r.j.perms_catalog.past);
});
await t('без права «прошедшие дни» сотрудник не ставит себе вчерашнюю смену', async () => {
  const r = await api('book', { date: Y, slot_type_id: 1 }, alima); assert.equal(r.status, 400);
});
await t('с правом — ставит смену задним числом, и это публикуется в группе', async () => {
  const before = groupMsgs().length;
  assert.equal((await api('book', { date: Y2, slot_type_id: 1 }, senior)).status, 200);
  const m = groupMsgs().slice(before);
  assert.equal(m.length, 1); assert.match(m[0].text, /задним числом/); assert.match(m[0].text, /Старшая/);
});
await t('руководитель ставит вчерашнюю 12-часовую смену Алиме (владелец/руководитель — все права)', async () => {
  for (const s of [1, 2]) assert.equal((await api('admin/assign', { date: Y, slot_type_id: s, user_id: uid('alima') }, boss)).status, 200);
  assert.ok(groupMsgs().some((m) => /Назначена смена/.test(m.text) && /Алима/.test(m.text) && /задним числом/.test(m.text)));
});
await t('урезать может только тот, кому дали право', async () => {
  const r = await api('shifts/cut', { shift_ids: [sid(Y, 1), sid(Y, 2)], hours: 3, reason: 'опоздала' }, olia); assert.equal(r.status, 403);
});
await t('без причины урезать нельзя', async () => {
  const r = await api('shifts/cut', { shift_ids: [sid(Y, 1), sid(Y, 2)], hours: 3, reason: '' }, senior); assert.equal(r.status, 400); assert.match(r.j.error, /причин/);
});
await t('12 ч − 3 ч за опоздание = 9 ч; снимается с начала дня', async () => {
  calls.length = 0;
  const r = await api('shifts/cut', { shift_ids: [sid(Y, 1), sid(Y, 2)], hours: '3', reason: 'Опоздала на 3 часа' }, senior);
  assert.equal(r.status, 200, JSON.stringify(r.j)); assert.equal(r.j.hours, 9);
  const rows = db.prepare('SELECT slot_type_id, cut_hours, cut_reason FROM shifts WHERE date = ? ORDER BY slot_type_id').all(Y);
  assert.equal(rows[0].cut_hours, 3); assert.equal(rows[1].cut_hours, null); assert.equal(rows[0].cut_reason, 'Опоздала на 3 часа');
  const g = groupMsgs(); assert.equal(g.length, 1); assert.match(g[0].text, /12 ч → <b>9 ч<\/b>/); assert.match(g[0].text, /Опоздала на 3 часа/);
});
await t('часы в статистике уменьшились: план 9, урезано 3', async () => {
  const s = (await api(`stats?from=${Y}&to=${Y}`, undefined, alima)).j;
  assert.equal(s.total.planned_hours, 9); assert.equal(s.total.cut_hours, 3); assert.equal(s.rate, 208);
});
await t('Алима видит причину, коллега — нет, руководитель — да', async () => {
  const ym = Y.slice(0, 7);
  const see = async (tok) => (await api('month?ym=' + ym, undefined, tok)).j.shifts.find((x) => x.date === Y && x.slot_type_id === 1);
  assert.equal((await see(alima)).cut_reason, 'Опоздала на 3 часа');
  assert.equal((await see(olia)).cut_reason, null); assert.equal((await see(olia)).cut_hours, 3);
  assert.equal((await see(boss)).cut_by_name, 'Старшая');
});
await t('урезать больше, чем смена, нельзя; будущую смену — нельзя', async () => {
  assert.equal((await api('shifts/cut', { shift_ids: [sid(Y, 1)], hours: 7, reason: 'x y' }, senior)).status, 400);
  await api('book', { date: D1, slot_type_id: 1 }, olia);
  assert.equal((await api('shifts/cut', { shift_ids: [sid(D1, 1)], hours: 1, reason: 'опоздала' }, senior)).status, 400);
});
await t('большое урезание переходит на вторую половину: 12 − 8 = 4', async () => {
  const r = await api('shifts/cut', { shift_ids: [sid(Y, 2), sid(Y, 1)], hours: 8, reason: 'Ушла через 4 часа' }, boss);
  assert.equal(r.j.hours, 4);
  const rows = db.prepare('SELECT cut_hours FROM shifts WHERE date = ? ORDER BY slot_type_id').all(Y);
  assert.deepEqual(rows.map((x) => x.cut_hours), [6, 2]);
});
await t('отмена урезания возвращает 12 ч', async () => {
  const r = await api('shifts/cut', { shift_ids: [sid(Y, 1), sid(Y, 2)], hours: 0 }, boss); assert.equal(r.j.hours, 12);
  assert.equal((await api(`stats?from=${Y}&to=${Y}`, undefined, alima)).j.total.planned_hours, 12);
  assert.ok(groupMsgs().some((m) => /Урезание отменено/.test(m.text)));
});
await t('публикация в отдельную группу и выключение публикации', async () => {
  assert.equal((await api('admin/settings', { tg_chat_log_vata: '-1001234567890' }, boss)).status, 200);
  calls.length = 0;
  await api('admin/remove', { shift_id: sid(D1, 1) }, boss);
  assert.ok(calls.some((c) => c.method === 'sendMessage' && c.chat_id === '-1001234567890' && /смену сняли/i.test(c.text)));
  await api('admin/settings', { pub_changes: false }, boss);
  calls.length = 0;
  await api('admin/assign', { date: D1, slot_type_id: 1, user_id: uid('olia') }, boss);
  assert.ok(!calls.some((c) => c.chat_id === '-1001234567890'));
  assert.equal((await api('admin/settings', { tg_chat_log_vata: 'abc' }, boss)).status, 400);
});
await t('ставка за час: 208 ₽ по умолчанию, меняется в настройках', async () => {
  assert.equal((await api('state', undefined, alima)).j.rate, 208);
  assert.equal((await api('admin/settings', { rate: '250' }, boss)).status, 200);
  assert.equal((await api('state', undefined, alima)).j.rate, 250);
  assert.equal((await api('admin/settings', { rate: 0 }, boss)).status, 400);
  await api('admin/settings', { rate: 208 }, boss);
});
await t('state: часовой пояс и сегодняшние смены для приветствия', async () => {
  const s = (await api('state', undefined, alima)).j; assert.equal(s.tz, 'Asia/Yekaterinburg'); assert.ok(Array.isArray(s.my_today));
});
await t('аватарка Telegram: подписанная ссылка, фото отдаётся; неверная подпись — 404', async () => {
  db.prepare('UPDATE users SET tg_id = 555 WHERE login = ?').run('alima');
  db.prepare('UPDATE users SET tg_id = 556 WHERE login = ?').run('olia');
  const m = (await api('month?ym=' + today.slice(0, 7), undefined, olia)).j;
  const sig = m.ava[uid('alima')]; assert.match(sig, /^[0-9a-f]{20}$/); assert.ok(!m.users.some((u) => 'tg_id' in u));
  const ok = await req(`/ava/${uid('alima')}/${sig}`); assert.equal(ok.status, 200); assert.equal(ok.headers.get('content-type'), 'image/jpeg');
  assert.equal(calls.filter((c) => c.method === 'getFile').pop().file_id, 's');
  assert.equal((await req(`/ava/${uid('alima')}/${'0'.repeat(20)}`)).status, 404);
  const noPhoto = await req(`/ava/${uid('olia')}/${m.ava[uid('olia')]}`); assert.equal(noPhoto.status, 404);
  assert.ok(!(uid('boss') in m.ava));
});
await t('важные уведомления «для главных» видит только тот, кто управляет сменами', async () => {
  assert.ok((await api('push/info', undefined, boss)).j.types.admin);
  assert.ok(!(await api('push/info', undefined, alima)).j.types.admin);
});
await t('сотрудник с правом «прошедшие дни» может убрать свою прошедшую смену', async () => {
  assert.equal((await api('cancel', { shift_id: sid(Y2, 1) }, senior)).status, 200);
});
await t('без права — прошедшую смену не убрать', async () => {
  await api('admin/assign', { date: Y2, slot_type_id: 2, user_id: uid('olia') }, boss);
  assert.equal((await api('cancel', { shift_id: sid(Y2, 2) }, olia)).status, 400);
});
console.log(`\nПройдено: ${passed} — ${process.exitCode ? 'ЕСТЬ ОШИБКИ' : 'всё ок'}`);
