// Тесты: владелец по Telegram ID, права доступа, приглашения по ссылке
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
const calls = [];
globalThis.fetch = async (url, init) => {
  const method = String(url).split('/').pop();
  calls.push({ method, ...(init.body instanceof FormData ? {} : JSON.parse(init.body || '{}')) });
  if (method === 'getMe') return new Response(JSON.stringify({ ok: true, result: { username: 'shifts_test_bot' } }));
  return new Response(JSON.stringify({ ok: true, result: {} }));
};
const worker = (await import('../worker.js')).default;
const TOKEN = '123456789:AAtestTokenForBotTests_abcdefghijklmn';
const OWNER = 6254951831;
const env = { DB };
const BASE = 'https://grafik.example.workers.dev';
async function req(path, body, token, headers = {}) {
  const h = { ...headers }; if (token) h.authorization = 'Bearer ' + token;
  const init = { headers: h, method: body !== undefined ? 'POST' : 'GET' };
  if (body !== undefined) { h['content-type'] = 'application/json'; init.body = JSON.stringify(body); }
  const res = await worker.fetch(new Request(BASE + path, init), env);
  const t = await res.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: res.status, j, headers: res.headers };
}
const api = (p, b, t) => req('/api/' + p, b, t);
function signInit(id, extra = {}) {
  const p = new URLSearchParams();
  p.set('auth_date', String(Math.floor(Date.now() / 1000))); p.set('user', JSON.stringify({ id, first_name: 'Хозяин', username: 'owner_u' }));
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  p.set('hash', crypto.createHmac('sha256', key).update(dcs).digest('hex'));
  return p.toString();
}
let passed = 0;
async function t(name, fn) { try { await fn(); passed++; console.log('  ✓', name); } catch (e) { console.log('  ✗', name, '\n    ', e.stack.split('\n').slice(0, 2).join(' ')); process.exitCode = 1; } }
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yekaterinburg', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const add = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Подготовка: токен бота нужен, чтобы проверять подпись Telegram
const boss = (await api('setup', { name: 'Сайфулла', login: 'boss', password: 'boss123' })).j.token;
await api('admin/settings', { tg_token: TOKEN }, boss);
await api('admin/bot/setup', {}, boss);

let owner;
await t('владелец 6254951831 входит из Telegram без пароля и получает все права', async () => {
  const r = await api('tg/webapp-auth', { initData: signInit(OWNER) });
  assert.equal(r.j.ok, true, JSON.stringify(r.j)); owner = r.j.token;
  const me = (await api('me', undefined, owner)).j.user;
  assert.equal(me.is_owner, true); assert.equal(me.perms.length, 12);
  assert.equal(me.name, 'Сайфулла', 'привязан к первому аккаунту руководителя');
});
await t('чужой Telegram ID без привязки — не входит', async () => {
  const r = await api('tg/webapp-auth', { initData: signInit(555) }); assert.equal(r.j.ok, false);
});

let alima, alimaId, invite;
await t('создание профиля без логина/пароля → сразу ссылка-приглашение', async () => {
  const r = await api('admin/users/create', { name: 'Алима Ким', perms: ['book', 'report_vata'] }, owner);
  assert.equal(r.status, 200, JSON.stringify(r.j)); alimaId = r.j.id; invite = r.j.invite;
  assert.match(r.j.login, /^alimakim/);
  assert.match(invite.url, new RegExp('^' + BASE + '/i/[0-9a-f]{40}$'));
  assert.match(invite.tg_url, /^https:\/\/t\.me\/shifts_test_bot\?startapp=inv_[0-9a-f]{40}$/);
  assert.equal(invite.days, 7);
});
await t('страница приглашения открывается и знает, кого пригласили и что можно', async () => {
  const page = await req(invite.url.replace(BASE, '')); assert.equal(page.status, 200); assert.match(page.j, /<html/);
  const tok = invite.url.split('/i/')[1];
  const info = (await api('invite?token=' + tok)).j;
  assert.equal(info.name, 'Алима Ким'); assert.equal(info.inviter, 'Сайфулла');
  assert.deepEqual(info.perms, ['book', 'report_vata']); assert.ok(info.cannot.includes('Отменять свои смены'));
});
await t('переход по ссылке — вход без ввода данных', async () => {
  const tok = invite.url.split('/i/')[1];
  const r = await api('invite/accept', { token: tok });
  assert.equal(r.j.ok, true); alima = r.j.token; assert.match(r.headers.get('set-cookie'), /sid=/);
  const me = (await api('me', undefined, alima)).j.user; assert.equal(me.name, 'Алима Ким');
  assert.deepEqual(me.perms, ['book', 'report_vata']);
  const again = await api('invite/accept', { token: tok }); assert.equal(again.j.ok, true, 'ссылка работает и на втором устройстве');
});
await t('приглашение из Telegram сразу привязывает Telegram', async () => {
  const r = await api('admin/invites/create', { user_id: alimaId, days: 3 }, owner);
  const tok = r.j.invite.url.split('/i/')[1];
  const acc = await api('invite/accept', { token: tok, initData: signInit(777, { start_param: 'inv_' + tok }) });
  assert.equal(acc.j.linked, true);
  assert.equal(db.prepare('SELECT tg_id FROM users WHERE id = ?').get(alimaId).tg_id, 777);
  assert.equal((await api('tg/webapp-auth', { initData: signInit(777) })).j.ok, true, 'дальше вход по Telegram');
});
await t('неверная, отозванная и просроченная ссылка не пускают', async () => {
  assert.equal((await api('invite?token=zzz')).status, 404);
  const r = await api('admin/invites/create', { user_id: alimaId }, owner);
  const tok = r.j.invite.url.split('/i/')[1];
  await api('admin/invites/revoke', { user_id: alimaId }, owner);
  assert.equal((await api('invite/accept', { token: tok })).status, 404);
  const r2 = await api('admin/invites/create', { user_id: alimaId }, owner);
  const tok2 = r2.j.invite.url.split('/i/')[1];
  db.prepare('UPDATE invites SET expires = 1').run();
  assert.equal((await api('invite/accept', { token: tok2 })).status, 410);
});
await t('права действуют: можно забирать, нельзя отменять и слать отчёт «Машинки»', async () => {
  const D = add(today, 2);
  assert.equal((await api('book', { date: D, slot_type_id: 1 }, alima)).status, 200);
  const id = db.prepare('SELECT id FROM shifts WHERE date = ?').get(D).id;
  const c = await api('cancel', { shift_id: id }, alima); assert.equal(c.status, 403); assert.match(c.j.error, /руководитель/);
  assert.equal((await api('reports/send', { client_id: 'x-00000001', dept: 'machines', data: {} }, alima)).status, 403);
  assert.equal((await api('reports/send', { client_id: 'x-00000002', dept: 'vata', data: { cash: 1 } }, alima)).status, 200);
  assert.equal((await api('dept/open', { dept: 'vata' }, alima)).status, 403);
  assert.equal((await api('admin/assign', { date: D, slot_type_id: 2, user_id: alimaId }, alima)).status, 403);
});
let senior, seniorId;
await t('«старший смены»: управляет сменами, но не людьми и настройками', async () => {
  const r = await api('admin/users/create', { name: 'Олег', perms: ['book', 'cancel', 'shifts', 'see_hours_all'] }, owner);
  seniorId = r.j.id; senior = (await api('invite/accept', { token: r.j.invite.url.split('/i/')[1] })).j.token;
  assert.equal((await api('admin/assign', { date: add(today, 3), slot_type_id: 1, user_id: alimaId }, senior)).status, 200);
  assert.equal((await api('admin/users/create', { name: 'X' }, senior)).status, 403);
  assert.equal((await api('admin/settings', { title: 'взлом' }, senior)).status, 403);
  assert.equal((await api('admin/reports', undefined, senior)).status, 403);
  assert.ok((await api(`stats?from=${today}&to=${add(today, 9)}`, undefined, senior)).j.rows.length >= 3, 'видит часы всех');
});
let hr, hrId;
await t('кто приглашает людей, не может выдать права больше своих', async () => {
  const r = await api('admin/users/create', { name: 'Кадры', perms: ['users', 'book'] }, owner);
  hrId = r.j.id; hr = (await api('invite/accept', { token: r.j.invite.url.split('/i/')[1] })).j.token;
  assert.equal((await api('admin/users/create', { name: 'Новый', perms: ['book'] }, hr)).status, 200);
  const bad = await api('admin/users/create', { name: 'Новый2', perms: ['settings'] }, hr);
  assert.equal(bad.status, 403); assert.match(bad.j.error, /которых нет у вас/);
  assert.equal((await api('admin/users/create', { name: 'Шеф', role: 'admin' }, hr)).status, 403);
  assert.equal((await api('admin/users/update', { id: seniorId, perms: ['book'] }, hr)).status, 403, 'у Олега прав больше');
  assert.equal((await api('admin/users/update', { id: hrId, perms: ['users', 'book', 'settings'] }, hr)).status, 400, 'себе права не выдать');
});
await t('владельца никто, кроме него, не удалит и не ограничит', async () => {
  const ownerId = db.prepare('SELECT id FROM users WHERE tg_id = ?').get(OWNER).id;
  await api('admin/users/create', { name: 'Второй руководитель', role: 'admin' }, owner);
  const second = (await api('invite/accept', { token: (await api('admin/invites/create', { user_id: db.prepare("SELECT id FROM users WHERE name = 'Второй руководитель'").get().id }, owner)).j.invite.url.split('/i/')[1] })).j.token;
  assert.equal((await api('admin/users/delete', { id: ownerId }, second)).status, 403);
  assert.equal((await api('admin/users/update', { id: ownerId, role: 'employee', perms: [] }, second)).status, 403);
  // даже если в базе снять роль — владелец по Telegram ID всё равно имеет все права
  db.prepare("UPDATE users SET role = 'employee', perms = '[]' WHERE id = ?").run(ownerId);
  assert.equal((await api('me', undefined, owner)).j.user.perms.length, 12);
});
await t('владелец пишет боту — бот узнаёт его без привязки', async () => {
  db.prepare('UPDATE users SET tg_id = NULL WHERE tg_id = ?').run(OWNER);
  const secret = db.prepare("SELECT value FROM settings WHERE key = 'tg_secret'").get().value;
  await req('/tg/webhook', { update_id: 9, message: { message_id: 1, from: { id: OWNER, first_name: 'Хозяин' }, chat: { id: OWNER, type: 'private' }, text: '/start' } }, null, { 'x-telegram-bot-api-secret-token': secret });
  const m = calls.filter((c) => c.method === 'sendMessage' && c.chat_id === OWNER).slice(-1)[0];
  assert.match(m.text, /Привет/);
  assert.ok(db.prepare('SELECT id FROM users WHERE tg_id = ?').get(OWNER), 'снова привязан');
});
await t('список людей: права, статус приглашения, Telegram', async () => {
  const r = (await api('admin/users', undefined, owner)).j;
  const a = r.users.find((u) => u.id === alimaId);
  assert.deepEqual(a.perms, ['book', 'report_vata']); assert.equal(a.tg_id, 1);
  assert.ok(r.perms_catalog.shifts); assert.ok(r.users.some((u) => u.is_owner));
});
await t('ID владельца можно задать секретом OWNER_TG_ID', async () => {
  env.OWNER_TG_ID = '42';
  assert.equal((await api('me', undefined, owner)).j.user.is_owner, false);
  delete env.OWNER_TG_ID;
});
console.log(`\nПройдено: ${passed}${process.exitCode ? ' — ЕСТЬ ОШИБКИ' : ' — всё ок'}`);
