// ════════════════════════════════════════════════════════════════════
//  TOTV+ ترتيب الأقسام — v1
//
//  المشكلة: أقسام المزوّد (154 مباشر · 84 أفلام · 61 مسلسلات) بترتيب عشوائي وأسماء مخلوطة
//  («2024 MULTI SUBTITLE MOVIES - تعدد الترجمة»، «RAMADAN |2026| خليجي»، «BEIN LOCAL» …).
//
//  الحل: كل قسم يدخل «مجموعة» (رياضة، أفلام عربية، رمضان …) باسم عربي نظيف وترتيب ثابت:
//   • catalog/cats_sorted.json — جديد للتطبيق (المجموعات + الاسم النظيف + العدد).
//   • ترتيب أقسام بوابة الآيفون (xt/cats_*.json) بنفس الترتيب وبالأسماء النظيفة.
//   • cats.json القديم لا يُمس ⇐ النسخ القديمة من التطبيق كما هي.
//   • category_id الأصلي كما هو دائماً. قسم جديد لا تعرفه القواعد ⇐ مجموعة «أخرى» (لا يضيع).
// ════════════════════════════════════════════════════════════════════

/** قناتنا (نفس رقم القسم الذي يضعه العقل المدبر أول قائمة الآيفون) */
export const TOTV_LIVE = { id: 'totv_live', name: 'TOTV Live', en: 'TOTV Live', stream_id: 990000001, special: 'totv_live' };

// ── المجموعات: [id, اسم, قواعد بالترتيب] — القاعدة تُطابق اسم القسم الإنجليزي (أحرف كبيرة) ──
const LIVE = [
  ['totv', 'TOTV', []],
  ['sports', 'رياضة', [/^BEIN (HD|4K|LOCAL|SD)\b/, /^BEIN XTRA/, /^ARABIC SPORTS/, /^ALKASS/, /^THMANAYH/, /^SHAHID SPORTS/, /^STARZ/, /^ALWAN/,
    /^STC\b/, /^AL FAJER/, /^SOLO SPORT/, /^YANGO/, /^LIGUE/, /^FORMULA/, /^NBA/, /^UFC/, /^4K SPORTS/, /^WORLD SPORTS/, /^KURDI SPORTS/,
    /^UK TNT/, /^UK SPORTS/, /^MAGENTA SPORTS/, /^CRIC/, /^NEWZEALAND/]],
  ['movies', 'أفلام ومسلسلات', [/^BEIN MOVIES/, /^OSN 4K/, /^O ?S ?N\b/, /^M ?B ?C\b/, /^MBC VIP/, /^SHAHID VIP/, /^SHAHID ORIG/, /^ROTANA/, /^ART VIP/,
    /^TOD/, /^NETFLIX/, /^H ?B ?O\b/, /^HULU/, /^AMAZON/, /^WATCHIT/, /^SIGNAL/, /^MAJESTIC/, /^RAEED/]],
  ['series247', 'مسلسلات على مدار الساعة', [/^IRAQI SERIES/, /^GULF SERIES/, /^EGYPT SERIES/, /^SHAMI SERIES/, /^LEBANON SERIES/, /^TASH MA TASH/]],
  ['general', 'منوعات وأطفال', [/^KIDS/, /^NEWS/, /^AL JAZEERA/, /^DOCUMENTARY/, /^KITCHEN/, /^ARABIC MUSIC/, /^ENGLISH MUSIC/, /^VIVO/, /^RELAX/]],
  ['religion', 'دينية', [/^QURAN/, /^ISLAM/, /^ALMAJD/, /^HUSSAINIYA/, /^CHRISTIAN/]],
  ['arab', 'القنوات العربية', [/^IRAQ\b/, /^KURDI\b(?! SPORTS)/, /^KURDI LOCAL/, /^SAUDI/, /^KUWAIT/, /^U ?A ?E\b/, /^QATAR/, /^BAHRAIN/, /^OMAN/, /^YEMEN/,
    /^EGYPT\b(?! SERIES)/, /^SYRIA/, /^LEBANON\b(?! SERIES)/, /^JORDAN/, /^ROYA/, /^PALESTINE/, /^SUDAN/, /^LIBYA/, /^TUNIS/, /^ALGERIA/, /^MARROCO|^MOROCCO/,
    /^FORJA/, /^MAURITANIA/, /^ZINA/, /^ONC\b/]],
  ['timeshift', 'تأخير البث', [/^TIME SHIFT/]],
  ['asia', 'آسيا', [/^IRAN/, /^INDIA 4K/, /^CINE MANIA INDIA/, /^INDIA MOVIES/, /^INDIA NEWS/, /^INDIA MUSIC/, /^TAMIL/, /^MALAYALAM/, /^TELUGU/, /^MARATHI/,
    /^PANJABI/, /^PAKISTAN/, /^BANGLADESH/, /^NEPAL/, /^SRI LANKA/, /^AFGHANISTAN/, /^CHINA/, /^PHILIPPINES/, /^INDONESIA/, /^THAILAND/, /^MALAYSIA/]],
  ['world', 'أوروبا وأمريكا', [/^TURKEY/, /^ENGLAND/, /^UK /, /^U ?S ?A\b/, /^CINE MANIA USA/, /^CANADA/, /^BRAZIL/, /^FRANCE \+ CANAL/, /^FRANCE\b/,
    /^GERMANY/, /^ITALY/, /^SPAIN/, /^PORTUGAL/, /^NETHERLANDS/, /^SWEDEN/, /^NORWAY/, /^DENMARK/, /^FINLAND/, /^POLAND/, /^ROMANIA/, /^BULGARIA/,
    /^GREECE/, /^ALBANIA/, /^EX YU/, /^RUSSIA/, /^ISRAEL/]],
  ['africa', 'أفريقيا', [/^AFRICA/, /^AZAM/, /^ETHIOPIA/]],
];
const MOVIE = [
  ['new', 'الأحدث', [/^ENGLISH MOVIES (?!OLD)/, /^NETFLIX/, /^ULTRA 4K/]],
  ['genres', 'حسب النوع', [/^ACTION/, /^COMEDY/, /^DRAMA/, /^HORROR/, /^THRILLER/, /^CRIME/, /^FANTASY/, /^FAMILY/, /^KIDS/, /^DOC/, /^MOVIE SERIES/, /^ENGLISH OLD/]],
  ['arabic', 'أفلام عربية', [/^ARABIC/, /^EGYPT/, /^GULF/, /^ZAMAN/, /^THR?EATER|^THEATER/, /^MOROCCO/, /^TUNIS/, /^ALGERIA/]],
  ['stars', 'نجوم', [/^ADEL EMAM/, /^AHMED HELMY/, /^AHMED EL SAKKA/, /^BRAD PITT/, /^VAN DAMME/]],
  ['multi', 'تعدد الترجمة', [/^\d{4} MULTI SUB/, /^MULTI SUB/]],
  ['india', 'أفلام هندية', [/^INDIA MOVIES/, /^INDIAN MOVIES/, /^INDIA CLASSIC/, /^TAMIL/, /^TELUGU/, /^MALAYALAM/, /^KANNADA/, /^PANJABI/, /^GUJRATI/, /^MARATHI/]],
  ['asia', 'آسيوي وعالمي', [/^ASIAN/, /^KOREA/, /^TURKISH/, /^IRAN MOVIES DUB/, /^IRAN/, /^PAKISTANI MOVIES/, /^PAKISTANI TELE/, /^BANGLA/, /^PHILIPPINES/, /^THAILAND/]],
  ['sports', 'رياضة ومصارعة', [/^WORLD CUP/, /^UFC/]],
  ['france', 'أفلام فرنسية', [/^FRANCE MOVIES/, /^FRANCE NOUVEAUX/, /^FRANCE ACTION/, /^FRANCE COMEDY/, /^FRANCE DRAMA/, /^FRANCE THRILLER/, /^FRANCE HORROR/,
    /^FRANCE ROMANCE/, /^FRANCE FAMILY/, /^FRANCE DISNEY/, /^FRANCE ANIME/, /^FRANCE FANTASY/, /^FRANCE FICTION/, /^FRANCE DOC/]],
];
const SERIES = [
  ['now', 'يُعرض الآن', [/^مسلسلات عربية تعرض/, /^تركية مترجمة تعرض/, /^تركية مدبلجة تعرض/, /^مسلسلات أجنبية تعرض/, /^مسلسلات أسيوية تعرض/, /^مسلسلات انمي تعرض/, /تعرض الآن/]],
  ['ramadan', 'رمضان', [/^RAMA?DH?AN/]],
  ['arabic', 'مسلسلات عربية', [/^IRAQ/, /^GULF/, /^EGYPT/, /^SHAMI/, /^ARABIC/, /^SHAHID/, /^SHASHA/, /^BADAWI/, /^HISTORICAL/, /^HEKAYAT/, /^ZAMAN/]],
  ['turkish', 'مسلسلات تركية', [/^TURKISH SUB/, /^TURKISH DUB/]],
  ['foreign', 'أجنبي ومنصات', [/^ENGLISH/, /^NETFLIX/, /^HBO/, /^APPLE/]],
  ['asia', 'آسيوي وهندي', [/^ASIAN/, /^THAILAND/, /^INDIA SUB/, /^INDIA DUB/, /^HINDI/, /^PAKISTANI/, /^IRAN/]],
  ['kids', 'أطفال وأنمي', [/^KIDS/, /^ANIME/]],
  ['shows', 'برامج ووثائقيات', [/^TV SHOWS/, /^DOC/, /^SPORT SHOWS/, /^WWE/, /^COURSES/, /^QURAN/]],
];
const HIDE = /^INTRO$/;   // أقسام لا تُعرض (تبقى في الملف بعلامة hide)

// أسماء بديلة حيث الاسم العربي من المزوّد مكرر أو غير واضح (المفتاح: بداية الاسم الإنجليزي)
const RENAME = [
  [/^BEIN LOCAL/, 'بي ان سبورت HEVC'], [/^BEIN 4K/, 'بي ان سبورت 4K'], [/^BEIN HD/, 'بي ان سبورت HD'], [/^BEIN SD/, 'بي ان سبورت SD'],
  [/^BEIN XTRA/, 'بي ان إكسترا'], [/^BEIN MOVIES 4K/, 'بي ان أفلام 4K'], [/^BEIN MOVIES HD/, 'بي ان أفلام HD'],
  [/^OSN 4K/, 'او اس ان 4K'], [/^MBC VIP/, 'ام بي سي VIP'], [/^KURDI LOCAL/, 'كردي محلي'], [/^SHAHID SPORTS/, 'شاهد الرياضية · الدوري الألماني'],
  [/^STARZ PLAY/, 'ستارز بلاي · الدوري الإيطالي'], [/^ENGLAND 4K/, 'بريطانيا 4K'], [/^4K SPORTS/, 'رياضة 4K'], [/^TASH MA TASH/, 'طاش ما طاش'],
  [/^INDIA 4K/, 'الهند 4K'], [/^CINE MANIA INDIA/, 'سينما هندية'], [/^INDIA MOVIES - /, 'الهند · أفلام'], [/^INDIA NEWS/, 'الهند · أخبار'],
  [/^INDIA MUSIC/, 'الهند · موسيقى'], [/^TAMIL - /, 'الهند · تاميل'], [/^MALAYALAM - /, 'الهند · مالايالام'], [/^TELUGU \+ KANNADA/, 'الهند · تيلجو وكانادا'],
  [/^MARATHI \+ GUJRATI/, 'الهند · مهاراتي وغوجاراتي'], [/^PANJABI - /, 'الهند · بنجابي'], [/^CINE MANIA USA/, 'سينما أمريكية'],
  [/^ENGLISH OLD MOVIES/, 'أفلام إنجليزية قديمة'], [/^INDIAN MOVIES/, 'هندي منوّع'], [/^MULTI SUBTITLE MOVIES/, 'تعدد الترجمة منوّع'],
  [/^IRAN MOVIES DUB/, 'إيراني مدبلج'], [/^PAKISTANI TELEFILMS/, 'أفلام تلفزيونية باكستانية'], [/^WORLD CUP 2026/, 'كأس العالم 2026'],
  [/^HINDI ALT BALAJI/, 'هندي · ALT Balaji'], [/^CRIC LIFE/, 'كريكت لايف'], [/^CRICKET VIP/, 'كريكيت VIP'], [/^NBA SPORTS/, 'NBA · كرة السلة'],
  [/^UFC EVENTS/, 'UFC · مصارعة'], [/^SHASHA SERIES/, 'شاشا'], [/^HBO MAX SERIES/, 'HBO ماكس'], [/^APPLE TV SERIES/, 'آبل TV+'],
  [/^SHAHID VIP SERIES/, 'شاهد VIP'], [/^ANIME SERIES/, 'أنمي'], [/^FRANCE MOVIES/, 'فرنسي · منوّع'], [/^FRANCE NOUVEAUX/, 'فرنسي · جديد'],
  [/^FRANCE FANTASY/, 'فرنسي · فانتازيا'], [/^FRANCE FICTION/, 'فرنسي · خيال علمي'], [/^FRANCE DOC/, 'فرنسي · وثائقي'],
  [/^EGYPTION SERIES/, 'مصري'], [/^ASIAN SERIES/, 'آسيوي'], [/^ULTRA 4K MOVIES/, 'أفلام 4K'], [/^FRANCE \+ CANAL/, 'فرنسا · كانال بلس'],
];

const AR = /[؀-ۿ]/;
/** السنة الأحدث في الاسم (للترتيب): 2026 · 24/25 ⇐ 2025 · 2019 -2021 ⇐ 2021 · 90s ⇐ 1999 */
export function yearOf(en) {
  const s = String(en);
  let y = 0;
  for (const m of s.matchAll(/\b((?:19|20)\d{2})\b/g)) y = Math.max(y, Number(m[1]));
  const sl = s.match(/\b(\d{2})\/(\d{2})\b/);
  if (sl && !/24\/7/.test(s)) y = Math.max(y, 2000 + Number(sl[2]));
  if (/\b90S\b/i.test(s)) y = Math.max(y, 1999);
  return y;
}
/** وسم السنة كما يُكتب في الاسم العربي */
function yearTag(en) {
  const s = String(en);
  let m = s.match(/\b((?:19|20)\d{2})\s*-\s*((?:19|20)\d{2})\b/);
  if (m) return `${m[1]}–${m[2]}`;
  m = s.match(/\b(\d{2})\/(\d{2})\b/);
  if (m && !/24\/7/.test(s)) return `20${m[1]}/${m[2]}`;
  if (/\b90S\b/i.test(s)) return 'التسعينات';
  m = s.match(/\b((?:19|20)\d{2})\b/);
  return m ? m[1] : '';
}

/** يفصل الاسم: { en, ar } ثم يصنع اسماً عربياً نظيفاً */
export function cleanName(raw) {
  let s = String(raw || '').replace(/▶/g, '').replace(/ک/g, 'ك').replace(/ی/g, 'ي').replace(/\s+/g, ' ').trim();
  const up = s.toUpperCase();
  // رمضان: «RAMADAN |2026| خليجي» · «RAMADAN 2025 - مصري» · «RAMADHAN 2024 - رمضان»
  const rm = s.match(/^RAMA?DH?AN\s*\|?\s*((?:19|20)\d{2})\s*\|?\s*-?\s*(.*)$/i);
  if (rm) {
    const what = rm[2].trim();
    return { en: s, ar: what && what !== 'رمضان' ? `رمضان ${rm[1]} · ${what}` : `رمضان ${rm[1]}` };
  }
  let en = s, ar = '';
  const cut = s.search(/\s[-|]\s*(?=[^-|]*[؀-ۿ])/);
  if (cut > 0) { en = s.slice(0, cut).trim(); ar = s.slice(cut).replace(/^\s*[-|]\s*/, '').trim(); }
  else if (AR.test(s) && !/[A-Z]{3}/.test(s)) { ar = s; en = ''; }
  for (const [re, nm] of RENAME) if (re.test(up)) { ar = nm; break; }
  if (!ar) ar = en || s;
  if (/^FRANCE (?!\+)/.test(up) && !ar.startsWith('فرنسي') && !/^FRANCE -/.test(up)) ar = `فرنسي · ${ar}`;
  ar = ar.replace(/تعرض الآن$/, 'تُعرض الآن').replace(/^مسلسلات انمي/, 'أنمي').replace(/أسيوية/, 'آسيوية');
  const tag = yearTag(en || s);
  if (tag && !/\d/.test(ar)) ar = `${ar} ${tag}`;
  return { en: en || s, ar: ar.replace(/\s+/g, ' ').trim() };
}

function organize(cats, counts, groups, { pin } = {}) {
  const out = groups.map(([id, name, rules]) => ({ id, name, rules, cats: [] }));
  const other = { id: 'other', name: 'أخرى', rules: [], cats: [] };
  for (const c of cats) {
    const id = String(c.category_id);
    const raw = String(c.category_name || '');
    const { en, ar } = cleanName(raw);
    const up = raw.toUpperCase().replace(/▶/g, '').trim();
    let g = other, ri = 999;
    for (const grp of out) {
      const i = grp.rules.findIndex((re) => re.test(up));
      if (i >= 0) { g = grp; ri = i; break; }
    }
    g.cats.push({ id, name: ar, en, n: counts?.[id] ?? undefined, hide: HIDE.test(up) || undefined, _r: ri, _y: yearOf(up) });
  }
  if (pin) out.find((g) => g.id === 'totv')?.cats.push({ ...pin, n: 1, _r: -1, _y: 0 });
  // داخل المجموعة: ترتيب القاعدة ⇐ الأحدث سنة ⇐ الأكبر عدداً
  const sorted = [...out, other].filter((g) => g.cats.length).map((g) => ({
    id: g.id, name: g.name,
    cats: g.cats.sort((a, b) => (a._r - b._r) || (b._y - a._y) || ((b.n ?? 0) - (a.n ?? 0))).map(({ _r, _y, ...c }) => c),
  }));
  // أسماء متكررة بعد التنظيف ⇐ نميّزها بالاسم الإنجليزي
  const seen = new Map();
  for (const g of sorted) for (const c of g.cats) seen.set(c.name, (seen.get(c.name) ?? 0) + 1);
  for (const g of sorted) for (const c of g.cats) if (seen.get(c.name) > 1 && c.en && !c.special) c.name = `${c.name} · ${c.en}`;
  return sorted;
}

/**
 * @param {{live:any[],movie:any[],series:any[]}} cats
 * @param {{live?:Object,movie?:Object,series?:Object}} counts  category_id ⇐ عدد العناصر
 */
export function buildSections(cats, counts = {}) {
  const live = organize(cats.live ?? [], counts.live, LIVE, { pin: TOTV_LIVE });
  const movie = organize(cats.movie ?? [], counts.movie, MOVIE);
  const series = organize(cats.series ?? [], counts.series, SERIES);
  const flat = (gs) => gs.flatMap((g) => g.cats.filter((c) => !c.special));
  const other = (gs) => gs.find((g) => g.id === 'other')?.cats.filter((c) => !c.hide).length ?? 0;
  return { v: 1, live, movie, series,
    stats: { live: flat(live).length, movie: flat(movie).length, series: flat(series).length,
      unsorted: { live: other(live), movie: other(movie), series: other(series) } } };
}

/** ترتيب مسطح (للبوابة): نفس الترتيب، الاسم النظيف، بلا المخفي ولا القسم الخاص */
export function flatOrder(groups) {
  return groups.flatMap((g) => g.cats.filter((c) => !c.hide && !c.special).map((c) => ({ category_id: c.id, category_name: c.name })));
}
