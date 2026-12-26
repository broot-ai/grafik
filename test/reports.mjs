// Тесты отчётов и Telegram. Telegram подменён — проверяем, что и куда уходит.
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

// ---- подмена Telegram ----
const sent = [];
let tgDown = false, richOff = false, richPhotoOff = false, tgHang = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (!u.startsWith('https://api.telegram.org/')) return realFetch(url, init);
  const method = u.split('/').pop();
  let payload;
  if (init.body instanceof FormData) payload = Object.fromEntries([...init.body.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : { file: true, size: v.size }]));
  else payload = JSON.parse(init.body);
  sent.push({ method, token: u.split('/bot')[1].split('/')[0], ...payload });
  if (tgDown) return new Response(JSON.stringify({ ok: false, description: 'Bad Request: chat not found' }), { status: 400 });
  if (tgHang) await new Promise((res, rej) => { const t = setTimeout(res, tgHang); init.signal && init.signal.addEventListener('abort', () => { clearTimeout(t); rej(Object.assign(new Error('timeout'), { name: 'TimeoutError' })); }); });
  if (richPhotoOff && method === 'sendRichMessage' && init.body instanceof FormData) return new Response(JSON.stringify({ ok: false, description: 'Bad Request: media not supported' }), { status: 400 });
  if (method === 'sendRichMessage' && !(richOff)) return new Response(JSON.stringify({ ok: true, result: { message_id: 777 } }));
  if (richOff && method === 'sendRichMessage') return new Response(JSON.stringify({ ok: false, description: 'Not Found: method not found' }), { status: 404 });
  return new Response(JSON.stringify({ ok: true, result: {} }));
};

const worker = (await import('../worker.js')).default;
const TOKEN = '8989222195:AAFakeTokenForTestsOnly_0123456789abc';
const env = { DB };
const BASE = 'https://grafik.example.workers.dev';
async function call(path, body, token, extra = {}) {
  const headers = { ...(extra.headers || {}) };
  if (token) headers.authorization = 'Bearer ' + token;
  const init = { headers };
  if (body instanceof FormData) { init.method = 'POST'; init.body = body; }
  else if (body !== undefined) { init.method = 'POST'; headers['content-type'] = 'application/json'; init.body = JSON.stringify(body); }
  const res = await worker.fetch(new Request(BASE + path, init), env, extra.ectx);
  const t = await res.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: res.status, j };
}
const api = (p, b, t, x) => call('/api/' + p, b, t, x);
let n = 0;
const rid = () => 'test-' + String(++n).padStart(6, '0') + '-' + Math.random().toString(36).slice(2, 8);
const send = (tok, dept, data, extra = {}) => api('reports/send', { client_id: extra.id || rid(), dept, data }, tok);

let passed = 0;
async function t(name, fn) { try { await fn(); passed++; console.log('  ✓', name); } catch (e) { console.log('  ✗', name, '\n    ', e.message); process.exitCode = 1; } }

const admin = (await api('setup', { name: 'Сайфулла', login: 'boss', password: 'boss123' })).j.token;
await api('admin/users/create', { name: 'Алима', login: 'alima', password: 'pass1' }, admin);
await api('admin/users/create', { name: 'Настя', login: 'nastya', password: 'pass1' }, admin);
const alima = (await api('login', { login: 'alima', password: 'pass1' })).j.token;
const nastya = (await api('login', { login: 'nastya', password: 'pass1' })).j.token;

await t('без токена: отчёт сохраняется, но помечается «не ушло»', async () => {
  const r = await send(alima, 'vata', { cash: 100, cashless: 200, cups: 5 });
  assert.equal(r.status, 200); assert.equal(r.j.tg_ok, false); assert.match(r.j.tg_error, /токен/);
  assert.equal(sent.length, 0);
});
await t('неверный токен не принимается в настройках', async () => {
  assert.equal((await api('admin/settings', { tg_token: 'abc' }, admin)).status, 400);
});
await t('токен сохраняется и НЕ возвращается ни в одном ответе', async () => {
  assert.equal((await api('admin/settings', { tg_token: TOKEN }, admin)).status, 200);
  const ov = await api('admin/overview', undefined, admin);
  assert.equal(ov.j.tg.token_saved, true);
  const all = JSON.stringify(ov.j) + JSON.stringify((await api('admin/history', undefined, admin)).j) + JSON.stringify((await api('reports/context', undefined, alima)).j);
  assert.ok(!all.includes('AAFake'), 'токен утёк в ответ API');
  const html = (await call('/')).j; assert.ok(!html.includes('AAFake') && !html.includes('api.telegram.org'));
});
await t('сотруднику настройки Telegram недоступны', async () => {
  assert.equal((await api('admin/settings', { tg_token: TOKEN }, alima)).status, 403);
  assert.equal((await api('admin/tg/send', { dept: 'vata', text: 'x' }, alima)).status, 403);
});

await t('Машинки, 1-й отчёт: «в период» = клиентов общее; итоги считает сервер', async () => {
  sent.length = 0;
  const r = await send(alima, 'machines', { cash: '1500', cashless: '2500,5', promo: 3, clients: 40, cartCash: 300, cartCashless: 200, cartClients: 10, raffle: 4, period: 999 });
  assert.equal(r.status, 200, JSON.stringify(r.j)); assert.equal(r.j.tg_ok, true);
  assert.equal(r.j.values.period, 40, 'ручное значение 999 без флага игнорируется'); assert.equal(r.j.values.total, 4000.5);
  assert.equal(r.j.values.cartPeriod, 10); assert.equal(r.j.values.cartTotal, 500);
  const m = sent[0]; assert.equal(m.method, 'sendRichMessage'); assert.equal(m.chat_id, '-5081784447'); assert.equal(m.token, TOKEN);
  assert.equal(sent.length, 1);
  const h = m.rich_message.html;
  // настоящая таблица Telegram (Rich Message): заголовок, столбцы «Машинки | Тележки», итог
  assert.match(h, /^<h3>🏎 Машинки — отчёт на \d\d:\d\d<\/h3>/);
  assert.match(h, /<table bordered striped><caption>Касса и прокаты<\/caption>/);
  assert.match(h, /<th align="right">🏎 Машинки<\/th><th align="right">🛒 Тележки<\/th>/);
  assert.match(h, /<tr><td>💵 Нал<\/td><td align="right">1 500<\/td><td align="right">300<\/td><\/tr>/);
  assert.match(h, /<td>💳 Б\/н<\/td><td align="right">2 500,5<\/td>/);
  assert.match(h, /<td>⏱ В период<\/td><td align="right">40<\/td><td align="right">10<\/td>/);
  assert.match(h, /<th align="left">Итог<\/th><th align="right">4 000,5 ₽<\/th><th align="right">500 ₽<\/th>/);
  assert.match(h, /<td>🎁 Прокатов акции<\/td><td align="right"><b>3<\/b><\/td>/);
  assert.match(h, /<blockquote><b>💰 Всего: 4 500,5 ₽<\/b><\/blockquote>/); assert.match(h, /👤 <b>Алима<\/b>/); assert.match(h, /<footer>/);
  // теги сбалансированы
  for (const tag of ['table', 'tr', 'td', 'th', 'h3', 'p', 'blockquote', 'footer', 'caption']) assert.equal((h.match(new RegExp('<' + tag + '[ >]', 'g')) || []).length, (h.match(new RegExp('</' + tag + '>', 'g')) || []).length, tag);
});
await t('если Telegram не принял Rich Message — уходит обычное сообщение со столбцами', async () => {
  sent.length = 0; richOff = true;
  const r = await send(alima, 'vata', { cash: 100, cashless: 50, cups: 2 });
  richOff = false;
  assert.equal(r.j.tg_ok, true);
  assert.deepEqual(sent.map((x) => x.method), ['sendRichMessage', 'sendMessage']);
  assert.equal(sent[1].parse_mode, 'HTML'); assert.match(sent[1].text, /<pre>[\s\S]*Итого\s+150<\/pre>/);
});
await t('2-й отчёт С ДРУГОГО телефона (Настя): «в период» = разница с прошлым отчётом', async () => {
  const r = await send(nastya, 'machines', { cash: 3000, cashless: 4000, promo: 5, clients: 95, cartCash: 400, cartCashless: 300, cartClients: 18, raffle: 4 });
  assert.equal(r.j.values.period, 55); assert.equal(r.j.values.cartPeriod, 8);
});
await t('клиентов меньше, чем в прошлом отчёте → отклоняется с понятной ошибкой', async () => {
  const r = await send(alima, 'machines', { clients: 90, cartClients: 20 });
  assert.equal(r.status, 400); assert.match(r.j.error, /меньше.*95/);
});
await t('ручное «в период» принимается как есть', async () => {
  const r = await send(alima, 'machines', { clients: 90, cartClients: 20, period: 7, periodManual: true });
  assert.equal(r.status, 200); assert.equal(r.j.values.period, 7); assert.equal(r.j.values.periodManual, true); assert.equal(r.j.values.cartPeriod, 2);
});
await t('двойное нажатие (тот же client_id) → один отчёт, одно сообщение', async () => {
  const before = sent.length;
  const id = rid();
  const [a, b] = await Promise.all([send(alima, 'vata', { cash: 1, cups: 1 }, { id }), send(alima, 'vata', { cash: 1, cups: 1 }, { id })]);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM reports WHERE client_id = ?').get(id).c, 1);
  assert.equal(sent.length - before, 1);
  assert.ok(a.j.already || b.j.already);
});
await t('неверные числа отклоняются', async () => {
  assert.equal((await send(alima, 'vata', { cash: -5 })).status, 400);
  assert.equal((await send(alima, 'vata', { cups: 2.5 })).status, 400);
  assert.equal((await send(alima, 'vata', { cash: 'abc' })).status, 400);
  assert.equal((await send(alima, 'other', {})).status, 400);
});
await t('Вата: формат сообщения как раньше + кто отправил, чат Ваты', async () => {
  sent.length = 0;
  await send(alima, 'vata', { cash: 500, cashless: 700, cups: 12 });
  const m = sent[0]; assert.equal(m.chat_id, '-5096610552'); assert.equal(m.method, 'sendRichMessage');
  const h = m.rich_message.html;
  assert.match(h, /<h3>🍭 Вата — отчёт на/); assert.match(h, /<td>💵 Нал<\/td><td align="right">500 ₽<\/td>/); assert.match(h, /<td>💳 Б\/н<\/td><td align="right">700 ₽<\/td>/);
  assert.match(h, /<td>🥤 Стаканов<\/td><td align="right">12<\/td>/); assert.match(h, /<th align="left">Итого<\/th><th align="right">1 200 ₽<\/th>/); assert.match(h, /👤 <b>Алима<\/b>/);
});

await t('фото: multipart с того же сайта → фото чека внутри Rich Message по ссылке', async () => {
  sent.length = 0;
  const fd = new FormData();
  fd.append('client_id', rid()); fd.append('dept', 'vata'); fd.append('data', JSON.stringify({ cash: 1, cashless: 2, cups: 3 }));
  fd.append('photo', new Blob([new Uint8Array(2048)], { type: 'image/jpeg' }), 'c.jpg');
  const r = await api('reports/send', fd, alima, { headers: { origin: BASE } });
  assert.equal(r.status, 200, JSON.stringify(r.j)); assert.equal(r.j.tg_ok, true);
  // фото загружается файлом вместе с сообщением (не ссылкой) — одно сообщение: таблица + чек
  assert.equal(sent.length, 1); assert.equal(sent[0].method, 'sendRichMessage');
  assert.equal(sent[0].check.file, true); assert.equal(sent[0].check.size, 2048);
  const rm = JSON.parse(sent[0].rich_message);
  assert.deepEqual(rm.media, [{ id: 'check', media: { type: 'photo', media: 'attach://check' } }]);
  assert.match(rm.html, /<figure><img src="tg:\/\/photo\?id=check"\/><figcaption>🧾 Чек<\/figcaption><\/figure>/);
  assert.match(rm.html, /<h3>🍭 Вата — отчёт на/);
  // если Telegram не принял фото внутри сообщения: таблица + фото ответом на неё
  sent.length = 0; richPhotoOff = true;
  const mk = (n) => { const f = new FormData(); f.append('client_id', rid()); f.append('dept', 'vata'); f.append('data', JSON.stringify({ cash: 1, cashless: 2, cups: 3 })); f.append('photo', new Blob([new Uint8Array(n)], { type: 'image/jpeg' }), 'c.jpg'); return f; };
  const r2 = await api('reports/send', mk(1500), alima, { headers: { origin: BASE } }); richPhotoOff = false;
  assert.equal(r2.j.tg_ok, true);
  assert.deepEqual(sent.map((x) => x.method), ['sendRichMessage', 'sendRichMessage', 'sendPhoto']);
  assert.equal(sent[2].photo.file, true); assert.equal(JSON.parse(sent[2].reply_parameters).message_id, 777);
  // если Rich Message совсем не работает — старый способ: фото с подписью
  sent.length = 0; richOff = true;
  await api('reports/send', mk(1024), alima, { headers: { origin: BASE } }); richOff = false;
  assert.equal(sent[2].method, 'sendPhoto'); assert.equal(sent[2].photo.file, true); assert.match(sent[2].caption, /Итого\s+3<\/pre>/);
});
await t('«Повторить» отправляет отчёт вместе с фото чека', async () => {
  const last = (await api('reports/context', undefined, alima)).j.reports.filter((x) => x.has_photo).pop();
  sent.length = 0;
  const r = await api('reports/resend', { id: last.id }, alima);
  assert.equal(r.status, 200, JSON.stringify(r.j)); assert.equal(r.j.with_photo, true);
  assert.equal(sent[0].method, 'sendRichMessage'); assert.equal(sent[0].check.file, true);
  assert.match(JSON.parse(sent[0].rich_message).html, /отправлено повторно<\/footer>/);
});
await t('Telegram «завис» — отправка прерывается по таймауту, отчёт сохранён с понятной ошибкой', async () => {
  tgHang = 60000; sent.length = 0;
  const realTimeout = AbortSignal.timeout; AbortSignal.timeout = () => realTimeout.call(AbortSignal, 30);
  const r = await send(alima, 'vata', { cash: 5, cashless: 5, cups: 1 });
  AbortSignal.timeout = realTimeout; tgHang = 0;
  assert.equal(r.status, 200); assert.equal(r.j.tg_ok, false); assert.match(r.j.tg_error, /не ответил/);
  const st = (await api('reports/status?id=' + r.j.id, undefined, alima)).j;
  assert.equal(st.found, true); assert.equal(st.pending, false); assert.equal(st.tg_ok, false);
});
await t('медленный Telegram: телефон получает ответ через 8 с («отправляется»), сервер доотправляет сам', async () => {
  const bg = []; const ectx = { waitUntil: (p) => bg.push(p) };
  tgHang = 9500; const t0 = Date.now();
  const r = await api('reports/send', { client_id: rid(), dept: 'vata', data: { cash: 9, cashless: 1, cups: 1 } }, alima, { ectx });
  const waited = Date.now() - t0;
  assert.equal(r.j.pending, true); assert.ok(waited >= 7900 && waited < 9400, 'ждали ' + waited);
  assert.equal((await api('reports/status?id=' + r.j.id, undefined, alima)).j.pending, true);
  await Promise.all(bg); tgHang = 0;
  const st = (await api('reports/status?id=' + r.j.id, undefined, alima)).j;
  assert.equal(st.pending, false); assert.equal(st.tg_ok, true);
});
await t('статус отчёта по client_id: повторное нажатие не создаёт дубль и не пугает «не отправлено»', async () => {
  const cid = rid();
  const a = await send(alima, 'vata', { cash: 7, cashless: 3, cups: 1 }, { id: cid });
  const st = (await api('reports/status?cid=' + cid, undefined, alima)).j; assert.equal(st.found, true); assert.equal(st.tg_ok, true); assert.equal(st.id, a.j.id);
  // «зависшая» отправка (фон оборвался) через 3 минуты считается неудачной
  db.prepare("UPDATE reports SET tg_state = 'sending', tg_ok = 0, created_at = datetime('now', '-10 minutes') WHERE id = ?").run(a.j.id);
  const st2 = (await api('reports/status?id=' + a.j.id, undefined, alima)).j; assert.equal(st2.pending, false); assert.match(st2.tg_error, /Повторить/);
  db.prepare("UPDATE reports SET tg_state = 'sending', created_at = datetime('now') WHERE id = ?").run(a.j.id);
  const dup = await send(alima, 'vata', { cash: 7, cashless: 3, cups: 1 }, { id: cid }); assert.equal(dup.j.already, true); assert.equal(dup.j.pending, true);
  assert.equal((await api('reports/status?cid=nope-nope-nope', undefined, alima)).j.found, false);
  assert.equal((await api('reports/status?id=' + a.j.id, undefined, nastya)).status, 403);
  db.prepare("UPDATE reports SET tg_state = 'ok', tg_ok = 1 WHERE id = ?").run(a.j.id);
});
await t('фото с чужого сайта отклоняется (защита от подделки)', async () => {
  const fd = new FormData(); fd.append('client_id', rid()); fd.append('dept', 'vata'); fd.append('data', '{}');
  assert.equal((await api('reports/send', fd, alima, { headers: { origin: 'https://evil.example' } })).status, 403);
});
await t('не картинка вместо фото отклоняется', async () => {
  const fd = new FormData(); fd.append('client_id', rid()); fd.append('dept', 'vata'); fd.append('data', '{}');
  fd.append('photo', new Blob(['x'], { type: 'application/pdf' }), 'a.pdf');
  assert.equal((await api('reports/send', fd, alima, { headers: { origin: BASE } })).status, 400);
});
await t('«фото обязательно» + время фото наступило → без фото не принимается', async () => {
  await api('admin/settings', { photo_from: '00:00', photo_required: true }, admin);
  const r = await send(alima, 'vata', { cash: 1 }); assert.equal(r.status, 400); assert.match(r.j.error, /фото/);
  const c = (await api('reports/context', undefined, alima)).j; assert.equal(c.photo_time, true); assert.equal(c.photo_required, true);
  await api('admin/settings', { photo_from: '23:59', photo_required: false }, admin);
});

await t('Telegram недоступен: отчёт сохранён, можно повторить; чужой повторить нельзя', async () => {
  tgDown = true;
  const r = await send(alima, 'vata', { cash: 10, cups: 1 });
  assert.equal(r.status, 200); assert.equal(r.j.tg_ok, false); assert.match(r.j.tg_error, /chat not found/);
  assert.equal((await api('reports/resend', { id: r.j.id }, alima)).status, 502);
  tgDown = false;
  assert.equal((await api('reports/resend', { id: r.j.id }, nastya)).status, 403);
  assert.equal((await api('reports/resend', { id: r.j.id }, alima)).status, 200);
  assert.equal(db.prepare('SELECT tg_ok FROM reports WHERE id = ?').get(r.j.id).tg_ok, 1);
});

await t('открытие отдела: оба чата, затем повтор требует подтверждения', async () => {
  sent.length = 0;
  const r = await api('dept/open', { dept: 'both' }, alima);
  assert.equal(r.j.ok, true); assert.equal(sent.length, 2);
  assert.deepEqual(sent.map((s) => s.chat_id).sort(), ['-5081784447', '-5096610552']);
  assert.equal(sent[0].method, 'sendRichMessage');
  assert.match(sent[0].rich_message.html, /<h3>✅ (Машинки|Вата) — отдел открыт<\/h3><table bordered compact><tr><td>🕘 Время<\/td><td align="right"><b>\d\d:\d\d<\/b><\/td><\/tr><tr><td>👤 Открыл\(а\)<\/td><td align="right"><b>Алима<\/b>/);
  const again = await api('dept/open', { dept: 'vata' }, nastya);
  assert.equal(again.j.need_confirm, true); assert.equal(again.j.existing[0].user_name, 'Алима'); assert.equal(sent.length, 2);
  const forced = await api('dept/open', { dept: 'vata', force: true }, nastya); assert.equal(forced.j.ok, true); assert.equal(sent.length, 3);
});
await t('контекст для формы: прошлый отчёт, открытия, отчёты дня', async () => {
  const c = (await api('reports/context', undefined, nastya)).j;
  assert.equal(c.last.machines.clients, 90); assert.equal(c.last.machines.user_name, 'Алима');
  assert.equal(c.opens.length, 3); assert.ok(c.reports.length >= 6); assert.equal(c.tg_ready, true);
});

await t('админ: отчёты за день, удаление влияет на следующий расчёт', async () => {
  const r = (await api('admin/reports?dept=machines', undefined, admin)).j;
  assert.equal(r.reports.length, 3);
  const lastId = r.reports[2].id; // ручной отчёт (clients 90)
  assert.equal((await api('admin/reports/delete', { id: lastId }, admin)).status, 200);
  const nx = await send(alima, 'machines', { clients: 100, cartClients: 20 });
  assert.equal(nx.j.values.period, 5, 'считается от 95, т.к. отчёт с 90 удалён');
  assert.equal((await api('admin/reports', undefined, alima)).status, 403);
});
await t('админ: сообщение в чат и проверка связи', async () => {
  sent.length = 0;
  assert.equal((await api('admin/tg/send', { dept: 'vata', text: 'Завтра санитарный день' }, admin)).status, 200);
  assert.equal(sent[0].text, 'Завтра санитарный день'); assert.equal(sent[0].chat_id, '-5096610552');
  assert.equal((await api('admin/tg/send', { dept: 'vata', text: '   ' }, admin)).status, 400);
  const tst = (await api('admin/tg/test', {}, admin)).j; assert.ok(tst.results.machines.ok && tst.results.vata.ok);
});
await t('ID чата проверяется', async () => {
  assert.equal((await api('admin/settings', { tg_chat_vata: 'привет' }, admin)).status, 400);
  assert.equal((await api('admin/settings', { tg_chat_vata: '-1001234567890' }, admin)).status, 200);
});
await t('секрет Cloudflare важнее токена из настроек', async () => {
  env.TELEGRAM_BOT_TOKEN = '111111:SECRETfromCloudflareEnvTokenValue_xyz';
  sent.length = 0; await send(alima, 'vata', { cash: 1 });
  assert.equal(sent[0].token, env.TELEGRAM_BOT_TOKEN);
  assert.equal((await api('admin/overview', undefined, admin)).j.tg.token_env, true);
});
await t('подсказка «к кому обращаться» видна на экране входа', async () => {
  const s = (await api('state')).j; assert.match(s.support_note, /Сайфулле/);
});
await t('журнал пишет отчёты и открытия', async () => {
  const h = (await api('admin/history', undefined, admin)).j.items.map((x) => x.action);
  for (const a of ['report_send', 'dept_open', 'report_delete', 'tg_message']) assert.ok(h.includes(a), a);
});

await t('объявление из очереди уходит в обе группы ровно один раз', async () => {
  sent.length = 0;
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('announce_queue', ?)").run(JSON.stringify([{ depts: ['vata', 'machines'], html: '<h3>🔄 Бот обновлён</h3>', text: 'Бот обновлён' }]));
  await api('state', undefined, alima);
  await api('state', undefined, alima);
  const m = sent.filter((x) => x.method === 'sendRichMessage');
  const chat = (k) => db.prepare('SELECT value FROM settings WHERE key = ?').get(k).value;
  assert.deepEqual(m.map((x) => String(x.chat_id)).sort(), [chat('tg_chat_machines'), chat('tg_chat_vata')].sort());
  assert.equal(m[0].rich_message.html, '<h3>🔄 Бот обновлён</h3>');
  assert.equal(db.prepare("SELECT value FROM settings WHERE key = 'announce_queue'").get().value, '');
});
console.log(`\nПройдено: ${passed}${process.exitCode ? ' — ЕСТЬ ОШИБКИ' : ' — всё ок'}`);
