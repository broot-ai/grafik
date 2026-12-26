// Тесты профиля сотрудника и списка команды
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';

const db = new DatabaseSync(':memory:');
class Stmt {
  constructor(s) { this.sql = s; this.args = []; }
  bind(...a) { const s = new Stmt(this.sql); s.args = a.map((x) => (x === undefined ? null : typeof x === 'boolean' ? (x ? 1 : 0) : x)); return s; }
  _exec() { const st = db.prepare(this.sql); if (st.columns().length) { const r = st.all(...this.args).map((x) => ({ ...x })); return { results: r, meta: { changes: r.length } }; } const r = st.run(...this.args); return { results: [], meta: { changes: Number(r.changes) } }; }
  async first() { return this._exec().results[0] ?? null; } async all() { return this._exec(); } async run() { return this._exec(); }
}
const DB = { prepare: (s) => new Stmt(s), async batch(a) { db.exec('BEGIN'); try { const o = a.map((s) => s._exec()); db.exec('COMMIT'); return o; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
const worker = (await import('../worker.js')).default;
const env = { DB };
async function api(path, body, token) {
  const headers = {}; if (token) headers.authorization = 'Bearer ' + token;
  const init = { headers };
  if (body !== undefined) { init.method = 'POST'; headers['content-type'] = 'application/json'; init.body = JSON.stringify(body); }
  const res = await worker.fetch(new Request('https://x.example/api/' + path, init), env);
  return { status: res.status, j: await res.json() };
}
let passed = 0;
async function t(name, fn) { try { await fn(); passed++; console.log('  ✓', name); } catch (e) { console.log('  ✗', name, '\n    ', e.message); process.exitCode = 1; } }

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yekaterinburg', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const add = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ym = today.slice(0, 7);

const admin = (await api('setup', { name: 'Босс', login: 'boss', password: 'boss123' })).j.token;
for (const [n, l] of [['Алима', 'alima'], ['Настя', 'nastya'], ['Олег', 'oleg']]) await api('admin/users/create', { name: n, login: l, password: 'pass1' }, admin);
const tok = {};
for (const l of ['alima', 'nastya', 'oleg']) tok[l] = (await api('login', { login: l, password: 'pass1' })).j.token;
const id = (l) => db.prepare('SELECT id FROM users WHERE login = ?').get(l).id;
const put = (date, slot, login, status = 'booked') => db.prepare(
  `INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, actual_hours, start_time, end_time) VALUES (?,?,?,?,6,?,?,?)`
).run(date, slot, id(login), status, status === 'closed' ? 5 : null, slot === 1 ? '10:00' : '16:00', slot === 1 ? '16:00' : '22:00');

// Алима: сегодня, вчера, позавчера (3 дня подряд), 5 дней назад; Настя делит с ней вчера; Олег — сегодня
put(today, 1, 'alima'); put(add(today, -1), 1, 'alima', 'closed'); put(add(today, -1), 2, 'nastya');
put(add(today, -2), 1, 'alima'); put(add(today, -2), 2, 'alima'); put(add(today, -5), 1, 'alima');
put(today, 2, 'oleg'); put(add(today, 3), 1, 'alima');

await t('свой профиль: серия дней подряд, неделя, итоги', async () => {
  const r = (await api(`profile?ym=${ym}`, undefined, tok.alima)).j;
  assert.equal(r.user.name, 'Алима'); assert.equal(r.full, true); assert.equal(r.user.login, 'alima');
  assert.equal(r.streak, 3);
  assert.equal(r.week.length, 7); assert.equal(r.week[6].date, today); assert.equal(r.week_count, 4);
});
await t('в профиле есть смены напарников в те же дни', async () => {
  const r = (await api(`profile?user_id=${id('alima')}&ym=${add(today, -1).slice(0, 7)}`, undefined, tok.alima)).j;
  const y = r.shifts.filter((s) => s.date === add(today, -1));
  assert.deepEqual(y.map((s) => s.user_name).sort(), ['Алима', 'Настя']);
  assert.ok(!r.shifts.some((s) => s.user_name === 'Олег' && s.date !== today), 'чужие дни без Алимы не попадают');
});
await t('итоги: 12-часовой день считается, часы план/факт', async () => {
  const r = (await api(`profile?ym=${add(today, -2).slice(0, 7)}`, undefined, tok.alima)).j;
  if (add(today, -2).slice(0, 7) === ym) { assert.ok(r.totals.full_days >= 1); assert.ok(r.totals.planned_hours >= 12); }
  assert.notEqual(r.totals.actual_hours, null);
});
await t('коллега видит профиль, но без факта часов и логина', async () => {
  const r = (await api(`profile?user_id=${id('alima')}&ym=${ym}`, undefined, tok.nastya)).j;
  assert.equal(r.full, false); assert.equal(r.user.login, undefined); assert.equal(r.totals.actual_hours, null);
  assert.ok(r.shifts.filter((s) => s.user_id === id('alima')).every((s) => s.actual_hours === null));
  assert.equal(r.streak, 3);
});
await t('руководитель видит всё', async () => {
  const r = (await api(`profile?user_id=${id('alima')}&ym=${add(today, -1).slice(0, 7)}`, undefined, admin)).j;
  assert.equal(r.full, true); assert.equal(r.user.login, 'alima');
  assert.ok(r.shifts.some((s) => s.status === 'closed' && s.actual_hours === 5));
});
await t('неверный месяц / несуществующий сотрудник', async () => {
  assert.equal((await api('profile?ym=2026-13', undefined, tok.alima)).status, 400);
  assert.equal((await api(`profile?user_id=9999&ym=${ym}`, undefined, tok.alima)).status, 404);
});
await t('удалённого сотрудника коллеги не видят, руководитель видит', async () => {
  const oleg = id('oleg');
  await api('admin/users/delete', { id: oleg }, admin);
  assert.equal((await api(`profile?user_id=${oleg}&ym=${ym}`, undefined, tok.nastya)).status, 404);
  assert.equal((await api(`profile?user_id=${oleg}&ym=${ym}`, undefined, admin)).status, 200);
});
await t('список команды: ближайшая смена и дни за месяц', async () => {
  const r = (await api('team', undefined, tok.nastya)).j;
  const a = r.users.find((u) => u.name === 'Алима');
  assert.equal(a.next_date, today); assert.equal(a.days30, 4);
  assert.ok(!r.users.some((u) => u.name === 'Олег'), 'удалённых нет в команде');
});
await t('без входа профиль закрыт', async () => {
  assert.equal((await api(`profile?ym=${ym}`)).status, 401);
});
console.log(`\nПройдено: ${passed}${process.exitCode ? ' — ЕСТЬ ОШИБКИ' : ' — всё ок'}`);
