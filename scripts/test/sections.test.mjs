import fs from 'node:fs';
import assert from 'node:assert/strict';
import { buildSections, cleanName, yearOf, flatOrder } from '../sections.mjs';
const fx = JSON.parse(fs.readFileSync(new URL('./cats_fixture.json', import.meta.url)));
const cats = {}, counts = {};
for (const t of ['live', 'movie', 'series']) { cats[t] = fx[t].map(([id, n]) => ({ category_id: id, category_name: n })); counts[t] = Object.fromEntries(fx[t].map(([id, , c]) => [id, c])); }
const r = buildSections(cats, counts);
assert.deepEqual(cleanName('2024 MULTI SUBTITLE MOVIES - تعدد الترجمة').ar, 'تعدد الترجمة 2024');
assert.deepEqual(cleanName('RAMADAN |2026| خليجي').ar, 'رمضان 2026 · خليجي');
assert.deepEqual(cleanName('RAMADHAN 2024 - رمضان').ar, 'رمضان 2024');
assert.deepEqual(cleanName('INDIA MOVIES 24/25 - هندي').ar, 'هندي 2024/25');
assert.deepEqual(cleanName('IRAQI SERIES 24/7 - مسلسلات العراقي ▶').ar, 'مسلسلات العراقي');
assert.deepEqual(cleanName('QURAN - قرآن کریم').ar, 'قرآن كريم');
assert.equal(yearOf('INDIA MOVIES 2019 -2021'), 2021);
// لا شيء في «أخرى»، كل الأقسام موجودة مرة واحدة
assert.deepEqual(r.stats.unsorted, { live: 0, movie: 0, series: 0 }, JSON.stringify(r.stats));
for (const t of ['live', 'movie', 'series']) {
  const ids = r[t].flatMap((g) => g.cats.filter((c) => !c.special).map((c) => c.id));
  assert.equal(ids.length, cats[t].length, t); assert.equal(new Set(ids).size, ids.length, t);
}
// TOTV أولاً
assert.equal(r.live[0].id, 'totv'); assert.equal(r.live[0].cats[0].stream_id, 990000001);
assert.equal(r.live[1].id, 'sports'); assert.equal(r.live[1].cats[0].name, 'بي ان سبورت HD');
// رمضان: 2026 أولاً
const ram = r.series.find((g) => g.id === 'ramadan').cats.map((c) => c.name);
assert.ok(ram[0].startsWith('رمضان 2026')); assert.equal(ram.at(-1), 'رمضان 2023');
// هندي حسب السنة
const ind = r.movie.find((g) => g.id === 'india').cats.map((c) => c.name);
assert.deepEqual(ind.slice(0, 3), ['هندي 2026', 'هندي 2024/25', 'هندي 2023']);
const mult = r.movie.find((g) => g.id === 'multi').cats.map((c) => c.name);
assert.deepEqual([mult[0], mult.at(-1)], ['تعدد الترجمة 2024', 'تعدد الترجمة منوّع']);
// أسماء نظيفة بلا تكرار داخل كل نوع
for (const t of ['live', 'movie', 'series']) { const n = r[t].flatMap((g) => g.cats.map((c) => c.name)); assert.equal(new Set(n).size, n.length, t + ' ' + n.filter((x, i) => n.indexOf(x) !== i)); }
assert.ok(r.live.flatMap((g) => g.cats).find((c) => c.id === '400').hide);
assert.equal(flatOrder(r.live).length, cats.live.length - 1);
for (const t of ['live', 'movie', 'series']) console.log('\n## ' + t + '\n' + r[t].map((g) => `${g.name} (${g.cats.length}): ${g.cats.map((c) => c.name).join(' · ')}`).join('\n'));
console.log('\nok', r.stats);
