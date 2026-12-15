// ════════════════════════════════════════════════════════════════════
//  القناة الناقلة الحقيقية لكل مباراة ⇐ قنوات سيرفرنا (رقمها في الفهرسة)
//
//  1) نقرأ جدول «يلا كورة» لليوم والغد وبعده (القناة الناقلة لكل مباراة بالعربي)
//  2) نطابق كل مباراة عندنا: نفس الوقت (±20 دقيقة) + البطولة + أسماء الفريقين
//  3) نحوّل اسم القناة («ثمانية 2»، «beIN SPORTS 1»، «MBC Action» …) إلى قنوات
//     سيرفرنا الفعلية من catalog/live.json ⇐ stream_id + الاسم كما في الفهرسة
//  النتيجة لكل مباراة: { bc: 'ثمانية 2', sid: [stream_id…], ch: [اسم القناة في السيرفر…] }
//  بلا تطابق مؤكد ⇐ لا شيء (والتطبيق يرجع لقنوات البطولة من config.channels)
// ════════════════════════════════════════════════════════════════════
import fs from 'node:fs';

const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36';
const CAIRO = 'Africa/Cairo';                 // أوقات يلا كورة بتوقيت القاهرة

// بطولات يلا كورة ⇐ أرقام بطولاتنا
const LG = [
  [/السعودي|روشن/, 307], [/خادم الحرمين|كأس الملك/, 504],
  [/الإنجليزي|الانجليزي|البريميرليج/, 39], [/كاراباو|الرابطة الإنجليزية/, 48], [/الاتحاد الإنجليزي/, 45],
  [/الإسباني|الاسباني/, 140], [/ملك (أ|ا)سبانيا/, 143],
  [/الإيطالي|الايطالي/, 135], [/كأس إيطاليا|كأس ايطاليا/, 137],
  [/الألماني|الالماني/, 78], [/كأس ألمانيا|كأس المانيا/, 81],
  [/الفرنسي/, 61], [/كأس فرنسا/, 66],
  [/أبطال أوروبا|ابطال اوروبا/, 2], [/الدوري الأوروبي|الدوري الاوروبي/, 3], [/المؤتمر/, 848],
  [/أبطال آسيا|ابطال اسيا/, 17], [/كأس العالم للأندية/, 15], [/دوري الأمم/, 5], [/السوبر الأوروبي/, 531],
];
const lgOf = (name) => { for (const [re, id] of LG) if (re.test(name)) return id; return 0; };

// ── تطبيع الأسماء العربية/الإنجليزية ───────────────────────────────
export function norm(s) {
  return String(s || '').toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')          // تشكيل وتطويل
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[^a-z0-9ء-ي ]+/g, ' ')
    .split(/\s+/).filter(Boolean)
    .map((w) => w.replace(/^ال(?=..)/, ''))                // «الهلال» = «هلال»
    .filter((w) => !['fc', 'cf', 'sc', 'نادي', 'club', 'afc'].includes(w))
    .join(' ').trim();
}
function sim(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.replace(/ /g, '').includes(y.replace(/ /g, '')) || y.replace(/ /g, '').includes(x.replace(/ /g, ''))) return .85;
  const A = new Set(x.split(' ')), B = new Set(y.split(' '));
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / Math.max(A.size, B.size);
}

// ── يلا كورة ───────────────────────────────────────────────────────
const dateParts = (ms) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: CAIRO, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  .formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
function cairoTs(y, mo, d, h, mi) {                       // وقت القاهرة ⇐ ثوانٍ UTC
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const p = dateParts(guess);
  const off = (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - guess) / 60000;
  return Math.floor((guess - off * 60000) / 1000);
}
const unesc = (s) => String(s).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export function parseYK(html, y, mo, d) {
  const out = [];
  const marks = [...html.matchAll(/<h2>([\s\S]*?)<\/h2>/g)].map((m) => [m.index, 'lg', unesc(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()]);
  const items = [...html.matchAll(/<div liveScoreMatchId="(\d+)"[\s\S]*?(?=<div liveScoreMatchId=|<div class="matchCard|$)/g)].map((m) => [m.index, 'it', m[0]]);
  let lg = '';
  for (const [, k, v] of [...marks, ...items].sort((a, b) => a[0] - b[0])) {
    if (k === 'lg') { lg = v; continue; }
    const ch = (v.match(/class="channel[^"]*">([\s\S]*?)<\/div>/) || [])[1];
    const a = (v.match(/teamA">[\s\S]*?<p>([\s\S]*?)<\/p>/) || [])[1];
    const b = (v.match(/teamB">[\s\S]*?<p>([\s\S]*?)<\/p>/) || [])[1];
    const t = (v.match(/class="time">\s*(\d{1,2}):(\d{2})/) || []);
    if (!a || !b || !t[1]) continue;
    out.push({ lg, lgId: lgOf(lg), a: unesc(a).trim(), b: unesc(b).trim(),
      ts: cairoTs(y, mo, d, +t[1], +t[2]), ch: unesc(ch || '').replace(/[‎‏]/g, '').trim() });
  }
  return out;
}

async function fetchYK(days, log) {
  const all = [];
  for (const ms of days) {
    const p = dateParts(ms);
    const url = `https://www.yallakora.com/match-center?date=${p.month}/${p.day}/${p.year}`;
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'ar' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) { log(`yallakora ${r.status} ${url}`); continue; }
      all.push(...parseYK(await r.text(), +p.year, +p.month, +p.day));
    } catch (e) { log(`yallakora ${e.message}`); }
  }
  return all;
}

// ── كووورة (مصدر ثانٍ): قائمة مباريات اليوم داخل __NEXT_DATA__ ─────────────
//  كل مباراة: startDate (UTC) · teamA/teamB.name (عربي) · tvChannels (قد تكون فارغة)
const KOOORA = 'https://www.kooora.com/%D9%83%D8%B1%D8%A9-%D9%82%D8%AF%D9%85/%D9%85%D8%A8%D8%A7%D8%B1%D9%8A%D8%A7%D8%AA-%D8%A7%D9%84%D9%8A%D9%88%D9%85';
const chName = (c) => typeof c === 'string' ? c : (c?.name || c?.title || c?.label || c?.channel?.name || '');
export function parseKooora(html) {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return [];
  let d; try { d = JSON.parse(m[1]); } catch { return []; }
  const out = [];
  const walk = (o) => {
    if (Array.isArray(o)) { for (const v of o) walk(v); return; }
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o.tvChannels) && o.teamA?.name && o.teamB?.name && o.startDate) {
      const ch = o.tvChannels.map(chName).map((x) => String(x).trim()).filter(Boolean);
      if (ch.length) out.push({ lg: o.competition?.name || '', lgId: lgOf(o.competition?.name || ''),
        a: o.teamA.name, b: o.teamB.name, ts: Math.floor(Date.parse(o.startDate) / 1000), ch: ch.join(' / '), all: ch, src: 'kooora' });
      return;
    }
    for (const v of Object.values(o)) walk(v);
  };
  walk(d);
  return out;
}
async function fetchKooora(log) {
  try {
    const r = await fetch(KOOORA, { headers: { 'user-agent': UA, 'accept-language': 'ar' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) { log(`kooora ${r.status}`); return []; }
    return parseKooora(await r.text());
  } catch (e) { log(`kooora ${e.message}`); return []; }
}

// ── اسم القناة ⇐ قنوات سيرفرنا ─────────────────────────────────────
const Q_ORDER = (n) => /\bhd\b|ᴴᴰ|fhd/i.test(n) ? 0 : /hevc|hdr/i.test(n) ? 1 : /4k|uhd/i.test(n) ? 2 : /\bsd\b/i.test(n) ? 4 : 3;
const NUM = (s) => (String(s).match(/(\d+)/) || [])[1] || '';

/** قواعد: نص القناة في يلا كورة ⇐ تعبير أسماء قنواتنا */
function rulesFor(chText) {
  const t = chText.toLowerCase().replace(/\s+/g, ' ').trim();
  const n = NUM(t);
  const R = [];
  if (/bein|بي ان|بي إن/.test(t)) {
    if (/premium|بريميوم/.test(t)) R.push(new RegExp(`^bein sports premium ${n || '1'}\\b`, 'i'));
    else if (/max|ماكس/.test(t)) R.push(new RegExp(`^bein sports max ${n || '1'}\\b`, 'i'));
    else if (/xtra|اكسترا/.test(t)) R.push(new RegExp(`^bein sports xtra ${n || '1'}\\b`, 'i'));
    else if (n) R.push(new RegExp(`^bein sports ${n} \\(`, 'i'), new RegExp(`^bein sports ${n}(?!\\d)`, 'i'));
    else R.push(/^bein sports \d+ \(/i);
  } else if (/ثمانية|thmanyah|thamanya|thmanayh/.test(t)) {
    R.push(new RegExp(`(thamanya|thmanayh|thmanyah)\\D*${n || '1'}(?!\\d)`, 'i'));
  } else if (/ssc/.test(t)) {
    R.push(new RegExp(`\\bssc ?${n || '1'}(?!\\d)`, 'i'));
  } else if (/mbc action|ام بي سي اكشن/.test(t)) {
    R.push(/^mbc action (ᴴᴰ|4k|hd)/i, /^mbc action$/i);
  } else if (/shahid|شاهد/.test(t)) {
    R.push(n ? new RegExp(`^shahid sports ${n}(?!\\d)`, 'i') : /^shahid sports \d/i);
  } else if (/on sport|أون سبورت|اون سبورت/.test(t)) {
    const v = /max|ماكس/.test(t) ? 'max' : /plus|بلس/.test(t) ? 'plus' : '';
    R.push(v ? new RegExp(`\\bon sports? ${v}`, 'i') : /\bon sports?(?!s)(?! (max|plus))/i);
  } else if (/ad sport|abu dhabi|أبوظبي|ابوظبي/.test(t)) {
    R.push(new RegExp(`ad sports? ${n || '1'}(?!\\d)`, 'i'));
  } else if (/alkass|al kass|الكاس|الكأس/.test(t)) {
    R.push(new RegExp(`al ?kass ${n || '1'}(?!\\d)`, 'i'));
  } else if (/starz/.test(t)) {
    R.push(n ? new RegExp(`starzplay sports ${n}(?!\\d)`, 'i') : /starzplay sports \d/i);
  } else if (/dubai|دبي/.test(t)) {
    R.push(new RegExp(`dubai sports? ${n || '1'}(?!\\d)`, 'i'));
  } else if (/العراقية|iraqia/.test(t)) {
    R.push(/iraqia sport/i);
  }
  return R;
}

export function serverChannels(chText, live) {
  const R = rulesFor(chText);
  if (!R.length) return [];
  const hits = [];
  for (const c of live) {
    const name = String(c.name || '');
    const pre = (name.match(/^\W*([A-Za-z]{2,5})\s*[:|]/) || [])[1];
    if (pre && !/^(ar|sport|sports)$/i.test(pre)) continue;                                       // نسخ دول أخرى (GR: FR: TR: …)
    if (/^\W*(tr|fr|id|en|uk|us|es|de|it|gr)\s/i.test(name) || /\bID$/i.test(name)) continue;
    if (R.some((re) => re.test(name.replace(/^(ar|sport)\s*[:|]\s*/i, '')))) hits.push(c);
  }
  hits.sort((a, b) => Q_ORDER(a.name) - Q_ORDER(b.name) || String(a.name).localeCompare(String(b.name)));
  return hits.slice(0, 6);
}

// ── الواجهة ─────────────────────────────────────────────────────────
/**
 * @param matches  مبارياتنا [{id, lg, ts, h:{n, ar}, a:{n, ar}}]
 * @returns Map<id, {bc, sid, ch}>
 */
export async function broadcasts(matches, { live, now, state, log = console.log }) {
  state.yk ??= {};
  const res = new Map();
  if (!live?.length) { log('[bc] لا توجد قائمة قنوات السيرفر'); return res; }
  // كل 20 دقيقة فقط (يلا كورة لا يتغير بسرعة) — وإلا من الذاكرة
  let yk = state.yk.list;
  if (!yk || state.yk.v !== 2 || now - (state.yk.at || 0) > 20 * 60e3) {
    yk = await fetchYK([now - 864e5, now, now + 864e5, now + 2 * 864e5], log);   // أمس (بتوقيت القاهرة) واليوم والغد وبعده
    if (yk.length) state.yk = { v: 2, at: now, list: yk };
    else yk = state.yk.list || [];
  }
  log(`[bc] يلا كورة: ${yk.length} مباراة، ${yk.filter((x) => x.ch).length} بقناة`);
  // كووورة: يكمّل ما ليس في يلا كورة، ويعطي رقم القناة حين يكتب يلا كورة الشبكة فقط («Shahid»)
  let ko = state.ko?.list;
  if (!ko || now - (state.ko.at || 0) > 20 * 60e3) { ko = await fetchKooora(log); state.ko = { at: now, list: ko }; }
  log(`[bc] كووورة: ${ko.length} مباراة بقناة`);
  const bestOf = (list, m) => {
    const cand = list.filter((x) => x.ch && Math.abs(x.ts - m.ts) <= 20 * 60);
    let best = null, bestS = 0;
    for (const x of cand) {
      const sh = Math.max(sim(x.a, m.h.ar), sim(x.a, m.h.n)), sa = Math.max(sim(x.b, m.a.ar), sim(x.b, m.a.n));
      const sw = Math.max(sim(x.a, m.a.ar), sim(x.b, m.h.ar));              // مقلوبة أحياناً
      let s = Math.max(sh + sa, sw * 1.6);
      if (x.lgId && x.lgId === m.lg) s += .6;
      if (s > bestS) { bestS = s; best = x; }
    }
    // تأكيد: فريق واحد على الأقل مطابق بوضوح، أو البطولة نفسها ومرشّح وحيد في ذلك الوقت
    const sameLg = best && best.lgId === m.lg && cand.filter((x) => x.lgId === m.lg).length === 1;
    return (!best || (bestS < 1.2 && !sameLg)) ? null : best;
  };
  const numbered = (t) => /\d/.test(t || '');
  for (const m of matches) {
    const y = bestOf(yk, m), k = bestOf(ko, m);
    let bc = y?.ch || '';
    // رقم القناة من كووورة إن كتب يلا كورة الشبكة بلا رقم
    if (k) {
      const kNum = (k.all || [k.ch]).find(numbered);
      if (!bc) bc = kNum || k.ch;
      else if (!numbered(bc) && kNum && rulesFor(kNum).length) {
        const same = serverChannels(kNum, live).some((c) => serverChannels(bc, live).some((d) => d.stream_id === c.stream_id));
        if (same || /shahid|شاهد/i.test(bc)) bc = kNum;
      }
    }
    if (!bc) continue;
    const ch = serverChannels(bc, live);
    res.set(m.id, { bc, sid: ch.map((c) => Number(c.stream_id)), ch: ch.map((c) => String(c.name)) });
  }
  log(`[bc] قناة ناقلة مؤكدة لـ ${res.size} مباراة (منها ${[...res.values()].filter((v) => v.sid.length).length} موجودة في سيرفرنا)`);
  return res;
}

export function loadLive(DATA) {
  try { return JSON.parse(fs.readFileSync(`${DATA}/catalog/live.json`, 'utf8')); } catch { return null; }
}
