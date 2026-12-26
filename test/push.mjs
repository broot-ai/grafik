// Тесты системных уведомлений PWA (Web Push): тест сам играет роль телефона — расшифровывает уведомления по стандарту RFC 8291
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

// «Телефоны»: у каждого свой ключ шифрования и адрес push-сервиса
const devices = {};
const inbox = [];
let gone = new Set();
function makeDevice(name) {
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const auth = crypto.randomBytes(16);
  const endpoint = `https://fcm.googleapis.com/fcm/send/${name}-${crypto.randomBytes(6).toString('hex')}`;
  devices[endpoint] = { name, ecdh, auth };
  return { endpoint, keys: { p256dh: ecdh.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } };
}
function decrypt(dev, body) {
  const salt = body.subarray(0, 16), rs = body.readUInt32BE(16), idlen = body[20];
  const asPub = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
  assert.equal(rs, 4096); assert.equal(idlen, 65);
  const shared = dev.ecdh.computeSecret(asPub);
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), dev.ecdh.getPublicKey(), asPub]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, dev.auth, info, 32));
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  let pt = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  let i = pt.length - 1; while (pt[i] === 0) i--; assert.equal(pt[i], 2, 'разделитель последней записи');
  return JSON.parse(pt.subarray(0, i).toString());
}
function verifyVapid(auth, endpoint) {
  const m = auth.match(/^vapid t=([^,]+), k=(.+)$/); assert.ok(m, 'заголовок VAPID');
  const [h, p, sig] = m[1].split('.');
  const raw = Buffer.from(m[2], 'base64url'); assert.equal(raw.length, 65);
  const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') }, format: 'jwk' });
  assert.ok(crypto.verify('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')), 'подпись VAPID верна');
  const claims = JSON.parse(Buffer.from(p, 'base64url'));
  assert.equal(claims.aud, new URL(endpoint).origin); assert.ok(claims.exp > Date.now() / 1000); assert.match(claims.sub, /^mailto:/);
  return m[2];
}
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (devices[u]) {
    if (gone.has(u)) return new Response('', { status: 410 });
    assert.equal(init.headers['Content-Encoding'], 'aes128gcm');
    const key = verifyVapid(init.headers.Authorization, u);
    const msg = decrypt(devices[u], Buffer.from(init.body));
    inbox.push({ to: devices[u].name, key, ...msg });
    return new Response('', { status: 201 });
  }
  return new Response(JSON.stringify({ ok: true, result: {} }));
};
const worker = (await import('../worker.js')).default;
const env = { DB };
async function api(path, body, token) {
  const h = {}; if (token) h.authorization = 'Bearer ' + token;
  const init = { headers: h, method: body !== undefined ? 'POST' : 'GET' };
  if (body !== undefined) { h['content-type'] = 'application/json'; init.body = JSON.stringify(body); }
  const res = await worker.fetch(new Request('https://grafik.example.workers.dev/api/' + path, init), env);
  const t = await res.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: res.status, j };
}
let passed = 0;
async function t(name, fn) { try { await fn(); passed++; console.log('  ✓', name); } catch (e) { console.log('  ✗', name, '\n    ', e.stack.split('\n').slice(0, 3).join(' ')); process.exitCode = 1; } }
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yekaterinburg', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const add = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const got = (who) => inbox.filter((m) => m.to === who);
const last = (who) => got(who).slice(-1)[0];

const boss = (await api('setup', { name: 'Сайфулла', login: 'boss', password: 'boss123' })).j.token;
const mk = async (name, perms) => { const r = await api('admin/users/create', { name, perms }, boss); return { id: r.j.id, tok: (await api('invite/accept', { token: r.j.invite.url.split('/i/')[1] })).j.token }; };
const alima = await mk('Алима', ['book', 'cancel', 'open_dept', 'report_vata']);
const nastya = await mk('Настя', ['book', 'cancel', 'open_dept']);
const timur = await mk('Тимур', ['report_vata']); // стажёр: смены не забирает
let vapidKey;

await t('ключ для подписки, требование включить уведомления (по умолчанию да)', async () => {
  const r = (await api('push/info', undefined, alima.tok)).j;
  assert.equal(Buffer.from(r.key, 'base64url').length, 65); assert.equal(r.required, true);
  assert.deepEqual(Object.keys(r.types), ['taken', 'free', 'open', 'mine', 'remind']); assert.equal(r.devices, 0);
  vapidKey = r.key;
  assert.equal((await api('push/info', undefined, nastya.tok)).j.key, vapidKey, 'ключ один на всю систему');
});
await t('неверная подписка отклоняется', async () => {
  assert.equal((await api('push/subscribe', { endpoint: 'http://x', keys: {} }, alima.tok)).status, 400);
  assert.equal((await api('push/subscribe', { endpoint: 'https://fcm.googleapis.com/x/abc', keys: { p256dh: 'AAAA', auth: 'BBBB' } }, alima.tok)).status, 400);
});
const phoneA = makeDevice('alima-phone'), laptopA = makeDevice('alima-laptop'), phoneN = makeDevice('nastya'), phoneT = makeDevice('timur'), phoneB = makeDevice('boss');
await t('подписка устройств', async () => {
  for (const [d, tok] of [[phoneA, alima.tok], [laptopA, alima.tok], [phoneN, nastya.tok], [phoneT, timur.tok], [phoneB, boss]]) assert.equal((await api('push/subscribe', d, tok)).status, 200);
  assert.equal((await api('push/info', undefined, alima.tok)).j.devices, 2);
  assert.equal((await api('push/subscribe', phoneA, alima.tok)).status, 200, 'повторная подписка не дублирует');
  assert.equal((await api('push/info', undefined, alima.tok)).j.devices, 2);
});
await t('тестовое уведомление расшифровывается на телефоне, подпись VAPID верна', async () => {
  const r = (await api('push/test', {}, alima.tok)).j;
  assert.equal(r.sent, 2); assert.equal(r.failed, 0);
  assert.equal(last('alima-phone').title, 'Уведомления работают'); assert.equal(last('alima-laptop').key, vapidKey);
});
await t('«взял смену»: Настя забрала → придёт всем, кроме неё', async () => {
  inbox.length = 0;
  assert.equal((await api('book', { date: add(today, 2), slot_type_id: 1 }, nastya.tok)).status, 200);
  const m = last('alima-phone'); assert.equal(m.title, 'Вата: смену взяли'); assert.match(m.body, /^Настя — .*10:00–16:00/); assert.equal(m.type, 'taken');
  assert.ok(m.url.includes('d=' + add(today, 2)));
  assert.equal(got('nastya').length, 0, 'себе не шлём'); assert.ok(got('boss').length && got('timur').length);
});
await t('выключил «взял смену» в настройках — не приходит', async () => {
  await api('push/prefs', { taken: false }, alima.tok);
  inbox.length = 0;
  await api('book', { date: add(today, 2), slot_type_id: 2 }, nastya.tok);
  assert.equal(got('alima-phone').length, 0); assert.ok(got('boss').length);
  await api('push/prefs', { taken: true }, alima.tok);
});
await t('«освободилась смена» с кнопкой «Забрать» — только тем, кто может забирать', async () => {
  inbox.length = 0;
  const id = db.prepare('SELECT id FROM shifts WHERE date = ? AND slot_type_id = 1').get(add(today, 2)).id;
  assert.equal((await api('cancel', { shift_id: id }, nastya.tok)).status, 200);
  const m = last('alima-phone'); assert.equal(m.title, 'Освободилась смена'); assert.deepEqual(m.actions, [{ action: 'take', title: 'Забрать' }]);
  assert.ok(m.url.includes('&s=1'));
  assert.equal(got('timur').length, 0, 'стажёру без права «забирать» не шлём'); assert.equal(got('nastya').length, 0);
});
await t('«вас назначили / сняли» — лично человеку', async () => {
  inbox.length = 0;
  await api('admin/assign', { date: add(today, 3), slot_type_id: 1, user_id: alima.id }, boss);
  assert.equal(last('alima-phone').title, 'Вас назначили на смену'); assert.equal(got('nastya').length, 0);
  await api('admin/assign', { date: add(today, 3), slot_type_id: 1, user_id: nastya.id }, boss);
  assert.equal(last('alima-phone').title, 'Вас сняли со смены'); assert.equal(last('nastya').title, 'Вас назначили на смену');
});
await t('«отдел открыт» — всем, кроме открывшего', async () => {
  inbox.length = 0;
  assert.equal((await api('dept/open', { dept: 'vata' }, alima.tok)).status, 200);
  assert.equal(last('nastya').title, 'Отдел открыт'); assert.match(last('nastya').body, /Вата — Алима/);
  assert.equal(got('alima-phone').length, 0);
});
await t('напоминание перед сменой и вечером — через систему уведомлений, один раз', async () => {
  const now = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Yekaterinburg', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  await api('admin/settings', { remind_before: 720, remind_evening: '00:00' }, boss);
  await api('admin/assign', { date: add(today, 1), slot_type_id: 2, user_id: alima.id }, boss);
  const later = db.prepare('SELECT * FROM slot_types WHERE start_time > ? ORDER BY start_time LIMIT 1').get(now);
  if (later) db.prepare("INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, start_time, end_time) VALUES (?,?,?,'booked',6,?,?)").run(today, later.id, alima.id, later.start_time, later.end_time);
  inbox.length = 0;
  await api('admin/bot/run-reminders', {}, boss);
  if (later) assert.ok(got('alima-phone').some((m) => /^Скоро смена/.test(m.title)));
  assert.ok(got('alima-phone').some((m) => m.title === 'Завтра у вас смена'));
  const n = inbox.length; await api('admin/bot/run-reminders', {}, boss); assert.equal(inbox.length, n, 'без повторов');
});
await t('отписанное устройство (410) удаляется само', async () => {
  gone.add(laptopA.endpoint);
  await api('push/test', {}, alima.tok);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM push_subs WHERE endpoint = ?').get(laptopA.endpoint).c, 0);
  assert.equal((await api('push/info', undefined, alima.tok)).j.devices, 1);
});
await t('руководитель может отключить обязательность', async () => {
  await api('admin/settings', { push_required: false }, boss);
  assert.equal((await api('push/info', undefined, alima.tok)).j.required, false);
  assert.equal((await api('admin/settings', { push_required: true }, alima.tok)).status, 403);
  await api('admin/settings', { push_required: true }, boss);
});
await t('service worker показывает уведомления и открывает нужный день', async () => {
  const sw = await (await worker.fetch(new Request('https://grafik.example.workers.dev/sw.js'), env)).text();
  assert.match(sw, /addEventListener\('push'/); assert.match(sw, /showNotification/); assert.match(sw, /notificationclick/);
  const b = await worker.fetch(new Request('https://grafik.example.workers.dev/badge-96.png'), env);
  assert.equal(b.headers.get('content-type'), 'image/png');
});
console.log(`\nПройдено: ${passed}${process.exitCode ? ' — ЕСТЬ ОШИБКИ' : ' — всё ок'}`);
