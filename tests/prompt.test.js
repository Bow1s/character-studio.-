'use strict';

/*
 * Автотесты генерации промптов. Запуск: npm test (node --test tests/).
 * app.js — браузерный скрипт, поэтому он загружается в изолированный vm-контекст
 * с заглушкой window; автоинициализация UI отключается флагом __CS_TEST__.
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
    }
  };
}

test('promptText: подробный EN-промпт по умолчанию', () => {
  const app = createApp();
  const text = app.run('promptText()');
  assert.match(text, /^Create a photorealistic image of a fictional adult woman/);
  assert.match(text, /IDENTITY AND APPEARANCE/);
  assert.match(text, /MUST NOT INCLUDE/);
  assert.match(text, /not an illustration, 3D render or synthetic character\.$/);
  assert.ok(!text.includes('undefined'));
  assert.ok(!text.includes('null'));
});

test('promptText: имя, стиль cinematic и дополнительные пожелания', () => {
  const app = createApp();
  app.run("state.name = 'Margo'; state.extra = 'soft film grain'; state.artStyle = 'cinematic';");
  const text = app.run('promptText()');
  assert.match(text, /Create a cinematic photorealistic film still of a fictional adult woman named Margo/);
  assert.match(text, /ADDITIONAL USER REQUIREMENTS\nsoft film grain/);
  assert.match(text, /Cinematic film still quality/);
});

test('prompt: мужчина в стиле аниме — интро, свой список «исключить» и финальная строка', () => {
  const app = createApp();
  app.run("state.charType = 'man'; state.artStyle = 'anime';");
  const text = app.run("buildPrompt(state, { promptFormat: 'full', promptLang: 'en' })");
  assert.match(text, /^Create a high-quality anime-style illustration of a fictional adult man/);
  assert.match(text, /STYLE REQUIREMENTS/);
  assert.match(text, /MUST NOT INCLUDE\nNo 3D render, CGI look, photorealistic skin rendering/);
  assert.ok(!text.includes('3D render appearance'), 'для аниме не должно быть запрета на 3D-рендер как таковой');
  assert.match(text, /not a photograph or 3D render\.$/);
});

test('prompt: стиль 3D не просит исключить 3D-рендер', () => {
  const app = createApp();
  app.run("state.artStyle = '3d';");
  const text = app.run("buildPrompt(state, { promptFormat: 'full', promptLang: 'en' })");
  assert.match(text, /^Create a high-quality 3D character render of a fictional adult woman/);
  assert.match(text, /MUST NOT INCLUDE\nNo flat 2D illustration, anime style, cartoon look, plastic toy appearance/);
  assert.ok(!text.includes('3D render appearance'));
  assert.match(text, /Final image must look like a polished 3D character render/);
});

test('prompt: RU-версия — женский и мужской род, переводы и negative', () => {
  const app = createApp();
  const ruW = app.run("buildPrompt(state, { promptFormat: 'full', promptLang: 'ru' })");
  assert.match(ruW, /^Создай фотореалистичное изображение вымышленной взрослой женщины/);
  assert.match(ruW, /Славянская внешность/);
  assert.match(ruW, /ИСКЛЮЧИТЬ\nБез лишних, отсутствующих или сросшихся пальцев/);
  assert.match(ruW, /настоящая фотография реальной взрослой женщины/);
  assert.ok(!ruW.includes('undefined'));

  app.run("state.charType = 'man'; state.artStyle = '3d';");
  const ruM = app.run("buildPrompt(state, { promptFormat: 'full', promptLang: 'ru' })");
  assert.match(ruM, /^Создай качественный 3D-рендер персонажа вымышленного взрослого мужчины/);
  assert.match(ruM, /Без плоской 2D-иллюстрации, аниме-стиля/);
  assert.match(ruM, /качественный 3D-рендер персонажа с целостной анатомией/);
});

test('prompt: краткий формат EN/RU', () => {
  const app = createApp();
  const en = app.run("buildPrompt(state, { promptFormat: 'short', promptLang: 'en' })");
  assert.match(en, /^Photorealistic image of a fictional adult woman/);
  assert.match(en, /\nAvoid: lowres, bad anatomy/);
  const ru = app.run("buildPrompt(state, { promptFormat: 'short', promptLang: 'ru' })");
  assert.match(ru, /^Фотореалистичное изображение вымышленной взрослой женщины/);
  assert.match(ru, /\nИсключить: Без лишних/);
});

test('prompt: SD-теги — порядок, маркеры пола, стиль и пропуск отрицаний', () => {
  const app = createApp();
  const sd = app.run("buildPrompt(state, { promptFormat: 'sd', promptLang: 'en' })");
  assert.ok(sd.startsWith('masterpiece, best quality, ultra detailed, photorealistic, raw photo, 8k, 1girl, solo, adult female, 28 years old, slavic,'));
  assert.ok(sd.includes('long dark brown hair'));
  assert.ok(sd.includes('cozy modern apartment interior'));
  assert.ok(!sd.includes('no visible tattoos'), 'поля вида «No ...» не должны попадать в положительные теги');
  assert.ok(!sd.includes('Adult woman'), 'теги в нижнем регистре');

  app.run("state.charType = 'man'; state.artStyle = 'anime';");
  const sdMan = app.run("buildPrompt(state, { promptFormat: 'sd', promptLang: 'en' })");
  assert.ok(sdMan.startsWith('masterpiece, best quality, anime style, key visual, detailed eyes, clean lineart, 1boy, solo, adult male,'));
});

test('prompt: Midjourney — параметры --ar, --style, --v и --no из negative prompt', () => {
  const app = createApp();
  const mj = app.run("buildPrompt(state, { promptFormat: 'mj', promptLang: 'en', mjAspect: '16:9' })");
  assert.ok(mj.includes('--ar 16:9 --style raw --v 7 --no lowres, bad anatomy'));
  assert.ok(mj.includes('extra fingers'));
  const mjRu = app.run("buildPrompt(state, { promptFormat: 'mj', promptLang: 'ru', mjAspect: '1:1' })");
  assert.ok(mjRu.includes('--ar 1:1'));
  assert.ok(!/[а-яё]/i.test(mjRu), 'SD/MJ форматы всегда на английском');
});

test('negative prompt: пресеты, дедупликация, свой список и влияние настроек', () => {
  const app = createApp();
  const std = app.run("negativePrompt(state, 'standard')");
  assert.ok(std.startsWith('lowres, bad anatomy, bad hands'));
  assert.ok(std.includes('extra fingers'));
  assert.ok(!std.includes('nsfw'));
  assert.equal(new Set(std.split(', ')).size, std.split(', ').length, 'нет дублей');

  const sfw = app.run("negativePrompt(state, 'sfw')");
  assert.ok(sfw.includes('nsfw, nude, nudity, explicit, suggestive'));

  const minimal = app.run("negativePrompt(state, 'minimal')");
  assert.ok(minimal.includes('lowres'));
  assert.ok(!minimal.includes('extra fingers'), 'минимальный пресет без списка «исключить»');

  assert.equal(app.run("negativePrompt(state, 'custom', 'foo, bar, FOO, baz')"), 'foo, bar, baz');

  app.run("settings.negativePreset = 'sfw';");
  assert.ok(app.run('negativePrompt(state)').includes('nsfw'), 'без явного пресета берётся из настроек');
  assert.ok(app.run("buildPrompt(state, { promptFormat: 'mj', promptLang: 'en', mjAspect: '2:3' })").includes('nsfw'));
  assert.ok(app.run("buildPrompt(state, { promptFormat: 'short', promptLang: 'en' })").includes('nsfw'));
});

test('normalizeState: не мутирует вход и подставляет must под стиль', () => {
  const app = createApp();
  const res = JSON.parse(app.run(`(() => {
    const orig = { charType: 'man', artStyle: '3d' };
    const norm = normalizeState(orig);
    return JSON.stringify({ orig, charType: norm.charType, must3d: norm.must.startsWith('No flat 2D illustration'), name: norm.name });
  })()`));
  assert.deepEqual(res.orig, { charType: 'man', artStyle: '3d' });
  assert.equal(res.charType, 'man');
  assert.equal(res.must3d, true);
  assert.equal(res.name, '');

  const keepCustom = app.run(`(() => {
    const norm = normalizeState({ artStyle: 'anime', must: 'my own custom negative' });
    return norm.must;
  })()`);
  assert.equal(keepCustom, 'my own custom negative', 'пользовательский текст «исключить» не перезаписывается');
});

test('stateSig: не зависит от активного модуля', () => {
  const app = createApp();
  const same = app.run(`(() => {
    const a = { ...clone(defaults), module: 'Лицо' };
    const b = { ...clone(defaults), module: 'Волосы' };
    return stateSig(a) === stateSig(b);
  })()`);
  assert.equal(same, true);
});

test('групповые сцены: EN/RU, краткий формат, отношения и пустой список', () => {
  const app = createApp();
  app.run(`
    var __chars = [
      { name: 'Марго', state: normalizeState({ name: 'Марго', charType: 'woman' }) },
      { name: 'Алекс', state: normalizeState({ name: 'Алекс', charType: 'man', artStyle: 'anime', hair: 'Short black hair' }) }
    ];
  `);

  const en = app.run("buildGroupPrompt(__chars, { relation: 'friends', lang: 'en', format: 'full' })");
  assert.match(en, /^Create a photorealistic image of a group scene with 2 visually distinct fictional characters\./);
  assert.ok(en.includes('1. Марго — adult woman'));
  assert.ok(en.includes('2. Алекс — adult man, age 28 years old'));
  assert.ok(en.includes('Short black hair'));
  assert.match(en, /Close friends who genuinely enjoy spending time together/);
  assert.match(en, /No two characters look alike/);
  assert.match(en, /no merged faces, fused bodies, clones or extra people/);
  assert.match(en, /MUST NOT INCLUDE\nlowres/);
  assert.ok(en.endsWith('Final image must look like a genuine photograph of real adult people, not an illustration, 3D render or synthetic characters.'));
  assert.ok(!en.includes('undefined'));

  const enShort = app.run("buildGroupPrompt(__chars, { relation: 'colleagues', lang: 'en', format: 'short' })");
  assert.match(enShort, /^Photorealistic image of a group scene with 2 visually distinct fictional characters/);
  assert.ok(enShort.includes('Relationship: colleagues and work partners'));
  assert.ok(enShort.includes('Avoid: lowres'));
  assert.ok(!enShort.includes('\n\n'));

  const ru = app.run("buildGroupPrompt(__chars, { relation: 'family', lang: 'ru', format: 'full' })");
  assert.match(ru, /^Создай фотореалистичное изображение с групповой сценой, в которой участвуют 2 визуально разных вымышленных персонажей\./);
  assert.ok(ru.includes('Близкие родственники (сёстры, братья или кузены)'));
  assert.ok(ru.includes('взрослая женщина') && ru.includes('взрослый мужчина'));
  assert.ok(ru.includes('ИСКЛЮЧИТЬ\nlowres'));
  assert.ok(ru.includes('merged faces, cloned faces, duplicated people'));
  assert.match(ru, /настоящая фотография реальных взрослых людей, а не иллюстрация, 3D-рендер или синтетические персонажи\.$/);
  assert.ok(!ru.includes('undefined'));

  const custom = app.run("buildGroupPrompt(__chars, { relation: 'custom', relationCustom: 'old classmates', lang: 'en', format: 'full' })");
  assert.ok(custom.includes('Old classmates.'));
  const empty = app.run('buildGroupPrompt([], {})');
  assert.equal(empty, '');
});

test('групповые сцены: берутся актуальные поля персонажа и negative текущего пресета', () => {
  const app = createApp();
  app.run(`
    settings.negativePreset = 'clean';
    var __one = [
      { name: 'A', state: normalizeState({ name: 'A', hair: 'Curly dark hair', outfit: 'Summer dress', scene: 'Green city park' }) },
      { name: 'B', state: normalizeState({ name: 'B', hair: 'Long blonde hair', outfit: 'Black evening outfit' }) }
    ];
  `);
  const text = app.run("buildGroupPrompt(__one, { relation: 'rivals', lang: 'en', format: 'full', scene: 'Elegant hotel room', activity: 'Playing chess', extra: 'warm lamp light' })");
  assert.ok(text.includes('Curly dark hair'));
  assert.ok(text.includes('Long blonde hair'));
  assert.ok(text.includes('Location: Elegant hotel room. Activity: Playing chess.'));
  assert.ok(text.includes('ADDITIONAL USER REQUIREMENTS\nwarm lamp light'));
  assert.ok(text.includes('Friendly rivals with a playful tension between them'));
  assert.ok(text.includes('chromatic aberration'), 'используется выбранный пресет negative prompt');
});
