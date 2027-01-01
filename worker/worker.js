// 일감마켓 결제 확인 서버 (Cloudflare Workers, 무료)
// 환경변수: TOSS_SECRET (토스 시크릿 키), ADMIN_SECRET (연락처 적재용 비밀값)
// 저장소: KV 바인딩 PRO (프로 기간·결제), D1 바인딩 DB (사용자 첫 접속일·법인 연락처·하루 열람 기록)
const TRIAL_DAYS = 7;    // 가입하면 7일 체험: 일감 마스터와 같지만 전화·주소는 하루 TRIAL_DAILY곳까지
const TRIAL_DAILY = 20;
const TRIAL_START = Date.UTC(2026, 11, 8, 8, 40);   // 체험 시작 시각. 이전에 가입한 무료 회원도 이때부터 7일 체험
const FREE_GIFT = 10;    // 가입 선물: 무료 회원이 대표 전화·주소를 열 수 있는 업체 수(계정당 총 10곳, 소진되면 일감 마스터)
const PLANS = { '30': { amount: 49900, days: 30 }, '90': { amount: 139000, days: 90 }, '180': { amount: 269000, days: 180 }, '365': { amount: 499000, days: 365 } };
const PROMO_END = Date.UTC(2026, 11, 22, 15, 0, 0);   // 2026-12-23 정가를 49,900원으로 내리며 연말 혜택 종료   // 연말 혜택: 2026-12-31 23:59(한국시간)까지 12개월권 결제 시 30일 더
const promoDays = (k) => (k === '365' && Date.now() < PROMO_END ? 30 : 0);
const FIRST_30 = 49900;   // 오픈 프로모션: 2026-12-31(한국시간)까지 결제분, 계정당 1회 (30일 49,900원 기준 비례)
const PROMO_PLANS = { '30': 49900, '90': 129900, '180': 239000, '365': 399000 };
// 직거래장터 '물건 팔아요' 글 이용권: 계정당 무료 3번, 이후 이용권
const MFREE = 3;
const MPLANS = { m5: { amount: 9900, n: 5, name: '물건 파는 글 5회 이용권' }, m10: { amount: 15900, n: 10, name: '물건 파는 글 10회 이용권' }, m30: { amount: 39900, days: 30, name: '물건 파는 글 30일 이용권' } };
async function mqGet(env, uid) { const q = { used: 0, credits: 0, until: 0 }; try { Object.assign(q, JSON.parse((await env.PRO.get('mq:' + uid)) || '{}')); } catch (e) {} return q; }
function mqView(q) { const on = q.until > Date.now(); const freeLeft = Math.max(0, MFREE - q.used); return { ok: true, free: MFREE, freeLeft, credits: q.credits, until: q.until, period: on, left: on ? null : freeLeft + q.credits, plans: MPLANS }; }
const P30_PAY_END = Date.UTC(2026, 11, 22, 15, 0, 0);   // 2026-12-23 정가 49,900원 전환으로 오픈 프로모션 종료   // 이 시각 전 결제분까지
const ORIGINS = ['https://ilgammarket.co.kr', 'https://www.ilgammarket.co.kr', 'http://localhost:8077', 'capacitor://localhost', 'https://localhost'];

function cors(req) {
  const o = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Admin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin'
  };
}
const J = (req, obj, st = 200) => new Response(JSON.stringify(obj), { status: st, headers: { 'Content-Type': 'application/json', ...cors(req) } });

const PROJECT = 'sanup-jangter';
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
let JWKS = null, JWKS_AT = 0;
async function keys() {
  if (JWKS && Date.now() - JWKS_AT < 3600000) return JWKS;
  const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  JWKS = (await r.json()).keys; JWKS_AT = Date.now(); return JWKS;
}
// 로그인 토큰을 서버에서 직접 검증 (서명·발급처·만료)
async function whoami(req) {
  try {
    const t = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
    const p = t.split('.'); if (p.length !== 3) return null;
    const head = JSON.parse(new TextDecoder().decode(b64(p[0])));
    const pay = JSON.parse(new TextDecoder().decode(b64(p[1])));
    const jwk = (await keys()).find((k) => k.kid === head.kid); if (!jwk || head.alg !== 'RS256') return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(p[2]), new TextEncoder().encode(p[0] + '.' + p[1]));
    const now = Date.now() / 1000;
    if (!ok || pay.aud !== PROJECT || pay.iss !== 'https://securetoken.google.com/' + PROJECT || pay.exp < now || !pay.sub) return null;
    return { uid: pay.sub, email: pay.email || '' };
  } catch (e) { return null; }
}

async function isFirst(env, uid, proVal) {  // 결제 내역이 하나도 없으면 첫 결제
  // KV 'list'는 하루 1,000회 무료 한도라 화면마다 부르지 않습니다: 이용권이 한 번도 없던 계정은 곧바로 첫 결제,
  // 있던 계정만 'paid:' 표시를 읽고, 표시가 없을 때 한 번만 목록을 확인해 그 결과를 저장합니다.
  if (!proVal) return true;
  const f = await env.PRO.get('paid:' + uid);
  if (f !== null) return f !== '1';
  const l = await env.PRO.list({ prefix: 'ord:' + uid + ':', limit: 1 });
  const paid = l.keys.length > 0;
  await env.PRO.put('paid:' + uid, paid ? '1' : '0', paid ? {} : { expirationTtl: 86400 });
  return !paid;
}
async function p30ok(env, uid) {  // 오픈 프로모션 자격: 12월 결제분, 계정당 1회
  if (!(FIRST_30 > 0) || Date.now() >= P30_PAY_END) return false;
  return (await env.PRO.get('p30:' + uid)) === null;
}
async function status(env, uid) {
  const v = await env.PRO.get('pro:' + uid);
  const until = v ? Number(v) : 0;
  const first = await isFirst(env, uid, v);
  const ok = await p30ok(env, uid);
  return { pro: until > Date.now(), until, first, firstPrice: ok ? FIRST_30 : 0, listPrice: PLANS['30'].amount, promoPrices: ok ? PROMO_PLANS : null };
}

// ---- D1: 계정 상태·연락처 -------------------------------------------------
let READY = false;
async function init(env) {
  if (READY) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS users(uid TEXT PRIMARY KEY, first_seen INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS contacts(biz TEXT PRIMARY KEY, tel TEXT, addr TEXT)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS buyreq(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, ip TEXT, kind TEXT, cat TEXT, item TEXT, state TEXT, area TEXT, name TEXT, tel TEXT, memo TEXT, sent INTEGER NOT NULL DEFAULT 0)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS opens(uid TEXT NOT NULL, day TEXT NOT NULL, biz TEXT NOT NULL, PRIMARY KEY(uid, day, biz))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS giftdev(k TEXT NOT NULL, uid TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(k, uid))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS profile(uid TEXT PRIMARY KEY, email TEXT, name TEXT, company TEXT, job TEXT, phone TEXT, ts INTEGER, mkt INTEGER, src TEXT, region TEXT)')
  ]);
  for (const c of ['src TEXT', 'region TEXT']) { try { await env.DB.prepare('ALTER TABLE profile ADD COLUMN ' + c).run(); } catch (e) {} }   // 먼저 만든 표에 칸 보강(이미 있으면 그냥 넘어감)
  READY = true;
}
const today = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); // 한국 날짜
const qs = (n) => Array(n).fill('?').join(',');

// ---- 가입 선물 돌려막기 방지 ----
// 같은 기기(브라우저 ID)에서는 한 계정만, 같은 인터넷(IP)에서는 30일에 3계정까지만 가입 선물을 쓸 수 있어요.
// 이미 선물을 쓰기 시작한 계정은 계속 쓸 수 있고, 새 계정만 막습니다. IP는 해시로만 저장합니다.
const GIFT_WIN = 30 * 86400000, GIFT_PER_IP = 3;
async function sha(t) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ilgam:' + t)); return [...new Uint8Array(d)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join(''); }
async function giftKeys(req, devRaw) {
  const ip = (req.headers.get('CF-Connecting-IP') || '').trim(), dev = String(devRaw || '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
  const cf = req.cf || {};
  return { ip: ip ? 'ip:' + (await sha(ip)) : '', dev: dev.length >= 16 ? 'dv:' + dev : '', region: [cf.region, cf.city].filter(Boolean).join(' ').slice(0, 60) };
}
async function giftBlocked(env, uid, K) {
  if (!K) return false;
  const since = Date.now() - GIFT_WIN;
  const mine = await env.DB.prepare('SELECT 1 FROM giftdev WHERE uid = ? LIMIT 1').bind(uid).first();
  if (mine) return false;                                  // 이미 선물을 쓰던 계정은 그대로
  if (K.dev) { const o = await env.DB.prepare('SELECT 1 FROM giftdev WHERE k = ? AND uid != ? AND ts > ? LIMIT 1').bind(K.dev, uid, since).first(); if (o) return true; }
  if (K.ip) { const c = await env.DB.prepare('SELECT COUNT(DISTINCT uid) n FROM giftdev WHERE k = ? AND uid != ? AND ts > ?').bind(K.ip, uid, since).first(); if (c && c.n >= GIFT_PER_IP) return true; }
  return false;
}
async function giftMark(env, uid, K) {
  if (!K) return; const now = Date.now(), ins = [];
  for (const k of [K.dev, K.ip]) if (k) ins.push(env.DB.prepare('INSERT OR REPLACE INTO giftdev(k, uid, ts) VALUES(?, ?, ?)').bind(k, uid, now));
  if (ins.length) await env.DB.batch(ins);
}

// ---- 소개: 동료를 데려오면 두 사람 모두 일감 마스터 7일 ----------------------
const REF_DAYS = 7, REF_MAX = 20, REF_NEW = 3 * 86400000;   // 데려온 사람 혜택은 최대 20번, 가입한 지 3일 안의 새 계정만
async function addPro(env, uid, days) {
  const cur = (await status(env, uid)).until;
  const until = Math.max(Date.now(), cur) + days * 86400000;
  await env.PRO.put('pro:' + uid, String(until)); return until;
}
async function refCode(env, uid, K) {
  const c = (await sha('ref:' + uid)).slice(0, 8);
  if (!(await env.PRO.get('refc:' + c))) { await env.PRO.put('refc:' + c, uid); await env.PRO.put('refk:' + uid, (K && K.dev || '') + '|' + (K && K.ip || '')); }
  return c;
}
async function applyRef(env, me, code, K, firstSeen) {
  if (!/^[0-9a-f]{8}$/.test(code || '')) return 'bad';
  if (Date.now() - firstSeen > REF_NEW) return 'old';
  if (await env.PRO.get('refd:' + me.uid)) return 'done';
  const ref = await env.PRO.get('refc:' + code);
  if (!ref || ref === me.uid) return 'bad';
  const rk = String((await env.PRO.get('refk:' + ref)) || '|').split('|');   // 데려온 사람과 같은 기기·같은 곳에서 만든 계정은 제외
  if ((K.dev && K.dev === rk[0]) || (K.ip && K.ip === rk[1])) return 'dup';
  if (await giftBlocked(env, me.uid, K)) return 'dup';
  await env.PRO.put('refd:' + me.uid, ref + ':' + Date.now());
  await addPro(env, me.uid, REF_DAYS);
  const n = Number((await env.PRO.get('refn:' + ref)) || 0);
  if (n < REF_MAX) { await addPro(env, ref, REF_DAYS); await env.PRO.put('refn:' + ref, String(n + 1)); }
  await giftMark(env, me.uid, K);
  return 'ok';
}

// 이 계정이 지금 어떤 상태인지: pro(일감 마스터) · trial(일감 맛보기) · free(무료)
async function account(env, me, K, r) {
  const now = Date.now();
  await env.DB.prepare('INSERT OR IGNORE INTO users(uid, first_seen) VALUES(?, ?)').bind(me.uid, now).run();
  try { await env.DB.prepare("INSERT INTO profile(uid, email, ts, region) VALUES(?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET email = excluded.email, region = COALESCE(NULLIF(profile.region, ''), excluded.region)").bind(me.uid, me.email || '', now, K && K.region || '').run(); } catch (e) {}
  let hasProfile = false; try { const pr = await env.DB.prepare('SELECT name FROM profile WHERE uid = ?').bind(me.uid).first(); hasProfile = !!(pr && pr.name); } catch (e) {}
  const u = await env.DB.prepare('SELECT first_seen FROM users WHERE uid = ?').bind(me.uid).first();
  let refRes = '';
  if (r) { try { refRes = await applyRef(env, me, r, K, u.first_seen); } catch (e) { refRes = 'err'; } }
  const st = await status(env, me.uid);
  const trialUntil = Math.max(u.first_seen, TRIAL_START) + TRIAL_DAYS * 86400000;
  const trial = !st.pro && now < trialUntil;
  const day = today();
  const tEnd = new Date(trialUntil + 9 * 3600000).toISOString().slice(0, 10);   // 체험이 끝난 날부터 가입 선물 10곳을 새로 셉니다
  const used = trial
    ? (await env.DB.prepare('SELECT COUNT(DISTINCT biz) n FROM opens WHERE uid = ? AND day = ?').bind(me.uid, day).first()).n
    : (await env.DB.prepare('SELECT COUNT(DISTINCT biz) n FROM opens WHERE uid = ? AND day >= ?').bind(me.uid, TRIAL_DAYS ? tEnd : '0').first()).n;
  const admin = String(env.ADMIN_UIDS || '').split(',').map((s) => s.trim()).filter(Boolean).includes(me.uid);
  const gx = (!st.pro && !trial && !admin && used === 0 && await giftBlocked(env, me.uid, K)) ? 'dup' : '';
  let ref = ''; try { ref = await refCode(env, me.uid, K); } catch (e) {}
  return { ...st, trial, trialUntil, tier: st.pro ? 'pro' : trial ? 'trial' : 'free', limit: trial ? TRIAL_DAILY : gx ? 0 : FREE_GIFT, used, admin, gx, ref, refRes, hasProfile };
}

// 연락처 요청. open=false 는 "이미 열린 것만 보여 달라"(열람 건수를 쓰지 않음), open=true 는 "열어 달라".
async function contacts(env, me, bizs, open, K) {
  const A = await account(env, me, K);
  const LIM = A.limit;
  const day = today();
  const got = await env.DB.prepare('SELECT biz, tel, addr FROM contacts WHERE biz IN (' + qs(bizs.length) + ')').bind(...bizs).all();
  const have = {}; for (const r of got.results) have[r.biz] = r;
  const out = {};
  if (A.tier === 'trial' && !A.admin) {          // 체험: 한 번 연 업체는 계속 보이고, 새로 여는 건 하루 TRIAL_DAILY곳까지
    const prev = await env.DB.prepare('SELECT DISTINCT biz FROM opens WHERE uid = ? AND biz IN (' + qs(bizs.length) + ')').bind(me.uid, ...bizs).all();
    const was = new Set(prev.results.map((r) => r.biz));
    let used = A.used; const ins = [];
    for (const b of bizs) {
      if (!have[b]) continue;
      if (was.has(b)) out[b] = { t: have[b].tel || '', a: have[b].addr || '' };
      else if (open && used < TRIAL_DAILY) { used++; ins.push(env.DB.prepare('INSERT OR IGNORE INTO opens(uid, day, biz) VALUES(?, ?, ?)').bind(me.uid, day, b)); out[b] = { t: have[b].tel || '', a: have[b].addr || '' }; }
    }
    if (ins.length) await env.DB.batch(ins);
  } else if (A.tier !== 'free') {                // 프로: 전부 공개
    const ins = [];
    for (const b of bizs) if (have[b]) { out[b] = { t: have[b].tel || '', a: have[b].addr || '' }; if (open) ins.push(env.DB.prepare('INSERT OR IGNORE INTO opens(uid, day, biz) VALUES(?, ?, ?)').bind(me.uid, day, b)); }
    if (ins.length) await env.DB.batch(ins);
  } else {                                       // 무료: 가입 선물 FREE_GIFT 곳(한 번 연 업체는 다시 열어도 차감되지 않음)
    const prev = await env.DB.prepare('SELECT DISTINCT biz FROM opens WHERE uid = ? AND biz IN (' + qs(bizs.length) + ')').bind(me.uid, ...bizs).all();
    const was = new Set(prev.results.map((r) => r.biz));
    let used = A.used; const ins = [];
    for (const b of bizs) {
      if (!have[b]) continue;
      if (was.has(b)) out[b] = { t: have[b].tel || '', a: have[b].addr || '' };
      else if (open && used < LIM) { used++; ins.push(env.DB.prepare('INSERT OR IGNORE INTO opens(uid, day, biz) VALUES(?, ?, ?)').bind(me.uid, day, b)); out[b] = { t: have[b].tel || '', a: have[b].addr || '' }; }
    }
    if (ins.length) { await env.DB.batch(ins); await giftMark(env, me.uid, K); }
  }
  const fresh = await account(env, me, K);
  return { ok: true, tier: fresh.tier, used: fresh.used, limit: fresh.limit, gx: fresh.gx, trialUntil: fresh.trialUntil, contacts: out, locked: bizs.filter((b) => have[b] && !out[b]) };
}

// 관리자 통계 (ADMIN_UIDS 에 등록된 계정만)
async function stats(env, adminIds) {
  const skip = new Set(adminIds || []); const NOT = skip.size ? ' WHERE uid NOT IN (' + qs(skip.size) + ')' : ''; const A = [...skip];
  const kst = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);
  const now = Date.now(), d0 = kst(now), d7 = kst(now - 6 * 86400000), d30 = kst(now - 29 * 86400000);
  const users = (await env.DB.prepare('SELECT first_seen FROM users' + NOT).bind(...A).all()).results || [];
  const byDay = {}; users.forEach((u) => { const k = kst(u.first_seen); byDay[k] = (byDay[k] || 0) + 1; });
  const days = []; for (let i = 13; i >= 0; i--) { const k = kst(now - i * 86400000); days.push({ day: k, n: byDay[k] || 0 }); }
  const cnt = (from) => users.filter((u) => kst(u.first_seen) >= from).length;
  const opens = (await env.DB.prepare('SELECT COUNT(*) n, COUNT(DISTINCT uid) u FROM opens' + NOT).bind(...A).first()) || { n: 0, u: 0 };
  const buy = (await env.DB.prepare('SELECT COUNT(*) n FROM buyreq').first()) || { n: 0 };
  const buy7 = (await env.DB.prepare('SELECT COUNT(*) n FROM buyreq WHERE ts >= ?').bind(now - 7 * 86400000).first()) || { n: 0 };
  let pro = 0, paid = 0, revenue = 0, firstN = 0; const recent = [], recentAll = [], mail = {}, proUsers = [];
  let cur; do {
    const l = await env.PRO.list({ prefix: 'order:', cursor: cur }); cur = l.list_complete ? undefined : l.cursor;
    for (const k of l.keys) { const v = await env.PRO.get(k.name); if (!v) continue; try { const o = JSON.parse(v); recentAll.push({ uid: o.uid, at: o.at, plan: o.plan, amount: o.amount }); if (skip.has(o.uid)) continue; paid++; revenue += Number(o.amount) || 0; if (Number(o.amount) === FIRST_30) firstN++; recent.push({ at: o.at, plan: o.plan, amount: o.amount, email: o.email || '' }); if (o.email) mail[o.uid] = o.email; } catch (e) {} }
  } while (cur);
  cur = undefined; do {
    const l = await env.PRO.list({ prefix: 'pro:', cursor: cur }); cur = l.list_complete ? undefined : l.cursor;
    for (const k of l.keys) { if (skip.has(k.name.slice(4))) continue; const v = await env.PRO.get(k.name); if (Number(v) > now) { pro++; proUsers.push({ email: mail[k.name.slice(4)] || '(이메일 기록 없음)', until: Number(v) }); } }
  } while (cur);
  recent.sort((a, b) => b.at - a.at);
  // 가입자 명단(관리자 화면에서 아이디를 누르면 누구인지 보이게)
  const members = [];
  try {
    const rows = (await env.DB.prepare('SELECT u.uid, u.first_seen, p.email, p.name, p.company, p.job, p.phone, p.mkt, p.src, p.region FROM users u LEFT JOIN profile p ON p.uid = u.uid ORDER BY u.first_seen DESC').all()).results || [];
    const byUid = {}; for (const r of recentAll) (byUid[r.uid] = byUid[r.uid] || []).push(r);
    for (const r of rows) {
      const until = Number((await env.PRO.get('pro:' + r.uid)) || 0);
      const op = (await env.DB.prepare('SELECT COUNT(*) n FROM opens WHERE uid = ?').bind(r.uid).first()) || { n: 0 };
      members.push({ uid: r.uid, at: r.first_seen, email: r.email || mail[r.uid] || '', name: r.name || '', company: r.company || '', job: r.job || '', phone: r.phone || '', mkt: !!r.mkt, src: r.src || '', region: r.region || '',
        until, pays: (byUid[r.uid] || []).map((o) => ({ at: o.at, plan: o.plan, amount: o.amount })), opens: op.n, admin: skip.has(r.uid) });
    }
  } catch (e) {}
  let visits = [];
  try {
    const vk = []; for (let i = 13; i >= 0; i--) vk.push(kst(now - i * 86400000));
    const vr = (await env.DB.prepare("SELECT k, n FROM vcount WHERE k LIKE 'd:%' OR k LIKE 's:%' OR k LIKE 'e:%'").all()).results || [];
    const vm = {}; vr.forEach((x) => { vm[x.k] = x.n; });
    visits = vk.map((day) => { const s = {}; vr.forEach((x) => { if (x.k.indexOf('s:' + day + ':') === 0) s[x.k.slice(day.length + 3)] = x.n; }); const ev = {}; vr.forEach((x) => { if (x.k.indexOf('e:' + day + ':') === 0) ev[x.k.slice(day.length + 3)] = x.n; }); return { day, n: vm['d:' + day] || 0, src: s, ev }; });
  } catch (e) {}
  return { ok: true, now, visits, users: { total: users.length, today: cnt(d0), d7: cnt(d7), d30: cnt(d30), days }, pro: { active: pro, orders: paid, revenue, firstPrice: firstN }, gift: { limit: FREE_GIFT, opens: opens.n, users: opens.u }, buy: { total: buy.n, d7: buy7.n }, recent: recent.slice(0, 10), proUsers, members };
}

// 관리자 전용: 매일 최신 연락처를 채워 넣습니다.
async function admin(req, env, url) {
  const key = req.headers.get('X-Admin') || '';
  if (!env.ADMIN_SECRET || key.length !== env.ADMIN_SECRET.length) return J(req, { ok: false, message: 'forbidden' }, 403);
  let diff = 0; for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ env.ADMIN_SECRET.charCodeAt(i);
  if (diff) return J(req, { ok: false, message: 'forbidden' }, 403);
  await init(env);
  if (url.pathname === '/admin/contacts' && req.method === 'POST') {
    let b; try { b = await req.json(); } catch (e) { return J(req, { ok: false, message: 'bad json' }, 400); }
    const rows = (b.rows || []).filter((r) => /^\d{10}$/.test(r[0])).slice(0, 500);
    const st = env.DB.prepare('INSERT INTO contacts(biz, tel, addr) VALUES(?, ?, ?) ON CONFLICT(biz) DO UPDATE SET tel = excluded.tel, addr = excluded.addr WHERE tel IS NOT excluded.tel OR addr IS NOT excluded.addr');
    if (rows.length) await env.DB.batch(rows.map((r) => st.bind(r[0], String(r[1] || '').slice(0, 40), String(r[2] || '').slice(0, 200))));
    return J(req, { ok: true, n: rows.length });
  }
  if (url.pathname === '/admin/buy-pending') {
    const r = await env.DB.prepare('SELECT id, ts, kind, cat, item, state, area, name, tel, memo FROM buyreq WHERE sent = 0 ORDER BY id LIMIT 50').all();
    return J(req, { ok: true, rows: r.results || [] });
  }
  if (url.pathname === '/admin/buy-img') {
    const id = Number(url.searchParams.get('id')), k = Number(url.searchParams.get('i'));
    const v = Number.isInteger(id) && Number.isInteger(k) && env.PRO ? await env.PRO.get('buyimg:' + id + ':' + k) : null;
    return v ? J(req, { ok: true, data: v }) : J(req, { ok: false }, 404);
  }
  if (url.pathname === '/admin/buy-sent' && req.method === 'POST') {
    let b; try { b = await req.json(); } catch (e) { return J(req, { ok: false, message: 'bad json' }, 400); }
    const ids = (b.ids || []).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50);
    if (ids.length) await env.DB.prepare('UPDATE buyreq SET sent = 1 WHERE id IN (' + ids.map(() => '?').join(',') + ')').bind(...ids).run();
    return J(req, { ok: true, n: ids.length });
  }
  if (url.pathname === '/admin/pro') {   // 알림 메일에 전화번호를 담을 결제 회원(이용 기간이 남은 사람)의 이메일
    const mail = {}; const out = []; const now = Date.now();
    let cur; do {
      const l = await env.PRO.list({ prefix: 'order:', cursor: cur }); cur = l.list_complete ? undefined : l.cursor;
      for (const k of l.keys) { const v = await env.PRO.get(k.name); if (!v) continue; try { const o = JSON.parse(v); if (o.email) mail[o.uid] = o.email; } catch (e) {} }
    } while (cur);
    cur = undefined; do {
      const l = await env.PRO.list({ prefix: 'pro:', cursor: cur }); cur = l.list_complete ? undefined : l.cursor;
      for (const k of l.keys) { const v = await env.PRO.get(k.name); const em = mail[k.name.slice(4)]; if (em && Number(v) > now) out.push(em.toLowerCase()); }
    } while (cur);
    return J(req, { ok: true, emails: out });
  }
  if (url.pathname === '/admin/orders') {   // 결제 알림용: 최근 결제 건(주문 하나당 한 줄)
    const since = Number(url.searchParams.get('since') || 0); const out = []; let cur;
    do {
      const l = await env.PRO.list({ prefix: 'order:', cursor: cur }); cur = l.list_complete ? undefined : l.cursor;
      for (const k of l.keys) { const v = await env.PRO.get(k.name); if (!v) continue; try { const o = JSON.parse(v); if ((o.at || 0) > since) out.push({ orderId: o.orderId, uid: o.uid, email: o.email || '', amount: o.amount, plan: o.plan, method: o.method || '', at: o.at }); } catch (e) {} }
    } while (cur);
    out.sort((a, b) => a.at - b.at);
    const until = {}; for (const o of out) if (o.uid && !(o.uid in until)) until[o.uid] = Number((await env.PRO.get('pro:' + o.uid)) || 0);
    return J(req, { ok: true, orders: out, until });
  }
  if (url.pathname === '/admin/mkt') {   // 혜택·새 기능 소식 받기에 동의한 회원(광고성 메일은 이분들께만)
    const rows = (await env.DB.prepare('SELECT u.uid, u.first_seen, p.email, p.name FROM users u JOIN profile p ON p.uid = u.uid WHERE p.mkt = 1').all()).results || [];
    const out = [];
    for (const r of rows) { if (!r.email) continue; out.push({ email: r.email, name: r.name || '', at: r.first_seen, p30: (await env.PRO.get('p30:' + r.uid)) !== null, until: Number((await env.PRO.get('pro:' + r.uid)) || 0) }); }
    return J(req, { ok: true, members: out });
  }
  if (url.pathname === '/admin/count') {
    const c = await env.DB.prepare('SELECT COUNT(*) n FROM contacts').first();
    const u = await env.DB.prepare('SELECT COUNT(*) n FROM users').first();
    return J(req, { ok: true, contacts: c.n, users: u.n });
  }
  return J(req, { ok: false, message: 'not found' }, 404);
}

// 매입문의 접수(로그인 불필요). 같은 IP는 1시간에 5건까지, 입력값은 길이를 제한해 저장합니다.
async function buy(req, env) {
  if (!env.DB) return J(req, { ok: false, message: '지금은 접수할 수 없어요. 잠시 뒤 다시 시도해 주세요.' }, 500);
  let b; try { b = await req.json(); } catch (e) { return J(req, { ok: false, message: '입력을 확인해 주세요.' }, 400); }
  if (b.hp) return J(req, { ok: true }); // 자동 입력 방지용 숨은 칸이 채워지면 조용히 무시
  const t = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
  const item = t(b.item, 120), name = t(b.name, 30), tel = String(b.tel || '').replace(/[^0-9]/g, '');
  if (!item || !name || tel.length < 9 || tel.length > 11) return J(req, { ok: false, message: '입력을 확인해 주세요.' }, 400);
  await init(env);
  const ip = (req.headers.get('CF-Connecting-IP') || '').slice(0, 64), now = Date.now();
  const c = await env.DB.prepare('SELECT COUNT(*) n FROM buyreq WHERE ip = ? AND ts > ?').bind(ip, now - 3600000).first();
  if (c && c.n >= 5) return J(req, { ok: false, message: '잠시 뒤에 다시 보내 주세요.' }, 429);
  const ins = await env.DB.prepare('INSERT INTO buyreq(ts, ip, kind, cat, item, state, area, name, tel, memo) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(now, ip, b.kind === 'ask' ? 'ask' : 'buy', t(b.cat, 20),item, t(b.state, 120), t(b.area, 40), name, tel, t(b.memo, 600)).run();
  // 사진(선택): 브라우저에서 줄여 보낸 JPEG 최대 3장을 KV에 180일 보관합니다.
  const imgs = (Array.isArray(b.imgs) ? b.imgs : []).slice(0, 3);
  const id = ins && ins.meta && ins.meta.last_row_id;
  if (id && env.PRO) {
    for (let k = 0; k < imgs.length; k++) {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(imgs[k] || ''));
      if (!m || m[1].length > 900000) continue;
      await env.PRO.put('buyimg:' + id + ':' + k, m[1], { expirationTtl: 15552000 });
    }
  }
  return J(req, { ok: true });
}


// 방문자 수(투데이): 기기 하나당 하루 한 번만 셉니다. 개인 정보는 남기지 않습니다(무작위 기기 번호만).
async function ev(req, env) { if (!env.DB) return J(req, { ok: false }, 500); const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); let vid = '', e = ''; try { const b = (await req.json()) || {}; vid = String(b.v || '').replace(/[^a-z0-9]/gi, '').slice(0, 40); e = String(b.e || '').replace(/[^a-z]/g, '').slice(0, 12); } catch (x) {} if (!['blur', 'open', 'sms', 'smsfail', 'join', 'wel', 'pro', 'pay'].includes(e) || vid.length < 8 || /bot|crawl|spider|headless/i.test(req.headers.get('user-agent') || '')) return J(req, { ok: true }); await env.DB.prepare('CREATE TABLE IF NOT EXISTS evseen(day TEXT NOT NULL, e TEXT NOT NULL, vid TEXT NOT NULL, PRIMARY KEY(day, e, vid))').run(); const r = await env.DB.prepare('INSERT OR IGNORE INTO evseen(day, e, vid) VALUES(?, ?, ?)').bind(day, e, vid).run(); if (r && r.meta && r.meta.changes) await env.DB.prepare("INSERT INTO vcount(k, n) VALUES(?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1").bind('e:' + day + ':' + e).run(); return J(req, { ok: true }); }
async function hit(req, env) {
  if (!env.DB) return J(req, { ok: false }, 500);
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  let vid = '', src = '';
  try { const b = (await req.json()) || {}; vid = String(b.v || '').replace(/[^a-z0-9]/gi, '').slice(0, 40); src = String(b.r || '').replace(/[^a-z]/g, '').slice(0, 12); } catch (e) {}
  if (!['band', 'blog', 'cafe', 'search', 'ad', 'kakao', 'threads', 'app', 'direct', 'other'].includes(src)) src = 'other';
  const ua = req.headers.get('user-agent') || '';
  const bot = /bot|crawl|spider|slurp|headless|preview|lighthouse|yeti|daum|scrap|facebookexternalhit|bytespider|google-|bingpreview|petal|ahrefs|semrush/i.test(ua);
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS visits(day TEXT NOT NULL, vid TEXT NOT NULL, PRIMARY KEY(day, vid))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS vcount(k TEXT PRIMARY KEY, n INTEGER NOT NULL)'),
  ]);
  if (vid.length >= 8 && !bot) {
    const r = await env.DB.prepare('INSERT OR IGNORE INTO visits(day, vid) VALUES(?, ?)').bind(day, vid).run();
    if (r && r.meta && r.meta.changes) {
      await env.DB.batch([
        env.DB.prepare("INSERT INTO vcount(k, n) VALUES(?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1").bind('d:' + day),
        env.DB.prepare("INSERT INTO vcount(k, n) VALUES('total', 1) ON CONFLICT(k) DO UPDATE SET n = n + 1"),
        env.DB.prepare("INSERT INTO vcount(k, n) VALUES(?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1").bind('s:' + day + ':' + src),
      ]);
    }
  }
  const rows = (await env.DB.prepare('SELECT k, n FROM vcount WHERE k IN (?, ?)').bind('d:' + day, 'total').all()).results || [];
  const m = {}; rows.forEach((x) => { m[x.k] = x.n; });
  return J(req, { ok: true, today: m['d:' + day] || 0, total: m.total || 0 });
}

// 내역서 품목 원본(암호화 파일)을 로그인 회원에게만 풀어 줍니다. 열쇠는 ADMIN_SECRET에서 만듭니다(tools/seal_data.py와 같음).
async function dataGet(req, env, url) {
  const n = url.pathname.slice(3);
  if (!/^(itm|nx\/\d{2})$/.test(n)) return J(req, { ok: false }, 404);
  const r = await fetch('https://ilgammarket.co.kr/data/enc/' + n + '.bin', { cf: { cacheTtl: 300 } });
  if (!r.ok) return J(req, { ok: false }, 404);
  const b = new Uint8Array(await r.arrayBuffer());
  const k = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ilgam-data:' + env.ADMIN_SECRET)), 'AES-GCM', false, ['decrypt']);
  const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12));
  const s = new Response(p).body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(s, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=600', 'Vary': 'Authorization', ...cors(req) } });
}


// ---- 카카오·네이버 간편 로그인: 인가 코드로 이메일을 확인하고 Firebase 로그인 토큰을 만들어 줍니다 ----
// 필요한 비밀값: FB_SA (Firebase 서비스 계정 JSON), KAKAO_SECRET(카카오 클라이언트 시크릿, 켠 경우만), NAVER_ID·NAVER_SECRET
const KAKAO_REST = '83ea2c39f2a79d023633734464da481f';
const FB_PROJECT = 'sanup-jangter';
const SOC_REDIRECT = 'https://ilgammarket.co.kr/login-callback.html';
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uStr = (str) => b64u(new TextEncoder().encode(str));
async function saKey(sa) {
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
}
async function signJwt(sa, payload) {
  const h = b64uStr(JSON.stringify({ alg: 'RS256', typ: 'JWT' })), b = b64uStr(JSON.stringify(payload));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await saKey(sa), new TextEncoder().encode(h + '.' + b));
  return h + '.' + b + '.' + b64u(sig);
}
async function gToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const a = await signJwt(sa, { iss: sa.client_email, scope: 'https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/cloud-platform', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + a });
  const j = await r.json(); if (!j.access_token) throw new Error('google token'); return j.access_token;
}
async function idt(at, path, body) {
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/projects/' + FB_PROJECT + path, { method: 'POST', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}
async function socialProfile(env, pv, code, state) {
  if (pv === 'kakao') {
    let f = 'grant_type=authorization_code&client_id=' + KAKAO_REST + '&redirect_uri=' + encodeURIComponent(SOC_REDIRECT) + '&code=' + encodeURIComponent(code);
    if (env.KAKAO_SECRET) f += '&client_secret=' + encodeURIComponent(env.KAKAO_SECRET);
    const t = await (await fetch('https://kauth.kakao.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' }, body: f })).json();
    if (!t.access_token) return null;
    const u = await (await fetch('https://kapi.kakao.com/v2/user/me', { headers: { Authorization: 'Bearer ' + t.access_token } })).json();
    const a = u.kakao_account || {};
    const kp = String(a.phone_number || '').replace(/^\+82\s*/, '0').replace(/[^0-9]/g, '');
    return { id: 'kakao:' + u.id, email: a.email && a.is_email_verified !== false ? String(a.email).toLowerCase() : '', name: a.name || (a.profile && a.profile.nickname) || '', phone: kp };
  }
  if (pv === 'naver') {
    if (!env.NAVER_ID || !env.NAVER_SECRET) return null;
    const t = await (await fetch('https://nid.naver.com/oauth2.0/token?grant_type=authorization_code&client_id=' + encodeURIComponent(env.NAVER_ID) + '&client_secret=' + encodeURIComponent(env.NAVER_SECRET) + '&code=' + encodeURIComponent(code) + '&state=' + encodeURIComponent(state || ''))).json();
    if (!t.access_token) return null;
    const u = ((await (await fetch('https://openapi.naver.com/v1/nid/me', { headers: { Authorization: 'Bearer ' + t.access_token } })).json()).response) || {};
    return { id: 'naver:' + u.id, email: u.email ? String(u.email).toLowerCase() : '', name: u.name || u.nickname || '', phone: String(u.mobile || '').replace(/[^0-9]/g, '') };
  }
  return null;
}
async function socialLogin(req, env) {
  if (!env.FB_SA) return J(req, { ok: false, message: '간편 로그인 준비 중입니다.' }, 503);
  let b = {}; try { b = await req.json(); } catch (e) {}
  const pv = b.provider === 'naver' ? 'naver' : b.provider === 'kakao' ? 'kakao' : '';
  if (!pv || !b.code) return J(req, { ok: false, message: '잘못된 요청입니다.' }, 400);
  let p; try { p = await socialProfile(env, pv, String(b.code), String(b.state || '')); } catch (e) { p = null; }
  if (!p) return J(req, { ok: false, message: '로그인 확인에 실패했습니다. 다시 시도해 주세요.' }, 400);
  if (!p.email) return J(req, { ok: false, message: '이메일 제공에 동의해야 가입할 수 있습니다.' }, 400);
  const sa = JSON.parse(env.FB_SA); const at = await gToken(sa);
  const found = await idt(at, '/accounts:lookup', { email: [p.email] });
  let uid, isNew = false;
  if (found.users && found.users[0]) { uid = found.users[0].localId; if (!found.users[0].emailVerified) await idt(at, '/accounts:update', { localId: uid, emailVerified: true }); }
  else { const c = await idt(at, '/accounts', { email: p.email, emailVerified: true, displayName: p.name.slice(0, 40) }); uid = c.localId; isNew = true; if (!uid) return J(req, { ok: false, message: '가입 처리에 실패했습니다.' }, 500); }
  const now = Math.floor(Date.now() / 1000);
  const token = await signJwt(sa, { iss: sa.client_email, sub: sa.client_email, aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit', iat: now, exp: now + 3600, uid, claims: { via: pv } });
  return J(req, { ok: true, token, isNew, name: p.name, phone: p.phone || '' });
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    env = { ...env, PRO: env.PRO || env.PR0 }; // 이름 철자(O/0) 어느 쪽이든 동작
    const url = new URL(req.url);
    if (url.pathname.startsWith('/admin/')) { if (!env.DB) return J(req, { ok: false, message: 'DB 연결이 없습니다.' }, 500); return admin(req, env, url); }
    if (url.pathname === '/hit' && req.method === 'POST') return hit(req, env); if (url.pathname === '/ev' && req.method === 'POST') return ev(req, env);
    if (url.pathname === '/offer') return J(req, { ok: true, firstPrice: Date.now() < P30_PAY_END ? FIRST_30 : 0, listPrice: PLANS['30'].amount, promo: Date.now() < PROMO_END ? { plan: '365', plusDays: 30, until: '2026-12-31' } : null });
    if (url.pathname === '/buy' && req.method === 'POST') return buy(req, env);
    if (url.pathname === '/auth/social' && req.method === 'POST') return socialLogin(req, env);
    const me = await whoami(req);
    if (me && url.pathname.startsWith('/d/')) return dataGet(req, env, url);   // 내역서 품목 원본: 로그인한 회원만
    if (!me) return J(req, { ok: false, message: '로그인이 필요합니다.' }, 401);

    if (url.pathname === '/reset-gift' && req.method === 'POST') {
      const ids = String(env.ADMIN_UIDS || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!ids.includes(me.uid)) return J(req, { ok: false, message: 'forbidden' }, 403);
      await init(env); const n = (await env.DB.prepare('SELECT COUNT(*) n FROM opens').first()).n;
      await env.DB.prepare('DELETE FROM opens').run();
      return J(req, { ok: true, cleared: n });
    }
    if (url.pathname === '/profile' && req.method === 'POST') {   // 가입 기본 정보: 이름·회사·하는 일·연락처(공개하지 않음, 관리자만 봄)
      let b = {}; try { b = await req.json(); } catch (e) {}
      const t = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
      const phone = String(b.phone || '').replace(/[^0-9]/g, '').slice(0, 11);
      if (!t(b.name, 30) || phone.length < 10) return J(req, { ok: false, message: '이름과 휴대폰 번호를 확인해 주세요.' }, 400);
      await init(env);
      await env.DB.prepare("INSERT INTO profile(uid, email, name, company, job, phone, ts, mkt, src) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(uid) DO UPDATE SET email = excluded.email, name = excluded.name, phone = excluded.phone, ts = excluded.ts, mkt = excluded.mkt, src = COALESCE(NULLIF(excluded.src, ''), profile.src)")
        .bind(me.uid, me.email || '', t(b.name, 30), t(b.company, 40), t(b.job, 40), phone, Date.now(), b.mkt ? 1 : 0, t(b.src, 80)).run();
      return J(req, { ok: true });
    }
    if (url.pathname === '/stats') {
      const ids = String(env.ADMIN_UIDS || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!ids.includes(me.uid)) return J(req, { ok: false, message: 'forbidden', uid: me.uid }, 403);
      if (!env.DB) return J(req, { ok: false, message: 'DB 연결이 없습니다.' }, 500);
      await init(env);
      return J(req, await stats(env, ids));
    }
    if (url.pathname === '/status') return J(req, { ok: true, ...(await status(env, me.uid)) });
    if (url.pathname === '/ai' && req.method === 'POST') return typeof aiAnswer === 'function' ? aiAnswer(req, env, me) : J(req, { ok: false, message: '준비 중입니다.' }, 503);

    if (url.pathname === '/me' || url.pathname === '/contacts') {
      if (!env.DB) return J(req, { ok: false, message: 'DB 연결이 없습니다.' }, 500);
      await init(env);
      if (url.pathname === '/me') return J(req, { ok: true, ...(await account(env, me, await giftKeys(req, url.searchParams.get('d')), url.searchParams.get('r'))) });
      let b; try { b = await req.json(); } catch (e) { return J(req, { ok: false, message: '요청이 올바르지 않습니다.' }, 400); }
      const K = await giftKeys(req, b.dev);
      const bizs = [...new Set((b.bizs || []).filter((x) => /^\d{10}$/.test(x)))].slice(0, 60);
      if (!bizs.length) return J(req, { ok: true, contacts: {}, locked: [] });
      return J(req, await contacts(env, me, bizs, !!b.open, K));
    }

    if (url.pathname === '/orders') {
      const l = await env.PRO.list({ prefix: 'ord:' + me.uid + ':', limit: 50 });
      const rows = [];
      for (const k of l.keys) { const v = await env.PRO.get(k.name); if (v) { const o = JSON.parse(v); rows.push({ orderId: o.orderId, plan: o.plan, amount: o.amount, at: o.at, receipt: o.receipt, method: o.method, approvedAt: o.approvedAt, card: o.card ? { last4: String(o.card.number || '').slice(-4), approveNo: o.card.approveNo, months: o.card.months } : null }); } }
      return J(req, { ok: true, orders: rows.reverse() });
    }

    if (url.pathname === '/mq') return J(req, mqView(await mqGet(env, me.uid)));
    if (url.pathname === '/mq/use' && req.method === 'POST') {
      const q = await mqGet(env, me.uid);
      if (q.until > Date.now()) { q.used++; }
      else if (q.used < MFREE) { q.used++; }
      else if (q.credits > 0) { q.credits--; q.used++; }
      else return J(req, { ...mqView(q), ok: false, need: true });
      await env.PRO.put('mq:' + me.uid, JSON.stringify(q));
      return J(req, mqView(q));
    }
    if (url.pathname === '/confirm' && req.method === 'POST') {
      let b; try { b = await req.json(); } catch (e) { return J(req, { ok: false, message: '요청이 올바르지 않습니다.' }, 400); }
      const mk = /^mk_(m5|m10|m30)_([A-Za-z0-9]{1,8})_(\d{10,14})$/.exec(b.orderId || '');
      if (mk) {
        const mp = MPLANS[mk[1]], mamt = Number(b.amount);
        if (!b.paymentKey || mamt !== mp.amount || mk[2] !== me.uid.slice(0, 8)) return J(req, { ok: false, message: '주문 금액이나 계정이 맞지 않습니다.' }, 400);
        if (await env.PRO.get('order:' + b.orderId)) return J(req, { ...mqView(await mqGet(env, me.uid)), again: true, market: true });
        const r = await fetch('https://api.tosspayments.com/v1/payments/confirm', { method: 'POST', headers: { 'Authorization': 'Basic ' + btoa(env.TOSS_SECRET + ':'), 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentKey: b.paymentKey, orderId: b.orderId, amount: mamt }) });
        const d = await r.json();
        if (!r.ok || d.status !== 'DONE' || d.totalAmount !== mamt) return J(req, { ok: false, message: d.message || '결제를 확인하지 못했습니다.', code: d.code || '' }, 400);
        const q = await mqGet(env, me.uid);
        if (mp.days) q.until = Math.max(Date.now(), q.until || 0) + mp.days * 86400000; else q.credits = (q.credits || 0) + mp.n;
        await env.PRO.put('mq:' + me.uid, JSON.stringify(q));
        const receipt = (d.receipt && d.receipt.url) || '';
        const card = d.card ? { number: d.card.number || '', approveNo: d.card.approveNo || '', months: d.card.installmentPlanMonths || 0 } : null;
        const rec = { uid: me.uid, email: me.email, orderId: b.orderId, paymentKey: b.paymentKey, amount: mamt, plan: mk[1], method: d.method || '', receipt, card, approvedAt: d.approvedAt || '', at: Date.now() };
        await env.PRO.put('order:' + b.orderId, JSON.stringify(rec));
        await env.PRO.put('ord:' + me.uid + ':' + String(rec.at).padStart(14, '0'), JSON.stringify(rec));
        return J(req, { ...mqView(q), market: true, receipt });
      }
      const { paymentKey, orderId } = b; const amount = Number(b.amount);
      // orderId 형식: ig_{플랜}_{uid 앞 8자}_{시각}
      const m = /^ig_(30|90|180|365)_([A-Za-z0-9]{1,8})_(\d{10,14})$/.exec(orderId || '');
      if (!paymentKey || !m) return J(req, { ok: false, message: '주문 정보가 올바르지 않습니다.' }, 400);
      const plan = PLANS[m[1]];
      // 허용 금액: 정상가, 그리고 오픈 프로모션(12월 결제분, 계정당 1회) 30일권 49,900원 — 같은 주문을 다시 확인할 때도 인정
      const okAmounts = [plan.amount];
      if (PROMO_PLANS[m[1]] && amount === PROMO_PLANS[m[1]] && Date.now() < P30_PAY_END + 30 * 60000) { const f = await env.PRO.get('p30:' + me.uid); if (f === null || f === orderId) okAmounts.push(PROMO_PLANS[m[1]]); }
      if (!okAmounts.includes(amount) || m[2] !== me.uid.slice(0, 8))
        return J(req, { ok: false, message: '주문 금액이나 계정이 맞지 않습니다.' }, 400);
      const prev = await env.PRO.get('order:' + orderId);
      if (prev) { let o = {}; try { o = JSON.parse(prev); } catch (e) {} return J(req, { ok: true, again: true, receipt: o.receipt || '', ...(await status(env, me.uid)) }); }

      const usesP30 = !!PROMO_PLANS[m[1]] && amount === PROMO_PLANS[m[1]] && amount !== plan.amount;
      if (usesP30) await env.PRO.put('p30:' + me.uid, orderId);
      const r = await fetch('https://api.tosspayments.com/v1/payments/confirm', {
        method: 'POST',
        headers: { 'Authorization': 'Basic ' + btoa(env.TOSS_SECRET + ':'), 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentKey, orderId, amount })
      });
      const d = await r.json();
      if (!r.ok || d.status !== 'DONE' || d.totalAmount !== amount) {
        if (usesP30) { const f = await env.PRO.get('p30:' + me.uid); if (f === orderId) await env.PRO.delete('p30:' + me.uid); }
        return J(req, { ok: false, message: d.message || '결제를 확인하지 못했습니다.', code: d.code || '' }, 400);
      }

      const cur = (await status(env, me.uid)).until;
      const until = Math.max(Date.now(), cur) + (plan.days + promoDays(m[1])) * 86400000;
      await env.PRO.put('pro:' + me.uid, String(until));
      const receipt = (d.receipt && d.receipt.url) || '';
      const card = d.card ? { number: d.card.number || '', approveNo: d.card.approveNo || '', months: d.card.installmentPlanMonths || 0 } : null;
      const rec = { uid: me.uid, email: me.email, orderId, paymentKey, amount, plan: m[1], method: d.method || '', receipt, card, approvedAt: d.approvedAt || '', at: Date.now() };
      await env.PRO.put('order:' + orderId, JSON.stringify(rec));
      await env.PRO.put('ord:' + me.uid + ':' + String(rec.at).padStart(14, '0'), JSON.stringify(rec));
      await env.PRO.put('paid:' + me.uid, '1');
      return J(req, { ok: true, pro: true, until, receipt });
    }
    return J(req, { ok: false, message: 'not found' }, 404);
  },

  // 정시 알람: 깃허브 무료 예약이 밀려도 새벽 수집과 아침 갱신이 제시간에 돌게 합니다.
  //  05:00 수집 시작 / 06:40 오늘 갱신 안 됐으면 수집 다시 / 07:10 오늘 갱신 안 됐으면 사이트 갱신(메일 포함) 실행
  async scheduled(ev, env, ctx) {
    if (!env.GH_TOKEN) return;
    const gh = (repo, wf) => fetch(`https://api.github.com/repos/newntguy-cmd/${repo}/actions/workflows/${wf}/dispatches`, {
      method: 'POST', body: JSON.stringify({ ref: 'main' }),
      headers: { Authorization: 'Bearer ' + env.GH_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'ilgam-alarm', 'Content-Type': 'application/json' } });
    const fresh = async () => {
      try {
        const r = await fetch('https://ilgammarket.co.kr/data/recent.json?t=' + Date.now(), { cf: { cacheTtl: 0 } });
        const t = (await r.text()).slice(0, 80); const m = t.match(/"updated":"(\d{4}-\d{2}-\d{2})/);
        const kst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
        return !!(m && m[1] === kst);
      } catch (e) { return false; }
    };
    const c = ev.cron;
    if (c === '0 20 * * *') ctx.waitUntil(gh('remarket-bids', 'collect.yml'));
    else if (c === '40 21 * * *') { if (!(await fresh())) ctx.waitUntil(gh('remarket-bids', 'collect.yml')); }
    else if (c === '10 22 * * *') { if (!(await fresh())) ctx.waitUntil(gh('ilgam-market', 'data.yml')); }
  }
};
