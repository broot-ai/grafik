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

const calls = [];
globalThis.fetch = async (url, init) => {
  const u = String(url); const method = u.split('/').pop();
  const body = init.body instanceof FormData ? Object.fromEntries(init.body.entries()) : JSON.parse(init.body || '{}');
  calls.push({ method, ...body });
  if (method === 'getMe') return new Response(JSON.stringify({ ok: true, result: { username: 'shifts_test_bot' } }));
  return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }));
};
const worker = (await import('../worker.js')).default;
const TOKEN = '123456789:AAtestTokenForBotTests_abcdefghijklmn';
const env = { DB };
const BASE = 'https://grafik.example.workers.dev';
async function req(path, { body, token, headers = {}, method } = {}) {
  const h = { ...headers }; if (token) h.authorization = 'Bearer ' + token;
  const init = { headers: h, method: method || (body !== undefined ? 'POST' : 'GET') };
  if (body !== undefined) { h['content-type'] = 'application/json'; init.body = JSON.stringify(body); }
  const res = await worker.fetch(new Request(BASE + path, init), env);
  const txt = await res.text(); let j; try { j = JSON.parse(txt); } catch { j = txt; }
  return { status: res.status, j, headers: res.headers };
}
const api = (p, b, t) => req('/api/' + p, { body: b, token: t });
let secret = '';
let upd = 1;
const hook = (update) => req('/tg/webhook', { body: { update_id: upd++, ...update }, headers: { 'x-telegram-bot-api-secret-token': secret } });
const msg = (from, text, chat = { id: from, type: 'private' }) => hook({ message: { message_id: 5, from: { id: from, first_name: 'X', username: 'u' + from }, chat, text } });
const cb = (from, data) => hook({ callback_query: { id: 'q' + upd, from: { id: from }, data, message: { message_id: 77, chat: { id: from } } } });
const sentTo = (chat) => calls.filter((c) => (c.method === 'sendMessage' || c.method === 'editMessageText') && String(c.chat_id) === String(chat));
const lastTo = (chat) => sentTo(chat).slice(-1)[0];
const btns = (m) => (m.reply_markup?.inline_keyboard || []).flat();

let passed = 0;
async function t(name, fn) { try { await fn(); passed++; console.log('  ✓', name); } catch (e) { console.log('  ✗', name, '\n    ', e.stack.split('\n').slice(0, 2).join(' ')); process.exitCode = 1; } }

const tz = 'Asia/Yekaterinburg';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const add = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const D1 = add(today, 1), D2 = add(today, 2), D3 = add(today, 3);

const admin = (await api('setup', { name: 'Сайфулла', login: 'boss', password: 'boss123' })).j.token;
await api('admin/users/create', { name: 'Алима', login: 'alima', password: 'pass1' }, admin);
await api('admin/users/create', { name: 'Настя', login: 'nastya', password: 'pass1' }, admin);
const alima = (await api('login', { login: 'alima', password: 'pass1' })).j.token;
const nastya = (await api('login', { login: 'nastya', password: 'pass1' })).j.token;
const uid = (l) => db.prepare('SELECT id FROM users WHERE login = ?').get(l).id;
const A = 1001, N = 1002, STRANGER = 1003;

await t('PWA: манифест, service worker, PNG-иконки, разрешено открывать в Telegram', async () => {
  const m = await req('/manifest.webmanifest'); assert.equal(m.status, 200); assert.ok(m.j.icons.some((i) => i.purpose === 'maskable')); assert.ok(m.j.shortcuts.length >= 3);
  const sw = await req('/sw.js'); assert.match(sw.headers.get('content-type'), /javascript/); assert.match(sw.j, /caches/);
  for (const p of ['/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/maskable-512.png']) {
    const r = await worker.fetch(new Request(BASE + p), env); assert.equal(r.headers.get('content-type'), 'image/png');
    const b = new Uint8Array(await r.arrayBuffer()); assert.equal(b[1], 0x50); // «PNG»
  }
  const h = await req('/'); assert.match(h.headers.get('content-security-policy'), /web\.telegram\.org/); assert.equal(h.headers.get('x-frame-options'), null);
});
await t('без подключённого бота ссылку привязки не выдаёт', async () => {
  assert.equal((await api('tg/link-code', {}, alima)).status, 400);
});
await t('подключение бота: вебхук с секретом, команды, кнопка меню', async () => {
  await api('admin/settings', { tg_token: TOKEN }, admin);
  const r = await api('admin/bot/setup', {}, admin);
  assert.equal(r.status, 200, JSON.stringify(r.j)); assert.equal(r.j.username, 'shifts_test_bot');
  const wh = calls.find((c) => c.method === 'setWebhook'); assert.equal(wh.url, BASE + '/tg/webhook'); assert.ok(wh.secret_token.length >= 32);
  secret = wh.secret_token;
  assert.ok(calls.find((c) => c.method === 'setMyCommands').commands.length >= 4);
  assert.equal(calls.find((c) => c.method === 'setChatMenuButton').menu_button.web_app.url, BASE + '/');
  assert.equal((await api('state')).j.bot, 'shifts_test_bot');
  assert.equal((await api('admin/bot/setup', {}, alima)).status, 403);
});
await t('вебхук без секрета отклоняется', async () => {
  const r = await req('/tg/webhook', { body: { update_id: 1 }, headers: { 'x-telegram-bot-api-secret-token': 'wrong' } });
  assert.equal(r.status, 403);
});
await t('незнакомец: бот просит войти и даёт кнопку приложения', async () => {
  await msg(STRANGER, '/start');
  const m = lastTo(STRANGER); assert.match(m.text, /откройте приложение/); assert.ok(btns(m)[0].web_app.url.startsWith(BASE));
});
await t('привязка по ссылке из приложения → приветствие с меню', async () => {
  const r = await api('tg/link-code', {}, alima);
  assert.match(r.j.url, /^https:\/\/t\.me\/shifts_test_bot\?start=link_[0-9a-f]{24}$/);
  await msg(A, '/start ' + r.j.url.split('start=')[1]);
  assert.equal(db.prepare('SELECT tg_id FROM users WHERE login = ?').get('alima').tg_id, A);
  const m = lastTo(A); assert.match(m.text, /Аккаунт привязан/); assert.equal(m.parse_mode, 'HTML');
  const b = btns(m); assert.ok(b.some((x) => x.web_app)); assert.ok(b.some((x) => x.callback_data === 'free'));
  await msg(A, '/start ' + r.j.url.split('start=')[1]);
  assert.match(lastTo(A).text, /устарела/, 'одноразовая ссылка');
  assert.equal((await api('me', undefined, alima)).j.user.tg_id, A);
});
await t('Настя привязывается через вход в Mini App (подпись Telegram)', async () => {
  const initData = signInit(N, 'nastya_tg');
  const unk = await api('tg/webapp-auth', { initData }); assert.equal(unk.j.linked, false);
  assert.equal((await api('tg/webapp-link', { initData }, nastya)).status, 200);
  const ok = await api('tg/webapp-auth', { initData }); assert.equal(ok.j.ok, true); assert.ok(ok.j.token);
  assert.equal((await api('me', undefined, ok.j.token)).j.user.name, 'Настя');
});
await t('подделанная подпись или старые данные — вход запрещён', async () => {
  const good = signInit(N, 'nastya_tg');
  assert.equal((await api('tg/webapp-auth', { initData: good.replace('nastya_tg', 'hacker') })).status, 401);
  assert.equal((await api('tg/webapp-auth', { initData: signInit(N, 'x', Math.floor(Date.now() / 1000) - 90000) })).status, 401);
  assert.equal((await api('tg/webapp-auth', { initData: 'user=%7B%7D' })).status, 401);
});
await t('/free: кнопки свободных смен; нажатие — смена ваша', async () => {
  await msg(A, '/free');
  const m = lastTo(A); assert.match(m.text, /Свободные смены/);
  const b = btns(m).find((x) => x.callback_data === `b|${D1}|1`); assert.ok(b, 'кнопка завтра 10–16');
  assert.ok(btns(m).some((x) => x.callback_data === 'bd|' + D1), 'кнопка «весь день»');
  await cb(A, `b|${D1}|1`);
  assert.equal(db.prepare('SELECT user_id FROM shifts WHERE date = ? AND slot_type_id = 1').get(D1).user_id, uid('alima'));
  assert.equal(calls.filter((c) => c.method === 'answerCallbackQuery').slice(-1)[0].text, '✅ Готово!');
  assert.match(lastTo(A).text, /Смена ваша/);
});
await t('«Весь день» — сразу 12 часов', async () => {
  await cb(A, 'bd|' + D2);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM shifts WHERE date = ? AND user_id = ?').get(D2, uid('alima')).c, 2);
  await msg(A, '/my');
  const m = lastTo(A); assert.match(m.text, /10:00–22:00<\/b> · 12 ч/); assert.match(m.text, /Итого: <b>3<\/b>/);
});
await t('чужую смену через бот не забрать', async () => {
  await cb(N, `b|${D1}|1`);
  const a = calls.filter((c) => c.method === 'answerCallbackQuery').slice(-1)[0];
  assert.equal(a.show_alert, true); assert.match(a.text, /Алима/);
});
await t('отмена с подтверждением → остальным приходит «Освободилась смена»', async () => {
  const id = db.prepare('SELECT id FROM shifts WHERE date = ? AND slot_type_id = 2').get(D2).id;
  await cb(A, 'x|' + id); assert.match(lastTo(A).text, /Отменить смену\?/);
  const before = sentTo(N).length;
  await cb(A, 'xx|' + id);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM shifts WHERE id = ?').get(id).c, 0);
  const fr = sentTo(N).slice(before).find((m) => /Освободилась смена/.test(m.text));
  assert.ok(fr, 'Настя получила рассылку'); assert.ok(btns(fr).some((x) => x.callback_data === `b|${D2}|2`));
  assert.ok(!sentTo(A).some((m) => /Освободилась/.test(m.text)), 'отменившему не шлём');
  await cb(N, `b|${D2}|2`);
  assert.equal(db.prepare('SELECT user_id FROM shifts WHERE date = ? AND slot_type_id = 2').get(D2).user_id, uid('nastya'));
});
await t('/my показывает, с кем вместе', async () => {
  await msg(A, '/my'); assert.match(lastTo(A).text, /вместе с: Настя \(16:00–22:00\)/);
});
await t('руководитель назначает/переназначает → уведомления обоим', async () => {
  await api('admin/assign', { date: D3, slot_type_id: 1, user_id: uid('alima') }, admin);
  assert.match(lastTo(A).text, /Вас назначили на смену/);
  await api('admin/assign', { date: D3, slot_type_id: 1, user_id: uid('nastya') }, admin);
  assert.match(lastTo(A).text, /Вас сняли со смены/); assert.match(lastTo(N).text, /Вас назначили/);
});
await t('выключил уведомления — личные не приходят', async () => {
  await api('tg/notify', { on: false }, alima);
  const before = sentTo(A).length;
  await api('admin/assign', { date: add(today, 4), slot_type_id: 1, user_id: uid('alima') }, admin);
  assert.equal(sentTo(A).length, before);
  await api('tg/notify', { on: true }, alima);
});
await t('напоминание перед сменой — один раз, без дублей', async () => {
  const now = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  const later = db.prepare('SELECT * FROM slot_types WHERE start_time > ? ORDER BY start_time LIMIT 1').get(now);
  await api('admin/settings', { remind_before: 720, remind_evening: '' }, admin);
  if (!later) { console.log('    (сегодня слотов впереди нет — проверка пропущена)'); return; }
  db.prepare("INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, start_time, end_time) VALUES (?,?,?,'booked',6,?,?)").run(today, later.id, uid('alima'), later.start_time, later.end_time);
  const before = sentTo(A).length;
  const r1 = (await api('admin/bot/run-reminders', {}, admin)).j; assert.ok(r1.sent >= 1);
  const m = sentTo(A).slice(before).find((x) => /Скоро смена/.test(x.text)); assert.ok(m); assert.ok(btns(m).some((x) => x.web_app && /v=rep/.test(x.web_app.url)));
  const r2 = (await api('admin/bot/run-reminders', {}, admin)).j; assert.equal(r2.sent, 0, 'повтор не шлётся');
});
await t('вечернее напоминание о завтрашней смене — один раз', async () => {
  await api('admin/settings', { remind_before: 0, remind_evening: '00:00' }, admin);
  const before = sentTo(A).length;
  await api('admin/bot/run-reminders', {}, admin);
  assert.ok(sentTo(A).slice(before).some((x) => /Завтра у вас смена/.test(x.text)));
  const n2 = sentTo(A).length; await api('admin/bot/run-reminders', {}, admin); assert.equal(sentTo(A).length, n2);
});
await t('Cron: обработчик scheduled работает', async () => {
  let p; await worker.scheduled({}, env, { waitUntil: (x) => (p = x) }); await p;
});
await t('в группе /chatid показывает ID чата', async () => {
  await msg(A, '/chatid', { id: -1005551112222, type: 'supergroup' });
  assert.match(lastTo(-1005551112222).text, /-1005551112222/);
});
await t('/today и меню отвечают', async () => {
  await msg(N, '/today'); assert.match(lastTo(N).text, /Сегодня/);
  await cb(N, 'menu'); assert.match(lastTo(N).text, /Привет, <b>Настя/);
});
await t('отвязка Telegram', async () => {
  await api('tg/unlink', {}, alima);
  await msg(A, '/my'); assert.match(lastTo(A).text, /откройте приложение/);
});
await t('статус бота для руководителя', async () => {
  const s = (await api('admin/bot/status', undefined, admin)).j;
  assert.equal(s.username, 'shifts_test_bot'); assert.equal(s.linked.length, 1); assert.equal(s.linked[0].name, 'Настя');
});

function signInit(id, username, authDate = Math.floor(Date.now() / 1000)) {
  const p = new URLSearchParams();
  p.set('auth_date', String(authDate)); p.set('query_id', 'AAH'); p.set('user', JSON.stringify({ id, first_name: 'Тест', username }));
  const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  p.set('hash', crypto.createHmac('sha256', key).update(dcs).digest('hex'));
  return p.toString();
}
console.log(`\nПройдено: ${passed}${process.exitCode ? ' — ЕСТЬ ОШИБКИ' : ' — всё ок'}`);
