// ============================================================
//  График смен — Cloudflare Worker + D1
//  Один файл: сервер (API) + интерфейс (HTML внутри).
//  Нужна привязка D1 с именем DB. Таблицы создаются сами.
// ============================================================

/* __HTML__ */

const SESSION_DAYS = 30;
const PALETTE = ['#2563eb', '#9333ea', '#db2777', '#ea580c', '#0891b2', '#65a30d', '#ca8a04', '#4f46e5', '#0d9488', '#be123c'];

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     name TEXT NOT NULL,
     login TEXT NOT NULL UNIQUE COLLATE NOCASE,
     pass_hash TEXT NOT NULL,
     salt TEXT NOT NULL,
     role TEXT NOT NULL DEFAULT 'employee',
     active INTEGER NOT NULL DEFAULT 1,
     color TEXT,
     created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS sessions (
     token_hash TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL,
     expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS slot_types (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     start_time TEXT NOT NULL,
     end_time TEXT NOT NULL,
     sort INTEGER NOT NULL DEFAULT 0,
     active INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS shifts (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     date TEXT NOT NULL,
     slot_type_id INTEGER NOT NULL,
     user_id INTEGER NOT NULL,
     status TEXT NOT NULL DEFAULT 'booked',
     planned_hours REAL NOT NULL,
     actual_hours REAL,
     start_time TEXT NOT NULL,
     end_time TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     updated_at TEXT NOT NULL DEFAULT (datetime('now')),
     UNIQUE(date, slot_type_id))`,
  `CREATE INDEX IF NOT EXISTS idx_shifts_user_date ON shifts(user_id, date)`,
  `CREATE INDEX IF NOT EXISTS idx_shifts_date ON shifts(date)`,
  `CREATE TABLE IF NOT EXISTS history (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     ts TEXT NOT NULL DEFAULT (datetime('now')),
     actor_id INTEGER,
     action TEXT NOT NULL,
     shift_date TEXT,
     slot_label TEXT,
     user_id INTEGER,
     details TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_history_user ON history(user_id, id)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS login_fails (login TEXT PRIMARY KEY, fails INTEGER NOT NULL, until INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS reports (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     client_id TEXT UNIQUE,
     date TEXT NOT NULL,
     dept TEXT NOT NULL,
     user_id INTEGER NOT NULL,
     report_time TEXT NOT NULL,
     data TEXT NOT NULL,
     total REAL NOT NULL DEFAULT 0,
     clients INTEGER,
     cart_clients INTEGER,
     has_photo INTEGER NOT NULL DEFAULT 0,
     tg_ok INTEGER NOT NULL DEFAULT 0,
     tg_error TEXT,
     created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_reports_day ON reports(date, dept, id)`,
  `CREATE TABLE IF NOT EXISTS dept_events (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     date TEXT NOT NULL,
     dept TEXT NOT NULL,
     user_id INTEGER NOT NULL,
     time TEXT NOT NULL,
     tg_ok INTEGER NOT NULL DEFAULT 0,
     tg_error TEXT,
     created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_dept_events_day ON dept_events(date, dept)`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES
     ('version','1'), ('lock_past','1'), ('timezone','Asia/Yekaterinburg'), ('title','График смен'),
     ('tg_chat_machines','-5081784447'), ('tg_chat_vata','-5096610552'),
     ('photo_from','21:50'), ('photo_required','0'), ('raffle_default','4'),
     ('support_note','Если возникли проблемы с отправкой отчёта — обращайтесь к Сайфулле'),
     ('remind_before','60'), ('remind_evening','20:00'), ('notify_free','1')`,
  `CREATE TABLE IF NOT EXISTS tg_links (code TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS notify_log (key TEXT PRIMARY KEY, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS invites (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_by INTEGER, created_at INTEGER NOT NULL, expires INTEGER NOT NULL, used_at INTEGER, uses INTEGER NOT NULL DEFAULT 0)`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('owner_tg_id', '6254951831')`,
  // временные файлы для скачивания (Excel): в Telegram и в приложении на iPhone скачать можно только по обычной ссылке
  `CREATE TABLE IF NOT EXISTS exports (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL, data BLOB NOT NULL, created INTEGER NOT NULL)`,
  // фото чеков для отчётов: Telegram забирает картинку по ссылке (так требует sendRichMessage)
  `CREATE TABLE IF NOT EXISTS pics (token TEXT PRIMARY KEY, data BLOB NOT NULL, type TEXT NOT NULL, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, user_id INTEGER NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created INTEGER NOT NULL, last_ok INTEGER, fails INTEGER NOT NULL DEFAULT 0, ua TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_push_user ON push_subs(user_id)`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('push_required', '1')`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('rate', '208'), ('tg_chat_log', ''), ('pub_changes', '1')`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('m_open', '10:00'), ('m_close', '22:00'), ('m_cap', '2')`,
  `INSERT OR IGNORE INTO settings (key, value) SELECT 'tg_chat_log_vata', value FROM settings WHERE key = 'tg_chat_log' AND value != ''`,
  `INSERT INTO slot_types (start_time, end_time, sort)
     SELECT * FROM (SELECT '10:00','16:00',1 UNION ALL SELECT '16:00','22:00',2)
     WHERE NOT EXISTS (SELECT 1 FROM slot_types)`,
];

let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  // Новые поля для уже существующей базы: если поле есть — SQLite вернёт ошибку, её пропускаем
  for (const m of [
    'ALTER TABLE users ADD COLUMN tg_id INTEGER',
    'ALTER TABLE users ADD COLUMN tg_username TEXT',
    'ALTER TABLE users ADD COLUMN tg_notify INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE users ADD COLUMN perms TEXT',
    'ALTER TABLE users ADD COLUMN last_seen INTEGER',
    'ALTER TABLE users ADD COLUMN notif TEXT',
    'ALTER TABLE shifts ADD COLUMN cut_hours REAL',
    'ALTER TABLE shifts ADD COLUMN cut_reason TEXT',
    'ALTER TABLE shifts ADD COLUMN cut_by INTEGER',
    // отделы: Вата (слоты 10–16 / 16–22) и Машинки (часы выбираются свободно). Всё, что было до этого, — Вата.
    "ALTER TABLE users ADD COLUMN dept TEXT NOT NULL DEFAULT 'vata'",
    "ALTER TABLE shifts ADD COLUMN dept TEXT NOT NULL DEFAULT 'vata'",
    // отчёт: состояние отправки в Telegram (sending | ok | fail) и фото чека для повторной отправки
    'ALTER TABLE reports ADD COLUMN tg_state TEXT',
    'ALTER TABLE reports ADD COLUMN photo_token TEXT',
  ]) { try { await db.prepare(m).run(); } catch {} }
  try { await db.prepare('CREATE INDEX IF NOT EXISTS idx_shifts_dept_date ON shifts(dept, date)').run(); } catch {}
  try { await db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_tg ON users(tg_id)').run(); } catch {}
  schemaReady = true;
}

// ---------- helpers ----------
class HttpError extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}
const fail = (status, msg) => { throw new HttpError(status, msg); };

// ---------- права доступа ----------
// Права выдаёт руководитель каждому человеку. Владелец (Telegram ID из настроек) может всё, и ограничить его нельзя.
const PERMS = {
  book: 'Забирать свободные смены',
  cancel: 'Отменять свои смены',
  report_machines: 'Отчёт «Машинки»',
  report_vata: 'Отчёт «Вата»',
  open_dept: 'Сообщать «Отдел открыт»',
  see_hours_all: 'Видеть часы всех сотрудников',
  shifts: 'Назначать, переносить и закрывать смены',
  past: 'Ставить и снимать смены в прошедших днях',
  cut: 'Урезать часы (опоздание и т.п.) с причиной',
  users: 'Приглашать людей и выдавать права',
  reports_view: 'Смотреть и удалять все отчёты',
  settings: 'Настройки, время смен, Telegram',
};
const ALL_PERMS = Object.keys(PERMS);
const DEFAULT_PERMS = ['book', 'cancel', 'report_machines', 'report_vata', 'open_dept'];
async function ownerTgId(ctx) { return String((ctx.env && ctx.env.OWNER_TG_ID) || (await getSettings(ctx)).owner_tg_id || ''); }
const isOwnerRow = (u, oid) => !!(u && u.tg_id && oid && String(u.tg_id) === oid);
function permsFrom(u, oid) {
  if (isOwnerRow(u, oid) || u.role === 'admin') return [...ALL_PERMS];
  try { const p = JSON.parse(u.perms || 'null'); if (Array.isArray(p)) return p.filter((x) => PERMS[x]); } catch {}
  return [...DEFAULT_PERMS];
}
// Отделы человека: руководители (право «смены») видят оба, сотрудник — свой (или оба, если так назначили)
const DEPT_LIST = ['vata', 'machines'];
function deptsOf(u, oid) {
  if (permsFrom(u, oid).includes('shifts')) return [...DEPT_LIST];
  const d = u.dept || 'vata';
  return d === 'both' ? [...DEPT_LIST] : DEPT_LIST.includes(d) ? [d] : ['vata'];
}
const cleanDept = (v) => (['vata', 'machines', 'both'].includes(v) ? v : fail(400, 'Отдел: Вата, Машинки или оба'));
async function withPerms(ctx, u) {
  if (!u) return u;
  const oid = await ownerTgId(ctx);
  u.perms = permsFrom(u, oid);
  u.depts = deptsOf(u, oid);
  u.is_owner = isOwnerRow(u, oid);
  delete u.tg_secret;
  return u;
}
const can = (ctx, p) => !!(ctx.user && ctx.user.perms && ctx.user.perms.includes(p));
const need = (ctx, p, msg) => { if (!can(ctx, p)) fail(403, msg || 'Нет прав: ' + (PERMS[p] || p).toLowerCase()); };

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
async function sha256(s) { return toHex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }

async function hashPassword(pw, saltHex) {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return { hash: toHex(bits), salt: toHex(salt) };
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function getCookie(req, name) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}

function todayIn(tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function validDate(d) {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const [y, m, dd] = d.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, dd));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === dd;
}
const checkDate = (d, label = 'Дата') => { if (!validDate(d)) fail(400, label + ' указана неверно'); };
const validTime = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const slotHours = (s) => Math.round(((toMin(s.end_time) - toMin(s.start_time)) / 60) * 100) / 100;
const slotLabel = (s) => `${s.start_time}–${s.end_time}`;
const toInt = (v) => { const n = Number(v); return Number.isInteger(n) ? n : null; };

async function getSettings(ctx) {
  if (ctx._settings) return ctx._settings;
  const { results } = await ctx.db.prepare('SELECT key, value FROM settings').all();
  const s = {};
  for (const r of results) s[r.key] = r.value;
  ctx._settings = s;
  return s;
}
async function today(ctx) { return todayIn((await getSettings(ctx)).timezone || 'Asia/Yekaterinburg'); }

async function getSlot(ctx, id) {
  const sid = toInt(id);
  if (sid === null) return null;
  return ctx.db.prepare('SELECT * FROM slot_types WHERE id = ?').bind(sid).first();
}
async function getShift(ctx, id) {
  const sid = toInt(id);
  if (sid === null) fail(400, 'Не указана смена');
  const s = await ctx.db.prepare(
    'SELECT s.*, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.id = ?'
  ).bind(sid).first();
  if (!s) fail(404, 'Смена не найдена — возможно, её уже изменили. Обновите страницу.');
  return s;
}

// Запись в журнал + сигнал «данные изменились» для всех открытых экранов
function historyStmt(ctx, action, date, label, userId, details) {
  return ctx.db.prepare(
    'INSERT INTO history (actor_id, action, shift_date, slot_label, user_id, details) VALUES (?,?,?,?,?,?)'
  ).bind(ctx.user ? ctx.user.id : null, action, date ?? null, label ?? null, userId ?? null, details ?? null);
}
function bumpStmt(ctx) {
  return ctx.db.prepare("UPDATE settings SET value = CAST(value AS INTEGER) + 1 WHERE key = 'version'");
}
async function logAndBump(ctx, entries) {
  const stmts = entries.map((e) => historyStmt(ctx, ...e));
  stmts.push(bumpStmt(ctx));
  await ctx.db.batch(stmts);
}

// Блокировка прошедших дней для руководителя (сотрудник прошлое не трогает никогда)
async function assertAdminCanEdit(ctx, date) {
  const s = await getSettings(ctx);
  if (s.lock_past === '1' && date < (await today(ctx)) && !can(ctx, 'past')) {
    fail(423, 'Прошедшие смены заблокированы. Снимите блокировку в «Управление → Смены», если нужно что-то поправить.');
  }
}

// ---------- auth ----------
async function auth(ctx) {
  let token = null;
  const a = ctx.req.headers.get('authorization');
  if (a && a.startsWith('Bearer ')) token = a.slice(7).trim();
  if (!token) token = getCookie(ctx.req, 'sid');
  if (!token) return null;
  const th = await sha256(token);
  ctx.tokenHash = th;
  return ctx.db.prepare(
    `SELECT u.id, u.name, u.login, u.role, u.color, u.tg_id, u.tg_username, u.tg_notify, u.perms, u.dept FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`
  ).bind(th, Date.now()).first().then((u) => withPerms(ctx, u));
}

async function createSession(ctx, userId) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const exp = Date.now() + SESSION_DAYS * 86400000;
  await ctx.db.batch([
    ctx.db.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(Date.now(), userId),
    ctx.db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)').bind(await sha256(token), userId, exp),
    ctx.db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()),
  ]);
  const secure = ctx.url.protocol === 'https:' ? '; Secure' : '';
  const cookie = `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`;
  return { token, cookie };
}

// Объявления в группы отделов из очереди (настройка announce_queue — JSON-список {depts, html, text}).
// Очередь забирается одной командой базе, поэтому каждое объявление уходит ровно один раз.
async function flushAnnouncements(ctx) {
  const row = await ctx.db.prepare("SELECT value FROM settings WHERE key = 'announce_queue'").first();
  if (!row || !row.value) return;
  const claimed = await ctx.db.prepare("UPDATE settings SET value = '' WHERE key = 'announce_queue' AND value = ? RETURNING key").bind(row.value).first();
  if (!claimed) return; // уже забрал другой запрос
  let list = [];
  try { list = JSON.parse(row.value); } catch { return; }
  for (const a of Array.isArray(list) ? list : [list]) {
    const depts = (a.depts || ['vata', 'machines']).filter(isDept);
    const errors = [];
    for (const d of depts) {
      const r = await sendReportTg(ctx, d, a.html, a.text || a.html, null);
      if (!r.ok) errors.push(`${DEPTS[d]}: ${r.error}`);
    }
    await ctx.db.prepare('INSERT INTO history (actor_id, action, shift_date, slot_label, user_id, details) VALUES (?,?,?,?,?,?)')
      .bind(null, 'tg_message', null, depts.map((d) => DEPTS[d]).join(' + '), null, errors.length ? errors.join('; ') : 'объявление').run();
  }
}
async function stateInfo(ctx) {
  await defer(ctx, flushAnnouncements(ctx));
  const cnt = await ctx.db.prepare('SELECT COUNT(*) AS c FROM users').first();
  if (!cnt.c) return { setup_needed: true };
  const user = await auth(ctx);
  const s = await getSettings(ctx);
  const out = { setup_needed: false, user: user || null, today: await today(ctx), title: s.title, support_note: s.support_note || '', bot: s.tg_bot_username || '', tz: s.timezone || 'Asia/Yekaterinburg' };
  if (user) {
    const [mine, all] = await ctx.db.batch([
      ctx.db.prepare('SELECT start_time, end_time, planned_hours, cut_hours FROM shifts WHERE user_id = ? AND date = ? ORDER BY start_time').bind(user.id, out.today),
      ctx.db.prepare('SELECT id, tg_id FROM users WHERE active = 1 AND tg_id IS NOT NULL'),
    ]);
    out.my_today = mine.results;
    out.ava = await avaMap(ctx, all.results);
    out.rate = Number(s.rate) || 0;
    out.m = { open: s.m_open || '10:00', close: s.m_close || '22:00', cap: Number(s.m_cap) || 2 };
    // кто сегодня на смене — для экрана приветствия (подряд идущие смены одного человека склеиваются)
    const { results: tod } = await ctx.db.prepare(
      `SELECT s.dept, s.user_id, s.start_time, s.end_time, s.planned_hours, u.name, u.color FROM shifts s JOIN users u ON u.id = s.user_id
       WHERE s.date = ? ORDER BY s.dept, s.start_time, s.user_id`
    ).bind(out.today).all();
    const staff = { vata: [], machines: [] };
    for (const x of tod) {
      const list = staff[x.dept === 'machines' ? 'machines' : 'vata'];
      const prev = list.find((p) => p.user_id === x.user_id && p.end === x.start_time);
      if (prev) { prev.end = x.end_time; prev.hours += x.planned_hours; continue; }
      list.push({ user_id: x.user_id, name: x.name, color: x.color, start: x.start_time, end: x.end_time, hours: x.planned_hours });
    }
    out.today_staff = staff;
  }
  return out;
}

function cleanName(v) {
  const n = String(v ?? '').trim().replace(/\s+/g, ' ');
  if (n.length < 1 || n.length > 40) fail(400, 'Имя должно быть от 1 до 40 символов');
  return n;
}
function cleanLogin(v) {
  const l = String(v ?? '').trim().toLowerCase();
  if (!/^[a-z0-9_.\-а-яё]{3,32}$/i.test(l)) fail(400, 'Логин: 3–32 символа, буквы, цифры, точка, дефис или _');
  return l;
}
function cleanPassword(v) {
  const p = String(v ?? '');
  if (p.length < 4 || p.length > 100) fail(400, 'Пароль должен быть не короче 4 символов');
  return p;
}

async function setup(ctx) {
  const cnt = await ctx.db.prepare('SELECT COUNT(*) AS c FROM users').first();
  if (cnt.c) fail(400, 'Система уже настроена');
  const name = cleanName(ctx.body.name);
  const login = cleanLogin(ctx.body.login);
  const { hash, salt } = await hashPassword(cleanPassword(ctx.body.password));
  // INSERT ... WHERE NOT EXISTS — чтобы два одновременных запроса не создали двух «первых» админов
  const row = await ctx.db.prepare(
    `INSERT INTO users (name, login, pass_hash, salt, role, color)
     SELECT ?,?,?,?, 'admin', ? WHERE NOT EXISTS (SELECT 1 FROM users) RETURNING id`
  ).bind(name, login, hash, salt, PALETTE[0]).first();
  if (!row) fail(400, 'Система уже настроена');
  const { token, cookie } = await createSession(ctx, row.id);
  return json({ ok: true, token }, 200, { 'set-cookie': cookie });
}

async function login(ctx) {
  const lg = String(ctx.body.login ?? '').trim().toLowerCase();
  const pw = String(ctx.body.password ?? '');
  if (!lg || !pw) fail(400, 'Введите логин и пароль');
  const now = Date.now();
  const lf = await ctx.db.prepare('SELECT * FROM login_fails WHERE login = ?').bind(lg).first();
  if (lf && lf.fails >= 5 && lf.until > now) {
    fail(429, `Слишком много попыток. Попробуйте через ${Math.ceil((lf.until - now) / 60000)} мин.`);
  }
  const u = await ctx.db.prepare('SELECT * FROM users WHERE login = ? AND active = 1').bind(lg).first();
  let ok = false;
  if (u) { const { hash } = await hashPassword(pw, u.salt); ok = safeEqual(hash, u.pass_hash); }
  if (!ok) {
    const fails = lf && lf.until > now ? lf.fails + 1 : 1;
    await ctx.db.prepare('INSERT OR REPLACE INTO login_fails (login, fails, until) VALUES (?,?,?)')
      .bind(lg, fails, now + 5 * 60000).run();
    fail(401, 'Неверный логин или пароль');
  }
  await ctx.db.prepare('DELETE FROM login_fails WHERE login = ?').bind(lg).run();
  const { token, cookie } = await createSession(ctx, u.id);
  return json({ ok: true, token }, 200, { 'set-cookie': cookie });
}

async function logout(ctx) {
  if (ctx.tokenHash) await ctx.db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(ctx.tokenHash).run();
  return json({ ok: true }, 200, { 'set-cookie': 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
}

// ---------- данные календаря ----------
async function monthData(ctx) {
  const ym = ctx.q.ym;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym || '')) fail(400, 'Месяц указан неверно');
  const from = ym + '-01', to = ym + '-31';
  const s = await getSettings(ctx);
  const [slots, shifts, users] = await ctx.db.batch([
    ctx.db.prepare('SELECT id, start_time, end_time, sort, active FROM slot_types ORDER BY sort, start_time'),
    ctx.db.prepare(
      `SELECT s.id, s.date, s.slot_type_id, s.user_id, s.status, s.planned_hours, s.actual_hours,
              s.start_time, s.end_time, s.cut_hours, s.cut_reason, u.name AS user_name,
              (SELECT name FROM users c WHERE c.id = s.cut_by) AS cut_by_name
       FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.dept = 'vata' AND s.date BETWEEN ? AND ?`
    ).bind(from, to),
    ctx.db.prepare(
      `SELECT id, name, color, role, active, tg_id, perms, dept FROM users
       WHERE active = 1 OR id IN (SELECT user_id FROM shifts WHERE dept = 'vata' AND date BETWEEN ? AND ?) ORDER BY name`
    ).bind(from, to),
  ]);
  const oid = await ownerTgId(ctx);
  const inMonth = new Set(shifts.results.map((x) => x.user_id));
  users.results = users.results.filter((u) => inMonth.has(u.id) || (u.active && deptsOf(u, oid).includes('vata')));
  return {
    ym,
    today: await today(ctx),
    version: Number(s.version),
    lock_past: s.lock_past === '1',
    slots: slots.results.map((x) => ({ ...x, hours: slotHours(x) })),
    // за что урезали часы — видит сам сотрудник и те, кто управляет часами; коллегам не показываем
    shifts: shifts.results.map((x) => (x.cut_hours && x.user_id !== ctx.user.id && !can(ctx, 'see_hours_all') && !can(ctx, 'cut') && !can(ctx, 'shifts')
      ? { ...x, cut_reason: null, cut_by_name: null } : x)),
    users: users.results.map(({ tg_id, perms, ...u }) => u),
    ava: await avaMap(ctx, users.results),
    rate: Number(s.rate) || 0,
    dept: 'vata',
  };
}

async function version(ctx) {
  const r = await ctx.db.prepare("SELECT value FROM settings WHERE key = 'version'").first();
  return { v: Number(r.value) };
}

// ---------- сотрудник: занять / отменить ----------
async function book(ctx) {
  need(ctx, 'book', 'Вам не разрешено забирать смены — их назначает руководитель');
  if (!ctx.user.depts.includes('vata')) fail(403, 'Вы работаете на Машинках — смены Ваты вам недоступны');
  const { date } = ctx.body;
  checkDate(date);
  const t = await today(ctx);
  const past = date < t;
  if (past && !can(ctx, 'past')) fail(400, 'Этот день уже прошёл — занять смену нельзя');
  const slot = await getSlot(ctx, ctx.body.slot_type_id);
  if (!slot || !slot.active) fail(400, 'Такого временного слота нет');

  // Ключевой момент: UNIQUE(date, slot_type_id) в базе. Даже если двое нажали одновременно,
  // база примет только одну запись, вторая получит «ничего не вставлено».
  const row = await ctx.db.prepare(
    `INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, start_time, end_time)
     VALUES (?,?,?,'booked',?,?,?)
     ON CONFLICT(date, slot_type_id) DO NOTHING RETURNING id`
  ).bind(date, slot.id, ctx.user.id, slotHours(slot), slot.start_time, slot.end_time).first();

  if (!row) {
    const holder = await ctx.db.prepare(
      'SELECT s.user_id, u.name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date = ? AND s.slot_type_id = ?'
    ).bind(date, slot.id).first();
    if (holder && holder.user_id === ctx.user.id) return { ok: true, already: true };
    fail(409, holder ? `Этот слот только что занял(а) ${holder.name}` : 'Слот занят, обновите страницу');
  }
  await logAndBump(ctx, [[past ? 'book_past' : 'book', date, slotLabel(slot), ctx.user.id, past ? 'задним числом' : null]]);
  if (past) {
    await defer(ctx, announce(ctx, `🕘 <b>Смена задним числом</b>\n\n${hE(ctx.user.name)} записал(а) себе смену\n${fDay(date)} · <b>${slotLabel(slot)}</b> · ${hh(slotHours(slot))}`,
      { title: 'Смена задним числом', body: `${ctx.user.name} — ${fDay(date)}, ${slotLabel(slot)}`, tag: `past-${date}-${slot.id}`, url: pushLink(date) }, 'vata'));
    return { ok: true, id: row.id };
  }
  await defer(ctx, pushTo(ctx, 'taken', { title: 'Вата: смену взяли', body: `${ctx.user.name} — ${fDay(date)}, ${slotLabel(slot)}`, tag: `taken-${date}-${ctx.user.id}`, url: pushLink(date) }, { except: ctx.user.id, dept: 'vata' }));
  return { ok: true, id: row.id };
}

async function cancel(ctx) {
  need(ctx, 'cancel', 'Отменить смену может только руководитель — напишите ему');
  const id = toInt(ctx.body.shift_id);
  if (id === null) fail(400, 'Не указана смена');
  const t = await today(ctx);
  const minDate = can(ctx, 'past') ? '0000-00-00' : t;
  const row = await ctx.db.prepare(
    `DELETE FROM shifts WHERE id = ? AND user_id = ? AND status = 'booked' AND date >= ?
     RETURNING date, start_time, end_time, slot_type_id, dept`
  ).bind(id, ctx.user.id, minDate).first();
  if (!row) {
    const s = await ctx.db.prepare('SELECT * FROM shifts WHERE id = ?').bind(id).first();
    if (!s) return { ok: true, already: true };
    if (s.user_id !== ctx.user.id) fail(403, 'Это не ваша смена');
    if (s.status === 'closed') fail(400, 'Смена уже закрыта руководителем — отменить её нельзя');
    fail(400, 'Прошедшую смену отменить нельзя');
  }
  await logAndBump(ctx, [['cancel', row.date, `${row.start_time}–${row.end_time}`, ctx.user.id, null]]);
  const lbl = `${row.start_time}–${row.end_time}`;
  if (row.date < t) {
    await defer(ctx, announce(ctx, `🕘 <b>Смена убрана задним числом</b>\n\n${hE(ctx.user.name)} убрал(а) свою смену\n${fDay(row.date)} · <b>${lbl}</b>`,
      { title: 'Смена убрана задним числом', body: `${ctx.user.name} — ${fDay(row.date)}, ${lbl}`, tag: `past-${row.date}-${row.slot_type_id}`, url: pushLink(row.date, null, row.dept) }, row.dept));
  } else {
    await defer(ctx, (async () => {
      // руководителям — важное: человек отказался от смены
      await pushTo(ctx, 'admin', { title: `${DEPTS[row.dept] || 'Вата'}: отмена смены`, body: `${ctx.user.name} отменил(а) ${fDay(row.date)}, ${lbl}`, tag: `cancel-${row.date}-${row.slot_type_id}`, url: pushLink(row.date, row.slot_type_id > 0 ? row.slot_type_id : null, row.dept) }, { except: ctx.user.id, needPerm: 'shifts' });
      await notifyFreed(ctx, row.date, row.start_time, row.end_time, row.slot_type_id, ctx.user.id, row.dept);
    })());
  }
  return { ok: true };
}

// ---------- статистика ----------
function rangeFromQuery(q) {
  const { from, to } = q;
  checkDate(from, 'Начало периода');
  checkDate(to, 'Конец периода');
  if (from > to) fail(400, 'Начало периода позже конца');
  return { from, to };
}

async function stats(ctx) {
  const { from, to } = rangeFromQuery(ctx.q);
  const isAdmin = can(ctx, 'see_hours_all');
  const onlyUser = isAdmin ? toInt(ctx.q.user_id) : ctx.user.id;
  const userFilter = onlyUser ? ' AND u.id = ' + onlyUser : '';
  const [main, days] = await ctx.db.batch([
    ctx.db.prepare(
      `SELECT u.id, u.name, u.color, u.active,
         COUNT(s.id) AS shifts,
         COALESCE(SUM(s.planned_hours - COALESCE(s.cut_hours, 0)), 0) AS planned_hours,
         COALESCE(SUM(CASE WHEN s.status = 'closed' THEN COALESCE(s.actual_hours, s.planned_hours) - COALESCE(s.cut_hours, 0) END), 0) AS actual_hours,
         COALESCE(SUM(s.cut_hours), 0) AS cut_hours,
         COALESCE(SUM(CASE WHEN s.status = 'closed' THEN 1 ELSE 0 END), 0) AS closed_shifts
       FROM users u LEFT JOIN shifts s ON s.user_id = u.id AND s.date BETWEEN ? AND ?
       WHERE (u.active = 1 OR s.id IS NOT NULL) ${userFilter}
       GROUP BY u.id ORDER BY u.name`
    ).bind(from, to),
    ctx.db.prepare(
      `SELECT user_id,
         SUM(CASE WHEN h >= 12 THEN 1 ELSE 0 END) AS full_days,
         SUM(CASE WHEN h < 12 THEN 1 ELSE 0 END) AS single_shifts
       FROM (SELECT user_id, date, SUM(planned_hours) AS h FROM shifts WHERE date BETWEEN ? AND ? GROUP BY user_id, date)
       GROUP BY user_id`
    ).bind(from, to),
  ]);
  const dm = {};
  for (const d of days.results) dm[d.user_id] = d;
  const rows = main.results.map((r) => ({
    ...r,
    full_days: dm[r.id]?.full_days || 0,
    single_shifts: dm[r.id]?.single_shifts || 0,
  }));
  const total = rows.reduce((a, r) => ({
    shifts: a.shifts + r.shifts, planned_hours: a.planned_hours + r.planned_hours,
    actual_hours: a.actual_hours + r.actual_hours, full_days: a.full_days + r.full_days,
    single_shifts: a.single_shifts + r.single_shifts, cut_hours: a.cut_hours + r.cut_hours,
  }), { shifts: 0, planned_hours: 0, actual_hours: 0, full_days: 0, single_shifts: 0, cut_hours: 0 });
  return { from, to, rows, total, rate: Number((await getSettings(ctx)).rate) || 0 };
}

async function shiftsList(ctx) {
  const { from, to } = rangeFromQuery(ctx.q);
  const isAdmin = can(ctx, 'see_hours_all');
  const uid = isAdmin ? toInt(ctx.q.user_id) : ctx.user.id;
  let sql = `SELECT s.id, s.date, s.slot_type_id, s.user_id, s.status, s.planned_hours, s.actual_hours,
               s.start_time, s.end_time, s.cut_hours, s.cut_reason, s.dept, u.name AS user_name, u.color AS user_color, u.active AS user_active
             FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date BETWEEN ? AND ?`;
  const binds = [from, to];
  if (uid) { sql += ' AND s.user_id = ?'; binds.push(uid); }
  sql += ' ORDER BY s.date, s.start_time LIMIT 2000';
  const { results } = await ctx.db.prepare(sql).bind(...binds).all();
  return { shifts: results, today: await today(ctx), rate: Number((await getSettings(ctx)).rate) || 0 };
}

async function myHistory(ctx) {
  const { results } = await ctx.db.prepare(
    `SELECT h.*, a.name AS actor_name, u.name AS user_name FROM history h
     LEFT JOIN users a ON a.id = h.actor_id LEFT JOIN users u ON u.id = h.user_id
     WHERE h.user_id = ? OR h.actor_id = ? ORDER BY h.id DESC LIMIT 100`
  ).bind(ctx.user.id, ctx.user.id).all();
  return { items: results };
}

// ---------- руководитель: смены ----------
async function adminAssign(ctx) {
  const { date } = ctx.body;
  checkDate(date);
  await assertAdminCanEdit(ctx, date);
  const slot = await getSlot(ctx, ctx.body.slot_type_id);
  if (!slot) fail(400, 'Такого временного слота нет');
  const uid = toInt(ctx.body.user_id);
  const u = uid !== null && await ctx.db.prepare('SELECT id, name, role, perms, tg_id, dept FROM users WHERE id = ? AND active = 1').bind(uid).first();
  if (!u) fail(400, 'Сотрудник не найден');
  if (!deptsOf(u, await ownerTgId(ctx)).includes('vata')) fail(400, `${u.name} работает на Машинках. Поменяйте отдел в «Команде», если нужно.`);
  const prev = await ctx.db.prepare(
    'SELECT s.*, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date = ? AND s.slot_type_id = ?'
  ).bind(date, slot.id).first();
  if (prev && prev.user_id === u.id) return { ok: true, already: true };

  const row = await ctx.db.prepare(
    `INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, start_time, end_time)
     VALUES (?,?,?,'booked',?,?,?)
     ON CONFLICT(date, slot_type_id) DO UPDATE SET user_id = excluded.user_id, updated_at = datetime('now')
       WHERE shifts.status = 'booked'
     RETURNING id`
  ).bind(date, slot.id, u.id, slotHours(slot), slot.start_time, slot.end_time).first();
  if (!row) fail(400, 'Смена закрыта. Сначала откройте её заново, потом переназначайте.');
  const label = slotLabel(slot);
  const entries = [['admin_assign', date, label, u.id, prev ? `вместо: ${prev.user_name}` : null]];
  if (prev) entries.push(['admin_unassign', date, label, prev.user_id, `назначен(а): ${u.name}`]);
  await logAndBump(ctx, entries);
  await defer(ctx, (async () => {
    await announce(ctx, `🗓 <b>${prev ? 'Смену передали' : 'Назначена смена'}</b>\n\n${fDay(date)} · <b>${label}</b> · ${hh(slotHours(slot))}\n${prev ? `${hE(prev.user_name)} → <b>${hE(u.name)}</b>` : `Работает: <b>${hE(u.name)}</b>`}${date < (await today(ctx)) ? '\n<i>задним числом</i>' : ''}`,
      { title: prev ? 'Смену передали' : 'Назначена смена', body: `${fDay(date)}, ${label}: ${prev ? prev.user_name + ' → ' : ''}${u.name} · ${ctx.user.name}`, tag: `adm-${date}-${slot.id}`, url: pushLink(date) }, 'vata');
    await notifyUser(ctx, u.id, `🗓 <b>Вас назначили на смену</b>\n\n${fDay(date)}\n<b>${label}</b> · ${hh(slotHours(slot))}\n\nНазначил(а): ${hE(ctx.user.name)}`, [[{ text: '📅 Мои смены', callback_data: 'my' }]],
      { title: 'Вас назначили на смену', body: `${fDay(date)}, ${label} · назначил(а) ${ctx.user.name}`, tag: `mine-${date}-${slot.id}`, url: pushLink(date) });
    if (prev) await notifyUser(ctx, prev.user_id, `❌ <b>Вас сняли со смены</b>\n\n${fDay(date)}\n<b>${label}</b>\nСмену передали: ${hE(u.name)}`, [[{ text: '🆓 Свободные смены', callback_data: 'free' }]],
      { title: 'Вас сняли со смены', body: `${fDay(date)}, ${label} · смену передали: ${u.name}`, tag: `mine-${date}-${slot.id}`, url: pushLink(date) });
  })());
  return { ok: true, id: row.id };
}

async function adminMove(ctx) {
  const sh = await getShift(ctx, ctx.body.shift_id);
  const { date } = ctx.body;
  checkDate(date);
  if (sh.dept === 'machines') fail(400, 'Смену Машинок меняйте через «Изменить время»');
  if (sh.status !== 'booked') fail(400, 'Закрытую смену переносить нельзя — сначала откройте её');
  await assertAdminCanEdit(ctx, sh.date);
  await assertAdminCanEdit(ctx, date);
  const slot = await getSlot(ctx, ctx.body.slot_type_id);
  if (!slot || !slot.active) fail(400, 'Такого временного слота нет');
  if (sh.date === date && sh.slot_type_id === slot.id) return { ok: true, already: true };
  try {
    const r = await ctx.db.prepare(
      `UPDATE shifts SET date = ?, slot_type_id = ?, planned_hours = ?, start_time = ?, end_time = ?, updated_at = datetime('now')
       WHERE id = ? AND status = 'booked'`
    ).bind(date, slot.id, slotHours(slot), slot.start_time, slot.end_time, sh.id).run();
    if (!r.meta.changes) fail(409, 'Смену уже изменили, обновите страницу');
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if (String(e.message).includes('UNIQUE')) fail(409, 'Целевой слот уже занят — сначала освободите его');
    throw e;
  }
  await logAndBump(ctx, [['admin_move', date, slotLabel(slot), sh.user_id, `было: ${sh.date} ${sh.start_time}–${sh.end_time}`]]);
  await defer(ctx, (async () => {
    await announce(ctx, `🔁 <b>Смену перенесли</b>\n\n<b>${hE(sh.user_name)}</b>\nБыло: ${fDay(sh.date)}, ${sh.start_time}–${sh.end_time}\nСтало: <b>${fDay(date)}, ${slotLabel(slot)}</b>`,
      { title: 'Смену перенесли', body: `${sh.user_name}: ${fShort(sh.date)} ${sh.start_time}–${sh.end_time} → ${fShort(date)} ${slotLabel(slot)} · ${ctx.user.name}`, tag: `adm-mv-${sh.id}`, url: pushLink(date) }, 'vata');
    await notifyUser(ctx, sh.user_id, `🔁 <b>Смену перенесли</b>\n\nБыло: ${fDay(sh.date)}, ${sh.start_time}–${sh.end_time}\nСтало: <b>${fDay(date)}, ${slotLabel(slot)}</b>\n\nПеренёс(ла): ${hE(ctx.user.name)}`, [[{ text: '📅 Мои смены', callback_data: 'my' }]],
      { title: 'Смену перенесли', body: `Теперь: ${fDay(date)}, ${slotLabel(slot)} (было ${fShort(sh.date)}, ${sh.start_time}–${sh.end_time})`, tag: `mine-${sh.id}`, url: pushLink(date) });
    await notifyFreed(ctx, sh.date, sh.start_time, sh.end_time, sh.slot_type_id, sh.user_id, sh.dept);
  })());
  return { ok: true };
}

async function adminRemove(ctx) {
  const sh = await getShift(ctx, ctx.body.shift_id);
  if (sh.status === 'closed') fail(400, 'Смена закрыта. Сначала откройте её заново.');
  await assertAdminCanEdit(ctx, sh.date);
  const r = await ctx.db.prepare("DELETE FROM shifts WHERE id = ? AND status = 'booked'").bind(sh.id).run();
  if (!r.meta.changes) fail(409, 'Смену уже изменили, обновите страницу');
  await logAndBump(ctx, [['admin_remove', sh.date, `${sh.start_time}–${sh.end_time}`, sh.user_id, null]]);
  await defer(ctx, (async () => {
    await announce(ctx, `❌ <b>${DEPTS[sh.dept] || 'Вата'}: смену сняли</b>\n\n${fDay(sh.date)} · <b>${sh.start_time}–${sh.end_time}</b>\nСнят(а): <b>${hE(sh.user_name)}</b>`,
      { title: `${DEPTS[sh.dept] || 'Вата'}: смену сняли`, body: `${sh.user_name} — ${fDay(sh.date)}, ${sh.start_time}–${sh.end_time} · ${ctx.user.name}`, tag: `adm-rm-${sh.id}`, url: pushLink(sh.date, null, sh.dept) }, sh.dept);
    await notifyUser(ctx, sh.user_id, `❌ <b>Вас сняли со смены</b>\n\n${fDay(sh.date)}\n<b>${sh.start_time}–${sh.end_time}</b>\n\nСнял(а): ${hE(ctx.user.name)}`, [],
      { title: 'Вас сняли со смены', body: `${fDay(sh.date)}, ${sh.start_time}–${sh.end_time} · снял(а) ${ctx.user.name}`, tag: `mine-${sh.id}`, url: pushLink(sh.date, null, sh.dept) });
    await notifyFreed(ctx, sh.date, sh.start_time, sh.end_time, sh.slot_type_id, sh.user_id, sh.dept);
  })());
  return { ok: true };
}

function cleanHours(v, max) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > Math.max(24, max)) fail(400, 'Часы указаны неверно (от 0 до 24)');
  return Math.round(n * 100) / 100;
}

async function adminClose(ctx) {
  const sh = await getShift(ctx, ctx.body.shift_id);
  if (sh.date > (await today(ctx))) fail(400, 'Нельзя закрыть смену, которая ещё не наступила');
  const hours = cleanHours(ctx.body.actual_hours, sh.planned_hours);
  const actual = hours === null ? sh.planned_hours : hours;
  await ctx.db.prepare(
    "UPDATE shifts SET status = 'closed', actual_hours = ?, updated_at = datetime('now') WHERE id = ?"
  ).bind(actual, sh.id).run();
  const what = sh.status === 'closed' ? 'admin_hours' : 'admin_close';
  await logAndBump(ctx, [[what, sh.date, `${sh.start_time}–${sh.end_time}`, sh.user_id, `факт: ${actual} ч`]]);
  const before = sh.status === 'closed' ? (sh.actual_hours ?? sh.planned_hours) : sh.planned_hours;
  if (actual !== before) await defer(ctx, announce(ctx, `⏱ <b>Изменены часы</b>\n\n<b>${hE(sh.user_name)}</b> — ${fDay(sh.date)}, ${sh.start_time}–${sh.end_time}\n${hh(before)} → <b>${hh(actual)}</b>`,
    { title: 'Изменены часы', body: `${sh.user_name} — ${fShort(sh.date)}: ${hh(before)} → ${hh(actual)} · ${ctx.user.name}`, tag: `adm-h-${sh.id}`, url: pushLink(sh.date) }, sh.dept));
  return { ok: true, actual_hours: actual };
}

// ============================================================
//  МАШИНКИ: рабочий день (по умолчанию 10:00–22:00), каждый сам выбирает, со скольки и сколько часов.
//  В один и тот же час — не больше m_cap человек (по умолчанию 2). Шаг — целый час.
//  Смены лежат в той же таблице shifts с dept = 'machines', поэтому часы, профиль, калькулятор и урезание работают так же.
// ============================================================
async function mConf(ctx) { const s = await getSettings(ctx); return { open: s.m_open || '10:00', close: s.m_close || '22:00', cap: Math.max(1, Number(s.m_cap) || 2) }; }
const needM = (ctx) => { if (!ctx.user.depts.includes('machines')) fail(403, 'Вы работаете на Вате — график Машинок вам недоступен'); };
function mTimes(conf, start, end) {
  if (!validTime(start) || !validTime(end) || !start.endsWith(':00') || !end.endsWith(':00')) fail(400, 'Время выбирается целыми часами, например 12:00–17:00');
  if (start < conf.open || end > conf.close) fail(400, `Машинки работают с ${conf.open} до ${conf.close}`);
  if (end <= start) fail(400, 'Конец должен быть позже начала');
  return { start, end, hours: (toMin(end) - toMin(start)) / 60, label: `${start}–${end}` };
}
// Условие «есть место»: человек не пересекается сам с собой, и ни в одну минуту выбранного времени не будет больше cap человек.
// Проверка и запись — одна команда базе, поэтому двое одновременно не «пролезут» третьим.
const M_FREE = `NOT EXISTS (SELECT 1 FROM shifts WHERE dept = 'machines' AND date = ? AND user_id = ? AND start_time < ? AND end_time > ? AND id != ?)
  AND NOT EXISTS (SELECT 1 FROM (SELECT ? AS p UNION SELECT start_time FROM shifts WHERE dept = 'machines' AND date = ? AND start_time > ? AND start_time < ? AND id != ?) pts
    WHERE (SELECT COUNT(*) FROM shifts x WHERE x.dept = 'machines' AND x.date = ? AND x.start_time <= pts.p AND x.end_time > pts.p AND x.id != ?) >= ?)`;
const mFreeBinds = (date, uid, t, cap, ex) => [date, uid, t.end, t.start, ex, t.start, date, t.start, t.end, ex, date, ex, cap];
async function mWhy(ctx, date, uid, t, cap, ex) {
  const { results } = await ctx.db.prepare(
    `SELECT s.user_id, s.start_time, s.end_time, u.name FROM shifts s JOIN users u ON u.id = s.user_id
     WHERE s.dept = 'machines' AND s.date = ? AND s.start_time < ? AND s.end_time > ? AND s.id != ?`
  ).bind(date, t.end, t.start, ex).all();
  const own = results.find((x) => x.user_id === uid);
  if (own) fail(409, `${uid === ctx.user.id ? 'У вас' : 'У этого человека'} уже есть смена ${own.start_time}–${own.end_time} в это время`);
  for (let m = toMin(t.start); m < toMin(t.end); m += 60) {
    const hm = String(m / 60).padStart(2, '0') + ':00';
    const at = results.filter((x) => x.start_time <= hm && x.end_time > hm);
    if (at.length >= cap) fail(409, `В ${hm} уже ${at.length === 1 ? 'работает' : 'работают'} ${at.map((x) => x.name).join(' и ')} — свободных мест нет. Обновите график.`);
  }
  fail(409, 'Это время только что заняли. Обновите график.');
}
async function mInsert(ctx, date, uid, t) {
  const conf = await mConf(ctx);
  const row = await ctx.db.prepare(
    `INSERT INTO shifts (date, slot_type_id, user_id, status, planned_hours, start_time, end_time, dept)
     SELECT ?, -(SELECT COALESCE(MAX(id), 0) + 1 FROM shifts), ?, 'booked', ?, ?, ?, 'machines' WHERE ${M_FREE} RETURNING id`
  ).bind(date, uid, t.hours, t.start, t.end, ...mFreeBinds(date, uid, t, conf.cap, 0)).first();
  if (!row) await mWhy(ctx, date, uid, t, conf.cap, 0);
  return row.id;
}
async function mUserOk(ctx, uid) {
  const u = uid !== null && await ctx.db.prepare('SELECT id, name, role, perms, tg_id, dept FROM users WHERE id = ? AND active = 1').bind(uid).first();
  if (!u) fail(400, 'Сотрудник не найден');
  if (!deptsOf(u, await ownerTgId(ctx)).includes('machines')) fail(400, `${u.name} работает на Вате. Поменяйте отдел в «Команде», если нужно.`);
  return u;
}

async function mMonth(ctx) {
  needM(ctx);
  const ym = ctx.q.ym;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym || '')) fail(400, 'Месяц указан неверно');
  const from = ym + '-01', to = ym + '-31';
  const s = await getSettings(ctx);
  const [shifts, users] = await ctx.db.batch([
    ctx.db.prepare(
      `SELECT s.id, s.date, s.user_id, s.status, s.planned_hours, s.actual_hours, s.start_time, s.end_time, s.cut_hours, s.cut_reason,
              u.name AS user_name, (SELECT name FROM users c WHERE c.id = s.cut_by) AS cut_by_name
       FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.dept = 'machines' AND s.date BETWEEN ? AND ? ORDER BY s.date, s.start_time, s.id`
    ).bind(from, to),
    ctx.db.prepare(
      `SELECT id, name, color, role, active, tg_id, perms, dept FROM users
       WHERE active = 1 OR id IN (SELECT user_id FROM shifts WHERE dept = 'machines' AND date BETWEEN ? AND ?) ORDER BY name`
    ).bind(from, to),
  ]);
  const oid = await ownerTgId(ctx);
  const inMonth = new Set(shifts.results.map((x) => x.user_id));
  const people = users.results.filter((u) => inMonth.has(u.id) || (u.active && deptsOf(u, oid).includes('machines')));
  const see = can(ctx, 'see_hours_all') || can(ctx, 'cut') || can(ctx, 'shifts');
  return {
    ym, dept: 'machines', today: await today(ctx), version: Number(s.version), lock_past: s.lock_past === '1',
    conf: await mConf(ctx), rate: Number(s.rate) || 0,
    shifts: shifts.results.map((x) => (x.cut_hours && x.user_id !== ctx.user.id && !see ? { ...x, cut_reason: null, cut_by_name: null } : x)),
    users: people.map(({ tg_id, perms, ...u }) => u),
    ava: await avaMap(ctx, people),
  };
}

async function mBook(ctx) {
  need(ctx, 'book', 'Вам не разрешено выбирать время самому — его назначает руководитель');
  needM(ctx);
  const { date } = ctx.body;
  checkDate(date);
  const past = date < (await today(ctx));
  if (past && !can(ctx, 'past')) fail(400, 'Этот день уже прошёл');
  const t = mTimes(await mConf(ctx), ctx.body.start, ctx.body.end);
  const id = await mInsert(ctx, date, ctx.user.id, t);
  await logAndBump(ctx, [[past ? 'book_past' : 'book', date, t.label, ctx.user.id, past ? 'Машинки, задним числом' : 'Машинки']]);
  if (past) {
    await defer(ctx, announce(ctx, `🕘 <b>Машинки: смена задним числом</b>\n\n${hE(ctx.user.name)} записал(а) себе\n${fDay(date)} · <b>${t.label}</b> · ${hh(t.hours)}`,
      { title: 'Машинки: смена задним числом', body: `${ctx.user.name} — ${fDay(date)}, ${t.label}`, tag: `past-m-${id}`, url: pushLink(date, null, 'machines') }, 'machines'));
  } else {
    await defer(ctx, pushTo(ctx, 'taken', { title: 'Машинки: время заняли', body: `${ctx.user.name} — ${fDay(date)}, ${t.label} · ${hh(t.hours)}`, tag: `taken-m-${date}-${ctx.user.id}`, url: pushLink(date, null, 'machines') }, { except: ctx.user.id, dept: 'machines' }));
  }
  return { ok: true, id, hours: t.hours };
}

async function mAssign(ctx) {
  const { date } = ctx.body;
  checkDate(date);
  await assertAdminCanEdit(ctx, date);
  const u = await mUserOk(ctx, toInt(ctx.body.user_id));
  const t = mTimes(await mConf(ctx), ctx.body.start, ctx.body.end);
  const id = await mInsert(ctx, date, u.id, t);
  await logAndBump(ctx, [['admin_assign', date, t.label, u.id, 'Машинки']]);
  await defer(ctx, (async () => {
    await announce(ctx, `🗓 <b>Машинки: назначена смена</b>\n\n${fDay(date)} · <b>${t.label}</b> · ${hh(t.hours)}\nРаботает: <b>${hE(u.name)}</b>${date < (await today(ctx)) ? '\n<i>задним числом</i>' : ''}`,
      { title: 'Машинки: назначена смена', body: `${fDay(date)}, ${t.label}: ${u.name} · ${ctx.user.name}`, tag: `adm-m-${id}`, url: pushLink(date, null, 'machines') }, 'machines');
    if (u.id !== ctx.user.id) await notifyUser(ctx, u.id, `🗓 <b>Вас назначили на Машинки</b>\n\n${fDay(date)}\n<b>${t.label}</b> · ${hh(t.hours)}\n\nНазначил(а): ${hE(ctx.user.name)}`, [[{ text: '📅 Мои смены', callback_data: 'my' }]],
      { title: 'Вас назначили на Машинки', body: `${fDay(date)}, ${t.label} · назначил(а) ${ctx.user.name}`, tag: `mine-m-${id}`, url: pushLink(date, null, 'machines') });
  })());
  return { ok: true, id };
}

// Изменить время и/или человека у смены Машинок
async function mUpdate(ctx) {
  const sh = await getShift(ctx, ctx.body.shift_id);
  if (sh.dept !== 'machines') fail(400, 'Это смена Ваты');
  if (sh.status !== 'booked') fail(400, 'Смена закрыта. Сначала откройте её заново.');
  await assertAdminCanEdit(ctx, sh.date);
  const t = mTimes(await mConf(ctx), ctx.body.start ?? sh.start_time, ctx.body.end ?? sh.end_time);
  const u = ctx.body.user_id === undefined ? { id: sh.user_id, name: sh.user_name } : await mUserOk(ctx, toInt(ctx.body.user_id));
  if (u.id === sh.user_id && t.start === sh.start_time && t.end === sh.end_time) return { ok: true, already: true };
  const conf = await mConf(ctx);
  const r = await ctx.db.prepare(
    `UPDATE shifts SET start_time = ?, end_time = ?, planned_hours = ?, user_id = ?, updated_at = datetime('now') WHERE id = ? AND status = 'booked' AND ${M_FREE}`
  ).bind(t.start, t.end, t.hours, u.id, sh.id, ...mFreeBinds(sh.date, u.id, t, conf.cap, sh.id)).run();
  if (!r.meta.changes) await mWhy(ctx, sh.date, u.id, t, conf.cap, sh.id);
  const was = `${sh.start_time}–${sh.end_time}`;
  const entries = [['admin_move', sh.date, t.label, u.id, `Машинки, было: ${sh.user_name} ${was}`]];
  await logAndBump(ctx, entries);
  await defer(ctx, (async () => {
    const who = u.id !== sh.user_id ? `${hE(sh.user_name)} → <b>${hE(u.name)}</b>` : `<b>${hE(u.name)}</b>`;
    await announce(ctx, `🔁 <b>Машинки: смена изменена</b>\n\n${fDay(sh.date)}\n${who}\nБыло: ${was}\nСтало: <b>${t.label}</b> · ${hh(t.hours)}`,
      { title: 'Машинки: смена изменена', body: `${fShort(sh.date)}: ${sh.user_name} ${was} → ${u.name} ${t.label} · ${ctx.user.name}`, tag: `adm-m-${sh.id}`, url: pushLink(sh.date, null, 'machines') }, 'machines');
    if (u.id !== ctx.user.id) await notifyUser(ctx, u.id, `🔁 <b>Смена на Машинках изменена</b>\n\n${fDay(sh.date)}\nТеперь: <b>${t.label}</b> · ${hh(t.hours)}`, [],
      { title: 'Смена на Машинках изменена', body: `${fDay(sh.date)}: теперь ${t.label}`, tag: `mine-m-${sh.id}`, url: pushLink(sh.date, null, 'machines') });
    if (u.id !== sh.user_id && sh.user_id !== ctx.user.id) await notifyUser(ctx, sh.user_id, `❌ <b>Вас сняли со смены на Машинках</b>\n\n${fDay(sh.date)}\n<b>${was}</b>\nСмену передали: ${hE(u.name)}`, [],
      { title: 'Вас сняли со смены', body: `Машинки, ${fDay(sh.date)}, ${was} · смену передали: ${u.name}`, tag: `mine-m-${sh.id}-old`, url: pushLink(sh.date, null, 'machines') });
  })());
  return { ok: true };
}

// ----- скачивание файлов -----
// Приложение собирает Excel само и кладёт сюда на 15 минут. Получается обычная ссылка, которую можно
// открыть в Telegram (downloadFile), на iPhone (окно «Поделиться» → «Сохранить в Файлы») и в браузере.
async function exportUpload(ctx) {
  const f = ctx.files && ctx.files.file;
  if (!f) fail(400, 'Нет файла');
  if (f.size > 3 * 1024 * 1024) fail(400, 'Файл больше 3 МБ');
  const name = String(ctx.body.name || 'grafik.xlsx').replace(/[^\w.\-а-яА-ЯёЁ]/g, '_').slice(0, 80);
  if (!/\.xlsx$/i.test(name)) fail(400, 'Можно только Excel');
  const token = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const now = Date.now();
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM exports WHERE created < ?').bind(now - 15 * 60 * 1000),
    ctx.db.prepare('INSERT INTO exports (token, user_id, name, type, data, created) VALUES (?,?,?,?,?,?)')
      .bind(token, ctx.user.id, name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', new Uint8Array(await f.arrayBuffer()), now),
  ]);
  return { ok: true, token, url: `${ctx.url.origin}/x/${token}/${encodeURIComponent(name)}`, name };
}
// В Telegram, если скачать не получилось: бот присылает файл человеку в личные сообщения
async function exportSend(ctx) {
  const token = String(ctx.body.token || '');
  if (!/^[0-9a-f]{32}$/.test(token)) fail(400, 'Нет файла');
  const row = await ctx.db.prepare('SELECT * FROM exports WHERE token = ? AND user_id = ?').bind(token, ctx.user.id).first();
  if (!row) fail(404, 'Файл устарел — нажмите «Скачать» ещё раз');
  if (!ctx.user.tg_id) fail(400, 'Привяжите Telegram в «Мои часы», чтобы бот присылал файлы');
  if (!(await tgToken(ctx))) fail(400, 'Бот не настроен');
  const fd = new FormData();
  fd.append('chat_id', String(ctx.user.tg_id));
  fd.append('document', new Blob([row.data], { type: row.type }), row.name);
  fd.append('caption', '📊 ' + row.name);
  const r = await tgCall(ctx, 'sendDocument', fd);
  if (!r.ok) fail(502, 'Telegram: ' + r.error + '. Откройте бота и нажмите «Старт».');
  return { ok: true };
}
async function exportGet(env, token) {
  const row = await env.DB.prepare('SELECT name, type, data, created FROM exports WHERE token = ?').bind(token).first();
  if (!row || row.created < Date.now() - 15 * 60 * 1000) return new Response('Ссылка устарела — скачайте файл ещё раз', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  return new Response(row.data, { headers: {
    'content-type': row.type, 'cache-control': 'private, no-store',
    'content-disposition': `attachment; filename="grafik.xlsx"; filename*=UTF-8''${encodeURIComponent(row.name)}`,
  } });
}

// ----- урезать часы (опоздание, ушёл раньше…) с причиной -----
// Для склеенной смены 10–22 часы снимаются с начала дня: сначала с первой половины, потом со второй.
async function shiftCut(ctx) {
  const raw = Array.isArray(ctx.body.shift_ids) ? ctx.body.shift_ids : [ctx.body.shift_id];
  const ids = [...new Set(raw.map(toInt).filter((x) => x !== null))];
  if (!ids.length || ids.length > 6) fail(400, 'Не указана смена');
  const { results } = await ctx.db.prepare(
    `SELECT s.*, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.id IN (${ids.map(() => '?').join(',')}) ORDER BY s.start_time`
  ).bind(...ids).all();
  if (results.length !== ids.length) fail(404, 'Смена не найдена — возможно, её уже изменили. Обновите страницу.');
  const sh0 = results[0];
  if (results.some((x) => x.user_id !== sh0.user_id || x.date !== sh0.date)) fail(400, 'Урезать можно смены одного человека за один день');
  if (sh0.date > (await today(ctx))) fail(400, 'Смена ещё не наступила — урезать часы можно в день смены или позже');
  const base = (x) => (x.status === 'closed' ? (x.actual_hours ?? x.planned_hours) : x.planned_hours);
  const total = results.reduce((a, x) => a + base(x), 0);
  const hours = cleanHours(ctx.body.hours, total) ?? 0;
  if (hours > total) fail(400, `Урезать можно не больше ${hh(total)}`);
  const reason = String(ctx.body.reason ?? '').trim().replace(/\s+/g, ' ').slice(0, 140);
  if (hours > 0 && reason.length < 2) fail(400, 'Напишите причину — её увидит сотрудник');
  const before = Math.round(results.reduce((a, x) => a + (x.cut_hours || 0), 0) * 100) / 100;
  const oldReason = (results.find((x) => x.cut_reason) || {}).cut_reason || '';
  if (!hours && !before) return { ok: true, already: true };
  if (hours === before && reason === oldReason) return { ok: true, already: true };
  let rest = hours;
  const stmts = results.map((x) => {
    const c = Math.min(rest, base(x)); rest = Math.round((rest - c) * 100) / 100;
    return ctx.db.prepare("UPDATE shifts SET cut_hours = ?, cut_reason = ?, cut_by = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(c > 0 ? c : null, c > 0 ? reason : null, c > 0 ? ctx.user.id : null, x.id);
  });
  const label = `${results[0].start_time}–${results[results.length - 1].end_time}`;
  stmts.push(historyStmt(ctx, hours ? 'cut' : 'cut_remove', sh0.date, label, sh0.user_id, hours ? `−${fmtN(hours)} ч: ${reason}` : `было −${fmtN(before)} ч`));
  stmts.push(bumpStmt(ctx));
  await ctx.db.batch(stmts);
  const left = Math.round((total - hours) * 100) / 100;
  await defer(ctx, (async () => {
    if (hours) {
      await announce(ctx, `✂️ <b>Урезаны часы</b>\n\n<b>${hE(sh0.user_name)}</b> — ${fDay(sh0.date)}, ${label}\n${hh(total)} → <b>${hh(left)}</b> (−${hh(hours)})\nПричина: ${hE(reason)}`,
        { title: 'Урезаны часы', body: `${sh0.user_name} — ${fShort(sh0.date)}: −${hh(hours)} · ${reason}`, tag: `cut-${sh0.date}-${sh0.user_id}`, url: pushLink(sh0.date) }, sh0.dept);
      if (sh0.user_id !== ctx.user.id) await notifyUser(ctx, sh0.user_id, `✂️ <b>Часы урезаны</b>\n\n${fDay(sh0.date)}, ${label}\nЗасчитано: <b>${hh(left)}</b> из ${hh(total)}\nПричина: ${hE(reason)}`, [],
        { title: 'Часы урезаны', body: `${fDay(sh0.date)}: засчитано ${hh(left)} из ${hh(total)} · ${reason}`, tag: `cut-${sh0.date}`, url: pushLink(sh0.date) });
    } else {
      await announce(ctx, `↩️ <b>Урезание отменено</b>\n\n<b>${hE(sh0.user_name)}</b> — ${fDay(sh0.date)}, ${label}\nСнова засчитано: <b>${hh(total)}</b>`, null, sh0.dept);
      if (sh0.user_id !== ctx.user.id) await notifyUser(ctx, sh0.user_id, `↩️ <b>Урезание часов отменено</b>\n\n${fDay(sh0.date)}, ${label}\nЗасчитано: <b>${hh(total)}</b>`, [],
        { title: 'Урезание отменено', body: `${fDay(sh0.date)}: засчитано ${hh(total)}`, tag: `cut-${sh0.date}`, url: pushLink(sh0.date) });
    }
  })());
  return { ok: true, cut: hours, hours: left };
}

// ----- аватарки из Telegram -----
// Ссылка подписана: /ava/<id>/<подпись>. Чужую аватарку по номеру не подобрать.
async function avaKey(ctx) {
  let s = await getSettings(ctx);
  if (!s.ava_key) {
    await ctx.db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('ava_key', ?)").bind(toHex(crypto.getRandomValues(new Uint8Array(16)))).run();
    ctx._settings = null; s = await getSettings(ctx);
  }
  return s.ava_key;
}
async function avaMap(ctx, rows) {
  const m = {}; const k = await avaKey(ctx);
  for (const r of rows) if (r.tg_id) m[r.id] = (await sha256(k + ':' + r.id + ':' + r.tg_id)).slice(0, 20);
  return m;
}
async function avatarPhoto(request, env, ectx, url, uid, sig) {
  const ctx = { db: env.DB, env, url, ectx };
  const miss = (sec) => new Response('', { status: 404, headers: { 'cache-control': `public, max-age=${sec}` } });
  const u = await ctx.db.prepare('SELECT id, tg_id FROM users WHERE id = ? AND active = 1').bind(Number(uid)).first();
  if (!u || !u.tg_id) return miss(3600);
  if ((await avaMap(ctx, [u]))[u.id] !== sig) return miss(3600);
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const key = new Request(url.origin + url.pathname);
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  const ph = await tgCall(ctx, 'getUserProfilePhotos', { user_id: u.tg_id, limit: 1 });
  const sizes = ph.ok && ph.result.photos && ph.result.photos[0];
  if (!sizes || !sizes.length) return miss(6 * 3600); // фото скрыто настройками приватности или его нет
  const best = sizes.find((x) => x.width >= 160) || sizes[sizes.length - 1];
  const f = await tgCall(ctx, 'getFile', { file_id: best.file_id });
  if (!f.ok || !f.result.file_path) return miss(600);
  const img = await fetch(`https://api.telegram.org/file/bot${await tgToken(ctx)}/${f.result.file_path}`);
  if (!img.ok) return miss(600);
  const res = new Response(await img.arrayBuffer(), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
  if (cache && ectx && ectx.waitUntil) ectx.waitUntil(cache.put(key, res.clone()));
  return res;
}

async function adminReopen(ctx) {
  const sh = await getShift(ctx, ctx.body.shift_id);
  if (sh.status !== 'closed') return { ok: true, already: true };
  await ctx.db.prepare(
    "UPDATE shifts SET status = 'booked', actual_hours = NULL, updated_at = datetime('now') WHERE id = ?"
  ).bind(sh.id).run();
  await logAndBump(ctx, [['admin_reopen', sh.date, `${sh.start_time}–${sh.end_time}`, sh.user_id, null]]);
  await defer(ctx, announce(ctx, `🔓 <b>Смену открыли заново</b>\n\n<b>${hE(sh.user_name)}</b> — ${fDay(sh.date)}, ${sh.start_time}–${sh.end_time}`, null, sh.dept));
  return { ok: true };
}

async function adminClosePast(ctx) {
  const t = await today(ctx);
  const { results } = await ctx.db.prepare(
    `UPDATE shifts SET status = 'closed', actual_hours = planned_hours, updated_at = datetime('now')
     WHERE status = 'booked' AND date < ? RETURNING id, dept`
  ).bind(t).all();
  if (results.length) {
    await logAndBump(ctx, [['admin_close_past', null, null, null, `закрыто смен: ${results.length}`]]);
    await defer(ctx, (async () => {
      for (const d of DEPT_LIST) {
        const n = results.filter((x) => (x.dept || 'vata') === d).length;
        if (n) await announce(ctx, `🔒 <b>Закрыты прошедшие смены</b>\n\nВсего: ${n}, часы — по плану`, null, d);
      }
    })());
  }
  return { ok: true, closed: results.length };
}

async function adminOverview(ctx) {
  const t = await today(ctx);
  const s = await getSettings(ctx);
  const { results } = await ctx.db.prepare(
    `SELECT s.id, s.date, s.start_time, s.end_time, s.planned_hours, s.user_id, u.name AS user_name
     FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.status = 'booked' AND s.date < ?
     ORDER BY s.date, s.start_time LIMIT 500`
  ).bind(t).all();
  return {
    today: t, unclosed: results, lock_past: s.lock_past === '1', timezone: s.timezone, title: s.title,
    tg: {
      chat_machines: s.tg_chat_machines || '', chat_vata: s.tg_chat_vata || '',
      token_env: !!(ctx.env && ctx.env.TELEGRAM_BOT_TOKEN), token_saved: !!s.tg_token,
      photo_from: s.photo_from, photo_required: s.photo_required === '1',
      raffle_default: s.raffle_default, support_note: s.support_note || '', push_required: s.push_required === '1',
      chat_log_vata: s.tg_chat_log_vata || '', chat_log_machines: s.tg_chat_log_machines || '', pub_changes: s.pub_changes !== '0',
    },
    rate: Number(s.rate) || 0,
    m: { open: s.m_open || '10:00', close: s.m_close || '22:00', cap: Number(s.m_cap) || 2 },
  };
}

async function adminSettings(ctx) {
  const stmts = [];
  if (ctx.body.lock_past !== undefined) {
    stmts.push(ctx.db.prepare("UPDATE settings SET value = ? WHERE key = 'lock_past'").bind(ctx.body.lock_past ? '1' : '0'));
  }
  if (ctx.body.timezone !== undefined) {
    const tz = String(ctx.body.timezone).trim();
    try { todayIn(tz); } catch { fail(400, 'Неизвестный часовой пояс. Пример: Asia/Yekaterinburg'); }
    stmts.push(ctx.db.prepare("UPDATE settings SET value = ? WHERE key = 'timezone'").bind(tz));
  }
  if (ctx.body.title !== undefined) {
    const t = String(ctx.body.title).trim().slice(0, 40) || 'График смен';
    stmts.push(ctx.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('title', ?)").bind(t));
  }
  const put = (key, val) => stmts.push(ctx.db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(key, val));
  const b = ctx.body;
  for (const d of Object.keys(DEPTS)) {
    const k = 'tg_chat_' + d;
    if (b[k] !== undefined) {
      const v = String(b[k]).trim();
      if (v && !/^(-?\d{5,20}|@[A-Za-z0-9_]{5,32})$/.test(v)) fail(400, `ID чата «${DEPTS[d]}»: число вида -1001234567890 или @имя_канала`);
      put(k, v);
    }
  }
  if (b.tg_token !== undefined) {
    const v = String(b.tg_token).trim();
    if (v && !/^\d{6,12}:[\w-]{30,60}$/.test(v)) fail(400, 'Токен бота выглядит неверно. Его выдаёт @BotFather, вид: 123456789:AA…');
    put('tg_token', v);
  }
  if (b.photo_from !== undefined) { if (!validTime(b.photo_from)) fail(400, 'Время фото в формате ЧЧ:ММ'); put('photo_from', b.photo_from); }
  if (b.photo_required !== undefined) put('photo_required', b.photo_required ? '1' : '0');
  if (b.raffle_default !== undefined) put('raffle_default', String(num(b.raffle_default, 'Розыгрыш по умолчанию', true)));
  if (b.support_note !== undefined) put('support_note', String(b.support_note).trim().slice(0, 200));
  if (b.remind_before !== undefined) { const v = num(b.remind_before, 'Напоминание за, мин', true); if (v > 720) fail(400, 'Напоминание — не больше чем за 12 часов'); put('remind_before', String(v)); }
  if (b.remind_evening !== undefined) { const v = String(b.remind_evening || ''); if (v && !validTime(v)) fail(400, 'Время вечернего напоминания — ЧЧ:ММ'); put('remind_evening', v); }
  if (b.notify_free !== undefined) put('notify_free', b.notify_free ? '1' : '0');
  if (b.push_required !== undefined) put('push_required', b.push_required ? '1' : '0');
  if (b.pub_changes !== undefined) put('pub_changes', b.pub_changes ? '1' : '0');
  for (const d of Object.keys(DEPTS)) {
    const k = 'tg_chat_log_' + d;
    if (b[k] !== undefined) {
      const v = String(b[k]).trim();
      if (v && !/^(-?\d{5,20}|@[A-Za-z0-9_]{5,32})$/.test(v)) fail(400, `Группа изменений «${DEPTS[d]}»: число вида -1001234567890 или @имя_канала`);
      put(k, v);
    }
  }
  if (b.m_open !== undefined || b.m_close !== undefined) {
    const cur = await getSettings(ctx);
    const o = b.m_open ?? cur.m_open, c = b.m_close ?? cur.m_close;
    if (!validTime(o) || !validTime(c) || !o.endsWith(':00') || !c.endsWith(':00') || toMin(c) <= toMin(o)) fail(400, 'Машинки: рабочий день — целые часы, конец позже начала (например 10:00–22:00)');
    put('m_open', o); put('m_close', c);
  }
  if (b.m_cap !== undefined) { const v = num(b.m_cap, 'Сколько человек одновременно', true); if (v < 1 || v > 10) fail(400, 'Одновременно — от 1 до 10 человек'); put('m_cap', String(v)); }
  if (b.rate !== undefined) { const v = num(b.rate, 'Ставка за час'); if (v <= 0 || v > 100000) fail(400, 'Ставка за час — от 1 до 100 000 ₽'); put('rate', String(v)); }
  if (!stmts.length) return { ok: true };
  const logged = { ...ctx.body };
  if (logged.tg_token !== undefined) logged.tg_token = logged.tg_token ? '(изменён)' : '(удалён)';
  stmts.push(historyStmt(ctx, 'admin_settings', null, null, null, JSON.stringify(logged)));
  stmts.push(bumpStmt(ctx));
  await ctx.db.batch(stmts);
  return { ok: true };
}

async function adminHistory(ctx) {
  const uid = toInt(ctx.q.user_id);
  let sql = `SELECT h.*, a.name AS actor_name, u.name AS user_name FROM history h
             LEFT JOIN users a ON a.id = h.actor_id LEFT JOIN users u ON u.id = h.user_id`;
  const binds = [];
  if (uid) { sql += ' WHERE h.user_id = ? OR h.actor_id = ?'; binds.push(uid, uid); }
  sql += ' ORDER BY h.id DESC LIMIT 300';
  const { results } = await ctx.db.prepare(sql).bind(...binds).all();
  return { items: results };
}

// ---------- руководитель: сотрудники, права, приглашения ----------
// Кем может управлять человек с правом «users»: не владельцем и не тем, у кого прав больше
async function assertCanManage(ctx, target) {
  const oid = await ownerTgId(ctx);
  if (isOwnerRow(target, oid) && !ctx.user.is_owner) fail(403, 'Это владелец — его может менять только он сам');
  const tp = permsFrom(target, oid);
  if (!ctx.user.is_owner && tp.some((x) => !ctx.user.perms.includes(x))) fail(403, 'У этого человека прав больше, чем у вас');
}
function cleanPerms(ctx, list) {
  const p = Array.isArray(list) ? [...new Set(list.filter((x) => PERMS[x]))] : DEFAULT_PERMS;
  const extra = p.filter((x) => !ctx.user.perms.includes(x));
  if (extra.length) fail(403, 'Нельзя выдать права, которых нет у вас: ' + extra.map((x) => PERMS[x].toLowerCase()).join(', '));
  return p;
}
async function freeLogin(ctx, base) {
  const b0 = (String(base || 'user').toLowerCase().replace(/[^a-z0-9]/g, '') || 'user').slice(0, 16);
  for (let i = 0; i < 20; i++) {
    const l = i ? b0 + Math.floor(1000 + Math.random() * 9000) : b0;
    if (l.length >= 3 && !(await ctx.db.prepare('SELECT 1 FROM users WHERE login = ?').bind(l).first())) return l;
  }
  return 'user' + toHex(crypto.getRandomValues(new Uint8Array(4)));
}
const TRANSLIT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ы: 'y', э: 'e', ю: 'yu', я: 'ya' };
const translit = (s) => String(s).toLowerCase().split('').map((c) => TRANSLIT[c] ?? c).join('');

async function adminUsers(ctx) {
  const oid = await ownerTgId(ctx);
  const { results } = await ctx.db.prepare(
    `SELECT u.id, u.name, u.login, u.role, u.active, u.color, u.created_at, u.tg_id, u.tg_username, u.perms, u.last_seen, u.dept,
       (SELECT MAX(expires) FROM invites i WHERE i.user_id = u.id AND i.expires > ?) AS invite_expires,
       (SELECT MAX(used_at) FROM invites i WHERE i.user_id = u.id) AS invite_used
     FROM users u WHERE u.active = 1 ORDER BY u.role, u.name`
  ).bind(Date.now()).all();
  return {
    perms_catalog: PERMS, default_perms: DEFAULT_PERMS,
    users: results.map((u) => ({ ...u, tg_id: u.tg_id ? 1 : 0, perms: permsFrom(u, oid), depts: deptsOf(u, oid), is_owner: isOwnerRow(u, oid) })),
  };
}

async function adminUserCreate(ctx) {
  const name = cleanName(ctx.body.name);
  const isAdminRole = ctx.body.role === 'admin';
  if (isAdminRole && ALL_PERMS.some((x) => !ctx.user.perms.includes(x))) fail(403, 'Назначить руководителя может только тот, у кого есть все права');
  const perms = isAdminRole ? ALL_PERMS : cleanPerms(ctx, ctx.body.perms);
  const login = ctx.body.login ? cleanLogin(ctx.body.login) : await freeLogin(ctx, translit(name));
  const dept = ctx.body.dept === undefined ? 'vata' : cleanDept(ctx.body.dept);
  const pw = ctx.body.password ? cleanPassword(ctx.body.password) : toHex(crypto.getRandomValues(new Uint8Array(12)));
  const { hash, salt } = await hashPassword(pw);
  const cnt = await ctx.db.prepare('SELECT COUNT(*) AS c FROM users').first();
  try {
    const r = await ctx.db.prepare(
      'INSERT INTO users (name, login, pass_hash, salt, role, color, perms, dept) VALUES (?,?,?,?,?,?,?,?) RETURNING id'
    ).bind(name, login, hash, salt, isAdminRole ? 'admin' : 'employee', PALETTE[cnt.c % PALETTE.length], JSON.stringify(perms), dept).first();
    await logAndBump(ctx, [['user_create', null, null, r.id, `${name} (${login})`]]);
    await defer(ctx, announce(ctx, `👋 <b>В команде новый человек</b>\n\n<b>${hE(name)}</b> · ${dept === 'both' ? 'Вата и Машинки' : DEPTS[dept]}`, null, dept));
    const inv = ctx.body.invite === false ? null : await makeInvite(ctx, r.id, ctx.body.days);
    return { ok: true, id: r.id, login, invite: inv };
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) fail(409, 'Такой логин уже занят');
    throw e;
  }
}

async function countAdmins(ctx) {
  return (await ctx.db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND active = 1").first()).c;
}

async function adminUserUpdate(ctx) {
  const id = toInt(ctx.body.id);
  const u = id !== null && await ctx.db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').bind(id).first();
  if (!u) fail(404, 'Сотрудник не найден');
  if (id !== ctx.user.id) await assertCanManage(ctx, u);
  const sets = [], binds = [], changes = [];
  if (ctx.body.name !== undefined) { const n = cleanName(ctx.body.name); sets.push('name = ?'); binds.push(n); if (n !== u.name) changes.push(`имя: ${u.name} → ${n}`); }
  if (ctx.body.dept !== undefined && ctx.body.dept !== u.dept) { sets.push('dept = ?'); binds.push(cleanDept(ctx.body.dept)); changes.push(`отдел: ${ctx.body.dept === 'both' ? 'оба' : DEPTS[ctx.body.dept]}`); }
  if (ctx.body.login !== undefined && ctx.body.login !== u.login) { sets.push('login = ?'); binds.push(cleanLogin(ctx.body.login)); changes.push('логин'); }
  if (ctx.body.password) {
    const { hash, salt } = await hashPassword(cleanPassword(ctx.body.password));
    sets.push('pass_hash = ?', 'salt = ?'); binds.push(hash, salt); changes.push('пароль');
  }
  if (ctx.body.role !== undefined || ctx.body.perms !== undefined) {
    if (id === ctx.user.id && !ctx.user.is_owner) fail(400, 'Свои права может менять только другой руководитель или владелец');
    const role = ctx.body.role === 'admin' ? 'admin' : 'employee';
    if (role === 'admin' && ALL_PERMS.some((x) => !ctx.user.perms.includes(x))) fail(403, 'Назначить руководителя может только тот, у кого есть все права');
    if (u.role === 'admin' && role !== 'admin' && (await countAdmins(ctx)) <= 1) fail(400, 'Нельзя убрать последнего руководителя');
    const perms = role === 'admin' ? ALL_PERMS : cleanPerms(ctx, ctx.body.perms ?? permsFrom(u, ''));
    sets.push('role = ?', 'perms = ?'); binds.push(role, JSON.stringify(perms)); changes.push('права');
  }
  if (!sets.length) return { ok: true };
  const stmts = [ctx.db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...binds, id)];
  if (ctx.body.password && id !== ctx.user.id) stmts.push(ctx.db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id));
  stmts.push(historyStmt(ctx, 'user_update', null, null, id, changes.join(', ')));
  stmts.push(bumpStmt(ctx));
  try { await ctx.db.batch(stmts); } catch (e) {
    if (String(e.message).includes('UNIQUE')) fail(409, 'Такой логин уже занят');
    throw e;
  }
  return { ok: true };
}

async function adminUserDelete(ctx) {
  const id = toInt(ctx.body.id);
  if (id === ctx.user.id) fail(400, 'Нельзя удалить самого себя');
  const u = id !== null && await ctx.db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').bind(id).first();
  if (!u) fail(404, 'Сотрудник не найден');
  await assertCanManage(ctx, u);
  if (u.role === 'admin' && (await countAdmins(ctx)) <= 1) fail(400, 'Нельзя удалить последнего руководителя');
  const t = await today(ctx);
  // Мягкое удаление: прошлые смены и часы остаются в статистике, будущие брони освобождаются.
  const res = await ctx.db.batch([
    ctx.db.prepare("DELETE FROM shifts WHERE user_id = ? AND status = 'booked' AND date >= ?").bind(id, t),
    ctx.db.prepare("UPDATE users SET active = 0, tg_id = NULL, login = login || '#удалён' || id WHERE id = ?").bind(id),
    ctx.db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id),
    ctx.db.prepare('DELETE FROM invites WHERE user_id = ?').bind(id),
    historyStmt(ctx, 'user_delete', null, null, id, u.name),
    bumpStmt(ctx),
  ]);
  await defer(ctx, announce(ctx, `🚪 <b>${hE(u.name)}</b> больше не в команде${res[0].meta.changes ? `\nОсвободилось смен: ${res[0].meta.changes}` : ''}`,
    { title: 'Изменения в команде', body: `${u.name} удалён(а) · освободилось смен: ${res[0].meta.changes}`, tag: `adm-u-${id}`, url: '/?v=cal' }, u.dept));
  return { ok: true, freed: res[0].meta.changes };
}

// ----- приглашения: ссылка, по которой человек сразу входит без логина и пароля -----
async function makeInvite(ctx, userId, days) {
  const d = Math.min(30, Math.max(1, toInt(days) || 7));
  const token = toHex(crypto.getRandomValues(new Uint8Array(20))); // 40 символов — влезает в ссылку Telegram startapp
  const exp = Date.now() + d * 86400000;
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM invites WHERE user_id = ?').bind(userId),
    ctx.db.prepare('INSERT INTO invites (token_hash, user_id, created_by, created_at, expires) VALUES (?,?,?,?,?)').bind(await sha256(token), userId, ctx.user.id, Date.now(), exp),
  ]);
  const s = await getSettings(ctx);
  const base = ctx.url ? ctx.url.origin : (s.tg_webapp_url || '');
  return { url: `${base}/i/${token}`, tg_url: s.tg_bot_username ? `https://t.me/${s.tg_bot_username}?startapp=inv_${token}` : null, expires: exp, days: d };
}
async function adminInviteCreate(ctx) {
  const id = toInt(ctx.body.user_id);
  const u = id !== null && await ctx.db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').bind(id).first();
  if (!u) fail(404, 'Сотрудник не найден');
  if (id !== ctx.user.id) await assertCanManage(ctx, u);
  const inv = await makeInvite(ctx, id, ctx.body.days);
  await logAndBump(ctx, [['invite_create', null, null, id, `на ${inv.days} дн.`]]);
  return { ok: true, invite: inv, name: u.name };
}
async function adminInviteRevoke(ctx) {
  const id = toInt(ctx.body.user_id);
  const u = id !== null && await ctx.db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  if (!u) fail(404, 'Сотрудник не найден');
  await assertCanManage(ctx, u);
  await ctx.db.batch([ctx.db.prepare('DELETE FROM invites WHERE user_id = ?').bind(id), historyStmt(ctx, 'invite_revoke', null, null, id, null), bumpStmt(ctx)]);
  return { ok: true };
}
async function findInvite(ctx, token) {
  if (!/^[0-9a-f]{40}$/.test(String(token || ''))) fail(404, 'Ссылка-приглашение неверная');
  const r = await ctx.db.prepare(
    `SELECT i.*, u.name, u.color, u.role, u.perms, u.tg_id, u.active, c.name AS inviter
     FROM invites i JOIN users u ON u.id = i.user_id LEFT JOIN users c ON c.id = i.created_by WHERE i.token_hash = ?`
  ).bind(await sha256(token)).first();
  if (!r || !r.active) fail(404, 'Ссылка-приглашение не найдена. Попросите руководителя прислать новую.');
  if (r.expires < Date.now()) fail(410, 'Срок действия ссылки истёк. Попросите руководителя прислать новую.');
  return r;
}
async function inviteInfo(ctx) {
  const r = await findInvite(ctx, ctx.q.token);
  const s = await getSettings(ctx);
  const perms = permsFrom(r, await ownerTgId(ctx));
  return {
    name: r.name, color: r.color, inviter: r.inviter || '', title: s.title || 'График смен', bot: s.tg_bot_username || '',
    can: perms.map((k) => PERMS[k]), cannot: ALL_PERMS.filter((k) => !perms.includes(k)).map((k) => PERMS[k]),
    perms, expires: r.expires,
  };
}
async function inviteAccept(ctx) {
  const r = await findInvite(ctx, ctx.body.token);
  const stmts = [ctx.db.prepare('UPDATE invites SET uses = uses + 1, used_at = ? WHERE token_hash = ?').bind(Date.now(), r.token_hash)];
  let linked = false;
  if (ctx.body.initData) {
    const tu = await verifyInitData(ctx, ctx.body.initData);
    if (tu) {
      stmts.push(ctx.db.prepare('UPDATE users SET tg_id = NULL, tg_username = NULL WHERE tg_id = ? AND id != ?').bind(tu.id, r.user_id));
      stmts.push(ctx.db.prepare('UPDATE users SET tg_id = ?, tg_username = ? WHERE id = ?').bind(tu.id, tu.username || null, r.user_id));
      linked = true;
    }
  }
  ctx.user = { id: r.user_id };
  stmts.push(historyStmt(ctx, 'invite_accept', null, null, r.user_id, linked ? 'вход по приглашению + Telegram' : 'вход по приглашению'));
  stmts.push(bumpStmt(ctx));
  await ctx.db.batch(stmts);
  const { token, cookie } = await createSession(ctx, r.user_id);
  return json({ ok: true, token, linked }, 200, { 'set-cookie': cookie });
}

// ---------- руководитель: временные слоты ----------
async function checkOverlap(ctx, start, end, exceptId) {
  const { results } = await ctx.db.prepare('SELECT * FROM slot_types WHERE active = 1 AND id != ?').bind(exceptId || 0).all();
  for (const s of results) {
    if (toMin(start) < toMin(s.end_time) && toMin(s.start_time) < toMin(end)) {
      fail(400, `Пересекается со слотом ${slotLabel(s)}`);
    }
  }
}
function cleanSlotTimes(b) {
  if (!validTime(b.start_time) || !validTime(b.end_time)) fail(400, 'Время в формате ЧЧ:ММ, например 10:00');
  if (toMin(b.end_time) <= toMin(b.start_time)) fail(400, 'Конец слота должен быть позже начала');
  return { start: b.start_time, end: b.end_time };
}

async function adminSlotCreate(ctx) {
  const { start, end } = cleanSlotTimes(ctx.body);
  await checkOverlap(ctx, start, end, 0);
  const r = await ctx.db.prepare(
    'INSERT INTO slot_types (start_time, end_time, sort) VALUES (?,?,?) RETURNING id'
  ).bind(start, end, toMin(start)).first();
  await logAndBump(ctx, [['slot_create', null, `${start}–${end}`, null, null]]);
  return { ok: true, id: r.id };
}

async function adminSlotUpdate(ctx) {
  const slot = await getSlot(ctx, ctx.body.id);
  if (!slot) fail(404, 'Слот не найден');
  const active = ctx.body.active === undefined ? slot.active : (ctx.body.active ? 1 : 0);
  const start = ctx.body.start_time ?? slot.start_time;
  const end = ctx.body.end_time ?? slot.end_time;
  cleanSlotTimes({ start_time: start, end_time: end });
  if (active) await checkOverlap(ctx, start, end, slot.id);
  const t = await today(ctx);
  const hours = slotHours({ start_time: start, end_time: end });
  await ctx.db.batch([
    ctx.db.prepare('UPDATE slot_types SET start_time = ?, end_time = ?, active = ?, sort = ? WHERE id = ?')
      .bind(start, end, active, toMin(start), slot.id),
    // Новое время применяется к будущим незакрытым сменам; прошлые и закрытые не меняются.
    ctx.db.prepare(
      "UPDATE shifts SET start_time = ?, end_time = ?, planned_hours = ? WHERE slot_type_id = ? AND status = 'booked' AND date >= ?"
    ).bind(start, end, hours, slot.id, t),
    historyStmt(ctx, 'slot_update', null, `${start}–${end}`, null, active ? 'активен' : 'выключен'),
    bumpStmt(ctx),
  ]);
  return { ok: true };
}

async function adminSlotDelete(ctx) {
  const slot = await getSlot(ctx, ctx.body.id);
  if (!slot) fail(404, 'Слот не найден');
  const used = await ctx.db.prepare('SELECT COUNT(*) AS c FROM shifts WHERE slot_type_id = ?').bind(slot.id).first();
  if (used.c) fail(400, 'По этому слоту уже есть смены. Его можно только выключить, чтобы сохранить историю часов.');
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM slot_types WHERE id = ?').bind(slot.id),
    historyStmt(ctx, 'slot_delete', null, slotLabel(slot), null, null),
    bumpStmt(ctx),
  ]);
  return { ok: true };
}

// ============================================================
//  ОТЧЁТЫ И TELEGRAM
//  Токен бота хранится только на сервере (секрет TELEGRAM_BOT_TOKEN
//  или поле в настройках). В браузер он не попадает никогда.
// ============================================================
const DEPTS = { machines: 'Машинки', vata: 'Вата' };

function nowHM(tz) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
}
async function nowTime(ctx) { return nowHM((await getSettings(ctx)).timezone || 'Asia/Yekaterinburg'); }

function num(v, label, int) {
  const s = String(v ?? '').replace(',', '.').replace(/\s/g, '');
  const n = s === '' ? 0 : Number(s);
  if (!Number.isFinite(n) || n < 0 || n > 1e9) fail(400, `«${label}» указано неверно`);
  if (int && !Number.isInteger(n)) fail(400, `«${label}» — только целое число`);
  return Math.round(n * 100) / 100;
}
const fmtN = (n) => String(Math.round((n || 0) * 100) / 100);
const isDept = (d) => Object.prototype.hasOwnProperty.call(DEPTS, d);

async function tgToken(ctx) {
  return (ctx.env && ctx.env.TELEGRAM_BOT_TOKEN) || (await getSettings(ctx)).tg_token || '';
}
async function chatFor(ctx, dept) { return (await getSettings(ctx))['tg_chat_' + dept] || ''; }

// Один вызов Telegram. Никогда не бросает исключение — возвращает {ok, error}.
async function tgCall(ctx, method, payload, ms = 20000) {
  const token = await tgToken(ctx);
  if (!token) return { ok: false, error: 'Не настроен токен бота (Управление → Telegram)' };
  try {
    const isForm = payload instanceof FormData;
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: isForm ? undefined : { 'content-type': 'application/json' },
      body: isForm ? payload : JSON.stringify(payload),
      signal: AbortSignal.timeout(ms), // Telegram не должен «подвешивать» отправку отчёта
    });
    let j = null;
    try { j = await res.json(); } catch {}
    if (!j || !j.ok) return { ok: false, error: (j && j.description) || 'Telegram ответил ' + res.status };
    return { ok: true, result: j.result };
  } catch (e) {
    return { ok: false, error: e && (e.name === 'TimeoutError' || e.name === 'AbortError') ? `Telegram не ответил за ${Math.round(ms / 1000)} с` : 'Нет связи с Telegram' };
  }
}
async function tgText(ctx, dept, text, html = false) {
  const chat = await chatFor(ctx, dept);
  if (!chat) return { ok: false, error: `Не указан чат для «${DEPTS[dept]}»` };
  return tgCall(ctx, 'sendMessage', html ? { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } } : { chat_id: chat, text });
}
// Rich Message (Bot API 10.1+): настоящие таблицы, заголовки, подвал, фото внутри сообщения
async function tgRich(ctx, dept, html) {
  const chat = await chatFor(ctx, dept);
  if (!chat) return { ok: false, error: `Не указан чат для «${DEPTS[dept]}»` };
  return tgCall(ctx, 'sendRichMessage', { chat_id: chat, rich_message: { html } });
}
// Отправить отчёт оформленным Rich Message.
// makeHtml(photoSrc) строит сообщение; фото чека загружается ВМЕСТЕ с сообщением как файл (attach://check),
// а не ссылкой — раньше Telegram долго скачивал фото по ссылке, и отправка «висела» до полутора минут.
// Если Telegram что-то не принял — запасные варианты, чтобы отчёт и фото дошли в любом случае:
//   1) таблица + фото в одном сообщении;  2) таблица, а фото — ответом на неё;  3) обычное сообщение/фото с подписью.
async function sendReportTg(ctx, dept, makeHtmlArg, fallbackText, photo) {
  const makeHtml = typeof makeHtmlArg === 'function' ? makeHtmlArg : () => makeHtmlArg;
  const chat = await chatFor(ctx, dept);
  if (!chat) return { ok: false, error: `Не указан чат для «${DEPTS[dept]}»` };
  if (photo) {
    const fd = new FormData();
    fd.append('chat_id', chat);
    fd.append('rich_message', JSON.stringify({ html: makeHtml('tg://photo?id=check'), media: [{ id: 'check', media: { type: 'photo', media: 'attach://check' } }] }));
    fd.append('check', photo, 'check.jpg');
    const r1 = await tgCall(ctx, 'sendRichMessage', fd, 15000);
    if (r1.ok) return r1;
    const r2 = await tgCall(ctx, 'sendRichMessage', { chat_id: chat, rich_message: { html: makeHtml(null) } }, 10000);
    if (r2.ok) {
      const pf = new FormData();
      pf.append('chat_id', chat); pf.append('photo', photo, 'check.jpg'); pf.append('caption', '🧾 Чек к отчёту');
      if (r2.result && r2.result.message_id) pf.append('reply_parameters', JSON.stringify({ message_id: r2.result.message_id, allow_sending_without_reply: true }));
      const p = await tgCall(ctx, 'sendPhoto', pf, 15000);
      return p.ok ? { ...r2, rich_error: r1.error } : { ok: false, error: 'Таблица ушла, фото — нет: ' + p.error, partial: true };
    }
    const fb = await tgPhoto(ctx, dept, photo, fallbackText, true);
    return fb.ok ? { ...fb, rich_error: r1.error } : fb;
  }
  const r = await tgCall(ctx, 'sendRichMessage', { chat_id: chat, rich_message: { html: makeHtml(null) } }, 12000);
  if (r.ok) return r;
  const fb = await tgText(ctx, dept, fallbackText, true);
  return fb.ok ? { ...fb, rich_error: r.error } : fb;
}
// фото чека храним 7 дней — чтобы «Повторить» отправил отчёт вместе с фото
async function savePic(ctx, file) {
  if (file.size > 1900 * 1024) return null; // в базе не больше ~2 МБ на запись; приложение и так сжимает фото
  const token = toHex(crypto.getRandomValues(new Uint8Array(16))), now = Date.now();
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM pics WHERE created < ?').bind(now - 7 * 86400000),
    ctx.db.prepare('INSERT INTO pics (token, data, type, created) VALUES (?,?,?,?)').bind(token, new Uint8Array(await file.arrayBuffer()), 'image/jpeg', now),
  ]);
  return token;
}
async function loadPic(ctx, token) {
  if (!token) return null;
  const row = await ctx.db.prepare('SELECT data, type FROM pics WHERE token = ?').bind(token).first();
  return row ? new Blob([row.data], { type: row.type }) : null;
}
async function picGet(env, token) {
  const row = await env.DB.prepare('SELECT data, type FROM pics WHERE token = ?').bind(token).first();
  if (!row) return new Response('', { status: 404 });
  return new Response(row.data, { headers: { 'content-type': row.type, 'cache-control': 'public, max-age=86400' } });
}
async function tgPhoto(ctx, dept, photo, caption, html = false) {
  const chat = await chatFor(ctx, dept);
  if (!chat) return { ok: false, error: `Не указан чат для «${DEPTS[dept]}»` };
  const fd = new FormData();
  fd.append('chat_id', chat);
  fd.append('photo', photo, 'check.jpg');
  fd.append('caption', caption);
  if (html) fd.append('parse_mode', 'HTML');
  return tgCall(ctx, 'sendPhoto', fd);
}

// Последний отчёт отдела за сегодня — от него считается «откатались в период».
// Берётся из базы, поэтому работает, даже если следующий отчёт шлёт другой сотрудник с другого телефона.
async function lastReport(ctx, date, dept) {
  const r = await ctx.db.prepare(
    `SELECT r.*, u.name AS user_name FROM reports r JOIN users u ON u.id = r.user_id
     WHERE r.date = ? AND r.dept = ? ORDER BY r.id DESC LIMIT 1`
  ).bind(date, dept).first();
  if (r) r.data = JSON.parse(r.data);
  return r;
}

function buildMachines(input, prev) {
  const v = {
    cash: num(input.cash, 'Нал'), cashless: num(input.cashless, 'Б/н'),
    promo: num(input.promo, 'Прокатов акции', true), clients: num(input.clients, 'Клиентов общее', true),
    cartCash: num(input.cartCash, 'Тележки: нал'), cartCashless: num(input.cartCashless, 'Тележки: б/н'),
    cartClients: num(input.cartClients, 'Тележки: клиентов общее', true),
    raffle: num(input.raffle, 'Розыгрыш', true),
  };
  const prevClients = prev ? prev.data.clients : 0;
  const prevCart = prev ? prev.data.cartClients : 0;
  v.periodManual = !!input.periodManual;
  v.cartPeriodManual = !!input.cartPeriodManual;
  if (v.periodManual) v.period = num(input.period, 'Откатались в период', true);
  else {
    if (v.clients < prevClients) fail(400, `Клиентов общее (${v.clients}) меньше, чем в прошлом отчёте (${prevClients} в ${prev.report_time}). Проверьте число или введите «в период» вручную.`);
    v.period = v.clients - prevClients;
  }
  if (v.cartPeriodManual) v.cartPeriod = num(input.cartPeriod, 'Тележки: откатались в период', true);
  else {
    if (v.cartClients < prevCart) fail(400, `Тележки: клиентов общее (${v.cartClients}) меньше, чем в прошлом отчёте (${prevCart}). Проверьте число или введите «в период» вручную.`);
    v.cartPeriod = v.cartClients - prevCart;
  }
  v.total = Math.round((v.cash + v.cashless) * 100) / 100;
  v.cartTotal = Math.round((v.cartCash + v.cartCashless) * 100) / 100;
  return v;
}
function buildVata(input) {
  const v = { cash: num(input.cash, 'Нал'), cashless: num(input.cashless, 'Б/н'), cups: num(input.cups, 'Стаканов', true) };
  v.total = Math.round((v.cash + v.cashless) * 100) / 100;
  return v;
}
// ----- отчёт в группу: оформленное сообщение со столбцами (таблица моноширинным шрифтом) -----
const money = (n) => {
  const r = Math.round((n || 0) * 100) / 100;
  const [i, f] = String(Math.abs(r)).split('.');
  return (r < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (f ? ',' + f : '');
};
const padL = (v, n) => { v = String(v); return v.length >= n ? v : ' '.repeat(n - v.length) + v; };
const padR = (v, n) => { v = String(v); return v.length >= n ? v : v + ' '.repeat(n - v.length); };
function reportRich(dept, v, time, name, date) {
  const day = date ? `\n<i>${fDay(date)}</i>` : '';
  if (dept === 'machines') {
    const L = 14, C = 8, line = '─'.repeat(L + C * 2);
    const row = (l, a, b) => padR(l, L) + padL(a, C) + padL(b, C);
    const table = [
      row('', 'Машинки', 'Тележки'), line,
      row('Нал', money(v.cash), money(v.cartCash)),
      row('Б/н', money(v.cashless), money(v.cartCashless)),
      row('В период', v.period, v.cartPeriod),
      row('Клиентов всего', v.clients, v.cartClients),
      line,
      row('Итог', money(v.total), money(v.cartTotal)),
    ].join('\n');
    const sum = Math.round((v.total + v.cartTotal) * 100) / 100;
    return `🏎 <b>Машинки · отчёт на ${time}</b>${day}\n\n<pre>${hE(table)}</pre>\n🎁 Прокатов акции: <b>${v.promo}</b>\n🎲 Розыгрыш: <b>${v.raffle}</b>\n💰 Всего: <b>${money(sum)} ₽</b>${v.periodManual || v.cartPeriodManual ? '\n<i>«в период» введено вручную</i>' : ''}\n\n👤 ${hE(name)}`;
  }
  const L = 12, C = 10, line = '─'.repeat(L + C);
  const row = (l, a) => padR(l, L) + padL(a, C);
  const table = [row('Нал', money(v.cash)), row('Б/н', money(v.cashless)), row('Стаканов', v.cups), line, row('Итого', money(v.total))].join('\n');
  return `🍭 <b>Вата · отчёт на ${time}</b>${day}\n\n<pre>${hE(table)}</pre>\n💰 Итого: <b>${money(v.total)} ₽</b>\n\n👤 ${hE(name)}`;
}
// Отчёт как Rich Message: заголовок, дата и кто отправил, таблица со столбцами, итог, фото чека, подвал
function reportRichHtml(dept, v, time, name, date, photoUrl, note) {
  const td = (x, b) => `<td align="right">${b ? '<b>' + x + '</b>' : x}</td>`;
  const head = `<h3>${dept === 'machines' ? '🏎' : '🍭'} ${DEPTS[dept]} — отчёт на ${time}</h3><p>${date ? `<i>${fDay(date)}</i> · ` : ''}👤 <b>${hE(name)}</b></p>`;
  const pic = photoUrl ? `<figure><img src="${hE(photoUrl)}"/><figcaption>🧾 Чек</figcaption></figure>` : '';
  const foot = `<footer>График смен${note ? ' · ' + hE(note) : ''}</footer>`;
  if (dept === 'machines') {
    const sum = Math.round((v.total + v.cartTotal) * 100) / 100;
    const mark = (manual) => (manual ? ' ✍️' : '');
    return head
      + `<table bordered striped><caption>Касса и прокаты</caption>`
      + `<tr><th align="left"></th><th align="right">🏎 Машинки</th><th align="right">🛒 Тележки</th></tr>`
      + `<tr><td>💵 Нал</td>${td(money(v.cash))}${td(money(v.cartCash))}</tr>`
      + `<tr><td>💳 Б/н</td>${td(money(v.cashless))}${td(money(v.cartCashless))}</tr>`
      + `<tr><td>⏱ В период</td>${td(v.period + mark(v.periodManual))}${td(v.cartPeriod + mark(v.cartPeriodManual))}</tr>`
      + `<tr><td>👥 Клиентов всего</td>${td(v.clients)}${td(v.cartClients)}</tr>`
      + `<tr><th align="left">Итог</th><th align="right">${money(v.total)} ₽</th><th align="right">${money(v.cartTotal)} ₽</th></tr>`
      + `</table>`
      + `<table bordered compact><tr><td>🎁 Прокатов акции</td>${td(v.promo, true)}</tr><tr><td>🎲 Розыгрыш</td>${td(v.raffle, true)}</tr></table>`
      + `<blockquote><b>💰 Всего: ${money(sum)} ₽</b></blockquote>`
      + (v.periodManual || v.cartPeriodManual ? '<p><i>✍️ — «в период» введено вручную</i></p>' : '')
      + pic + foot;
  }
  return head
    + `<table bordered striped><caption>Касса</caption>`
    + `<tr><th align="left">Показатель</th><th align="right">Сумма</th></tr>`
    + `<tr><td>💵 Нал</td>${td(money(v.cash) + ' ₽')}</tr>`
    + `<tr><td>💳 Б/н</td>${td(money(v.cashless) + ' ₽')}</tr>`
    + `<tr><td>🥤 Стаканов</td>${td(v.cups)}</tr>`
    + `<tr><th align="left">Итого</th><th align="right">${money(v.total)} ₽</th></tr>`
    + `</table>`
    + `<blockquote><b>💰 Итого: ${money(v.total)} ₽</b></blockquote>`
    + pic + foot;
}
function reportText(dept, v, time, name) {
  if (dept === 'machines') {
    return [
      'Основной отчёт', `На время: ${time}`, `Нал: ${fmtN(v.cash)}`, `Б/н: ${fmtN(v.cashless)}`,
      `Прокатов акции: ${v.promo}`, `Откатались в период: ${v.period}`, `Клиентов общее: ${v.clients}`, `Итог: ${fmtN(v.total)}`,
      '', 'Тележки', `Нал: ${fmtN(v.cartCash)}`, `Б/н: ${fmtN(v.cartCashless)}`, `Откатались в период: ${v.cartPeriod}`,
      `Клиентов общее: ${v.cartClients}`, `Итог: ${fmtN(v.cartTotal)}`, '', `Розыгрыш: ${v.raffle}`, '', `Отправил(а): ${name}`,
    ].join('\n');
  }
  return [`время ${time}`, `б/н:${fmtN(v.cashless)}`, `нал:${fmtN(v.cash)}`, `стаканов:${v.cups}`, `итого:${fmtN(v.total)}`, '', `отправил(а): ${name}`].join('\n');
}

async function reportContext(ctx) {
  const s = await getSettings(ctx);
  const t = await today(ctx), now = await nowTime(ctx);
  const [m, v, opens, myShifts, todays] = await Promise.all([
    lastReport(ctx, t, 'machines'),
    lastReport(ctx, t, 'vata'),
    ctx.db.prepare(
      `SELECT e.dept, e.time, e.tg_ok, u.name AS user_name FROM dept_events e JOIN users u ON u.id = e.user_id
       WHERE e.date = ? ORDER BY e.id`
    ).bind(t).all(),
    ctx.db.prepare('SELECT start_time, end_time FROM shifts WHERE date = ? AND user_id = ? ORDER BY start_time').bind(t, ctx.user.id).all(),
    ctx.db.prepare(
      `SELECT r.id, r.dept, r.report_time, r.total, r.clients, r.has_photo, r.tg_ok, r.tg_error, r.tg_state, r.user_id, u.name AS user_name
       FROM reports r JOIN users u ON u.id = r.user_id WHERE r.date = ? ORDER BY r.id DESC`
    ).bind(t).all(),
  ]);
  const slim = (r) => r && ({ time: r.report_time, user_name: r.user_name, clients: r.data.clients ?? null, cartClients: r.data.cartClients ?? null });
  return {
    today: t, now,
    photo_from: s.photo_from, photo_time: now >= (s.photo_from || '21:50'), photo_required: s.photo_required === '1',
    raffle_default: Number(s.raffle_default || 0),
    tg_ready: !!(await tgToken(ctx)),
    last: { machines: slim(m), vata: slim(v) },
    opens: opens.results,
    my_shifts: myShifts.results,
    reports: todays.results,
  };
}

async function reportSend(ctx) {
  const dept = ctx.body.dept;
  if (!isDept(dept)) fail(400, 'Не выбран отдел');
  need(ctx, 'report_' + dept, `Вам не разрешено отправлять отчёт «${DEPTS[dept]}»`);
  const clientId = String(ctx.body.client_id || '').slice(0, 64);
  if (!/^[\w-]{8,64}$/.test(clientId)) fail(400, 'Обновите страницу и попробуйте ещё раз');
  // Защита от двойного нажатия: один и тот же отчёт с одним client_id сохраняется один раз
  const dup = await ctx.db.prepare('SELECT * FROM reports WHERE client_id = ?').bind(clientId).first();
  if (dup) return { ok: true, already: true, ...reportState(dup) };

  let input = ctx.body.data;
  if (typeof input === 'string') { try { input = JSON.parse(input); } catch { fail(400, 'Данные отчёта повреждены'); } }
  if (!input || typeof input !== 'object') fail(400, 'Нет данных отчёта');

  const s = await getSettings(ctx);
  const t = await today(ctx), time = await nowTime(ctx);
  const photo = ctx.files && ctx.files.photo;
  if (photo) {
    if (!String(photo.type || '').startsWith('image/')) fail(400, 'Можно прикрепить только фото');
    if (photo.size > 10 * 1024 * 1024) fail(400, 'Фото больше 10 МБ');
  }
  const photoTime = time >= (s.photo_from || '21:50');
  if (photoTime && s.photo_required === '1' && !photo) fail(400, 'После ' + s.photo_from + ' нужно прикрепить фото чека закрытия');

  const prev = dept === 'machines' ? await lastReport(ctx, t, 'machines') : null;
  const v = dept === 'machines' ? buildMachines(input, prev) : buildVata(input);
  let photoToken = null;
  if (photo) { try { photoToken = await savePic(ctx, photo); } catch {} }
  const row = await ctx.db.prepare(
    `INSERT INTO reports (client_id, date, dept, user_id, report_time, data, total, clients, cart_clients, has_photo, tg_state, photo_token)
     VALUES (?,?,?,?,?,?,?,?,?,?,'sending',?) ON CONFLICT(client_id) DO NOTHING RETURNING id`
  ).bind(clientId, t, dept, ctx.user.id, time, JSON.stringify(v), v.total, v.clients ?? null, v.cartClients ?? null, photo ? 1 : 0, photoToken).first();
  if (!row) return { ok: true, already: true };
  await bumpStmt(ctx).run();

  // Отчёт уже сохранён. Отправка в Telegram идёт отдельно: телефон не ждёт Telegram дольше 8 секунд,
  // дальше приложение само спрашивает статус (reports/status), а сервер доотправляет в фоне.
  const job = deliverReport(ctx, row.id, dept, v, time, ctx.user.name, t, photo, false);
  if (ctx.ectx && ctx.ectx.waitUntil) {
    ctx.ectx.waitUntil(job.catch((e) => console.error('report', e)));
    const tg = await Promise.race([job, new Promise((res) => setTimeout(() => res(null), 8000))]);
    if (!tg) return { ok: true, id: row.id, pending: true, values: v, time };
    return { ok: true, id: row.id, tg_ok: tg.ok, tg_error: tg.error || null, values: v, time };
  }
  const tg = await job;
  return { ok: true, id: row.id, tg_ok: tg.ok, tg_error: tg.error || null, values: v, time };
}
async function deliverReport(ctx, id, dept, v, time, name, date, photo, again) {
  let tg;
  try {
    const note = again ? 'отправлено повторно' + (photo ? '' : ', без фото') : '';
    tg = await sendReportTg(ctx, dept, (src) => reportRichHtml(dept, v, time, name, date, src, note),
      reportRich(dept, v, time, name, date) + (again ? '\n<i>(повторно)</i>' : ''), photo);
  } catch (e) { tg = { ok: false, error: 'Ошибка отправки: ' + (e && e.message) }; }
  await ctx.db.batch([
    ctx.db.prepare('UPDATE reports SET tg_ok = ?, tg_error = ?, tg_state = ? WHERE id = ?').bind(tg.ok ? 1 : 0, tg.ok ? null : tg.error, tg.ok ? 'ok' : 'fail', id),
    historyStmt(ctx, again ? 'report_resend' : 'report_send', date, `${DEPTS[dept]} ${time}`, ctx.user.id, tg.ok ? (tg.rich_error ? 'запасной вид: ' + tg.rich_error : null) : 'Telegram: ' + tg.error),
    bumpStmt(ctx),
  ]);
  return tg;
}
// sending дольше 3 минут — значит фоновая отправка оборвалась
function reportState(r) {
  const stale = r.tg_state === 'sending' && Date.parse(String(r.created_at).replace(' ', 'T') + 'Z') < Date.now() - 180000;
  const pending = r.tg_state === 'sending' && !stale;
  return { id: r.id, pending, tg_ok: !!r.tg_ok, tg_error: stale ? 'Не дождались ответа Telegram — нажмите «Повторить»' : r.tg_error, has_photo: !!r.has_photo };
}
async function reportStatus(ctx) {
  const id = toInt(ctx.q.id), cid = String(ctx.q.cid || '');
  const r = id !== null ? await ctx.db.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first()
    : /^[\w-]{8,64}$/.test(cid) ? await ctx.db.prepare('SELECT * FROM reports WHERE client_id = ?').bind(cid).first() : null;
  if (!r) return { found: false };
  if (r.user_id !== ctx.user.id && !can(ctx, 'reports_view')) fail(403, 'Это не ваш отчёт');
  return { found: true, ...reportState(r) };
}

async function reportResend(ctx) {
  const id = toInt(ctx.body.id);
  const r = id !== null && await ctx.db.prepare(
    'SELECT r.*, u.name AS user_name FROM reports r JOIN users u ON u.id = r.user_id WHERE r.id = ?'
  ).bind(id).first();
  if (!r) fail(404, 'Отчёт не найден');
  if (r.user_id !== ctx.user.id && !can(ctx, 'reports_view')) fail(403, 'Это не ваш отчёт');
  if (reportState(r).pending) fail(409, 'Отчёт ещё отправляется — подождите несколько секунд');
  const photo = await loadPic(ctx, r.photo_token); // повтор — вместе с фото чека
  await ctx.db.prepare("UPDATE reports SET tg_state = 'sending' WHERE id = ?").bind(r.id).run();
  const tg = await deliverReport(ctx, r.id, r.dept, JSON.parse(r.data), r.report_time, r.user_name, r.date, photo, true);
  if (!tg.ok) fail(502, 'Не ушло в Telegram: ' + tg.error);
  return { ok: true, with_photo: !!photo };
}

async function deptOpen(ctx) {
  const choice = ctx.body.dept;
  const list = choice === 'both' ? ['machines', 'vata'] : isDept(choice) ? [choice] : null;
  if (!list) fail(400, 'Не выбран отдел');
  need(ctx, 'open_dept', 'Вам не разрешено сообщать об открытии отдела');
  const t = await today(ctx), time = await nowTime(ctx);
  if (!ctx.body.force) {
    const { results } = await ctx.db.prepare(
      `SELECT e.dept, e.time, u.name AS user_name FROM dept_events e JOIN users u ON u.id = e.user_id
       WHERE e.date = ? AND e.dept IN (${list.map(() => '?').join(',')})`
    ).bind(t, ...list).all();
    if (results.length) return { ok: false, need_confirm: true, existing: results };
  }
  const out = [];
  for (const dept of list) {
    const tg = await sendReportTg(ctx, dept,
      `<h3>✅ ${DEPTS[dept]} — отдел открыт</h3><table bordered compact><tr><td>🕘 Время</td><td align="right"><b>${time}</b></td></tr><tr><td>👤 Открыл(а)</td><td align="right"><b>${hE(ctx.user.name)}</b></td></tr></table><footer>${fDay(t)}</footer>`,
      `✅ <b>${DEPTS[dept]}: отдел открыт</b>\n\n🕘 ${time}\n👤 ${hE(ctx.user.name)}`, null);
    await ctx.db.prepare('INSERT INTO dept_events (date, dept, user_id, time, tg_ok, tg_error) VALUES (?,?,?,?,?,?)')
      .bind(t, dept, ctx.user.id, time, tg.ok ? 1 : 0, tg.ok ? null : tg.error).run();
    out.push({ dept, tg_ok: tg.ok, tg_error: tg.error || null });
  }
  await logAndBump(ctx, [['dept_open', t, list.map((d) => DEPTS[d]).join(' + ') + ' ' + time, ctx.user.id, null]]);
  await defer(ctx, pushTo(ctx, 'open', { title: 'Отдел открыт', body: `${list.map((d) => DEPTS[d]).join(' и ')} — ${ctx.user.name}, ${time}`, tag: `open-${t}-${list.join('')}`, url: '/?v=rep' }, { except: ctx.user.id }));
  return { ok: true, time, results: out };
}

async function adminReports(ctx) {
  const date = ctx.q.date || (await today(ctx));
  checkDate(date);
  const dept = isDept(ctx.q.dept) ? ctx.q.dept : null;
  let sql = `SELECT r.*, u.name AS user_name FROM reports r JOIN users u ON u.id = r.user_id WHERE r.date = ?`;
  const b = [date];
  if (dept) { sql += ' AND r.dept = ?'; b.push(dept); }
  sql += ' ORDER BY r.id';
  const [rep, opens] = await ctx.db.batch([
    ctx.db.prepare(sql).bind(...b),
    ctx.db.prepare(
      `SELECT e.*, u.name AS user_name FROM dept_events e JOIN users u ON u.id = e.user_id WHERE e.date = ? ORDER BY e.id`
    ).bind(date),
  ]);
  return { date, reports: rep.results.map((r) => ({ ...r, data: JSON.parse(r.data) })), opens: opens.results };
}

async function adminReportDelete(ctx) {
  const id = toInt(ctx.body.id);
  const r = id !== null && await ctx.db.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first();
  if (!r) fail(404, 'Отчёт не найден');
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM reports WHERE id = ?').bind(id),
    historyStmt(ctx, 'report_delete', r.date, `${DEPTS[r.dept]} ${r.report_time}`, r.user_id, null),
    bumpStmt(ctx),
  ]);
  return { ok: true };
}

async function adminTgSend(ctx) {
  const list = ctx.body.dept === 'both' ? ['machines', 'vata'] : isDept(ctx.body.dept) ? [ctx.body.dept] : null;
  if (!list) fail(400, 'Не выбран чат');
  const text = String(ctx.body.text || '').trim();
  if (!text) fail(400, 'Введите текст сообщения');
  if (text.length > 4000) fail(400, 'Сообщение длиннее 4000 символов');
  const errors = [];
  for (const d of list) { const r = await tgText(ctx, d, text); if (!r.ok) errors.push(`${DEPTS[d]}: ${r.error}`); }
  await logAndBump(ctx, [['tg_message', null, list.map((d) => DEPTS[d]).join(' + '), null, errors.length ? errors.join('; ') : null]]);
  if (errors.length) fail(502, 'Не отправлено — ' + errors.join('; '));
  return { ok: true };
}

async function adminTgTest(ctx) {
  const out = {};
  // присылает пример отчёта в каждый чат — сразу видно, как выглядят оформленные отчёты (Rich Message)
  const t = await today(ctx), time = await nowTime(ctx);
  const sample = {
    machines: { cash: 12500, cashless: 8400, promo: 5, period: 35, clients: 140, cartCash: 3000, cartCashless: 1200, cartPeriod: 12, cartClients: 48, raffle: 2, total: 20900, cartTotal: 4200 },
    vata: { cash: 8400, cashless: 12500, cups: 58, total: 20900 },
  };
  for (const d of Object.keys(DEPTS)) {
    const r = await sendReportTg(ctx, d,
      `<p>🔧 <b>Проверка связи</b>: бот подключён к чату «${DEPTS[d]}». Ниже — пример того, как будут выглядеть отчёты (цифры ненастоящие).</p><hr/>` + reportRichHtml(d, sample[d], time, ctx.user.name, t, null, 'пример'),
      `🔧 Проверка связи: бот подключён к чату «${DEPTS[d]}»`, null);
    out[d] = { ok: r.ok, error: r.error, rich: !r.rich_error, rich_error: r.rich_error || null };
  }
  return { ok: true, results: out };
}

// ============================================================
//  ПРОФИЛЬ СОТРУДНИКА: его календарь, серия дней, с кем делил смены
//  График и так виден всей команде, поэтому профиль коллеги открыт всем.
//  Фактические часы и логин видят только сам сотрудник и руководитель.
// ============================================================
async function team(ctx) {
  const t = await today(ctx);
  const from = addDaysIso(t, -30);
  const { results } = await ctx.db.prepare(
    `SELECT u.id, u.name, u.color, u.role,
       (SELECT COUNT(DISTINCT date) FROM shifts s WHERE s.user_id = u.id AND s.date BETWEEN ? AND ?) AS days30,
       (SELECT MIN(date) FROM shifts s WHERE s.user_id = u.id AND s.date >= ?) AS next_date
     FROM users u WHERE u.active = 1 ORDER BY u.name`
  ).bind(from, t, t).all();
  return { users: results, today: t };
}

function addDaysIso(s, n) {
  const d = new Date(s + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function profile(ctx) {
  const uid = toInt(ctx.q.user_id) ?? ctx.user.id;
  const ym = ctx.q.ym;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym || '')) fail(400, 'Месяц указан неверно');
  const full = can(ctx, 'see_hours_all') || can(ctx, 'users') || uid === ctx.user.id;
  const u = await ctx.db.prepare('SELECT id, name, color, role, active, login, created_at FROM users WHERE id = ?').bind(uid).first();
  if (!u || (!u.active && !full)) fail(404, 'Сотрудник не найден');
  const t = await today(ctx);
  const from = ym + '-01', to = ym + '-31';
  const back = addDaysIso(t, -400);
  const [month, days] = await ctx.db.batch([
    // все смены (и коллег тоже) в те дни месяца, когда работал этот сотрудник
    ctx.db.prepare(
      `SELECT s.id, s.date, s.slot_type_id, s.user_id, s.status, s.planned_hours, s.actual_hours, s.start_time, s.end_time,
              s.cut_hours, s.cut_reason, s.dept, u.name AS user_name, u.color AS user_color
       FROM shifts s JOIN users u ON u.id = s.user_id
       WHERE s.date BETWEEN ? AND ? AND s.date IN (SELECT date FROM shifts WHERE user_id = ? AND date BETWEEN ? AND ?)
       ORDER BY s.date, s.start_time`
    ).bind(from, to, uid, from, to),
    ctx.db.prepare('SELECT DISTINCT date FROM shifts WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date DESC').bind(uid, back, t),
  ]);
  // серия «дней подряд»: считаем назад от сегодня (если сегодня ещё не работал — от вчера)
  const worked = new Set(days.results.map((r) => r.date));
  let d = worked.has(t) ? t : addDaysIso(t, -1), streak = 0;
  while (worked.has(d)) { streak++; d = addDaysIso(d, -1); }
  const week = [];
  for (let i = 6; i >= 0; i--) { const x = addDaysIso(t, -i); week.push({ date: x, worked: worked.has(x) }); }
  const shifts = month.results.map((s) => (full || s.user_id === ctx.user.id ? s : { ...s, actual_hours: null, cut_reason: null }));
  const own = shifts.filter((s) => s.user_id === uid);
  const ownDays = {};
  for (const s of own) ownDays[s.date] = (ownDays[s.date] || 0) + 1;
  return {
    user: { id: u.id, name: u.name, color: u.color, role: u.role, active: !!u.active, login: full ? u.login : undefined },
    full, today: t, ym, shifts, streak, week,
    week_count: week.filter((w) => w.worked).length,
    totals: {
      days: Object.keys(ownDays).length,
      shifts: own.length,
      full_days: Object.values(own.reduce((a, s) => ((a[s.date] = (a[s.date] || 0) + s.planned_hours), a), {})).filter((h) => h >= 12).length,
      planned_hours: own.reduce((a, s) => a + s.planned_hours - (s.cut_hours || 0), 0),
      actual_hours: full ? own.filter((s) => s.status === 'closed').reduce((a, s) => a + (s.actual_hours ?? s.planned_hours) - (s.cut_hours || 0), 0) : null,
      cut_hours: own.reduce((a, s) => a + (s.cut_hours || 0), 0),
    },
  };
}

// ============================================================
//  TELEGRAM-БОТ ДЛЯ СОТРУДНИКОВ
//  Бот — «пульт» и уведомления, основное приложение — PWA.
//  Кнопка «Открыть график» открывает PWA прямо внутри Telegram (Mini App).
// ============================================================
const RU_MG = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const RU_WD = ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
const RU_WDF = ['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'];
const hE = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const dParts = (d) => { const [y, m, dd] = d.split('-').map(Number); return { y, m, dd, wd: new Date(Date.UTC(y, m - 1, dd)).getUTCDay() }; };
const fDay = (d) => { const p = dParts(d); return `${RU_WDF[p.wd]}, ${p.dd} ${RU_MG[p.m - 1]}`; };
const fShort = (d) => { const p = dParts(d); return `${RU_WD[p.wd]} ${p.dd}`; };
const hh = (n) => String(Math.round(n * 100) / 100).replace('.', ',') + ' ч';
const cut = (t) => t.replace(':00', '');

function defer(ctx, p) {
  const safe = Promise.resolve(p).catch((e) => console.error('bot', e));
  if (ctx.ectx && ctx.ectx.waitUntil) ctx.ectx.waitUntil(safe);
  else return safe;
}
function appUrl(ctx, hash = '') {
  const base = (ctx._settings && ctx._settings.tg_webapp_url) || (ctx.url ? ctx.url.origin : '');
  return base + '/' + hash;
}
const openBtn = (ctx, text = '📲 Открыть график', hash = '') => ({ text, web_app: { url: appUrl(ctx, hash) } });
function kbMain(ctx) {
  return { inline_keyboard: [
    [openBtn(ctx)],
    [{ text: '📅 Мои смены', callback_data: 'my' }, { text: '🆓 Свободные', callback_data: 'free' }],
    [{ text: '👥 Кто сегодня', callback_data: 'today' }, openBtn(ctx, '🧾 Отчёт', '?v=rep')],
  ] };
}
async function tgSend(ctx, chat, text, kb) {
  return tgCall(ctx, 'sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: kb });
}
async function tgEdit(ctx, chat, mid, text, kb) {
  const r = await tgCall(ctx, 'editMessageText', { chat_id: chat, message_id: mid, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: kb });
  if (!r.ok && !/not modified/i.test(r.error || '')) return tgSend(ctx, chat, text, kb);
  return r;
}
const tgAnswer = (ctx, id, text, alert) => tgCall(ctx, 'answerCallbackQuery', { callback_query_id: id, text: text || '', show_alert: !!alert });

async function linkedUser(ctx, tgId) {
  return withPerms(ctx, await ctx.db.prepare('SELECT id, name, login, role, color, tg_id, tg_notify, perms, dept FROM users WHERE tg_id = ? AND active = 1').bind(tgId).first());
}
// Владелец: при первом обращении из Telegram получает доступ сам — без логина и пароля
async function ensureOwner(ctx, tu) {
  const oid = await ownerTgId(ctx);
  if (!tu || !oid || String(tu.id) !== oid) return null;
  const linked = await ctx.db.prepare('SELECT id, active, role FROM users WHERE tg_id = ?').bind(tu.id).first();
  if (linked) {
    if (!linked.active || linked.role !== 'admin') await ctx.db.prepare("UPDATE users SET active = 1, role = 'admin' WHERE id = ?").bind(linked.id).run();
    if ((await getSettings(ctx)).owner_user_id !== String(linked.id)) { await ctx.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('owner_user_id', ?)").bind(String(linked.id)).run(); ctx._settings = null; }
    return linkedUser(ctx, tu.id);
  }
  // 1) аккаунт, который уже был за владельцем; 2) самый первый аккаунт системы (созданный при первом запуске),
  // если он ещё не привязан к Telegram; 3) иначе — отдельный новый аккаунт владельца. Чужой аккаунт не захватываем.
  const s = await getSettings(ctx);
  let target = s.owner_user_id ? await ctx.db.prepare('SELECT id FROM users WHERE id = ?').bind(toInt(s.owner_user_id)).first() : null;
  if (!target) {
    const first = await ctx.db.prepare('SELECT id, tg_id FROM users ORDER BY id LIMIT 1').first();
    if (first && !first.tg_id) target = first;
  }
  if (target) {
    await ctx.db.batch([
      ctx.db.prepare('UPDATE users SET tg_id = NULL WHERE tg_id = ?').bind(tu.id),
      ctx.db.prepare("UPDATE users SET tg_id = ?, tg_username = ?, active = 1, role = 'admin' WHERE id = ?").bind(tu.id, tu.username || null, target.id),
    ]);
  } else {
    const { hash, salt } = await hashPassword(toHex(crypto.getRandomValues(new Uint8Array(16))));
    target = await ctx.db.prepare("INSERT INTO users (name, login, pass_hash, salt, role, color, tg_id, tg_username) VALUES (?,?,?,?, 'admin', ?, ?, ?) RETURNING id")
      .bind(cleanName(tu.first_name || 'Владелец'), await freeLogin(ctx, 'owner'), hash, salt, PALETTE[0], tu.id, tu.username || null).first();
  }
  await ctx.db.batch([
    ctx.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('owner_user_id', ?)").bind(String(target.id)),
    ctx.db.prepare("UPDATE settings SET value = CAST(value AS INTEGER) + 1 WHERE key = 'version'"),
  ]);
  ctx._settings = null;
  return linkedUser(ctx, tu.id);
}
// Склейка подряд идущих смен одного человека за день (6 + 6 = 12 ч)
function runsOf(list) {
  const runs = [];
  for (const s of [...list].sort((a, b) => a.start_time.localeCompare(b.start_time))) {
    const r = runs[runs.length - 1];
    if (r && r.user_id === s.user_id && r.end === s.start_time) { r.end = s.end_time; r.hours += s.planned_hours; r.items.push(s); continue; }
    runs.push({ user_id: s.user_id, name: s.user_name, start: s.start_time, end: s.end_time, hours: s.planned_hours, items: [s] });
  }
  return runs;
}

async function viewMy(ctx, note) {
  const t = await today(ctx), to = addDaysIso(t, 13);
  const { results } = await ctx.db.prepare(
    `SELECT s.*, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id
     WHERE s.date BETWEEN ? AND ? AND s.date IN (SELECT date FROM shifts WHERE user_id = ? AND date BETWEEN ? AND ?)
     ORDER BY s.date, s.start_time`
  ).bind(t, to, ctx.user.id, t, to).all();
  const byDate = {};
  for (const s of results) (byDate[s.date] = byDate[s.date] || []).push(s);
  let text = (note ? note + '\n\n' : '') + '<b>📅 Ваши смены на 2 недели</b>\n';
  let total = 0, count = 0;
  const buttons = [];
  for (const [date, list] of Object.entries(byDate)) {
    const mine = runsOf(list.filter((s) => s.user_id === ctx.user.id));
    const others = runsOf(list.filter((s) => s.user_id !== ctx.user.id));
    text += `\n<b>${date === t ? 'Сегодня' : fDay(date)}</b>\n`;
    for (const r of mine) {
      total += r.hours; count += r.items.length;
      const big = r.hours >= 12 ? ' 💪' : '';
      text += `▪️ <b>${r.start}–${r.end}</b> · ${hh(r.hours)}${big}${r.items[0].dept === 'machines' ? ' · Машинки' : ''}\n`;
      for (const s of r.items) if (s.status === 'booked') buttons.push({ text: `✖ ${fShort(date)} · ${cut(s.start_time)}–${cut(s.end_time)}`, callback_data: 'x|' + s.id });
    }
    if (others.length) text += `   <i>вместе с: ${others.map((o) => `${hE(o.name)} (${o.start}–${o.end})`).join(', ')}</i>\n`;
  }
  if (!count) text += '\nСмен пока нет. Загляните в свободные 👇\n';
  else text += `\nИтого: <b>${count}</b> ${count === 1 ? 'смена' : count < 5 ? 'смены' : 'смен'} · <b>${hh(total)}</b>`;
  const kb = [];
  for (let i = 0; i < buttons.length && i < 10; i += 2) kb.push(buttons.slice(i, i + 2));
  kb.push([{ text: '🆓 Свободные', callback_data: 'free' }, { text: '🏠 Меню', callback_data: 'menu' }]);
  kb.push([openBtn(ctx)]);
  return { text, kb: { inline_keyboard: kb } };
}

async function viewFree(ctx, note) {
  const t = await today(ctx), to = addDaysIso(t, 6);
  const [slots, taken] = await ctx.db.batch([
    ctx.db.prepare('SELECT * FROM slot_types WHERE active = 1 ORDER BY start_time'),
    ctx.db.prepare('SELECT date, slot_type_id FROM shifts WHERE date BETWEEN ? AND ?').bind(t, to),
  ]);
  const busy = new Set(taken.results.map((x) => x.date + '|' + x.slot_type_id));
  let text = (note ? note + '\n\n' : '') + '<b>🆓 Свободные смены на неделю</b>\n<i>Нажмите на время — смена сразу станет вашей</i>\n';
  const kb = [];
  let any = false;
  for (let i = 0; i < 7; i++) {
    const date = addDaysIso(t, i);
    const free = slots.results.filter((s) => !busy.has(date + '|' + s.id));
    if (!free.length) continue;
    any = true;
    text += `\n<b>${i === 0 ? 'Сегодня' : fDay(date)}</b>: ${free.map((s) => `${s.start_time}–${s.end_time}`).join(', ')}`;
    const row = free.map((s) => ({ text: `${fShort(date)} · ${cut(s.start_time)}–${cut(s.end_time)}`, callback_data: `b|${date}|${s.id}` }));
    if (free.length > 1) {
      const h = free.reduce((a, s) => a + slotHours(s), 0);
      kb.push(row.slice(0, 2));
      if (row.length > 2) kb.push(row.slice(2, 4));
      kb.push([{ text: `💪 Весь день ${fShort(date)} · ${hh(h)}`, callback_data: 'bd|' + date }]);
    } else kb.push(row);
    if (kb.length > 18) break;
  }
  if (!any) text += '\nВсе смены разобраны 🎉';
  kb.push([{ text: '📅 Мои смены', callback_data: 'my' }, { text: '🏠 Меню', callback_data: 'menu' }]);
  return { text, kb: { inline_keyboard: kb } };
}

async function viewToday(ctx) {
  const t = await today(ctx);
  const { results } = await ctx.db.prepare(
    'SELECT s.*, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date = ? ORDER BY s.start_time'
  ).bind(t).all();
  const runs = runsOf(results);
  let text = `<b>👥 Сегодня, ${fDay(t).split(', ')[1]}</b>\n\n`;
  text += runs.length ? runs.map((r) => `${r.user_id === ctx.user.id ? '🟢' : '🔵'} <b>${r.start}–${r.end}</b> — ${hE(r.name)}${r.user_id === ctx.user.id ? ' (вы)' : ''}${r.items[0].dept === 'machines' ? ' · Машинки' : ''}`).join('\n') : 'Сегодня никто не записан.';
  return { text, kb: { inline_keyboard: [[{ text: '🆓 Свободные', callback_data: 'free' }, { text: '🏠 Меню', callback_data: 'menu' }], [openBtn(ctx)]] } };
}

function viewMenu(ctx, first) {
  const u = ctx.user;
  const text = `${first ? '✅ <b>Аккаунт привязан!</b>\n\n' : ''}Привет, <b>${hE(u.name)}</b> 👋\n\n` +
    'Здесь можно быстро посмотреть и забрать смены, а всё остальное — в приложении.\n\n' +
    '🔔 Я напомню о смене заранее и сообщу, если вас назначат, снимут или освободится смена.';
  return { text, kb: kbMain(ctx) };
}

async function handleUpdate(ctx, upd) {
  await getSettings(ctx);
  if (upd.message) {
    const m = upd.message, chat = m.chat, text = String(m.text || '').trim();
    if (chat.type !== 'private') {
      if (/^\/chatid\b/.test(text)) await tgSend(ctx, chat.id, `ID этого чата: <code>${chat.id}</code>\nВставьте его в приложении: Управление → Telegram.`);
      return;
    }
    const [cmd, arg] = text.split(/\s+/);
    let user = (await linkedUser(ctx, m.from.id)) || (await ensureOwner(ctx, m.from));
    if (cmd === '/start' && arg && arg.startsWith('link_')) {
      const row = await ctx.db.prepare('SELECT * FROM tg_links WHERE code = ? AND expires > ?').bind(arg.slice(5), Date.now()).first();
      if (!row) return tgSend(ctx, chat.id, '⌛ Ссылка устарела. Откройте приложение → «Мои часы» → «Подключить Telegram» ещё раз.');
      await ctx.db.batch([
        ctx.db.prepare('UPDATE users SET tg_id = NULL, tg_username = NULL WHERE tg_id = ? AND id != ?').bind(m.from.id, row.user_id),
        ctx.db.prepare('UPDATE users SET tg_id = ?, tg_username = ?, tg_notify = 1 WHERE id = ?').bind(m.from.id, m.from.username || null, row.user_id),
        ctx.db.prepare('DELETE FROM tg_links WHERE code = ?').bind(row.code),
        bumpStmt(ctx),
      ]);
      ctx.user = await linkedUser(ctx, m.from.id);
      const v = viewMenu(ctx, true);
      return tgSend(ctx, chat.id, v.text, v.kb);
    }
    if (!user) {
      return tgSend(ctx, chat.id,
        '👋 Это бот графика смен.\n\nЧтобы я узнал вас, откройте приложение и войдите своим логином — аккаунт привяжется сам.',
        { inline_keyboard: [[openBtn(ctx, '📲 Открыть приложение')]] });
    }
    ctx.user = user;
    let v;
    if (cmd === '/my') v = await viewMy(ctx);
    else if (cmd === '/free') v = await viewFree(ctx);
    else if (cmd === '/today') v = await viewToday(ctx);
    else if (cmd === '/app') v = { text: '📲 Нажмите кнопку, чтобы открыть приложение:', kb: { inline_keyboard: [[openBtn(ctx)]] } };
    else v = viewMenu(ctx);
    return tgSend(ctx, chat.id, v.text, v.kb);
  }
  if (upd.callback_query) {
    const q = upd.callback_query;
    const user = (await linkedUser(ctx, q.from.id)) || (await ensureOwner(ctx, q.from));
    if (!user) return tgAnswer(ctx, q.id, 'Сначала откройте приложение и войдите — аккаунт привяжется', true);
    ctx.user = user;
    const chat = q.message && q.message.chat.id, mid = q.message && q.message.message_id;
    const [a, b, c] = String(q.data || '').split('|');
    const show = async (v, toastText) => { await tgAnswer(ctx, q.id, toastText); return tgEdit(ctx, chat, mid, v.text, v.kb); };
    try {
      if (a === 'menu') return show(viewMenu(ctx));
      if (a === 'my') return show(await viewMy(ctx));
      if (a === 'free') return show(await viewFree(ctx));
      if (a === 'today') return show(await viewToday(ctx));
      if (a === 'b' || a === 'bd') {
        const ids = [];
        if (a === 'b') ids.push(Number(c));
        else {
          const [slots, taken] = await ctx.db.batch([
            ctx.db.prepare('SELECT id FROM slot_types WHERE active = 1 ORDER BY start_time'),
            ctx.db.prepare('SELECT slot_type_id FROM shifts WHERE date = ?').bind(b),
          ]);
          const busy = new Set(taken.results.map((x) => x.slot_type_id));
          ids.push(...slots.results.filter((s) => !busy.has(s.id)).map((s) => s.id));
        }
        const done = [];
        for (const id of ids) {
          ctx.body = { date: b, slot_type_id: id }; ctx._settings = null;
          const r = await book(ctx);
          const sl = await getSlot(ctx, id);
          if (!r.already) done.push(`${sl.start_time}–${sl.end_time}`);
        }
        const note = done.length ? `✅ <b>Смена ваша:</b> ${fDay(b)}, ${done.join(' и ')}` : 'Эта смена уже ваша';
        return show(await viewFree(ctx, note), done.length ? '✅ Готово!' : 'Уже ваша');
      }
      if (a === 'x') {
        const s = await getShift(ctx, b);
        if (s.user_id !== user.id) return tgAnswer(ctx, q.id, 'Это не ваша смена', true);
        return show({ text: `❓ <b>Отменить смену?</b>\n\n${fDay(s.date)}\n${s.start_time}–${s.end_time} · ${hh(s.planned_hours)}\n\nОна станет свободной, и её сможет забрать другой сотрудник.`,
          kb: { inline_keyboard: [[{ text: '✖ Да, отменить', callback_data: 'xx|' + s.id }, { text: '← Назад', callback_data: 'my' }]] } });
      }
      if (a === 'xx') {
        const s = await getShift(ctx, b);
        ctx.body = { shift_id: s.id };
        await cancel(ctx);
        return show(await viewMy(ctx, `🗑 Смена ${fShort(s.date)} ${s.start_time}–${s.end_time} отменена`), 'Отменено');
      }
      return tgAnswer(ctx, q.id, '');
    } catch (e) {
      if (e instanceof HttpError) return tgAnswer(ctx, q.id, e.message, true);
      throw e;
    }
  }
}

async function tgWebhook(req, env, ectx, url) {
  const ctx = { db: env.DB, env, url, ectx, body: {}, q: {} };
  const s = await getSettings(ctx);
  if (!s.tg_secret || req.headers.get('x-telegram-bot-api-secret-token') !== s.tg_secret) return new Response('forbidden', { status: 403 });
  let upd; try { upd = await req.json(); } catch { return new Response('ok'); }
  // отвечаем Telegram сразу, обработка — в фоне
  const p = handleUpdate(ctx, upd).catch((e) => console.error('webhook', e));
  if (ectx && ectx.waitUntil) ectx.waitUntil(p); else await p;
  return new Response('ok');
}

// ----- личные уведомления -----
async function notifyUser(ctx, userId, text, extraRows = [], push = null) {
  // системное уведомление PWA — независимо от Telegram
  if (push) await pushTo(ctx, 'mine', push, { userIds: [userId] });
  const u = await ctx.db.prepare('SELECT tg_id, tg_notify FROM users WHERE id = ? AND active = 1').bind(userId).first();
  if (!u || !u.tg_id || !u.tg_notify || !(await tgToken(ctx))) return;
  await getSettings(ctx);
  await tgSend(ctx, u.tg_id, text, { inline_keyboard: [...extraRows, [openBtn(ctx)]] });
}
// Изменения руководителей и тех, кому владелец дал права: пост в группу + важное уведомление PWA всем «главным»
// dept: 'vata' | 'machines' | 'both' — всё о Вате уходит в группу Ваты, всё о Машинках — в группу Машинок
async function announce(ctx, html, push, dept = 'vata') {
  const s = await getSettings(ctx);
  const actor = ctx.user ? ctx.user.id : null;
  const list = dept === 'both' ? [...DEPT_LIST] : [DEPT_LIST.includes(dept) ? dept : 'vata'];
  if (push) await pushTo(ctx, 'admin', push, { except: actor, needPerm: 'shifts' });
  if (s.pub_changes === '0' || !(await tgToken(ctx))) return;
  const sign = ctx.user ? `\n\n<i>${hE(ctx.user.name)}${ctx.user.is_owner ? ' · владелец' : ''}</i>` : '';
  const sent = new Set();
  for (const d of list) {
    // своя группа для изменений, если задана; иначе — группа отчётов этого отдела
    const chat = s['tg_chat_log_' + d] || s['tg_chat_' + d];
    if (!chat || sent.has(chat)) continue;
    sent.add(chat);
    const kb = s.tg_bot_username ? { inline_keyboard: [[{ text: '📲 Открыть график', url: `https://t.me/${s.tg_bot_username}?startapp=${d === 'machines' ? 'm' : 'cal'}` }]] } : undefined;
    await tgSend(ctx, chat, html + sign, kb);
  }
}
async function notifyFreed(ctx, date, start, end, slotId, exceptId, dept = 'vata') {
  const s = await getSettings(ctx);
  const t = await today(ctx);
  if (date < t || date > addDaysIso(t, 14)) return;
  const m = dept === 'machines';
  await pushTo(ctx, 'free', {
    title: m ? 'Машинки: освободилось время' : 'Освободилась смена', body: `${fDay(date)}, ${start}–${end} — успейте забрать`, tag: `free-${dept}-${date}-${slotId}`,
    url: m ? pushLink(date, null, 'machines') : pushLink(date, slotId), actions: m ? undefined : [{ action: 'take', title: 'Забрать' }],
  }, { except: exceptId, needPerm: 'book', dept });
  if (s.notify_free !== '1' || date > addDaysIso(t, 7) || !(await tgToken(ctx))) return;
  const { results } = await ctx.db.prepare(
    'SELECT id, tg_id, role, perms, dept FROM users WHERE active = 1 AND tg_id IS NOT NULL AND tg_notify = 1 AND id != ?'
  ).bind(exceptId || 0).all();
  const oid = await ownerTgId(ctx);
  const text = m
    ? `🆓 <b>Машинки: освободилось время</b>\n\n${fDay(date)}\n<b>${start}–${end}</b> · ${hh(slotHours({ start_time: start, end_time: end }))}\n\n<i>Откройте график и выберите свои часы.</i>`
    : `🆓 <b>Освободилась смена</b>\n\n${fDay(date)}\n<b>${start}–${end}</b> · ${hh(slotHours({ start_time: start, end_time: end }))}\n\n<i>Кто первый нажмёт — того и смена.</i>`;
  for (const u of results.filter((x) => deptsOf(x, oid).includes(dept))) {
    await tgSend(ctx, u.tg_id, text, { inline_keyboard: m ? [[openBtn(ctx, '📲 Выбрать часы', '?v=cal&dept=machines&d=' + date)]] : [[{ text: '✋ Забрать смену', callback_data: `b|${date}|${slotId}` }], [openBtn(ctx)]] });
  }
}

// ----- напоминания по расписанию (Cron Trigger) -----
async function claim(ctx, key) {
  const r = await ctx.db.prepare('INSERT INTO notify_log (key, created) VALUES (?, ?) ON CONFLICT(key) DO NOTHING RETURNING key').bind(key, Date.now()).first();
  return !!r;
}
async function runReminders(ctx) {
  const s = await getSettings(ctx);
  const hasTg = !!(await tgToken(ctx));
  const t = await today(ctx), now = await nowTime(ctx), nowM = toMin(now);
  let sent = 0;
  const lead = Number(s.remind_before || 0);
  const tgOk = (r) => hasTg && r.tg_id && r.tg_notify;
  if (lead > 0) {
    const all = (await ctx.db.prepare(
      `SELECT s.*, u.name AS user_name, u.tg_id, u.tg_notify FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date = ? AND u.active = 1 ORDER BY s.start_time`
    ).bind(t).all()).results;
    for (const r of all) {
      const diff = toMin(r.start_time) - nowM;
      if (diff <= 0 || diff > lead) continue;
      // вторая половина 12-часовой смены — человек уже на работе, не напоминаем
      if (all.some((x) => x.user_id === r.user_id && x.end_time === r.start_time)) continue;
      if (!(await claim(ctx, 'rem:' + r.id))) continue;
      const run = runsOf(all.filter((x) => x.user_id === r.user_id)).find((x) => x.start === r.start_time);
      const mates = runsOf(all.filter((x) => x.user_id !== r.user_id));
      const p = await pushTo(ctx, 'remind', { title: `Скоро смена — через ${diff} мин`, body: `Сегодня ${run.start}–${run.end}${mates.length ? ' · вместе с ' + mates.map((x) => x.name).join(', ') : ''}`, tag: 'remind-' + r.id, url: '/?v=rep' }, { userIds: [r.user_id] });
      sent += p.sent;
      if (tgOk(r)) {
        await tgSend(ctx, r.tg_id,
          `⏰ <b>Скоро смена</b> — через ${diff} мин\n\nСегодня <b>${run.start}–${run.end}</b> · ${hh(run.hours)}` +
          (mates.length ? `\n👥 Вместе с: ${mates.map((x) => `${hE(x.name)} (${x.start}–${x.end})`).join(', ')}` : '') +
          '\n\nНе забудьте открыть отдел и отправить отчёт 🧾',
          { inline_keyboard: [[openBtn(ctx, '🧾 Отчёт', '?v=rep'), openBtn(ctx)]] });
        sent++;
      }
    }
  }
  if (s.remind_evening && now >= s.remind_evening) {
    const tm = addDaysIso(t, 1);
    const { results } = await ctx.db.prepare(
      `SELECT s.*, u.tg_id, u.tg_notify, u.name AS user_name FROM shifts s JOIN users u ON u.id = s.user_id WHERE s.date = ? AND u.active = 1`
    ).bind(tm).all();
    const byUser = {};
    for (const r of results) (byUser[r.user_id] = byUser[r.user_id] || []).push(r);
    for (const [uid, list] of Object.entries(byUser)) {
      if (!(await claim(ctx, `eve:${uid}:${tm}`))) continue;
      const runs = runsOf(list);
      const p = await pushTo(ctx, 'remind', { title: 'Завтра у вас смена', body: `${fDay(tm)}: ${runs.map((r) => `${r.start}–${r.end}`).join(', ')}`, tag: 'eve-' + tm, url: pushLink(tm) }, { userIds: [Number(uid)] });
      sent += p.sent;
      if (tgOk(list[0])) {
        await tgSend(ctx, list[0].tg_id, `🌙 <b>Завтра у вас смена</b>\n\n${fDay(tm)}\n${runs.map((r) => `▪️ <b>${r.start}–${r.end}</b> · ${hh(r.hours)}`).join('\n')}`,
          { inline_keyboard: [[{ text: '📅 Мои смены', callback_data: 'my' }, openBtn(ctx)]] });
        sent++;
      }
    }
  }
  await ctx.db.prepare('DELETE FROM notify_log WHERE created < ?').bind(Date.now() - 4 * 86400000).run();
  return { sent, now };
}

// ----- привязка аккаунта и вход в Mini App -----
async function hmac(keyBytes, msg) {
  const k = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, typeof msg === 'string' ? enc.encode(msg) : msg));
}
// Проверка подписи данных, которые Telegram передаёт в Mini App (защита от подделки входа)
async function verifyInitData(ctx, initData) {
  const token = await tgToken(ctx);
  if (!token || typeof initData !== 'string' || initData.length > 4096) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get('hash'); if (!hash) return null;
  p.delete('hash');
  const dcs = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = await hmac(enc.encode('WebAppData'), token);
  if (!safeEqual(toHex(await hmac(secret, dcs)), hash)) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > 86400) return null;
  try { return JSON.parse(p.get('user')); } catch { return null; }
}
async function tgWebappAuth(ctx) {
  const tu = await verifyInitData(ctx, ctx.body.initData);
  if (!tu) fail(401, 'Не удалось проверить вход через Telegram');
  await ensureOwner(ctx, tu);
  const u = await ctx.db.prepare('SELECT id FROM users WHERE tg_id = ? AND active = 1').bind(tu.id).first();
  if (!u) return json({ ok: false, linked: false, first_name: tu.first_name || '' });
  const { token, cookie } = await createSession(ctx, u.id);
  return json({ ok: true, token }, 200, { 'set-cookie': cookie });
}
async function tgWebappLink(ctx) {
  const tu = await verifyInitData(ctx, ctx.body.initData);
  if (!tu) fail(401, 'Не удалось проверить Telegram');
  await ctx.db.batch([
    ctx.db.prepare('UPDATE users SET tg_id = NULL, tg_username = NULL WHERE tg_id = ? AND id != ?').bind(tu.id, ctx.user.id),
    ctx.db.prepare('UPDATE users SET tg_id = ?, tg_username = ? WHERE id = ?').bind(tu.id, tu.username || null, ctx.user.id),
    bumpStmt(ctx),
  ]);
  return { ok: true };
}
async function tgLinkCode(ctx) {
  const s = await getSettings(ctx);
  if (!s.tg_bot_username) fail(400, 'Руководитель ещё не подключил бота');
  const code = toHex(crypto.getRandomValues(new Uint8Array(12)));
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM tg_links WHERE expires < ? OR user_id = ?').bind(Date.now(), ctx.user.id),
    ctx.db.prepare('INSERT INTO tg_links (code, user_id, expires) VALUES (?,?,?)').bind(code, ctx.user.id, Date.now() + 15 * 60000),
  ]);
  return { url: `https://t.me/${s.tg_bot_username}?start=link_${code}` };
}
async function tgUnlink(ctx) {
  await ctx.db.batch([ctx.db.prepare('UPDATE users SET tg_id = NULL, tg_username = NULL WHERE id = ?').bind(ctx.user.id), bumpStmt(ctx)]);
  return { ok: true };
}
async function tgNotifyToggle(ctx) {
  await ctx.db.prepare('UPDATE users SET tg_notify = ? WHERE id = ?').bind(ctx.body.on ? 1 : 0, ctx.user.id).run();
  return { ok: true };
}

async function adminBotSetup(ctx) {
  if (!(await tgToken(ctx))) fail(400, 'Сначала сохраните токен бота');
  const me = await tgCall(ctx, 'getMe', {});
  if (!me.ok) fail(502, 'Telegram не принял токен: ' + me.error);
  const s = await getSettings(ctx);
  const secret = s.tg_secret || toHex(crypto.getRandomValues(new Uint8Array(24)));
  const base = ctx.url.origin;
  const wh = await tgCall(ctx, 'setWebhook', { url: base + '/tg/webhook', secret_token: secret, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  if (!wh.ok) fail(502, 'Не удалось подключить вебхук: ' + wh.error);
  await tgCall(ctx, 'setMyCommands', { commands: [
    { command: 'my', description: '📅 Мои смены' }, { command: 'free', description: '🆓 Свободные смены' },
    { command: 'today', description: '👥 Кто сегодня работает' }, { command: 'app', description: '📲 Открыть приложение' },
  ] });
  await tgCall(ctx, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'График', web_app: { url: base + '/' } } });
  await tgCall(ctx, 'setMyDescription', { description: 'График смен и отчёты. Забирайте смены, получайте напоминания и открывайте приложение прямо в Telegram.' });
  await tgCall(ctx, 'setMyShortDescription', { short_description: 'График смен: забрать смену, напоминания, отчёты' });
  const put = (k, v) => ctx.db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(k, v);
  await ctx.db.batch([
    put('tg_bot_username', me.result.username), put('tg_secret', secret), put('tg_webapp_url', base),
    historyStmt(ctx, 'admin_settings', null, null, null, 'бот подключён: @' + me.result.username), bumpStmt(ctx),
  ]);
  return { ok: true, username: me.result.username, url: base };
}
async function adminCronRun(ctx) { return runReminders(ctx); }
async function adminBotStatus(ctx) {
  const s = await getSettings(ctx);
  const { results } = await ctx.db.prepare('SELECT id, name, color, tg_username, tg_notify FROM users WHERE active = 1 AND tg_id IS NOT NULL ORDER BY name').all();
  const total = await ctx.db.prepare('SELECT COUNT(*) AS c FROM users WHERE active = 1').first();
  return { username: s.tg_bot_username || '', webapp_url: s.tg_webapp_url || '', linked: results, total: total.c,
    remind_before: s.remind_before, remind_evening: s.remind_evening, notify_free: s.notify_free === '1' };
}

// ============================================================
//  СИСТЕМНЫЕ УВЕДОМЛЕНИЯ PWA (Web Push)
//  Стандарт: VAPID (RFC 8292) + шифрование aes128gcm (RFC 8291). Всё на WebCrypto, без внешних сервисов.
// ============================================================
const PUSH_TYPES = {
  taken: 'Кто-то взял смену',
  free: 'Освободилась смена',
  open: 'Отдел открыт',
  mine: 'Меня назначили, сняли или перенесли',
  remind: 'Напоминание перед сменой',
  admin: 'Изменения графика (для главных)',
};
const PUSH_DEFAULT = { taken: 1, free: 1, open: 1, mine: 1, remind: 1, admin: 1 };
const b64u = (buf) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const ub64u = (str) => { const s = String(str).replace(/-/g, '+').replace(/_/g, '/'); const p = s + '='.repeat((4 - (s.length % 4)) % 4); return Uint8Array.from(atob(p), (c) => c.charCodeAt(0)); };
const concat = (...parts) => { const n = parts.reduce((a, p) => a + p.length, 0); const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
const prefsOf = (u) => { try { return { ...PUSH_DEFAULT, ...(JSON.parse(u.notif || '{}') || {}) }; } catch { return { ...PUSH_DEFAULT }; } };

let vapidCache = null;
async function vapid(ctx) {
  if (vapidCache) return vapidCache;
  let s = await getSettings(ctx);
  if (!s.vapid_pub || !s.vapid_priv) {
    // ключи создаются один раз при первом использовании и хранятся в базе
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const pub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
    const priv = JSON.stringify(await crypto.subtle.exportKey('jwk', kp.privateKey));
    await ctx.db.batch([
      ctx.db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('vapid_pub', ?)").bind(pub),
      ctx.db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('vapid_priv', ?)").bind(priv),
    ]);
    ctx._settings = null; s = await getSettings(ctx);
  }
  const key = await crypto.subtle.importKey('jwk', JSON.parse(s.vapid_priv), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  vapidCache = { pub: s.vapid_pub, key };
  return vapidCache;
}
async function vapidHeader(ctx, endpoint) {
  const v = await vapid(ctx);
  const aud = new URL(endpoint).origin;
  const host = ctx.url ? ctx.url.hostname : 'example.com';
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:noreply@' + host })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, enc.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${v.pub}`;
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
// Шифрование содержимого уведомления ключом конкретного устройства (RFC 8291)
async function encryptPush(sub, text) {
  const uaPub = ub64u(sub.p256dh), auth = ub64u(sub.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const peer = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: peer }, local.privateKey, 256));
  const ikm = await hkdf(auth, shared, concat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(enc.encode(text), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // размер записи 4096
  return concat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
async function sendPush(ctx, sub, payload) {
  try {
    const body = await encryptPush(sub, JSON.stringify(payload));
    const res = await fetch(sub.endpoint, {
      method: 'POST',
      headers: { TTL: '86400', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: await vapidHeader(ctx, sub.endpoint), Topic: (payload.tag || 'shift').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || 'shift' },
      body,
    });
    if (res.status === 404 || res.status === 410) { await ctx.db.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(sub.endpoint).run(); return { ok: false, gone: true }; }
    if (!res.ok) { await ctx.db.prepare('UPDATE push_subs SET fails = fails + 1 WHERE endpoint = ?').bind(sub.endpoint).run(); return { ok: false, status: res.status }; }
    await ctx.db.prepare('UPDATE push_subs SET last_ok = ?, fails = 0 WHERE endpoint = ?').bind(Date.now(), sub.endpoint).run();
    return { ok: true };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
// Разослать уведомление типа type людям из списка (или всем, кроме except), учитывая их настройки
async function pushTo(ctx, type, payload, { userIds = null, except = null, needPerm = null, dept = null } = {}) {
  let sql = `SELECT p.*, u.notif, u.role, u.perms, u.tg_id, u.dept FROM push_subs p JOIN users u ON u.id = p.user_id WHERE u.active = 1`;
  const b = [];
  if (userIds) { if (!userIds.length) return { sent: 0 }; sql += ` AND u.id IN (${userIds.map(() => '?').join(',')})`; b.push(...userIds); }
  if (except) { sql += ' AND u.id != ?'; b.push(except); }
  const { results } = await ctx.db.prepare(sql).bind(...b).all();
  const oid = needPerm || dept ? await ownerTgId(ctx) : '';
  const list = results.filter((r) => prefsOf(r)[type] && (!needPerm || permsFrom(r, oid).includes(needPerm)) && (!dept || deptsOf(r, oid).includes(dept)));
  const out = await Promise.all(list.map((r) => sendPush(ctx, r, { ...payload, type })));
  return { sent: out.filter((x) => x.ok).length, failed: out.filter((x) => !x.ok).length };
}
const pushLink = (date, slot, dept) => `/?v=cal&d=${date}${slot ? '&s=' + slot : ''}${dept === 'machines' ? '&dept=machines' : ''}`;

async function pushInfo(ctx) {
  const v = await vapid(ctx);
  const s = await getSettings(ctx);
  const u = await ctx.db.prepare('SELECT notif FROM users WHERE id = ?').bind(ctx.user.id).first();
  const dev = await ctx.db.prepare('SELECT COUNT(*) AS c FROM push_subs WHERE user_id = ?').bind(ctx.user.id).first();
  const types = { ...PUSH_TYPES };
  if (!can(ctx, 'shifts')) delete types.admin;
  return { key: v.pub, required: s.push_required === '1', prefs: prefsOf(u || {}), types, devices: dev.c };
}
async function pushSubscribe(ctx) {
  const ep = String(ctx.body.endpoint || ''), k = ctx.body.keys || {};
  if (!/^https:\/\/[^\s]{10,900}$/.test(ep)) fail(400, 'Неверный адрес подписки');
  let okKeys = false;
  try { okKeys = ub64u(k.p256dh).length === 65 && ub64u(k.auth).length === 16; } catch {}
  if (!okKeys) fail(400, 'Неверные ключи подписки');
  await ctx.db.prepare(
    `INSERT INTO push_subs (endpoint, user_id, p256dh, auth, created, ua) VALUES (?,?,?,?,?,?)
     ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, fails = 0`
  ).bind(ep, ctx.user.id, k.p256dh, k.auth, Date.now(), String(ctx.req.headers.get('user-agent') || '').slice(0, 200)).run();
  return { ok: true };
}
async function pushUnsubscribe(ctx) {
  await ctx.db.prepare('DELETE FROM push_subs WHERE endpoint = ? AND user_id = ?').bind(String(ctx.body.endpoint || ''), ctx.user.id).run();
  return { ok: true };
}
async function pushPrefs(ctx) {
  const p = {};
  for (const k of Object.keys(PUSH_TYPES)) p[k] = ctx.body[k] === undefined ? 1 : ctx.body[k] ? 1 : 0;
  await ctx.db.prepare('UPDATE users SET notif = ? WHERE id = ?').bind(JSON.stringify(p), ctx.user.id).run();
  return { ok: true, prefs: p };
}
async function pushTest(ctx) {
  const { results } = await ctx.db.prepare('SELECT * FROM push_subs WHERE user_id = ?').bind(ctx.user.id).all();
  const out = await Promise.all(results.map((r) => sendPush(ctx, r, { title: 'Уведомления работают', body: `${ctx.user.name}, так будут выглядеть уведомления о сменах`, tag: 'test', url: '/?v=me' })));
  return { sent: out.filter((x) => x.ok).length, failed: out.filter((x) => !x.ok).length, devices: results.length };
}

// ---------- маршруты ----------
const ROUTES = {
  'GET me': { fn: async (c) => ({ user: c.user, today: await today(c), perms_catalog: PERMS }) },
  'GET month': { fn: monthData },
  'GET version': { fn: version },
  'POST book': { fn: book },
  'POST cancel': { fn: cancel },
  'GET stats': { fn: stats },
  'GET shifts': { fn: shiftsList },
  'GET history': { fn: myHistory },
  'GET profile': { fn: profile },
  'GET team': { fn: team },
  'POST admin/assign': { fn: adminAssign, perm: 'shifts' },
  'POST admin/move': { fn: adminMove, perm: 'shifts' },
  'POST admin/remove': { fn: adminRemove, perm: 'shifts' },
  'POST admin/close': { fn: adminClose, perm: 'shifts' },
  'POST admin/reopen': { fn: adminReopen, perm: 'shifts' },
  'POST shifts/cut': { fn: shiftCut, perm: 'cut' },
  'POST export/upload': { fn: exportUpload },
  'POST export/send': { fn: exportSend },
  'GET mmonth': { fn: mMonth },
  'POST mbook': { fn: mBook },
  'POST admin/massign': { fn: mAssign, perm: 'shifts' },
  'POST admin/mupdate': { fn: mUpdate, perm: 'shifts' },
  'POST admin/close-past': { fn: adminClosePast, perm: 'shifts' },
  'GET admin/overview': { fn: adminOverview, perm: ['shifts', 'settings'] },
  'POST admin/settings': { fn: adminSettings, perm: 'settings' },
  'GET admin/history': { fn: adminHistory, perm: ['users', 'shifts'] },
  'GET admin/users': { fn: adminUsers, perm: ['users', 'shifts', 'see_hours_all'] },
  'POST admin/users/create': { fn: adminUserCreate, perm: 'users' },
  'POST admin/users/update': { fn: adminUserUpdate, perm: 'users' },
  'POST admin/users/delete': { fn: adminUserDelete, perm: 'users' },
  'POST admin/invites/create': { fn: adminInviteCreate, perm: 'users' },
  'POST admin/invites/revoke': { fn: adminInviteRevoke, perm: 'users' },
  'POST admin/slots/create': { fn: adminSlotCreate, perm: 'settings' },
  'POST admin/slots/update': { fn: adminSlotUpdate, perm: 'settings' },
  'POST admin/slots/delete': { fn: adminSlotDelete, perm: 'settings' },
  'GET reports/context': { fn: reportContext },
  'POST reports/send': { fn: reportSend },
  'GET reports/status': { fn: reportStatus },
  'POST reports/resend': { fn: reportResend },
  'POST dept/open': { fn: deptOpen },
  'GET admin/reports': { fn: adminReports, perm: 'reports_view' },
  'POST admin/reports/delete': { fn: adminReportDelete, perm: 'reports_view' },
  'POST admin/tg/send': { fn: adminTgSend, perm: 'settings' },
  'POST admin/tg/test': { fn: adminTgTest, perm: 'settings' },
  'POST admin/bot/setup': { fn: adminBotSetup, perm: 'settings' },
  'GET admin/bot/status': { fn: adminBotStatus, perm: 'settings' },
  'POST admin/bot/run-reminders': { fn: adminCronRun, perm: 'settings' },
  'POST tg/link-code': { fn: tgLinkCode },
  'POST tg/unlink': { fn: tgUnlink },
  'POST tg/notify': { fn: tgNotifyToggle },
  'POST tg/webapp-link': { fn: tgWebappLink },
  'GET push/info': { fn: pushInfo },
  'POST push/subscribe': { fn: pushSubscribe },
  'POST push/unsubscribe': { fn: pushUnsubscribe },
  'POST push/prefs': { fn: pushPrefs },
  'POST push/test': { fn: pushTest },
};

async function handleApi(req, env, url, ectx) {
  const ctx = { db: env.DB, env, req, url, ectx, body: {}, files: {}, q: Object.fromEntries(url.searchParams) };
  const path = url.pathname.slice(5).replace(/\/+$/, '');
  const method = req.method;
  try {
    if (method !== 'GET') {
      const ct = req.headers.get('content-type') || '';
      if (ct.includes('multipart/form-data') && (path === 'reports/send' || path === 'export/upload')) {
        // Отчёт с фото. Защита от подделки: запрос должен прийти с этого же сайта.
        if (req.headers.get('origin') !== url.origin) fail(403, 'Запрос с чужого сайта');
        const fd = await req.formData();
        for (const [k, v] of fd.entries()) {
          if (typeof v === 'string') ctx.body[k] = v;
          else ctx.files[k] = v;
        }
      } else {
        // Защита от подделки запросов с чужих сайтов: только JSON
        if (!ct.includes('application/json')) fail(415, 'Нужен JSON');
        try { ctx.body = (await req.json()) || {}; } catch { ctx.body = {}; }
      }
    }
    if (method === 'GET' && path === 'state') return json(await stateInfo(ctx));
    if (method === 'POST' && path === 'setup') return await setup(ctx);
    if (method === 'POST' && path === 'login') return await login(ctx);
    if (method === 'POST' && path === 'tg/webapp-auth') return await tgWebappAuth(ctx);
    if (method === 'GET' && path === 'invite') return json(await inviteInfo(ctx));
    if (method === 'POST' && path === 'invite/accept') return await inviteAccept(ctx);
    const user = await auth(ctx);
    if (!user) fail(401, 'Нужно войти');
    ctx.user = user;
    if (method === 'POST' && path === 'logout') return await logout(ctx);
    const r = ROUTES[method + ' ' + path];
    if (!r) fail(404, 'Неизвестный запрос');
    if (r.perm) { const ps = [].concat(r.perm); if (!ps.some((x) => user.perms.includes(x))) fail(403, 'Недостаточно прав'); }
    return json(await r.fn(ctx));
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Ошибка сервера: ' + (e.message || e) }, 500);
  }
}

// ============================================================
//  PWA: манифест, иконки, service worker
// ============================================================
/* __ICONS__ */
/* __BUILD__ */
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const MANIFEST = JSON.stringify({
  id: '/', name: 'График смен', short_name: 'Смены', lang: 'ru',
  description: 'Свободные смены, отчёты и часы — в одном приложении',
  start_url: '/?source=pwa', scope: '/', display: 'standalone', display_override: ['standalone'],
  orientation: 'portrait', background_color: '#f2f2f7', theme_color: '#f2f2f7',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
  shortcuts: [
    { name: 'Свободные смены', short_name: 'Календарь', url: '/?v=cal', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
    { name: 'Отправить отчёт', short_name: 'Отчёт', url: '/?v=rep', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
    { name: 'Мои часы', short_name: 'Часы', url: '/?v=me', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
  ],
});
// Service worker: страница и иконки берутся из кэша, если нет сети; данные (API) — всегда свежие с сервера
const SW = `const V='shifts-${BUILD}';const SHELL=['/','/manifest.webmanifest','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/icon.svg','/badge-96.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;
if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/tg/')||u.pathname.startsWith('/ava/'))return;
if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{const c=res.clone();caches.open(V).then(x=>x.put('/',c));return res}).catch(()=>caches.match('/')));return}
e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res})))});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(_){d={body:e.data&&e.data.text()}}
const o={body:d.body||'',icon:'/icon-192.png',badge:'/badge-96.png',tag:d.tag||undefined,renotify:!!d.tag,data:{url:d.url||'/'},vibrate:[90,50,90],timestamp:Date.now()};
if(d.actions)o.actions=d.actions;e.waitUntil(self.registration.showNotification(d.title||'График смен',o))});
self.addEventListener('notificationclick',e=>{e.notification.close();let url=(e.notification.data&&e.notification.data.url)||'/';if(e.action==='take')url+=(url.includes('?')?'&':'?')+'take=1';
e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if(new URL(c.url).origin===location.origin&&'focus' in c){c.postMessage({type:'open',url});return c.focus()}}return clients.openWindow(url)}))});`;
const PNG = { '/apple-touch-icon.png': 'apple-touch-icon', '/icon-192.png': 'icon-192', '/icon-512.png': 'icon-512', '/maskable-512.png': 'maskable-512', '/badge-96.png': 'badge-96' };

export default {
  async fetch(request, env, ectx) {
    if (!env.DB) return new Response('Не подключена база D1 с именем DB (Settings → Bindings).', { status: 500 });
    await ensureSchema(env.DB);
    const url = new URL(request.url);
    const p = url.pathname;
    if (p.startsWith('/api/')) return handleApi(request, env, url, ectx);
    if (p === '/tg/webhook' && request.method === 'POST') return tgWebhook(request, env, ectx, url);
    const pf = p.match(/^\/p\/([0-9a-f]{32})\.jpg$/);
    if (pf && request.method === 'GET') return picGet(env, pf[1]);
    const xf = p.match(/^\/x\/([0-9a-f]{32})\/[^/]*$/);
    if (xf && request.method === 'GET') return exportGet(env, xf[1]);
    const av = p.match(/^\/ava\/(\d{1,9})\/([0-9a-f]{20})$/);
    if (av) return avatarPhoto(request, env, ectx, url, av[1], av[2]);
    if (p === '/manifest.webmanifest') return new Response(MANIFEST, { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'no-cache' } });
    if (p === '/sw.js') return new Response(SW, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache', 'service-worker-allowed': '/' } });
    if (PNG[p]) return new Response(b64(ICONS[PNG[p]]), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=604800' } });
    if (p === '/icon.svg' || p === '/favicon.ico') return new Response(ICONS.svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=604800' } });
    if (p === '/' || p === '/index.html' || /^\/i\/[0-9a-f]{40}$/.test(p)) {
      return new Response(HTML, {
        headers: {
          'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'referrer-policy': 'same-origin',
          // открывать страницу можно только у себя и внутри Telegram (Mini App в Telegram Web работает через iframe)
          'content-security-policy': "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org",
        },
      });
    }
    return new Response('Не найдено', { status: 404 });
  },
  // Cron Trigger (например каждые 15 минут): напоминания о сменах в Telegram
  async scheduled(event, env, ectx) {
    if (!env.DB) return;
    await ensureSchema(env.DB);
    const ctx = { db: env.DB, env, ectx, body: {}, q: {} };
    ectx.waitUntil(runReminders(ctx).catch((e) => console.error('cron', e)));
    ectx.waitUntil(flushAnnouncements(ctx).catch((e) => console.error('announce', e)));
  },
};
