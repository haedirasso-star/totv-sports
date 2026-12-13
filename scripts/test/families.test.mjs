import fs from 'node:fs';
import assert from 'node:assert/strict';
import { buildFamilies, parseName } from '../families.mjs';
const fx = JSON.parse(fs.readFileSync(new URL('./bein_fixture.json', import.meta.url)));
const r = buildFamilies(fx.live, fx.cats);
const F = Object.fromEntries(r.families.map((f) => [f.id, f]));
assert.deepEqual(parseName('beIN SPORTS 1 (G) - HEVC'), { base: 'BEIN SPORTS 1', q: 'FHD', src: 'G' });
assert.deepEqual(parseName('4K | BEIN SPORTS UHD/ 4K'), { base: 'BEIN SPORTS', q: '4K', src: '' });
assert.deepEqual(parseName('FR: BEIN SPORTS FR 1 HD.'), { base: 'BEIN SPORTS FR 1', q: 'HD', src: '' });
// بين سبورت 1: 4 جودات × 3 مصادر بالترتيب G ⇐ N ⇐ F، والافتراضية HD
const b1 = F['bein-1'];
assert.equal(b1.name, 'بين سبورت 1');
assert.deepEqual(b1.qualities.map((q) => q.q), ['4K', 'FHD', 'HD', 'SD']);
assert.deepEqual(b1.qualities.find((q) => q.q === 'HD').ids, [677039, 677057, 677048]);
assert.deepEqual(b1.qualities.find((q) => q.q === '4K').srcs, ['G', 'N', 'F']);
assert.equal(b1.default, 'HD');
for (let n = 1; n <= 9; n++) assert.equal(F[`bein-${n}`].qualities.reduce((s, q) => s + q.ids.length, 0), 12);
for (let n = 1; n <= 9; n++) assert.deepEqual(F[`bein-xtra-${n}`].qualities.map((q) => q.q), ['4K']);
assert.deepEqual(F['bein-open'].qualities[0].ids, [370, 554466]);
assert.deepEqual(F['bein-news'].qualities[0].ids, [371, 554465]);
assert.deepEqual(F['bein-nba'].qualities.map((q) => [q.q, q.ids]), [['4K', [233668]], ['HD', [388]]]);
// فرنسا
assert.deepEqual(F['bein-fr-1'].qualities.map((q) => [q.q, q.ids.length]), [['4K', 2], ['FHD', 2], ['HD', 2], ['SD', 1]]);
assert.deepEqual(F['bein-max-6'].qualities.map((q) => [q.q, q.ids.length]), [['4K', 1], ['HD', 3], ['SD', 1]]);
assert.equal(r.families.filter((f) => f.group === 'bein-fr').length, 10);
// لا يُدمج: تركيا، يوغوسلافيا، أفلام بين، إندونيسيا، UHD في قسم 4K SPORTS، قنوات غير بين
for (const id of [708168, 8726, 427, 404, 203315, 593209, 19515, 1, 177537, 625092]) assert.equal(r.member[id], undefined, String(id));
// كل قنوات الأقسام العربية الخمسة دخلت عائلة
const arab = new Set(['198', '2', '3', '4', '20']);
for (const x of fx.live.filter((x) => arab.has(x.category_id))) assert.ok(r.member[x.stream_id], x.name);
assert.equal(r.families.filter((f) => f.group === 'bein').length, 21);
console.log('ok', r.stats, r.families.slice(0, 2).map((f) => f.name), r.families.at(-1).name);
