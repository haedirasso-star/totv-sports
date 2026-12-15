// ════════════════════════════════════════════════════════════════════
//  TOTV+ تفاصيل المباريات والترتيب — ESPN المجاني (بلا مفتاح)
//
//  يعمل بعد update.mjs. يقرأ data/matches.json ويكتب:
//   • m/<id>.json        لكل مباراة قريبة: الأحداث، التشكيلات، الإحصائيات، المواجهات، الملعب
//   • standings/<lg>.json جدول ترتيب كل دوري (كل 3 ساعات)
//  في data/ (يبقى بين التشغيلات) وفي out/ (يُرفع إلى R2 بكاش قصير).
//
//  الاستهلاك: المباشرة كل تشغيل · القادمة خلال 48 ساعة كل 6 ساعات · المنتهية مرة واحدة بعد النهاية.
//  ESPN مصدر غير رسمي ⇐ كل حقل اختياري؛ أي خطأ في مباراة لا يوقف الباقي.
// ════════════════════════════════════════════════════════════════════
import fs from 'node:fs';

const DATA = process.env.DATA_DIR || 'data';
const OUT = process.env.OUT_DIR || 'out';
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const ESPN2 = 'https://site.api.espn.com/apis/v2/sports/soccer';
const MAX = Number(process.env.DETAILS_MAX || 120);            // حد الطلبات في التشغيل الواحد

const readJson = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
const write = (rel, obj) => {
  for (const root of [DATA, OUT]) {
    const p = `${root}/${rel}`;
    fs.mkdirSync(p.slice(0, p.lastIndexOf('/')), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(obj));
  }
};
const log = (...a) => console.log('[details]', ...a);

// ── ★ صور اللاعبين على خادمنا: webp صغيرة (160px ≈ 4KB) بكاش طويل ⇐ سريعة ودائمة ─────
//  المصدر: ESPN ثم TheSportsDB (مجاني) لمن لا صورة له. حالة كل لاعب في st.ph:
//  1 = الصورة جاهزة على cdn/p/<pid>.webp · {no, at} = لا صورة (نعيد المحاولة بعد 10 أيام)
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* بدونها: لا صور */ }
const PH_MAX = Number(process.env.PHOTOS_MAX || 300);              // محاولات صور جديدة في التشغيل الواحد
let phNew = 0, phTried = 0;
async function getBuf(u) {
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(12000), headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!r.ok) return null;
    const b = Buffer.from(await r.arrayBuffer());
    return b.length > 1500 ? b : null;                               // صورة فارغة/بديلة
  } catch { return null; }
}
const tnorm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(al|fc|sc|cf|club)\b|[^a-z0-9]+/g, '');
/** FotMob (الأشمل): البحث بالاسم ⇐ رقم اللاعب ⇐ صورته — نفضّل من فريقه نفس فريق المباراة */
async function fotmobPhoto(name, team) {
  try {
    const r = await fetch(`https://apigw.fotmob.com/searchapi/suggest?term=${encodeURIComponent(name)}&lang=en`,
      { signal: AbortSignal.timeout(10000), headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!r.ok) return null;
    const j = await r.json();
    const opts = (j?.squadMemberSuggest || []).flatMap((x) => x.options || []).filter((o) => o?.payload?.id && !o.payload.isCoach);
    if (!opts.length) return null;
    const t = tnorm(team);
    const o = (t && opts.find((x) => { const n = tnorm(x.payload.teamName); return n && (n.includes(t) || t.includes(n)); })) || opts[0];
    return `https://images.fotmob.com/image_resources/playerimages/${o.payload.id}.png`;
  } catch { return null; }
}
async function sportsDbPhoto(name) {
  try {
    const r = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=${encodeURIComponent(name)}`,
      { signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const j = await r.json();
    const p = (j?.player || []).find((x) => /soccer/i.test(x.strSport || '')) || null;
    return p?.strCutout || p?.strRender || p?.strThumb || null;
  } catch { return null; }
}
async function ensurePhoto(pid, name, team) {
  if (!sharp || !pid) return false;
  const k = String(pid), cur = st.ph[k];
  if (cur === 1) { if (fs.existsSync(`${DATA}/p/${k}.webp`)) return true; delete st.ph[k]; }
  else if (cur && NOW - cur.at < 10 * 864e5) return false;
  if (phTried >= PH_MAX) return false;
  phTried++;
  let buf = null;
  if (name) { const u = await fotmobPhoto(name, team); if (u) buf = await getBuf(u); }
  if (!buf) buf = await getBuf(`https://a.espncdn.com/i/headshots/soccer/players/full/${k}.png`);
  if (!buf && name) { const u = await sportsDbPhoto(name); if (u) buf = await getBuf(u); }
  if (!buf) { st.ph[k] = { no: 1, at: NOW }; return false; }
  try {
    // مربع 160×160 يركّز على الوجه (أعلى الصورة)
    const img = await sharp(buf).resize(160, 160, { fit: 'cover', position: 'top' }).webp({ quality: 74 }).toBuffer();
    for (const root of [DATA, OUT]) {
      fs.mkdirSync(`${root}/p`, { recursive: true });
      fs.writeFileSync(`${root}/p/${k}.webp`, img);
    }
    st.ph[k] = 1; phNew++;
    return true;
  } catch { st.ph[k] = { no: 1, at: NOW }; return false; }
}
/** يضع ph:1 لكل لاعب صورته جاهزة على خادمنا */
async function withPhotos(out, teams = {}) {
  const lists = [];
  for (const side of ['h', 'a']) {
    const t = out?.lu?.[side];
    if (t) lists.push([t.xi || [], teams[side]], [t.subs || [], teams[side]]);
    if (out?.inj?.[side]) lists.push([out.inj[side], teams[side]]);
  }
  for (const [l, team] of lists) for (const p of l) if (await ensurePhoto(p.pid, p.n, team)) p.ph = 1;
}

const cfg = readJson('config.json', {});
const feed = readJson(`${DATA}/matches.json`, null);
if (!feed?.matches) { log('لا مباريات — تخطٍّ'); process.exit(0); }
const st = readJson(`${DATA}/details_state.json`, { m: {}, s: {} });
st.p ||= {};
st.ph ||= {};
if (st.phv !== 2) { for (const k of Object.keys(st.ph)) if (st.ph[k] !== 1) delete st.ph[k]; st.phv = 2; }
if (st.v !== 2) { st.m = {}; st.v = 2; }        // تغيّر الصيغة ⇐ إعادة جلب كل المباريات القريبة
const DICT = { ...readJson('names/ar.json', {}), ...readJson(`${DATA}/names/ar.json`, {}) };
const teamsAr = readJson(`${DATA}/state.json`, {})?.teamsAr || {};
const ar = (n) => DICT[n] || (/[؀-ۿ]/.test(teamsAr[n] || '') ? teamsAr[n] : '') || '';
const slugOf = new Map((cfg.leagues || []).filter((l) => l.espn).map((l) => [l.id, l.espn]));
const NOW = Date.now();
let used = 0;

async function getJ(u) {
  if (used >= MAX) return null;
  used++;
  try {
    const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0', accept: 'application/json' } });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

const logo = (espnTeamId) => {
  const f = `logos/t${10000000 + Number(espnTeamId)}.png`;
  return fs.existsSync(`${DATA}/${f}`) ? f : '';
};
const num = (v) => { const n = Number(typeof v === 'object' ? v?.value : v); return Number.isFinite(n) ? n : null; };

// ── أحداث المباراة ──────────────────────────────────────────────────
function evType(e) {
  const t = `${e?.type?.type || ''} ${e?.type?.text || ''}`.toLowerCase();
  if (/own.?goal/.test(t)) return 'og';
  if (/penalty.*(miss|saved)/.test(t)) return 'pm';
  if (/goal|penalty.*scored/.test(t)) return 'goal';
  if (/red|second yellow/.test(t)) return 'red';
  if (/yellow/.test(t)) return 'yellow';
  if (/substitution/.test(t)) return 'sub';
  if (/var/.test(t)) return 'var';
  if (/kickoff|halftime|half-time|end|start/.test(t)) return 'phase';
  return '';
}

function convSummary(m, s, homeId) {
  const comp = s?.header?.competitions?.[0] || {};
  const status = comp.status || {};
  const sideOf = (teamId) => (String(teamId) === String(homeId) ? 'h' : 'a');
  const out = {
    id: m.id, lg: m.lg, upd: Math.floor(NOW / 1000),
    st: status.type?.state || '', detail: status.type?.shortDetail || status.type?.detail || '',
    clock: status.displayClock || '',
    score: (() => {
      const H = comp.competitors?.find((c) => c.homeAway === 'home'), A = comp.competitors?.find((c) => c.homeAway === 'away');
      return [num(H?.score), num(A?.score)];
    })(),
    venue: { n: s?.gameInfo?.venue?.fullName || m.venue || '', city: [s?.gameInfo?.venue?.address?.city, s?.gameInfo?.venue?.address?.country].filter(Boolean).join(' - ') },
    att: num(s?.gameInfo?.attendance) || undefined,
    ref: (s?.gameInfo?.officials || []).map((o) => o?.fullName || o?.displayName).filter(Boolean)[0] || undefined,
  };

  // الأحداث
  out.ev = (s?.keyEvents || []).map((e) => {
    const t = evType(e);
    if (!t || t === 'phase') return null;
    const ps = (e.participants || []).map((p) => p?.athlete?.displayName).filter(Boolean);
    return { min: e.clock?.displayValue || '', t, s: e.team?.id ? sideOf(e.team.id) : '', p: ps[0] || '', p2: ps[1] || undefined };
  }).filter(Boolean);

  // التشكيلات (الرسمية)
  const lu = {};
  for (const r of s?.rosters || []) {
    const side = r.homeAway === 'home' ? 'h' : r.homeAway === 'away' ? 'a' : sideOf(r.team?.id);
    const x = rosterOf(r);
    if (x) lu[side] = x;
  }
  if (lu.h || lu.a) out.lu = lu;

  // الغيابات (إن وجدت)
  const inj = {};
  for (const t of s?.injuries || []) {
    const side = sideOf(t.team?.id);
    const l = (t.injuries || []).map((i) => ({ n: i.athlete?.displayName || '', pid: Number(i.athlete?.id) || undefined,
      st: i.status || i.type?.description || '', d: i.details?.type || i.type?.description || '' })).filter((x) => x.n);
    if (l.length) inj[side] = l;
  }
  if (inj.h || inj.a) out.inj = inj;

  // الإحصائيات (الاستحواذ، التسديدات …)
  const LABEL = { possessionPct: 'الاستحواذ', totalShots: 'التسديدات', shotsOnTarget: 'على المرمى', wonCorners: 'الركنيات',
    foulsCommitted: 'الأخطاء', offsides: 'التسلل', yellowCards: 'بطاقات صفراء', redCards: 'بطاقات حمراء', saves: 'التصديات',
    accuratePasses: 'تمريرات صحيحة', totalPasses: 'التمريرات' };
  const teams = s?.boxscore?.teams || [];
  const tH = teams.find((t) => String(t.team?.id) === String(homeId)) || teams[0];
  const tA = teams.find((t) => t !== tH);
  if (tH && tA) {
    const val = (t, k) => t.statistics?.find((x) => x.name === k)?.displayValue;
    out.stats = Object.entries(LABEL).map(([k, l]) => [l, val(tH, k), val(tA, k)]).filter(([, a, b]) => a != null && b != null);
  }

  // المواجهات السابقة
  const h2h = [];
  // ESPN: «seasonseries» (قبل المباراة) أو «headToHeadGames»
  for (const ser of s?.seasonseries || []) {
    for (const e of ser.events || []) {
      if (h2h.some((x) => x.id === e.id)) continue;
      const H = e.competitors?.find((c) => c.homeAway === 'home'), A = e.competitors?.find((c) => c.homeAway === 'away');
      if (!H || !A) continue;
      h2h.push({ id: e.id, ts: Math.floor(Date.parse(e.date) / 1000) || 0, comp: e.competitionName || '',
        hId: H.team?.id, aId: A.team?.id, gh: num(H.score), ga: num(A.score) });
    }
  }
  for (const g of s?.headToHeadGames || []) {
    for (const e of g.events || []) {
      if (h2h.some((x) => x.id === e.id)) continue;
      h2h.push({ id: e.id, ts: Math.floor(Date.parse(e.gameDate) / 1000) || 0, comp: e.leagueName || e.leagueAbbreviation || '',
        hId: e.homeTeamId, aId: e.awayTeamId, gh: num(e.homeTeamScore), ga: num(e.awayTeamScore) });
    }
  }
  if (h2h.length) out.h2h = h2h.sort((a, b) => b.ts - a.ts).slice(0, 10);

  // آخر النتائج (الفورمة)
  const form = {};
  for (const t of formOf(s)) {
    const side = sideOf(t.team?.id);
    form[side] = (t.events || []).slice(0, 5).map((e) => ({ r: e.gameResult || '', vs: e.opponent?.displayName || '', s: e.score || '', ts: Math.floor(Date.parse(e.gameDate) / 1000) || 0 }));
  }
  if (form.h || form.a) out.form = form;
  return out;
}

/// آخر النتائج: «lastFiveGames» (الحالي) أو «boxscore.form» — الأحدث أولاً
function formOf(s) {
  const l = s?.lastFiveGames?.length ? s.lastFiveGames : (s?.boxscore?.form || []);
  return l.map((t) => ({ ...t, events: [...(t.events || [])].sort((a, b) => (Date.parse(b.gameDate) || 0) - (Date.parse(a.gameDate) || 0)) }));
}

function rosterOf(r) {
  const pl = (r?.roster || []).map((p) => ({
    no: p.jersey || '', n: p.athlete?.displayName || '', sn: p.athlete?.shortName || undefined,
    pid: Number(p.athlete?.id) || undefined, flag: p.athlete?.flag?.href || undefined,
    pos: p.position?.abbreviation || '', at: num(p.formationPlace) || undefined,
    in: p.subbedIn || undefined, out: p.subbedOut || undefined, st: !!p.starter,
  }));
  if (!pl.some((p) => p.st)) return null;
  return { f: r.formation || '', xi: pl.filter((p) => p.st).map(({ st, ...p }) => p), subs: pl.filter((p) => !p.st).map(({ st, ...p }) => p) };
}

// ── التشكيلة المتوقعة: تشكيلة آخر مباراة لكل فريق (من الفورمة) ────────────
async function predicted(s, slug) {
  const res = {};
  for (const t of formOf(s)) {
    const tid = String(t.team?.id || '');
    const last = (t.events || [])[0];
    if (!tid || !last?.id) continue;
    const c = st.p[tid];
    if (c?.ev === String(last.id) && c.lu) { res[tid] = c.lu; continue; }
    let j = await getJ(`${ESPN}/${slug}/summary?event=${last.id}`);
    if (!j?.rosters?.length) j = await getJ(`${ESPN}/all/summary?event=${last.id}`);
    const r = (j?.rosters || []).find((x) => String(x.team?.id) === tid);
    const lu = rosterOf(r);
    if (lu) { st.p[tid] = { ev: String(last.id), at: NOW, lu }; res[tid] = lu; }
  }
  return res;
}

// ── جداول الترتيب ────────────────────────────────────────────────────
function convStandings(lg, j) {
  const groups = [];
  const walk = (node) => {
    if (node?.standings?.entries?.length) groups.push({ name: node.name || node.abbreviation || '', entries: node.standings.entries });
    for (const c of node?.children || []) walk(c);
  };
  walk(j);
  if (!groups.length) return null;
  return {
    lg, upd: Math.floor(NOW / 1000),
    groups: groups.map((g) => ({
      name: g.name,
      rows: g.entries.map((e) => {
        const S = Object.fromEntries((e.stats || []).map((x) => [x.name, num(x.value)]));
        const n = e.team?.displayName || e.team?.name || '';
        return { r: S.rank ?? null, id: Number(e.team?.id) || 0, n, ar: ar(n) || undefined, logo: logo(e.team?.id) || e.team?.logos?.[0]?.href || '',
          p: S.gamesPlayed, w: S.wins, d: S.ties, l: S.losses, gf: S.pointsFor, ga: S.pointsAgainst, gd: S.pointDifferential, pts: S.points,
          z: e.note?.color || undefined, zd: e.note?.description || undefined };
      }).sort((a, b) => (a.r ?? 99) - (b.r ?? 99)),
    })),
  };
}

// ── التشغيل ───────────────────────────────────────────────────────
const nowS = Math.floor(NOW / 1000);
const LIVE = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE', 'INT']);
const DONE = new Set(['FT', 'AET', 'PEN']);
const pick = feed.matches.filter((m) => slugOf.has(m.lg)
  && m.ts > nowS - 36 * 3600 && m.ts < nowS + 48 * 3600 && !['PST', 'CANC', 'ABD'].includes(m.st));
// الأولوية: المباشرة ⇐ التي انتهت ولم تُحدَّث بعد النهاية ⇐ القادمة
const due = (m) => {
  const s = st.m[m.id];
  if (LIVE.has(m.st)) return 0;
  if (DONE.has(m.st)) return s?.final ? 99 : 1;
  if (!s || NOW - s.at > 6 * 3600e3) return 2;
  if (m.ts - nowS < 3600 && NOW - s.at > 20 * 60e3) return 2;      // قبل الانطلاق بساعة: التشكيلة الرسمية
  return 99;
};
log(`في الجدول ${feed.matches.length} · ضمن النافذة ${pick.length}`);
const queue = pick.map((m) => [due(m), m]).filter(([d]) => d < 99).sort((a, b) => a[0] - b[0] || a[1].ts - b[1].ts).map(([, m]) => m);

let okM = 0;
for (const m of queue) {
  if (used >= MAX) break;
  const espnId = m.src === 'espn' ? m.id : null;
  if (!espnId) continue;                         // مباريات API-Football ليس لها رقم ESPN
  const s = await getJ(`${ESPN}/${slugOf.get(m.lg)}/summary?event=${espnId}`);
  if (!s) continue;
  try {
    const homeId = m.h.id - 10000000;
    const out = convSummary(m, s, homeId);
    if (!out.lu && !DONE.has(m.st)) {                      // قبل نشر الرسمية ⇐ المتوقعة
      const pr = await predicted(s, slugOf.get(m.lg));
      const h = pr[String(homeId)], a = pr[String(m.a.id - 10000000)];
      if (h || a) out.lu = { pred: true, ...(h ? { h } : {}), ...(a ? { a } : {}) };
    }
    await withPhotos(out, { h: m.h.n, a: m.a.n });
    write(`m/${m.id}.json`, out);
    st.m[m.id] = { at: NOW, final: DONE.has(m.st) || undefined };
    okM++;
  } catch (e) { log('خطأ', m.id, e.message); }
}

// ★ صور ناقصة في ملفات مباريات سابقة ⇐ نكملها بلا طلب ESPN (كل تشغيل حتى تكتمل)
let phFixed = 0;
for (const m of pick) {
  if (phTried >= PH_MAX) break;
  const f = `${DATA}/m/${m.id}.json`;
  const j = readJson(f, null);
  if (!j?.lu && !j?.inj) continue;
  const before = JSON.stringify(j);
  await withPhotos(j, { h: m.h.n, a: m.a.n });
  if (JSON.stringify(j) !== before) { write(`m/${m.id}.json`, j); phFixed++; }
}
if (phFixed) log(`أُكملت الصور في ${phFixed} مباراة`);

// الترتيب: الدوريات التي لها مباريات في النافذة + كل الدوريات مرة كل 12 ساعة
let okS = 0;
const lgs = [...new Set(pick.map((m) => m.lg))];
for (const [lg, slug] of slugOf) {
  const age = NOW - (st.s[lg] || 0);
  if (!(lgs.includes(lg) ? age > 3 * 3600e3 : age > 12 * 3600e3)) continue;
  if (used >= MAX) break;
  const j = await getJ(`${ESPN2}/${slug}/standings`);
  const t = j && convStandings(lg, j);
  if (t) { write(`standings/${lg}.json`, t); st.s[lg] = NOW; okS++; }
  else st.s[lg] = NOW - 9 * 3600e3;               // كأس بلا ترتيب ⇐ نعيد بعد 3 ساعات لا كل تشغيل
}

// تنظيف: مباريات أقدم من 4 أيام
for (const id of Object.keys(st.p)) if (NOW - st.p[id].at > 14 * 864e5) delete st.p[id];
for (const id of Object.keys(st.m)) if (NOW - st.m[id].at > 4 * 864e5) { delete st.m[id]; fs.rmSync(`${DATA}/m/${id}.json`, { force: true }); }
fs.mkdirSync(DATA, { recursive: true });
fs.writeFileSync(`${DATA}/details_state.json`, JSON.stringify(st));
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `details=${okM + okS + phNew + phFixed}\n`);
log(`مباريات ${okM}/${queue.length} · ترتيب ${okS} · طلبات ${used} · صور جديدة ${phNew}/${phTried} · المخزن ${Object.values(st.ph).filter((v) => v === 1).length}`);
