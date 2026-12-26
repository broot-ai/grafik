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


// Машинки: свободный выбор часов, до 2 человек одновременно, отделы
const calls = [];
globalThis.fetch = async (url, init = {}) => {
  const method = String(url).split('/').pop();
  const body = JSON.parse(init.body || '{}'); calls.push({ method, ...body });
  return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }));
};
const worker = (await import('../worker.js')).default;
const env = { DB, TELEGRAM_BOT_TOKEN: '123456789:AAtestTokenForBotTests_abcdefghijklmn' };
const BASE = 'https://grafik.example.workers.dev';
async function api(path, body, token) {
  const h = {}; if (token) h.authorization = 'Bearer ' + token;
  const init = { headers: h, method: body !== undefined ? 'POST' : 'GET' };
  if (body !== undefined) { h['content-type'] = 'application/json'; init.body = JSON.stringify(body); }
  const res = await worker.fetch(new Request(BASE + '/api/' + path, init), env);
  return { status: res.status, j: await res.json() };
}
let passed = 0;
async function t(name, fn) { try { await fn(); passed++; console.log('  ✓', name); } catch (e) { console.log('  ✗', name, '\n    ', e.stack.split('\n').slice(0, 2).join(' ')); process.exitCode = 1; } }
const tz = 'Asia/Yekaterinburg';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const add = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const D1 = add(today, 1), D2 = add(today, 2), D3 = add(today, 3), Y = add(today, -1);

const boss = (await api('setup', { name: 'Сайфулла', login: 'boss', password: 'boss123' })).j.token;
const mk = async (name, login, dept, perms = ['book', 'cancel']) => {
  const r = await api('admin/users/create', { name, login, password: 'pass1', perms, dept }, boss); assert.equal(r.status, 200, JSON.stringify(r.j));
  return (await api('login', { login, password: 'pass1' })).j.token;
};
const vika = await mk('Вика', 'vika', 'vata');
const lena = await mk('Лена', 'lena', 'machines');
const masha = await mk('Маша', 'masha', 'machines');
const dasha = await mk('Даша', 'dasha', 'machines');
const both = await mk('Оля', 'olya', 'both');
const uid = (l) => db.prepare('SELECT id FROM users WHERE login = ?').get(l).id;
const mb = (tok, date, start, end) => api('mbook', { date, start, end }, tok);

await t('у каждого свой отдел; руководитель видит оба', async () => {
  assert.deepEqual((await api('state', undefined, lena)).j.user.depts, ['machines']);
  assert.deepEqual((await api('state', undefined, vika)).j.user.depts, ['vata']);
  assert.deepEqual((await api('state', undefined, both)).j.user.depts, ['vata', 'machines']);
  assert.deepEqual((await api('state', undefined, boss)).j.user.depts, ['vata', 'machines']);
  assert.deepEqual((await api('state', undefined, lena)).j.m, { open: '10:00', close: '22:00', cap: 2 });
});
await t('Вата не видит график Машинок, Машинки не берут смены Ваты', async () => {
  assert.equal((await api('mmonth?ym=' + today.slice(0, 7), undefined, vika)).status, 403);
  assert.equal((await api('book', { date: D1, slot_type_id: 1 }, lena)).status, 403);
  assert.equal((await mb(vika, D1, '10:00', '12:00')).status, 403);
});
await t('Лена 10–14 (4 ч), Маша 12–18 (6 ч) — вдвоём в 12–14 можно', async () => {
  const a = await mb(lena, D1, '10:00', '14:00'); assert.equal(a.status, 200, JSON.stringify(a.j)); assert.equal(a.j.hours, 4);
  const b = await mb(masha, D1, '12:00', '18:00'); assert.equal(b.status, 200, JSON.stringify(b.j));
});
await t('третьему в 13:00 места нет — понятная ошибка', async () => {
  const r = await mb(dasha, D1, '11:00', '15:00'); assert.equal(r.status, 409); assert.match(r.j.error, /В 12:00 уже работают Лена и Маша/);
});
await t('Даша 14–22: в 14–18 с Машей вдвоём — можно', async () => {
  assert.equal((await mb(dasha, D1, '14:00', '22:00')).status, 200);
});
await t('Оля 15–16 — уже двое (Маша и Даша), нельзя; 18–20 — можно', async () => {
  const r = await mb(both, D1, '15:00', '16:00'); assert.equal(r.status, 409); assert.match(r.j.error, /Маша и Даша/);
  assert.equal((await mb(both, D1, '18:00', '20:00')).status, 200);
});
await t('сам с собой не пересечься; вне 10–22 и не целые часы — нельзя', async () => {
  const r = await mb(lena, D1, '13:00', '15:00'); assert.equal(r.status, 409); assert.match(r.j.error, /уже есть смена 10:00–14:00/);
  assert.equal((await mb(lena, D2, '09:00', '12:00')).status, 400);
  assert.equal((await mb(lena, D2, '12:00', '23:00')).status, 400);
  assert.equal((await mb(lena, D2, '10:30', '12:00')).status, 400);
  assert.equal((await mb(lena, D2, '12:00', '12:00')).status, 400);
});
await t('одновременное нажатие троих на одно время — смену получат только двое', async () => {
  const rs = await Promise.all([mb(lena, D2, '10:00', '22:00'), mb(masha, D2, '12:00', '16:00'), mb(dasha, D2, '15:00', '20:00')]);
  assert.equal(rs.filter((r) => r.status === 200).length, 2);
  const n = db.prepare("SELECT COUNT(*) AS c FROM shifts WHERE dept = 'machines' AND date = ?").get(D2).c; assert.equal(n, 2);
});
await t('весь день 10–22 = 12 ч считается полным днём в статистике', async () => {
  const D5 = add(today, 5);
  assert.equal((await mb(lena, D5, '10:00', '22:00')).status, 200);
  const s = (await api(`stats?from=${D5}&to=${D5}`, undefined, lena)).j.total; assert.equal(s.planned_hours, 12); assert.equal(s.full_days, 1);
});
await t('графики раздельные: в Вате нет смен Машинок и людей Машинок', async () => {
  const v = (await api('month?ym=' + D1.slice(0, 7), undefined, boss)).j;
  assert.ok(!v.shifts.some((x) => x.date === D1 && x.start_time === '14:00'));
  assert.ok(!v.users.some((u) => u.name === 'Лена')); assert.ok(v.users.some((u) => u.name === 'Вика')); assert.ok(v.users.some((u) => u.name === 'Оля'));
  const m = (await api('mmonth?ym=' + D1.slice(0, 7), undefined, lena)).j;
  assert.ok(!m.users.some((u) => u.name === 'Вика')); assert.ok(m.users.some((u) => u.name === 'Лена'));
  assert.equal(m.shifts.filter((x) => x.date === D1).length, 4); assert.equal(m.conf.cap, 2);
});
await t('руководитель назначает на Машинки и меняет время; вместимость проверяется', async () => {
  const r = await api('admin/massign', { date: D3, start: '10:00', end: '16:00', user_id: uid('lena') }, boss); assert.equal(r.status, 200, JSON.stringify(r.j));
  await api('admin/massign', { date: D3, start: '12:00', end: '20:00', user_id: uid('masha') }, boss);
  assert.equal((await api('admin/massign', { date: D3, start: '15:00', end: '17:00', user_id: uid('dasha') }, boss)).status, 409);
  assert.equal((await api('admin/massign', { date: D3, start: '16:00', end: '17:00', user_id: uid('vika') }, boss)).status, 400);
  // Лену сдвинуть на 10–12 → в 12–16 освободилось место для Даши
  assert.equal((await api('admin/mupdate', { shift_id: r.j.id, start: '10:00', end: '12:00' }, boss)).status, 200);
  assert.equal((await api('admin/massign', { date: D3, start: '15:00', end: '17:00', user_id: uid('dasha') }, boss)).status, 200);
  // вернуть Лене 10–16 нельзя — в 15:00 уже Маша и Даша
  const back = await api('admin/mupdate', { shift_id: r.j.id, end: '16:00' }, boss); assert.equal(back.status, 409); assert.match(back.j.error, /15:00/);
  assert.ok(calls.some((c) => c.method === 'sendMessage' && /Машинки: смена изменена/.test(c.text)));
});
await t('сотрудник не назначает; смену Ваты нельзя менять как Машинки', async () => {
  assert.equal((await api('admin/massign', { date: D3, start: '20:00', end: '22:00', user_id: uid('lena') }, lena)).status, 403);
  const vs = db.prepare("SELECT id FROM shifts WHERE dept='vata' LIMIT 1").get();
  if (vs) assert.equal((await api('admin/mupdate', { shift_id: vs.id, end: '22:00' }, boss)).status, 400);
});
await t('отмена: освободившееся время приходит в Telegram только людям Машинок', async () => {
  db.prepare("UPDATE users SET tg_id = 9001 WHERE login = 'dasha'").run();
  db.prepare("UPDATE users SET tg_id = 9002 WHERE login = 'vika'").run();
  calls.length = 0;
  const id = db.prepare("SELECT id FROM shifts WHERE dept='machines' AND date = ? AND user_id = ?").get(D1, uid('lena')).id;
  assert.equal((await api('cancel', { shift_id: id }, lena)).status, 200);
  const msgs = calls.filter((c) => c.method === 'sendMessage');
  assert.ok(msgs.some((c) => c.chat_id === 9001 && /Машинки: освободилось время/.test(c.text) && /10:00–14:00/.test(c.text)));
  assert.ok(!msgs.some((c) => c.chat_id === 9002));
});
await t('урезание часов работает и на Машинках (6 ч − 1 = 5)', async () => {
  db.prepare("INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, start_time, end_time, dept) VALUES (?, -99999, ?, 'booked', 6, '12:00', '18:00', 'machines')").run(Y, uid('masha'));
  const id = db.prepare("SELECT id FROM shifts WHERE slot_type_id = -99999").get().id;
  const r = await api('shifts/cut', { shift_ids: [id], hours: 1, reason: 'Опоздала на 1 час' }, boss); assert.equal(r.j.hours, 5);
});
await t('отдел меняется в «Команде»; неверный отдел — ошибка', async () => {
  assert.equal((await api('admin/users/update', { id: uid('vika'), dept: 'both' }, boss)).status, 200);
  assert.deepEqual((await api('state', undefined, vika)).j.user.depts, ['vata', 'machines']);
  assert.equal((await api('admin/users/update', { id: uid('vika'), dept: 'kitchen' }, boss)).status, 400);
  const u = (await api('admin/users', undefined, boss)).j.users.find((x) => x.login === 'lena'); assert.equal(u.dept, 'machines');
});
await t('настройки Машинок: рабочий день и сколько человек одновременно', async () => {
  assert.equal((await api('admin/settings', { m_open: '09:00', m_close: '21:00', m_cap: 3 }, boss)).status, 200);
  assert.deepEqual((await api('mmonth?ym=' + D1.slice(0, 7), undefined, lena)).j.conf, { open: '09:00', close: '21:00', cap: 3 });
  assert.equal((await api('admin/settings', { m_open: '09:30' }, boss)).status, 400);
  assert.equal((await api('admin/settings', { m_open: '22:00', m_close: '21:00' }, boss)).status, 400);
  await api('admin/settings', { m_open: '10:00', m_close: '22:00', m_cap: 2 }, boss);
});
await t('изменения Ваты — в группу Ваты, Машинок — в группу Машинок', async () => {
  calls.length = 0;
  await api('admin/massign', { date: D3, start: '20:00', end: '22:00', user_id: uid('lena') }, boss);
  await api('admin/assign', { date: D3, slot_type_id: 1, user_id: uid('vika') }, boss);
  const sent = calls.filter((c) => c.method === 'sendMessage');
  const m = sent.find((c) => /Машинки: назначена смена/.test(c.text)), v = sent.find((c) => /Назначена смена/.test(c.text) && /Вика/.test(c.text));
  assert.equal(String(m.chat_id), '-5081784447'); assert.equal(String(v.chat_id), '-5096610552');
  // своя группа изменений для Машинок
  await api('admin/settings', { tg_chat_log_machines: '-1009999' }, boss); calls.length = 0;
  const id = db.prepare("SELECT id FROM shifts WHERE dept='machines' AND date = ? AND start_time = '20:00'").get(D3).id;
  await api('admin/remove', { shift_id: id }, boss);
  assert.ok(calls.some((c) => c.method === 'sendMessage' && c.chat_id === '-1009999' && /Машинки: смену сняли/.test(c.text)));
  assert.ok(!calls.some((c) => c.method === 'sendMessage' && String(c.chat_id) === '-5096610552'));
  // новый человек «оба отдела» — в обе группы
  calls.length = 0;
  await api('admin/users/create', { name: 'Новенькая', dept: 'both' }, boss);
  const g = calls.filter((c) => c.method === 'sendMessage' && /новый человек/.test(c.text)).map((c) => String(c.chat_id)).sort();
  assert.deepEqual(g, ['-1009999', '-5096610552']);
});
console.log(`\nПройдено: ${passed} — ${process.exitCode ? 'ЕСТЬ ОШИБКИ' : 'всё ок'}`);
