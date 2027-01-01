'use strict';

/*
 * Тесты расширенной случайной генерации (random-pools.js + app.js).
 * Запуск: npm test.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const APP_SOURCE = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const POOLS_SOURCE = fs.readFileSync(path.join(__dirname, '..', 'random-pools.js'), 'utf8');

function createApp() {
  const sandbox = {
    console,
    __CS_TEST__: true,
    window: { addEventListener() {}, matchMedia: null },
    localStorage: { getItem: () => null, setItem() {} }
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(POOLS_SOURCE, ctx, { filename: 'random-pools.js' });
  vm.runInContext(APP_SOURCE, ctx, { filename: 'app.js' });
  return {
    run(expression) {
      return vm.runInContext(expression, ctx);
    },
    json(expression) {
      return JSON.parse(vm.runInContext(`JSON.stringify(${expression})`, ctx));
    }
  };
}

/* Выполняет randomizeState для набора ключей и возвращает простой объект результата */
function randomize(app, keys, prev) {
  return app.json(`(() => {
    var __prev = ${prev ? 'JSON.parse(' + JSON.stringify(JSON.stringify(prev)) + ')' : 'null'};
    var __s = normalizeState(defaults);
    randomizeState(__s, ${JSON.stringify(keys)}, { prev: __prev });
    return __s;
  })()`);
}

test('random pools: у каждого значения есть русский перевод и достаточный размер', () => {
  const app = createApp();
  const res = app.json(`(() => {
    const P = RANDOM_PACK;
    const missing = [];
    const sizes = {};
    const skip = new Set(['names']);
    const check = (label, v) => { if (!ruOptions[v]) missing.push(label + ': ' + v); };
    for (const g of ['common', 'woman', 'man']) {
      for (const [k, arr] of Object.entries(P[g])) {
        if (skip.has(k)) continue;
        if (k === 'hairPairs') {
          sizes[g + '.hairPairs'] = arr.length;
          for (const p of arr) { check(g + '.hair', p[0]); check(g + '.hairStyle', p[1]); }
        } else if (k === 'outfitSets') {
          sizes[g + '.outfitSets'] = arr.length;
          for (const p of arr) for (const x of p) check(g + '.outfit', x);
        } else {
          sizes[g + '.' + k] = arr.length;
          for (const x of arr) check(g + '.' + k, x);
        }
      }
    }
    sizes['woman.names'] = P.woman.names.length;
    sizes['man.names'] = P.man.names.length;
    return { missing, sizes };
  })()`);
  assert.deepEqual(res.missing, []);
  assert.ok(res.sizes['common.ethnicity'] >= 15, 'этничность: много вариантов');
  assert.ok(res.sizes['common.face'] >= 10);
  assert.ok(res.sizes['common.expression'] >= 12);
  assert.ok(res.sizes['common.scene'] >= 18);
  assert.ok(res.sizes['common.activity'] >= 15);
  assert.ok(res.sizes['common.pose'] >= 12);
  assert.ok(res.sizes['common.job'] >= 20);
  assert.ok(res.sizes['common.bio'] >= 12);
  assert.ok(res.sizes['common.personality'] >= 12);
  assert.ok(res.sizes['woman.hairPairs'] >= 18);
  assert.ok(res.sizes['man.hairPairs'] >= 18);
  assert.ok(res.sizes['woman.outfitSets'] >= 15);
  assert.ok(res.sizes['man.outfitSets'] >= 15);
  assert.ok(res.sizes['woman.names'] >= 15);
  assert.ok(res.sizes['man.names'] >= 15);
  assert.ok(res.sizes['woman.shoes'] >= 10);
  assert.ok(res.sizes['man.shoes'] >= 10);
  assert.ok(res.sizes['woman.makeup'] >= 10);
  assert.ok(res.sizes['man.makeup'] >= 5);
  for (const key of ['eyes', 'eyeShape', 'brows', 'nose', 'lips', 'skin', 'skinDetails', 'tattoos', 'piercing', 'scene', 'activity', 'pose', 'camera', 'lighting', 'style', 'quality']) {
    assert.ok(res.sizes['common.' + key] >= 7, `common.${key}: не меньше 7 вариантов`);
  }
  for (const key of ['body', 'bust', 'waist', 'hips', 'legs', 'hosiery', 'accessories', 'nails']) {
    assert.ok(res.sizes['woman.' + key] >= 5, `woman.${key}: не меньше 5 вариантов`);
    assert.ok(res.sizes['man.' + key] >= 5, `man.${key}: не меньше 5 вариантов`);
  }
});

test('batchRandomKeys: степень разнообразия определяет набор полей', () => {
  const app = createApp();
  const subtle = app.json('batchRandomKeys("subtle")');
  const balanced = app.json('batchRandomKeys("balanced")');
  const high = app.json('batchRandomKeys("high")');
  assert.deepEqual(subtle, ['hair', 'outfit', 'scene']);
  for (const k of ['age', 'ethnicity', 'eyes', 'eyeShape', 'hair', 'makeup', 'body', 'outfit', 'shoes', 'scene', 'pose']) {
    assert.ok(balanced.includes(k), `balanced должен включать ${k}`);
  }
  for (const k of ['charType', 'name', 'height', 'weight', 'bio', 'job', 'quality']) {
    assert.ok(!balanced.includes(k), `balanced не должен включать ${k}`);
  }
  for (const k of ['charType', 'name', 'age', 'height', 'weight', 'face', 'eyes', 'makeup', 'body', 'outfit', 'accessories', 'bio', 'job', 'scene', 'pose', 'camera', 'lighting', 'style', 'quality']) {
    assert.ok(high.includes(k), `high должен включать ${k}`);
  }
  for (const k of ['artStyle', 'must', 'extra']) {
    assert.ok(!high.includes(k), `high не должен менять ${k}`);
    assert.ok(!balanced.includes(k));
    assert.ok(!subtle.includes(k));
  }
  const allKeys = app.json('ALL_KEYS');
  const skip = new Set(['artStyle', 'must', 'extra']);
  assert.equal(high.length, allKeys.filter(k => !skip.has(k)).length, 'high охватывает все поля, кроме стиля, must и extra');
});

test('randomizeState: полный набор полей меняет всё, кроме artStyle/must/extra', () => {
  const app = createApp();
  const keys = app.json('ALL_KEYS.filter(k => !RANDOM_SKIP.has(k))');
  const res = app.json(`(() => {
    var __before = normalizeState(defaults);
    var __s = normalizeState(defaults);
    var __prev = clone(__s);
    randomizeState(__s, ${JSON.stringify(keys)}, { prev: __prev });
    return {
      before: __before,
      after: __s,
      mustSame: __s.must === __before.must,
      extraSame: __s.extra === __before.extra,
      artSame: __s.artStyle === __before.artStyle,
      pack: RANDOM_PACK
    };
  })()`);
  assert.ok(res.artSame, 'стиль изображения не меняется');
  assert.ok(res.mustSame, 'список «исключить» не меняется');
  assert.ok(res.extraSame, 'доп. пожелания не меняются');
  const { before, after, pack } = res;
  for (const k of keys) {
    assert.notEqual(after[k], before[k], `поле ${k} должно измениться`);
    assert.ok(!String(after[k]).includes('undefined'), `поле ${k} не должно содержать undefined`);
  }
  assert.ok(['woman', 'man'].includes(after.charType));
  assert.match(after.age, /^\d{2} years old$/);
  assert.match(after.height, /^\d{3} cm$/);
  assert.match(after.weight, /^\d{2,3} kg$/);
  const gp = pack[after.charType];
  assert.ok(gp.names.includes(after.name), 'имя из набора выбранного пола');
  assert.ok(gp.body.includes(after.body));
  assert.ok(gp.makeup.includes(after.makeup));
  assert.ok(gp.shoes.includes(after.shoes));
  assert.ok(gp.underwear.includes(after.underwear));
  assert.ok(gp.nails.includes(after.nails));
  assert.ok(gp.accessories.includes(after.accessories));
  assert.ok(gp.hairPairs.some(p => p[0] === after.hair && p[1] === after.hairStyle), 'волосы и укладка — согласованная пара для пола');
  assert.ok(gp.outfitSets.some(p => p[0] === after.outfit && p[1] === after.top && p[2] === after.bottom), 'образ, верх и низ — согласованный комплект для пола');
  assert.ok(pack.common.eyes.includes(after.eyes));
  assert.ok(pack.common.scene.includes(after.scene));
  assert.ok(pack.common.job.includes(after.job));
  assert.ok(pack.common.personality.includes(after.personality));
  assert.ok(pack.common.camera.includes(after.camera));
  assert.ok(pack.common.style.includes(after.style));
});

test('randomizeState: частичный набор полей меняет только их (модуль «Лицо»)', () => {
  const app = createApp();
  const keys = app.json('[...new Set(modules["Лицо"].flatMap(g => groups[g]))].filter(k => !RANDOM_SKIP.has(k))');
  assert.deepEqual(keys.slice().sort(), ['brows', 'expression', 'eyeShape', 'eyes', 'face', 'lips', 'nose'].sort());
  const res = app.json(`(() => {
    var __s = normalizeState(defaults);
    var __prev = clone(__s);
    randomizeState(__s, ${JSON.stringify(keys)}, { prev: __prev });
    return { before: __prev, after: __s };
  })()`);
  const changed = Object.keys(res.after).filter(k => res.after[k] !== res.before[k]);
  assert.deepEqual(changed.slice().sort(), keys.slice().sort());
});

test('randomizeState: высокая вариативность и отсутствие повторов подряд за 150 итераций', () => {
  const app = createApp();
  const keys = app.json('ALL_KEYS.filter(k => !RANDOM_SKIP.has(k))');
  const stats = app.json(`(() => {
    const keys = ${JSON.stringify(keys)};
    const seen = {};
    for (const k of keys) seen[k] = new Set();
    const genders = { woman: 0, man: 0 };
    const consecutiveSame = [];
    let prev = null;
    for (let i = 0; i < 150; i++) {
      const cur = normalizeState(defaults);
      randomizeState(cur, keys, { prev });
      for (const k of keys) {
        seen[k].add(String(cur[k]));
        if (prev && prev[k] === cur[k]) consecutiveSame.push(i + ':' + k);
      }
      genders[cur.charType]++;
      prev = cur;
    }
    const counts = {};
    for (const k of keys) counts[k] = seen[k].size;
    return { counts, genders, consecutiveSame, keyCount: keys.length };
  })()`);
  assert.deepEqual(stats.consecutiveSame, [], 'соседние варианты не повторяют значения');
  assert.ok(stats.genders.woman > 30 && stats.genders.man > 30, 'оба пола встречаются достаточно часто');
  const c = stats.counts;
  assert.ok(c.age >= 20, `возраст: ${c.age} уникальных значений`);
  assert.ok(c.height >= 20, `рост: ${c.height}`);
  assert.ok(c.weight >= 25, `вес: ${c.weight}`);
  assert.ok(c.name >= 20, `имена: ${c.name}`);
  assert.ok(c.ethnicity >= 12, `этничность: ${c.ethnicity}`);
  assert.ok(c.eyes >= 9, `глаза: ${c.eyes}`);
  assert.ok(c.eyeShape >= 9, `форма глаз: ${c.eyeShape}`);
  assert.ok(c.face >= 9, `лицо: ${c.face}`);
  assert.ok(c.hair >= 20, `волосы: ${c.hair}`);
  assert.ok(c.hairStyle >= 15, `укладка: ${c.hairStyle}`);
  assert.ok(c.outfit >= 20, `одежда: ${c.outfit}`);
  assert.ok(c.scene >= 18, `сцены: ${c.scene}`);
  assert.ok(c.pose >= 13, `позы: ${c.pose}`);
  assert.ok(c.job >= 20, `профессии: ${c.job}`);
  assert.ok(c.bio >= 12, `биографии: ${c.bio}`);
  assert.ok(c.personality >= 12, `характер: ${c.personality}`);
  assert.ok(c.camera >= 9, `камера: ${c.camera}`);
  assert.ok(c.lighting >= 11, `свет: ${c.lighting}`);
  assert.ok(c.style >= 10, `стиль: ${c.style}`);
  assert.ok(c.quality >= 6, `качество: ${c.quality}`);
  assert.ok(c.shoes >= 12, `обувь: ${c.shoes}`);
  assert.ok(c.makeup >= 10, `макияж: ${c.makeup}`);
  assert.ok(c.body >= 15, `телосложение: ${c.body}`);
  assert.equal(c.charType, 2, 'оба пола');
});

test('randomizeState: рост, вес и возраст в правдоподобных пределах для пола', () => {
  const app = createApp();
  const res = app.json(`(() => {
    const keys = ['charType', 'age', 'height', 'weight', 'name'];
    const rows = [];
    let prev = null;
    for (let i = 0; i < 200; i++) {
      const s = normalizeState(defaults);
      randomizeState(s, keys, { prev });
      prev = s;
      rows.push({ g: s.charType, age: parseInt(s.age, 10), h: parseInt(s.height, 10), w: parseInt(s.weight, 10), name: s.name });
    }
    return rows;
  })()`);
  for (const r of res) {
    if (r.g === 'man') {
      assert.ok(r.age >= 18 && r.age <= 64, 'возраст мужчины');
      assert.ok(r.h >= 165 && r.h <= 197, 'рост мужчины');
      assert.ok(r.w >= 55 && r.w <= 140, 'вес мужчины');
    } else {
      assert.ok(r.age >= 18 && r.age <= 60, 'возраст женщины');
      assert.ok(r.h >= 150 && r.h <= 181, 'рост женщины');
      assert.ok(r.w >= 43 && r.w <= 115, 'вес женщины');
    }
  }
  const uniqueAges = new Set(res.map(r => r.age)).size;
  assert.ok(uniqueAges >= 25, `уникальных возрастов: ${uniqueAges}`);
});

test('randomizeState: гендерные наборы согласованы для мужчины', () => {
  const app = createApp();
  const res = app.json(`(() => {
    const keys = ALL_KEYS.filter(k => !RANDOM_SKIP.has(k));
    for (let i = 0; i < 50; i++) {
      const s = normalizeState(defaults);
      randomizeState(s, keys);
      if (s.charType === 'man') {
        const gp = RANDOM_PACK.man;
        const ok = gp.names.includes(s.name)
          && gp.body.includes(s.body) && gp.makeup.includes(s.makeup) && gp.shoes.includes(s.shoes)
          && gp.hairPairs.some(p => p[0] === s.hair && p[1] === s.hairStyle)
          && gp.outfitSets.some(p => p[0] === s.outfit && p[1] === s.top && p[2] === s.bottom)
          && gp.hosiery.includes(s.hosiery) && gp.accessories.includes(s.accessories) && gp.nails.includes(s.nails);
        return { ok, s };
      }
    }
    return { ok: false, s: null };
  })()`);
  assert.ok(res.ok, 'мужской вариант использует только мужские наборы');
  assert.ok(!/Feminine figure|Elegant satin dress|Summer dress|maxi dress|sweater dress|slip dress|pencil skirt|high-heeled|Ballet flats|manicure and pedicure/i.test(`${res.s.body} ${res.s.outfit} ${res.s.shoes} ${res.s.makeup}`), 'в мужском промпте нет женских значений');
});

test('randomizeState: возраст, рост и вес получают русские переводы', () => {
  const app = createApp();
  const res = app.json(`(() => {
    const vals = { ages: new Set(), heights: new Set(), weights: new Set() };
    for (let i = 0; i < 120; i++) {
      const s = normalizeState(defaults);
      randomizeState(s, ['charType', 'age', 'height', 'weight']);
      vals.ages.add(s.age); vals.heights.add(s.height); vals.weights.add(s.weight);
      if (!ruOptions[s.age] || !ruOptions[s.height] || !ruOptions[s.weight]) return { missing: [s.age, s.height, s.weight] };
    }
    return {
      missing: null,
      ages: [...vals.ages], heights: [...vals.heights], weights: [...vals.weights],
      check: {
        '18 years old': ruAgeYears(18), '21 years old': ruAgeYears(21), '22 years old': ruAgeYears(22),
        '24 years old': ruAgeYears(24), '25 years old': ruAgeYears(25), '31 years old': ruAgeYears(31),
        '42 years old': ruAgeYears(42), '51 years old': ruAgeYears(51), '60 years old': ruAgeYears(60),
        '11 years old': ruAgeYears(11), '12 years old': ruAgeYears(12), '13 years old': ruAgeYears(13),
        '14 years old': ruAgeYears(14), '64 years old': ruAgeYears(64)
      }
    };
  })()`);
  assert.equal(res.missing, null);
  assert.equal(res.check['18 years old'], '18 лет');
  assert.equal(res.check['21 years old'], '21 год');
  assert.equal(res.check['22 years old'], '22 года');
  assert.equal(res.check['24 years old'], '24 года');
  assert.equal(res.check['25 years old'], '25 лет');
  assert.equal(res.check['31 years old'], '31 год');
  assert.equal(res.check['42 years old'], '42 года');
  assert.equal(res.check['51 years old'], '51 год');
  assert.equal(res.check['60 years old'], '60 лет');
  assert.equal(res.check['11 years old'], '11 лет');
  assert.equal(res.check['12 years old'], '12 лет');
  assert.equal(res.check['13 years old'], '13 лет');
  assert.equal(res.check['14 years old'], '14 лет');
  assert.equal(res.check['64 years old'], '64 года');
  for (const a of res.ages) assert.ok(ruOptionsIn(app, a).length > 0, 'перевод возраста ' + a);
  for (const h of res.heights) assert.match(ruOptionsIn(app, h), /^\d{3} см$/);
  for (const w of res.weights) assert.match(ruOptionsIn(app, w), /^\d{2,3} кг$/);
});

function ruOptionsIn(app, key) {
  return app.run(`ruOptions[${JSON.stringify(key)}] || ''`);
}

test('randomizeState: RU- и EN-промпты случайного персонажа корректны', () => {
  const app = createApp();
  const res = app.json(`(() => {
    const keys = ALL_KEYS.filter(k => !RANDOM_SKIP.has(k));
    const out = [];
    for (let i = 0; i < 20; i++) {
      const s = normalizeState(defaults);
      randomizeState(s, keys);
      const en = buildPrompt(s, { promptFormat: 'full', promptLang: 'en' });
      const ru = buildPrompt(s, { promptFormat: 'full', promptLang: 'ru' });
      const shortRu = buildPrompt(s, { promptFormat: 'short', promptLang: 'ru' });
      const tags = buildPrompt(s, { promptFormat: 'sd', promptLang: 'en' });
      const mj = buildPrompt(s, { promptFormat: 'mj', promptLang: 'en', mjAspect: '2:3' });
      out.push({
        en, ru, shortRu, tags, mj,
        bioRu: ruOptions[s.bio], routineRu: ruOptions[s.routine], jobRu: ruOptions[s.job],
        activityRu: ruOptions[s.activity], bio: s.bio, routine: s.routine, job: s.job, activity: s.activity,
        gender: s.charType
      });
    }
    return out;
  })()`);
  for (const r of res) {
    for (const text of [r.en, r.ru, r.shortRu, r.tags, r.mj]) {
      assert.ok(text && !/undefined|null|NaN/.test(text), 'промпт без undefined/null/NaN');
      assert.ok(!/\s\.\s/.test(text), 'без пустых предложений');
    }
    assert.ok(r.en.includes(r.gender === 'man' ? 'adult man' : 'adult woman'));
    assert.ok(r.ru.includes(r.gender === 'man' ? 'взрослого мужчины' : 'взрослой женщины'));
    assert.ok(r.ru.includes(`Биография: ${r.bioRu}.`), 'биография переведена в RU-промпте');
    assert.ok(r.ru.includes(`Распорядок дня: ${r.routineRu}.`), 'распорядок дня переведён в RU-промпте');
    assert.ok(r.ru.includes(`Профессия: ${r.jobRu}.`), 'профессия переведена');
    assert.ok(r.ru.includes(`Занятие: ${r.activityRu}.`), 'занятие переведено');
    assert.ok(!r.ru.includes(r.bio), 'английская биография не попадает в RU-промпт');
    assert.ok(!r.shortRu.includes(r.activity), 'английское занятие не попадает в краткий RU-промпт');
  }
});

test('дополнительные варианты пакета: соседние варианты различаются по всем полям, тексты уникальны', () => {
  const app = createApp();
  const res = app.json(`(() => {
    const keys = batchRandomKeys('high');
    const variants = [];
    let prev = null;
    for (let i = 0; i < 20; i++) {
      const s = normalizeState(defaults);
      randomizeState(s, keys, { prev });
      prev = s;
      variants.push({
        title: s.name,
        text: buildPrompt(s, { promptFormat: 'full', promptLang: 'en' }),
        values: JSON.parse(JSON.stringify(s))
      });
    }
    return variants;
  })()`);
  assert.equal(new Set(res.map(v => v.text)).size, 20, 'все 20 промптов уникальны');
  assert.ok(res.every(v => v.title && v.text.includes(`named ${v.title}`)), 'заголовок варианта — имя персонажа');
  for (let i = 1; i < res.length; i++) {
    for (const k of ['charType', 'name', 'age', 'height', 'weight', 'hair', 'hairStyle', 'outfit', 'top', 'bottom', 'eyes', 'face', 'scene', 'pose', 'job', 'bio', 'camera', 'lighting', 'style', 'quality']) {
      assert.notEqual(res[i].values[k], res[i - 1].values[k], `варианты ${i} и ${i + 1} различаются полем ${k}`);
    }
  }
});

test('свои значения из настроек участвуют в случайном выборе', () => {
  const app = createApp();
  const res = app.json(`(() => {
    settings.customOptions = {
      scene: ['My custom rooftop scene'],
      hair: ['Custom teal hair'],
      outfit: ['Custom festival jumpsuit'],
      eyes: ['Violet eyes']
    };
    Math.random = () => 0.9999999;
    const pool = randomPool('scene', 'woman');
    const hair = randomHairPair('woman', null);
    const fit = randomOutfitSet('woman', null);
    const eyes = randomPool('eyes', 'man');
    return { pool, hair, fit, eyes };
  })()`);
  assert.equal(res.pool[res.pool.length - 1], 'My custom rooftop scene');
  assert.equal(res.hair.hair, 'Custom teal hair');
  assert.ok(res.hair.hairStyle && res.hair.hairStyle.length > 0, 'для своего цвета волос подбирается укладка');
  assert.equal(res.fit.outfit, 'Custom festival jumpsuit');
  assert.ok(res.fit.top && res.fit.bottom, 'для своего образа подбираются верх и низ');
  assert.equal(res.eyes[res.eyes.length - 1], 'Violet eyes');
});
