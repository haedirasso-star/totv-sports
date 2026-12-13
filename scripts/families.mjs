// ════════════════════════════════════════════════════════════════════
//  TOTV+ عائلات القنوات — v1 (بين سبورت)
//
//  المشكلة: المزوّد يعرض «بين سبورت 1» 12 مرة (3 مصادر G/N/F × 4 جودات 4K/HEVC/HD/SD)
//  موزعة على 4 أقسام ⇐ قائمة مزدحمة والمستخدم لا يعرف أيها يعمل.
//
//  الحل: ملف جديد catalog/live_families.json — كل قناة «عائلة» واحدة وتحتها الجودات،
//  ولكل جودة مصادرها بالترتيب (الأول أساسي والباقي احتياطي).
//   • أرقام stream_id الأصلية تبقى كما هي ⇐ السيرفر والعقل المدبر بلا أي تغيير.
//   • live.json والملفات القديمة لا تُمس ⇐ النسخ القديمة من التطبيق تعمل كما هي.
//   • القواعد بيانات (RULES) لا كود ⇐ إضافة قناة جديدة = سطر واحد.
// ════════════════════════════════════════════════════════════════════

/** ترتيب الجودات (الأعلى أولاً) واسمها المعروض */
export const QUALITIES = ['4K', 'FHD', 'HD', 'SD'];
const Q_ALIAS = { '4K': '4K', UHD: '4K', '2160P': '4K', FHD: 'FHD', HEVC: 'FHD', '1080P': 'FHD', HD: 'HD', '720P': 'HD', SD: 'SD', '480P': 'SD' };
/** المصدر الأول في كل جودة = الأساسي. (G) قبل (N) قبل (F) قبل (A)، والنسخ بلا مصدر أخيراً */
const SRC_ORDER = ['G', 'N', 'F', 'A', ''];
/** الجودة التي يبدأ بها المشغّل (FHD = HEVC قد لا يعمل على أجهزة قديمة ⇐ ليست افتراضية) */
const DEFAULT_Q = ['HD', 'FHD', 'SD', '4K'];

// ── قواعد العائلات ─────────────────────────────────────────────────
//  match: على الاسم بعد التنظيف (أحرف كبيرة، بلا بادئة/مصدر/جودة)، والمجموعة الأولى = رقم القناة إن وجد
//  cats:  الأقسام المسموحة (بداية اسم القسم) ⇐ لا تُخلط قنوات تركيا/فرنسا مع العربية بالخطأ
const RULES = [
  { id: 'bein-%', group: 'bein', name: 'بين سبورت %', en: 'beIN SPORTS %', match: /^BEIN SPORTS (\d{1,2})$/, cats: /^BEIN (LOCAL|4K|HD|SD)\b/ },
  { id: 'bein-xtra-%', group: 'bein', name: 'بين سبورت إكسترا %', en: 'beIN SPORTS Xtra %', match: /^BEIN SPORTS XTRA (\d{1,2})$/, cats: /^BEIN XTRA\b/ },
  { id: 'bein-open', group: 'bein', name: 'بين سبورت المفتوحة', en: 'beIN SPORTS', match: /^BEIN SPORTS$/, cats: /^BEIN (HD|SD|4K|LOCAL)\b/ },
  { id: 'bein-news', group: 'bein', name: 'بين سبورت الإخبارية', en: 'beIN SPORTS NEWS', match: /^BEIN SPORTS NEWS$/, cats: /^BEIN (HD|SD|4K|LOCAL)\b/ },
  { id: 'bein-nba', group: 'bein', name: 'بين سبورت NBA', en: 'beIN SPORTS NBA', match: /^BEIN SPORTS? NBA$/, cats: /^(BEIN (HD|SD|4K|LOCAL)|NBA SPORTS)\b/ },
  { id: 'bein-fr-%', group: 'bein-fr', name: 'beIN Sports France %', en: 'beIN SPORTS FR %', match: /^BEIN SPORTS (?:FR )?([123])$/, cats: /^FRANCE\b/ },
  { id: 'bein-max-%', group: 'bein-fr', name: 'beIN Sports MAX %', en: 'beIN SPORTS MAX %', match: /^BEIN (?:SPORTS )?MAX (\d{1,2})$/, cats: /^FRANCE\b/ },
];
const GROUPS = {
  bein: { name: 'بين سبورت', en: 'beIN SPORTS', order: 1 },
  'bein-fr': { name: 'بين سبورت فرنسا', en: 'beIN SPORTS France', order: 2 },
};

/** يفكك اسم القناة: { base, q, src } — مثل «beIN SPORTS 1 (G) - HEVC» ⇐ { base: 'BEIN SPORTS 1', q: 'FHD', src: 'G' } */
export function parseName(raw) {
  let s = String(raw || '').toUpperCase().replace(/[._]+$/g, '').replace(/\s+/g, ' ').trim();
  s = s.replace(/^(?:[A-Z]{2,3}\s*[:|]\s*|\d?K\s*\|\s*)/, '');      // FR: · AR: · 4K |
  let src = '';
  s = s.replace(/\(([A-Z])\)/g, (_, c) => { src = c; return ' '; });
  let q = '';
  // الجودة في آخر الاسم (قد تتكرر: «UHD/ 4K») ⇐ نأخذ الأعلى
  for (;;) {
    s = s.replace(/[\s\-/|]+$/g, '');
    const m = s.match(/(?:^|[\s\-/|])(4K|UHD|2160P|FHD|HEVC|1080P|HD|720P|SD|480P)\s*$/);
    if (!m) break;
    const nq = Q_ALIAS[m[1]];
    if (!q || QUALITIES.indexOf(nq) < QUALITIES.indexOf(q)) q = nq;
    s = s.slice(0, m.index);
  }
  s = s.replace(/[\s\-/|]+$/g, '').replace(/\s+/g, ' ').trim();
  return { base: s, q, src };
}

/**
 * @param {Array<{stream_id:number,name:string,category_id:string,stream_icon?:string,epg_channel_id?:string}>} live
 * @param {Array<{category_id:string,category_name:string}>} liveCats
 */
export function buildFamilies(live, liveCats) {
  const catName = new Map(liveCats.map((c) => [String(c.category_id), String(c.category_name || '').toUpperCase().trim()]));
  const fams = new Map();
  const member = {};
  const skipped = [];
  for (const x of live) {
    const cn = catName.get(String(x.category_id)) ?? '';
    const p = parseName(x.name);
    let hit = null, n = '';
    for (const r of RULES) {
      const m = p.base.match(r.match);
      if (m && r.cats.test(cn)) { hit = r; n = m[1] ?? ''; break; }
    }
    if (!hit) { if (/B\s*E\s*I\s*N/i.test(x.name) && /^BEIN /.test(cn)) skipped.push(x.name); continue; }
    const id = hit.id.replace('%', n);
    if (!fams.has(id)) {
      fams.set(id, { id, group: hit.group, name: hit.name.replace('%', n), en: hit.en.replace('%', n), n: Number(n) || 0,
        icon: '', epg: '', q: {} });
    }
    const f = fams.get(id);
    const q = p.q || 'HD';                             // بلا جودة في الاسم ⇐ نعاملها HD
    (f.q[q] ??= []).push({ id: Number(x.stream_id), src: p.src, num: Number(x.num) || 0 });
    if (!f.icon && x.stream_icon) f.icon = x.stream_icon;
    if (!f.epg && x.epg_channel_id) f.epg = x.epg_channel_id;
    member[String(x.stream_id)] = id;
  }

  const ruleIdx = (f) => RULES.findIndex((r) => r.id.replace('%', f.n || '') === f.id || (r.id.includes('%') && f.id.startsWith(r.id.split('%')[0]) && /^\d+$/.test(f.id.slice(r.id.split('%')[0].length))));
  const out = [...fams.values()].map((f) => {
    const qualities = QUALITIES.filter((q) => f.q[q]?.length).map((q) => {
      // مصادر الجودة: حسب ترتيب المصدر، ثم ترتيب المزوّد — بلا تكرار
      const seen = new Set();
      const list = f.q[q].sort((a, b) => (SRC_ORDER.indexOf(a.src) - SRC_ORDER.indexOf(b.src)) || (a.num - b.num) || (a.id - b.id))
        .filter((s) => !seen.has(s.id) && seen.add(s.id));
      return { q, ids: list.map((s) => s.id), srcs: list.map((s) => s.src || '-') };
    });
    const def = DEFAULT_Q.find((q) => qualities.some((x) => x.q === q)) ?? qualities[0]?.q;
    return { id: f.id, group: f.group, name: f.name, en: f.en, icon: f.icon || undefined, epg: f.epg || undefined,
      default: def, qualities, _r: ruleIdx(f), _n: f.n };
  }).sort((a, b) => (GROUPS[a.group].order - GROUPS[b.group].order) || (a._r - b._r) || (a._n - b._n))
    .map(({ _r, _n, ...f }) => f);

  return {
    v: 1,
    groups: Object.entries(GROUPS).map(([id, g]) => ({ id, ...g })).filter((g) => out.some((f) => f.group === g.id)),
    families: out,
    member,                                    // stream_id ⇐ رقم العائلة (المشغّل يعرف عائلة أي قناة قديمة)
    stats: { families: out.length, streams: Object.keys(member).length, skipped: skipped.length },
    skipped: skipped.slice(0, 50),
  };
}
