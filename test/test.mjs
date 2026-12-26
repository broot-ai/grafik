// Тест-стенд: запускает worker.js в Node с эмуляцией D1 поверх SQLite.
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';

// ---- D1 shim ----
function makeD1() {
  const db = new DatabaseSync(':memory:');
  class Stmt {
    constructor(sql) { this.sql = sql; this.args = []; }
    bind(...a) { const s = new Stmt(this.sql); s.args = a.map((x) => (x === undefined ? null : typeof x === 'boolean' ? (x ? 1 : 0) : x)); return s; }
    _exec() {
      const st = db.prepare(this.sql);
      if (st.columns().length) { const rows = st.all(...this.args).map((r) => ({ ...r })); return { results: rows, meta: { changes: rows.length } }; }
      const r = st.run(...this.args); return { results: [], meta: { changes: Number(r.changes) } };
    }
    async first() { return this._exec().results[0] ?? null; }
    async all() { return this._exec(); }
    async run() { return this._exec(); }
  }
  return {
    raw: db,
    prepare: (sql) => new Stmt(sql),
    async batch(stmts) {
      db.exec('BEGIN');
      try { const out = stmts.map((s) => s._exec()); db.exec('COMMIT'); return out; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}

const worker = (await import('../worker.js')).default;
const DB = makeD1();
const env = { DB };
const BASE = 'https://shifts.example.workers.dev';

async function call(path, body, token) {
  const headers = {};
  if (token) headers.authorization = 'Bearer ' + token;
  const init = { headers };
  if (body !== undefined) { init.method = 'POST'; headers['content-type'] = 'application/json'; init.body = JSON.stringify(body); }
  const res = await worker.fetch(new Request(BASE + path, init), env);
  const txt = await res.text();
  let j; try { j = JSON.parse(txt); } catch { j = txt; }
  return { status: res.status, j, headers: res.headers };
}
const api = (p, b, t) => call('/api/' + p, b, t);

const tz = 'Asia/Yekaterinburg';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const D1 = addDays(today, 1), D2 = addDays(today, 2), PAST = addDays(today, -2);
const ym = D1.slice(0, 7);

let passed = 0;
async function t(name, fn) { try { await fn(); passed++; console.log('  ✓', name); } catch (e) { console.log('  ✗', name, '\n    ', e.message); process.exitCode = 1; } }

console.log('Сегодня (Екатеринбург):', today);

// ---------- 1. Первый запуск и вход ----------
let admin, alima, nastya;
await t('HTML отдаётся', async () => { const r = await call('/'); assert.equal(r.status, 200); assert.match(r.j, /График смен/); });
await t('нужна первичная настройка', async () => { const r = await api('state'); assert.equal(r.j.setup_needed, true); });
await t('создание руководителя', async () => {
  const r = await api('setup', { name: 'Руководитель', login: 'boss', password: 'boss123' });
  assert.equal(r.status, 200); admin = r.j.token; assert.match(r.headers.get('set-cookie'), /HttpOnly/);
});
await t('повторная настройка запрещена', async () => { const r = await api('setup', { name: 'X', login: 'hacker', password: '1234' }); assert.equal(r.status, 400); });
await t('без входа API закрыт', async () => { const r = await api('month?ym=' + ym); assert.equal(r.status, 401); });
await t('POST без JSON отклоняется (защита от подделки запросов)', async () => {
  const res = await worker.fetch(new Request(BASE + '/api/login', { method: 'POST', body: 'login=boss&password=boss123', headers: { 'content-type': 'application/x-www-form-urlencoded' } }), env);
  assert.equal(res.status, 415);
});
await t('добавление сотрудников', async () => {
  for (const [n, l] of [['Алима', 'alima'], ['Настя', 'nastya'], ['Олег', 'oleg']]) {
    const r = await api('admin/users/create', { name: n, login: l, password: 'pass1' }, admin); assert.equal(r.status, 200, JSON.stringify(r.j));
  }
  const dup = await api('admin/users/create', { name: 'Дубль', login: 'ALIMA', password: 'pass1' }, admin);
  assert.equal(dup.status, 409);
});
await t('вход сотрудников, неверный пароль', async () => {
  const bad = await api('login', { login: 'alima', password: 'nope' }); assert.equal(bad.status, 401);
  alima = (await api('login', { login: 'Alima', password: 'pass1' })).j.token; assert.ok(alima);
  nastya = (await api('login', { login: 'nastya', password: 'pass1' })).j.token; assert.ok(nastya);
});
await t('блокировка после 5 неверных паролей', async () => {
  for (let i = 0; i < 5; i++) await api('login', { login: 'oleg', password: 'bad' });
  const r = await api('login', { login: 'oleg', password: 'pass1' }); assert.equal(r.status, 429);
});
await t('сотрудник не попадает в админку', async () => {
  for (const p of ['admin/users', 'admin/overview']) assert.equal((await api(p, undefined, alima)).status, 403);
  assert.equal((await api('admin/assign', { date: D1, slot_type_id: 1, user_id: 2 }, alima)).status, 403);
});

// ---------- 2. Бронирование ----------
const month = async (tok) => (await api('month?ym=' + ym, undefined, tok)).j;
await t('по умолчанию 2 слота 10–16 и 16–22 по 6 ч', async () => {
  const m = await month(alima);
  assert.deepEqual(m.slots.map((s) => [s.start_time, s.end_time, s.hours]), [['10:00', '16:00', 6], ['16:00', '22:00', 6]]);
});
await t('Алима берёт оба слота D1 → 12 ч', async () => {
  assert.equal((await api('book', { date: D1, slot_type_id: 1 }, alima)).status, 200);
  assert.equal((await api('book', { date: D1, slot_type_id: 2 }, alima)).status, 200);
});
await t('Настя не может занять слот Алимы', async () => {
  const r = await api('book', { date: D1, slot_type_id: 1 }, nastya); assert.equal(r.status, 409); assert.match(r.j.error, /Алима/);
});
await t('повторный клик / обновление не дублирует часы', async () => {
  for (let i = 0; i < 3; i++) { const r = await api('book', { date: D1, slot_type_id: 1 }, alima); assert.equal(r.j.already, true); }
  const s = (await api(`stats?from=${D1}&to=${D1}`, undefined, alima)).j;
  assert.equal(s.total.planned_hours, 12); assert.equal(s.total.shifts, 2); assert.equal(s.total.full_days, 1); assert.equal(s.total.single_shifts, 0);
});
await t('D2: Алима утро, Настя вечер → по 6 ч', async () => {
  assert.equal((await api('book', { date: D2, slot_type_id: 1 }, alima)).status, 200);
  assert.equal((await api('book', { date: D2, slot_type_id: 2 }, nastya)).status, 200);
  const sa = (await api(`stats?from=${D2}&to=${D2}`, undefined, alima)).j.total;
  const sn = (await api(`stats?from=${D2}&to=${D2}`, undefined, nastya)).j.total;
  assert.equal(sa.planned_hours, 6); assert.equal(sn.planned_hours, 6); assert.equal(sa.single_shifts, 1);
});
await t('ГОНКА: 30 одновременных нажатий на один слот → ровно 1 владелец', async () => {
  const D = addDays(today, 5);
  const toks = [alima, nastya];
  const res = await Promise.all(Array.from({ length: 30 }, (_, i) => api('book', { date: D, slot_type_id: 1 }, toks[i % 2])));
  const rows = DB.raw.prepare('SELECT COUNT(*) c FROM shifts WHERE date = ? AND slot_type_id = 1').get(D);
  assert.equal(rows.c, 1);
  const winners = res.filter((r) => r.status === 200 && !r.j.already).length; assert.equal(winners, 1);
});
await t('нельзя занять прошедший день', async () => {
  const r = await api('book', { date: PAST, slot_type_id: 1 }, alima); assert.equal(r.status, 400);
});
await t('неверные данные отклоняются', async () => {
  assert.equal((await api('book', { date: '2026-02-30', slot_type_id: 1 }, alima)).status, 400);
  assert.equal((await api('book', { date: D1, slot_type_id: 999 }, alima)).status, 400);
  assert.equal((await api('book', { date: "'; DROP TABLE shifts;--", slot_type_id: 1 }, alima)).status, 400);
});
await t('счётчик версии растёт при изменениях (для синхронизации)', async () => {
  const v1 = (await api('version', undefined, nastya)).j.v;
  await api('book', { date: addDays(today, 6), slot_type_id: 2 }, nastya);
  const v2 = (await api('version', undefined, nastya)).j.v;
  assert.ok(v2 > v1);
  const v3 = (await api('version', undefined, nastya)).j.v; assert.equal(v3, v2);
});

// ---------- 3. Отмена ----------
const shiftId = (date, slot) => DB.raw.prepare('SELECT id FROM shifts WHERE date=? AND slot_type_id=?').get(date, slot)?.id;
await t('Настя не может отменить смену Алимы', async () => {
  const r = await api('cancel', { shift_id: shiftId(D1, 2) }, nastya); assert.equal(r.status, 403);
});
await t('Алима отменяет вечер D1 → слот свободен, 6 ч', async () => {
  assert.equal((await api('cancel', { shift_id: shiftId(D1, 2) }, alima)).status, 200);
  assert.equal(shiftId(D1, 2), undefined);
  const s = (await api(`stats?from=${D1}&to=${D1}`, undefined, alima)).j.total; assert.equal(s.planned_hours, 6);
  assert.equal((await api('book', { date: D1, slot_type_id: 2 }, nastya)).status, 200);
});

// ---------- 4. Руководитель ----------
await t('назначение вручную и переназначение', async () => {
  const D = addDays(today, 7);
  const oleg = DB.raw.prepare("SELECT id FROM users WHERE login='oleg'").get().id;
  const alimaId = DB.raw.prepare("SELECT id FROM users WHERE login='alima'").get().id;
  assert.equal((await api('admin/assign', { date: D, slot_type_id: 1, user_id: oleg }, admin)).status, 200);
  assert.equal((await api('admin/assign', { date: D, slot_type_id: 1, user_id: alimaId }, admin)).status, 200);
  assert.equal(DB.raw.prepare('SELECT user_id FROM shifts WHERE date=? AND slot_type_id=1').get(D).user_id, alimaId);
});
await t('перенос на занятый слот запрещён, на свободный — ок', async () => {
  const id = shiftId(addDays(today, 7), 1);
  assert.equal((await api('admin/move', { shift_id: id, date: D2, slot_type_id: 2 }, admin)).status, 409);
  assert.equal((await api('admin/move', { shift_id: id, date: addDays(today, 8), slot_type_id: 2 }, admin)).status, 200);
  assert.ok(shiftId(addDays(today, 8), 2));
});
await t('снять со смены', async () => {
  assert.equal((await api('admin/remove', { shift_id: shiftId(addDays(today, 8), 2) }, admin)).status, 200);
  assert.equal(shiftId(addDays(today, 8), 2), undefined);
});
await t('нельзя закрыть будущую смену', async () => {
  assert.equal((await api('admin/close', { shift_id: shiftId(D1, 1) }, admin)).status, 400);
});

// прошедшие смены: вставляем напрямую (сотрудник в прошлое бронировать не может)
const alimaId = DB.raw.prepare("SELECT id FROM users WHERE login='alima'").get().id;
const nastyaId = DB.raw.prepare("SELECT id FROM users WHERE login='nastya'").get().id;
for (const [slot, uid] of [[1, alimaId], [2, alimaId]]) {
  DB.raw.prepare("INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, start_time, end_time) VALUES (?,?,?,'booked',6,?,?)")
    .run(PAST, slot, uid, slot === 1 ? '10:00' : '16:00', slot === 1 ? '16:00' : '22:00');
}
DB.raw.prepare("INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, start_time, end_time) VALUES (?,1,?,'booked',6,'10:00','16:00')").run(addDays(today, -3), nastyaId);

await t('сотрудник не может отменить прошедшую смену', async () => {
  assert.equal((await api('cancel', { shift_id: shiftId(PAST, 1) }, alima)).status, 400);
});
await t('блокировка прошлого (вкл. по умолчанию): без права «прошедшие дни» нельзя снимать/назначать', async () => {
  const r = await api('admin/users/create', { name: 'Старший', login: 'senior', password: 'pass1', perms: ['shifts', 'book'] }, admin); assert.equal(r.status, 200);
  const senior = (await api('login', { login: 'senior', password: 'pass1' })).j.token;
  assert.equal((await api('admin/remove', { shift_id: shiftId(PAST, 1) }, senior)).status, 423);
  assert.equal((await api('admin/assign', { date: PAST, slot_type_id: 1, user_id: nastyaId }, senior)).status, 423);
});
await t('отработано = 0, пока смены не закрыты; обзор видит 3 незакрытые', async () => {
  const s = (await api(`stats?from=${PAST}&to=${PAST}`, undefined, alima)).j.total;
  assert.equal(s.planned_hours, 12); assert.equal(s.actual_hours, 0);
  assert.equal((await api('admin/overview', undefined, admin)).j.unclosed.length, 3);
});
await t('закрытие с корректировкой часов (5,5 ч вместо 6)', async () => {
  const r = await api('admin/close', { shift_id: shiftId(PAST, 1), actual_hours: '5,5' }, admin); assert.equal(r.status, 200);
  const s = (await api(`stats?from=${PAST}&to=${PAST}`, undefined, alima)).j.total; assert.equal(s.actual_hours, 5.5);
});
await t('закрытую смену сотрудник отменить не может', async () => {
  const r = await api('cancel', { shift_id: shiftId(PAST, 1) }, alima); assert.equal(r.status, 400); assert.match(r.j.error, /закрыта/);
});
await t('«Закрыть все прошедшие» закрывает остальные по плану', async () => {
  const r = await api('admin/close-past', {}, admin); assert.equal(r.j.closed, 2);
  const s = (await api(`stats?from=${PAST}&to=${PAST}`, undefined, alima)).j.total; assert.equal(s.actual_hours, 11.5);
  assert.equal((await api('admin/close-past', {}, admin)).j.closed, 0);
});
await t('исправление часов и повторное открытие', async () => {
  await api('admin/close', { shift_id: shiftId(PAST, 2), actual_hours: 7 }, admin);
  assert.equal((await api(`stats?from=${PAST}&to=${PAST}`, undefined, alima)).j.total.actual_hours, 12.5);
  await api('admin/reopen', { shift_id: shiftId(PAST, 2) }, admin);
  assert.equal((await api(`stats?from=${PAST}&to=${PAST}`, undefined, alima)).j.total.actual_hours, 5.5);
  assert.equal((await api('admin/close', { shift_id: shiftId(PAST, 2), actual_hours: 30 }, admin)).status, 400);
});
await t('после снятия блокировки руководитель может править прошлое', async () => {
  await api('admin/settings', { lock_past: false }, admin);
  const r = await api('admin/assign', { date: PAST, slot_type_id: 2, user_id: nastyaId }, admin); assert.equal(r.status, 200);
  await api('admin/settings', { lock_past: true }, admin);
});

// ---------- 5. Статистика ----------
await t('статистика: сотрудник видит только себя, руководитель — всех', async () => {
  const from = addDays(today, -10), to = addDays(today, 10);
  const own = (await api(`stats?from=${from}&to=${to}&user_id=${nastyaId}`, undefined, alima)).j;
  assert.equal(own.rows.length, 1); assert.equal(own.rows[0].name, 'Алима');
  const all = (await api(`stats?from=${from}&to=${to}`, undefined, admin)).j;
  assert.ok(all.rows.length >= 4);
  const a = all.rows.find((r) => r.name === 'Алима');
  // часы = 6 × число слотов (кроме скорректированных фактов)
  const cnt = DB.raw.prepare('SELECT COUNT(*) c FROM shifts WHERE user_id=? AND date BETWEEN ? AND ?').get(alimaId, from, to).c;
  assert.equal(a.planned_hours, cnt * 6); assert.equal(a.shifts, cnt);
  const shownOther = (await api(`shifts?from=${from}&to=${to}&user_id=${nastyaId}`, undefined, alima)).j.shifts;
  assert.ok(shownOther.every((s) => s.user_id === alimaId));
});
await t('история сотрудника пишется', async () => {
  const h = (await api('history', undefined, alima)).j.items; assert.ok(h.some((x) => x.action === 'book')); assert.ok(h.some((x) => x.action === 'cancel'));
});
await t('месячные данные содержат имена для календаря', async () => {
  const m = await month(nastya); assert.ok(m.shifts.every((s) => s.user_name));
});

// ---------- 6. Слоты ----------
await t('пересекающийся слот не создаётся, новый 22:00–23:00 — да', async () => {
  assert.equal((await api('admin/slots/create', { start_time: '15:00', end_time: '18:00' }, admin)).status, 400);
  const r = await api('admin/slots/create', { start_time: '22:00', end_time: '23:00' }, admin); assert.equal(r.status, 200);
  const m = await month(alima); assert.equal(m.slots.length, 3); assert.equal(m.slots[2].hours, 1);
  assert.equal((await api('admin/slots/delete', { id: r.j.id }, admin)).status, 200);
});
await t('слот со сменами удалить нельзя, но можно выключить', async () => {
  assert.equal((await api('admin/slots/delete', { id: 1 }, admin)).status, 400);
});
await t('изменение времени слота пересчитывает только будущие незакрытые смены', async () => {
  await api('admin/slots/update', { id: 2, start_time: '16:00', end_time: '21:00' }, admin);
  assert.equal(DB.raw.prepare('SELECT planned_hours h FROM shifts WHERE date=? AND slot_type_id=2').get(D2).h, 5);
  assert.equal(DB.raw.prepare('SELECT planned_hours h FROM shifts WHERE date=? AND slot_type_id=2').get(PAST).h, 6);
  await api('admin/slots/update', { id: 2, start_time: '16:00', end_time: '22:00' }, admin);
  assert.equal(DB.raw.prepare('SELECT planned_hours h FROM shifts WHERE date=? AND slot_type_id=2').get(D2).h, 6);
});

// ---------- 7. Сотрудники ----------
await t('переименование видно в календаре сразу', async () => {
  await api('admin/users/update', { id: alimaId, name: 'Алима К.' }, admin);
  const m = await month(nastya); assert.ok(m.shifts.some((s) => s.user_name === 'Алима К.'));
});
await t('смена пароля разлогинивает сотрудника', async () => {
  await api('admin/users/update', { id: nastyaId, password: 'newpass' }, admin);
  assert.equal((await api('version', undefined, nastya)).status, 401);
  nastya = (await api('login', { login: 'nastya', password: 'newpass' })).j.token; assert.ok(nastya);
});
await t('нельзя удалить себя и последнего руководителя', async () => {
  const bossId = DB.raw.prepare("SELECT id FROM users WHERE login='boss'").get().id;
  assert.equal((await api('admin/users/delete', { id: bossId }, admin)).status, 400);
  assert.equal((await api('admin/users/update', { id: bossId, role: 'employee' }, admin)).status, 400);
});
await t('удаление сотрудника: будущие брони освобождаются, прошлые часы остаются', async () => {
  const pastBefore = DB.raw.prepare('SELECT COUNT(*) c FROM shifts WHERE user_id=? AND date<?').get(nastyaId, today).c;
  const r = await api('admin/users/delete', { id: nastyaId }, admin); assert.equal(r.status, 200); assert.ok(r.j.freed >= 1);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) c FROM shifts WHERE user_id=? AND date>=?').get(nastyaId, today).c, 0);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) c FROM shifts WHERE user_id=? AND date<?').get(nastyaId, today).c, pastBefore);
  assert.equal((await api('version', undefined, nastya)).status, 401);
  const st = (await api(`stats?from=${addDays(today, -10)}&to=${today}`, undefined, admin)).j;
  assert.ok(st.rows.some((x) => x.name === 'Настя' && x.active === 0));
  // логин снова свободен
  assert.equal((await api('admin/users/create', { name: 'Настя 2', login: 'nastya', password: 'pass1' }, admin)).status, 200);
});
await t('выход завершает сессию', async () => {
  await api('logout', {}, alima); assert.equal((await api('version', undefined, alima)).status, 401);
});
await t('журнал руководителя', async () => {
  const h = (await api('admin/history', undefined, admin)).j.items; assert.ok(h.length > 15);
});

console.log(`\nПройдено: ${passed}${process.exitCode ? ' — ЕСТЬ ОШИБКИ' : ' — всё ок'}`);
