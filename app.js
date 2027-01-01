'use strict';

/* ================================================================== */
/* Constants & dictionaries                                            */
/* ================================================================== */

const STORE_KEY = 'characterStudio30_v1';
const APP_VERSION = '3.1.1';
const MAX_HISTORY = 100;
const MAX_VERSIONS = 15;
const MAX_UNDO = 80;

const $ = id => document.getElementById(id);
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hasCyrillic = s => /[а-яё]/i.test(String(s || ''));
const fmtDate = d => new Date(d).toLocaleDateString('ru-RU');
const fmtDateTime = d => new Date(d).toLocaleString('ru-RU');
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

const STYLE_INTRO = {
  photorealistic: { en: 'photorealistic image', ru: 'фотореалистичное изображение' },
  cinematic: { en: 'cinematic photorealistic film still', ru: 'кинематографичный фотореалистичный кадр' },
  anime: { en: 'high-quality anime-style illustration', ru: 'качественную аниме-иллюстрацию' },
  '3d': { en: 'high-quality 3D character render', ru: 'качественный 3D-рендер персонажа' },
  'digital painting': { en: 'detailed digital painting', ru: 'детализированную цифровую живопись' }
};

/* Базовый список «исключить» зависит от стиля: для 3D не просим исключить 3D-рендер и т.п. */
const STYLE_MUST = {
  photorealistic: 'No extra fingers, missing fingers, fused fingers, malformed hands, extra toes, fused toes, distorted feet, melted shoe straps, floating objects, duplicated limbs, unnatural joints, pasted-on head, distorted anatomy, overexposed face, plastic skin, excessive smoothing, CGI look, 3D render appearance, watermark, text, logo or frame.',
  cinematic: 'No extra fingers, missing fingers, fused fingers, malformed hands, extra toes, fused toes, distorted feet, melted shoe straps, floating objects, duplicated limbs, unnatural joints, pasted-on head, distorted anatomy, overexposed face, plastic skin, excessive smoothing, CGI look, 3D render appearance, watermark, text, logo or frame.',
  anime: 'No 3D render, CGI look, photorealistic skin rendering, extra fingers, missing fingers, fused fingers, malformed hands, extra toes, distorted feet, duplicated limbs, distorted anatomy, watermark, text, logo or frame.',
  '3d': 'No flat 2D illustration, anime style, cartoon look, plastic toy appearance, waxy skin, extra fingers, missing fingers, fused fingers, malformed hands, extra toes, distorted feet, duplicated limbs, distorted anatomy, watermark, text, logo or frame.',
  'digital painting': 'No photograph, photo-bashing, flat vector art, extra fingers, missing fingers, fused fingers, malformed hands, extra toes, distorted feet, duplicated limbs, distorted anatomy, watermark, text, logo or frame.'
};

const NEG_BASE = 'lowres, bad anatomy, bad hands, extra digits, fewer digits, cropped, worst quality, low quality, blurry, signature, watermark';

const NEG_PRESETS = {
  standard: { name: 'Стандартный', base: true, must: true, extra: '' },
  anatomy: { name: 'Строгая анатомия', base: true, must: true, extra: 'mutated hands, extra limbs, missing limbs, malformed limbs, deformed feet, deformed face, asymmetric eyes, bad proportions, long neck' },
  clean: { name: 'Чистый кадр', base: true, must: true, extra: 'text, logo, frame, border, jpeg artifacts, chromatic aberration, oversaturated' },
  sfw: { name: 'SFW-контент', base: true, must: true, extra: 'nsfw, nude, nudity, explicit, suggestive' },
  minimal: { name: 'Минимальный', base: true, must: false, extra: '' },
  custom: { name: 'Свой список…', custom: true }
};

const defaults = {
  charType: 'woman', artStyle: 'photorealistic', mode: 'Ручной', module: 'Весь персонаж', name: '',
  age: '28 years old', ethnicity: 'Slavic appearance', height: '168 cm', weight: '70 kg',
  face: 'Soft oval face with naturally balanced features', eyes: 'Gray-green eyes', eyeShape: 'Almond-shaped eyes', brows: 'Naturally shaped eyebrows', nose: 'Straight natural nose', lips: 'Naturally full lips', skin: 'Fair skin with visible natural texture, pores and subtle fine lines', skinDetails: 'A few natural imperfections and realistic tonal variation',
  hair: 'Long dark brown hair', hairStyle: 'Loose natural hairstyle with a subtle side part', makeup: 'Natural everyday makeup', expression: 'Warm, relaxed expression with a subtle natural smile',
  body: 'Feminine figure with realistic natural proportions', bust: 'Natural proportional bust', waist: 'Naturally defined waist', hips: 'Balanced hips and thighs', legs: 'Naturally shaped legs with realistic knees and calves',
  outfit: 'Casual home outfit', top: 'Soft fitted knit top', bottom: 'Comfortable lounge trousers', underwear: 'Tasteful everyday underwear, not visible', hosiery: 'No hosiery', shoes: 'Open-toe sandals', accessories: 'Minimal delicate jewelry', nails: 'Neat nude manicure and pedicure',
  tattoos: 'No visible tattoos', piercing: 'No visible piercing', personality: 'Kind, sincere, confident, warm and sociable', bio: '', job: '', finances: '', routine: '',
  scene: 'Cozy modern apartment interior', activity: 'Relaxing naturally at home', pose: 'Standing naturally, full body', camera: 'Full-body shot, camera at chest height, 50mm lens, no wide-angle distortion', lighting: 'Soft natural window daylight', style: 'Natural candid lifestyle photography', quality: 'Highly realistic photographic detail',
  must: STYLE_MUST.photorealistic,
  extra: ''
};

const defaultSettings = {
  theme: 'light', autoUpdate: true, customOptions: {},
  promptFormat: 'full', promptLang: 'en', mjAspect: '2:3', lastPage: 'editor',
  negativePreset: 'standard', customNegative: '',
  comfy: {
    base: 'http://127.0.0.1:8188', checkpoint: '', width: 768, height: 1152,
    steps: 25, cfg: 6.5, sampler: 'euler', scheduler: 'normal', seed: -1, promptSource: 'sd'
  }
};

const modules = {
  'Весь персонаж': ['identity', 'face', 'skin', 'hair', 'makeup', 'body', 'wardrobe', 'accessories', 'character', 'life', 'scene', 'camera', 'quality'],
  'Лицо': ['face'], 'Кожа': ['skin'], 'Волосы': ['hair'], 'Макияж': ['makeup'], 'Маникюр и педикюр': ['accessories'], 'Украшения': ['accessories'],
  'Подробная фигура': ['body'], 'Гардероб': ['wardrobe'], 'Обувь': ['wardrobe'], 'Характер': ['character'], 'Биография': ['life'], 'Работа': ['life'], 'Финансы': ['life'], 'Распорядок дня': ['life'], 'Генератор фотографий': ['scene', 'camera', 'quality']
};

const groups = {
  identity: ['charType', 'artStyle', 'name', 'age', 'ethnicity', 'height', 'weight'],
  face: ['face', 'eyes', 'eyeShape', 'brows', 'nose', 'lips', 'expression'],
  skin: ['skin', 'skinDetails'],
  hair: ['hair', 'hairStyle'],
  makeup: ['makeup'],
  body: ['body', 'bust', 'waist', 'hips', 'legs'],
  wardrobe: ['outfit', 'top', 'bottom', 'underwear', 'hosiery', 'shoes'],
  accessories: ['accessories', 'nails', 'tattoos', 'piercing'],
  character: ['personality'],
  life: ['bio', 'job', 'finances', 'routine'],
  scene: ['scene', 'activity', 'pose'],
  camera: ['camera', 'lighting', 'style'],
  quality: ['quality', 'must', 'extra']
};

const groupTitles = {
  identity: 'Идентичность персонажа', face: 'Черты лица', skin: 'Кожа и её особенности', hair: 'Волосы',
  makeup: 'Макияж и выражение', body: 'Телосложение и пропорции', wardrobe: 'Одежда и обувь', accessories: 'Аксессуары и детали',
  character: 'Характер', life: 'Биография и образ жизни', scene: 'Сцена и поза', camera: 'Съёмка и освещение', quality: 'Фотореализм и ограничения'
};

const labels = {
  charType: 'Тип персонажа', artStyle: 'Стиль изображения', name: 'Имя персонажа (необязательно)', age: 'Возраст', ethnicity: 'Тип внешности', height: 'Рост', weight: 'Вес',
  face: 'Форма и особенности лица', eyes: 'Цвет глаз', eyeShape: 'Форма глаз', brows: 'Брови', nose: 'Нос', lips: 'Губы', expression: 'Выражение лица',
  skin: 'Тон и текстура кожи', skinDetails: 'Особенности кожи', hair: 'Цвет и длина волос', hairStyle: 'Стрижка и укладка', makeup: 'Макияж',
  body: 'Общее телосложение', bust: 'Особенности груди', waist: 'Талия', hips: 'Бёдра и верхняя часть ног', legs: 'Ноги',
  outfit: 'Общий комплект одежды', top: 'Верх', bottom: 'Низ', underwear: 'Нижнее бельё', hosiery: 'Чулки и колготки', shoes: 'Обувь',
  accessories: 'Украшения и аксессуары', nails: 'Маникюр и педикюр', tattoos: 'Татуировки', piercing: 'Пирсинг',
  personality: 'Черты характера', bio: 'Биография', job: 'Профессия', finances: 'Финансовое положение', routine: 'Распорядок дня',
  scene: 'Место действия', activity: 'Ситуация / занятие', pose: 'Поза', camera: 'Камера и кадрирование', lighting: 'Освещение',
  style: 'Стиль фотографии', quality: 'Качество изображения', must: 'Исключить (Negative prompt)', extra: 'Дополнительные пожелания'
};

const fieldDefs = {
  charType: ['select', ['woman', 'man']],
  artStyle: ['select', ['photorealistic', 'anime', '3d', 'digital painting', 'cinematic']],
  name: ['text'],
  age: ['select', ['18 years old', '22 years old', '25 years old', '28 years old', '32 years old', '35 years old', '40 years old', '45 years old', '50 years old']],
  ethnicity: ['select', ['Slavic appearance', 'Eastern European appearance', 'Nordic appearance', 'Mediterranean appearance', 'Mixed European appearance', 'Random diverse appearance']],
  height: ['text'], weight: ['text'], face: ['text'],
  eyes: ['select', ['Gray-green eyes', 'Blue eyes', 'Green eyes', 'Brown eyes', 'Hazel eyes', 'Dark brown eyes']],
  eyeShape: ['select', ['Almond-shaped eyes', 'Round eyes', 'Hooded eyes', 'Deep-set eyes', 'Upturned eyes', 'Downturned eyes']],
  brows: ['text'], nose: ['text'], lips: ['text'],
  expression: ['select', ['Warm, relaxed expression with a subtle natural smile', 'Calm neutral expression', 'Confident friendly smile', 'Thoughtful candid expression', 'Playful subtle smile']],
  skin: ['select', ['Fair skin with visible natural texture, pores and subtle fine lines', 'Light skin with freckles', 'Warm olive skin with natural texture', 'Medium skin tone with natural texture', 'Mature skin with subtle age lines', 'Natural skin with mild imperfections']],
  skinDetails: ['text'],
  hair: ['select', ['Long blonde hair', 'Long dark brown hair', 'Long black hair', 'Shoulder-length chestnut bob', 'Short copper-red bob', 'Medium wavy auburn hair', 'Long light brown hair', 'Curly dark hair']],
  hairStyle: ['select', ['Loose natural hairstyle with a subtle side part', 'Straight hair with a center part', 'Soft natural waves', 'Neat shoulder-length bob', 'Low ponytail', 'Casual messy bun', 'Layered haircut with curtain bangs']],
  makeup: ['select', ['Natural everyday makeup', 'Soft glam makeup', 'Minimal makeup, nearly bare face', 'Elegant evening makeup', 'No makeup']],
  body: ['select', ['Petite slim build with realistic proportions', 'Average build with soft natural curves', 'Feminine figure with realistic natural proportions', 'Curvy feminine build, balanced proportions', 'Full-figured mature body, natural proportions', 'Athletic build with realistic anatomy']],
  bust: ['text'], waist: ['text'], hips: ['text'], legs: ['text'],
  outfit: ['select', ['Casual home outfit', 'Elegant satin dress', 'Fitted top and jeans', 'Smart office outfit', 'Summer dress', 'Black evening outfit', 'Yoga and fitness clothing', 'Knit sweater and skirt']],
  top: ['text'], bottom: ['text'], underwear: ['text'],
  hosiery: ['select', ['No hosiery', 'Sheer natural-tone stockings', 'Sheer black stockings', 'Opaque tights', 'Thin black tights']],
  shoes: ['select', ['Open-toe high-heeled sandals', 'Elegant open-toe heels', 'Flat sandals', 'Open-toe mules', 'Casual sneakers', 'Barefoot', 'Low-heeled sandals']],
  accessories: ['text'],
  nails: ['select', ['Neat nude manicure and pedicure', 'Short natural nails', 'Glossy red manicure and pedicure', 'French manicure and pedicure', 'Long elegant manicure, neat pedicure']],
  tattoos: ['text'], piercing: ['text'], personality: ['text'], bio: ['textarea'], job: ['text'], finances: ['text'], routine: ['textarea'],
  scene: ['select', ['Cozy modern apartment interior', 'Bright home kitchen', 'Minimalist photo studio', 'Warsaw city street', 'Green city park', 'Elegant hotel room', 'Office workspace', 'Outdoor cafe']],
  activity: ['text'],
  pose: ['select', ['Standing naturally, full body', 'Sitting casually', 'Walking naturally', 'Relaxed pose at home', 'Three-quarter portrait', 'Cooking in the kitchen', 'Looking out of a window']],
  camera: ['select', ['Full-body shot, camera at chest height, 50mm lens, no wide-angle distortion', 'Three-quarter body shot, eye-level camera, 50mm lens', 'Portrait, eye-level camera, 85mm lens', 'Full-body shot, camera at solar plexus height, 50mm lens']],
  lighting: ['select', ['Soft natural window daylight', 'Warm late-afternoon sunlight', 'Neutral professional studio lighting', 'Soft overcast outdoor daylight', 'Natural indoor ambient lighting']],
  style: ['select', ['Natural candid lifestyle photography', 'Professional fashion editorial photography', 'Documentary photography', 'Elegant portrait photography', 'Realistic smartphone photo']],
  quality: ['select', ['Highly realistic photographic detail', 'Natural everyday photographic quality', 'Professional editorial photographic finish']],
  must: ['textarea'], extra: ['textarea']
};

const ruOptions = {
  'woman': 'Женщина', 'man': 'Мужчина',
  'photorealistic': 'Фотореализм', 'anime': 'Аниме', '3d': '3D-рендер', 'digital painting': 'Цифровая живопись', 'cinematic': 'Кинематографичный фотореализм',
  '18 years old': '18 лет', '22 years old': '22 года', '25 years old': '25 лет', '28 years old': '28 лет', '32 years old': '32 года', '35 years old': '35 лет', '40 years old': '40 лет', '45 years old': '45 лет', '50 years old': '50 лет',
  'Slavic appearance': 'Славянская внешность', 'Eastern European appearance': 'Восточноевропейская внешность', 'Nordic appearance': 'Североевропейская внешность', 'Mediterranean appearance': 'Средиземноморская внешность', 'Mixed European appearance': 'Смешанная европейская внешность', 'Random diverse appearance': 'Случайная разнообразная внешность',
  'Gray-green eyes': 'Серо-зелёные глаза', 'Blue eyes': 'Голубые глаза', 'Green eyes': 'Зелёные глаза', 'Brown eyes': 'Карие глаза', 'Hazel eyes': 'Ореховые глаза', 'Dark brown eyes': 'Тёмно-карие глаза',
  'Almond-shaped eyes': 'Миндальная форма глаз', 'Round eyes': 'Круглые глаза', 'Hooded eyes': 'Нависающее веко', 'Deep-set eyes': 'Глубоко посаженные глаза', 'Upturned eyes': 'Приподнятые внешние уголки', 'Downturned eyes': 'Опущенные внешние уголки',
  'Warm, relaxed expression with a subtle natural smile': 'Тёплое, спокойное выражение с лёгкой улыбкой', 'Calm neutral expression': 'Спокойное нейтральное выражение', 'Confident friendly smile': 'Уверенная дружелюбная улыбка', 'Thoughtful candid expression': 'Задумчивое естественное выражение', 'Playful subtle smile': 'Игривая лёгкая улыбка',
  'Fair skin with visible natural texture, pores and subtle fine lines': 'Светлая кожа с естественной текстурой, порами и мелкими морщинками', 'Light skin with freckles': 'Светлая кожа с веснушками', 'Warm olive skin with natural texture': 'Тёплый оливковый оттенок кожи с естественной текстурой', 'Medium skin tone with natural texture': 'Средний оттенок кожи с естественной текстурой', 'Mature skin with subtle age lines': 'Зрелая кожа с лёгкими возрастными линиями', 'Natural skin with mild imperfections': 'Естественная кожа с небольшими особенностями',
  'Long blonde hair': 'Длинные светлые волосы', 'Long dark brown hair': 'Длинные тёмно-каштановые волосы', 'Long black hair': 'Длинные чёрные волосы', 'Shoulder-length chestnut bob': 'Каштановое каре до плеч', 'Short copper-red bob': 'Короткое медно-рыжее каре', 'Medium wavy auburn hair': 'Волосы средней длины с рыжеватыми волнами', 'Long light brown hair': 'Длинные светло-каштановые волосы', 'Curly dark hair': 'Тёмные кудрявые волосы',
  'Loose natural hairstyle with a subtle side part': 'Распущенные волосы с естественным боковым пробором', 'Straight hair with a center part': 'Прямые волосы с центральным пробором', 'Soft natural waves': 'Мягкие естественные волны', 'Neat shoulder-length bob': 'Аккуратное каре до плеч', 'Low ponytail': 'Низкий хвост', 'Casual messy bun': 'Небрежный пучок', 'Layered haircut with curtain bangs': 'Многослойная стрижка с чёлкой-шторкой',
  'Natural everyday makeup': 'Естественный повседневный макияж', 'Soft glam makeup': 'Мягкий гламурный макияж', 'Minimal makeup, nearly bare face': 'Минимальный макияж, почти без косметики', 'Elegant evening makeup': 'Элегантный вечерний макияж', 'No makeup': 'Без макияжа',
  'Petite slim build with realistic proportions': 'Миниатюрное стройное телосложение', 'Average build with soft natural curves': 'Среднее телосложение с мягкими естественными изгибами', 'Feminine figure with realistic natural proportions': 'Женственная фигура с реалистичными естественными пропорциями', 'Curvy feminine build, balanced proportions': 'Фигуристое женственное телосложение', 'Full-figured mature body, natural proportions': 'Зрелое тело с пышными естественными формами', 'Athletic build with realistic anatomy': 'Спортивное телосложение с реалистичной анатомией',
  'Casual home outfit': 'Повседневная домашняя одежда', 'Elegant satin dress': 'Элегантное атласное платье', 'Fitted top and jeans': 'Облегающий верх и джинсы', 'Smart office outfit': 'Деловой офисный комплект', 'Summer dress': 'Летнее платье', 'Black evening outfit': 'Чёрный вечерний наряд', 'Yoga and fitness clothing': 'Одежда для йоги и фитнеса', 'Knit sweater and skirt': 'Трикотажный свитер и юбка',
  'No hosiery': 'Без чулок и колготок', 'Sheer natural-tone stockings': 'Тонкие чулки телесного цвета', 'Sheer black stockings': 'Тонкие чёрные чулки', 'Opaque tights': 'Плотные колготки', 'Thin black tights': 'Тонкие чёрные колготки',
  'Open-toe high-heeled sandals': 'Босоножки на высоком каблуке с открытым носком', 'Elegant open-toe heels': 'Элегантные туфли с открытым носком', 'Flat sandals': 'Сандалии без каблука', 'Open-toe mules': 'Мюли с открытым носком', 'Casual sneakers': 'Повседневные кроссовки', 'Barefoot': 'Босиком', 'Low-heeled sandals': 'Босоножки на низком каблуке',
  'Neat nude manicure and pedicure': 'Аккуратный нюдовый маникюр и педикюр', 'Short natural nails': 'Короткие натуральные ногти', 'Glossy red manicure and pedicure': 'Глянцевый красный маникюр и педикюр', 'French manicure and pedicure': 'Французский маникюр и педикюр', 'Long elegant manicure, neat pedicure': 'Длинный элегантный маникюр, аккуратный педикюр',
  'Cozy modern apartment interior': 'Уютный современный интерьер квартиры', 'Bright home kitchen': 'Светлая домашняя кухня', 'Minimalist photo studio': 'Минималистичная фотостудия', 'Warsaw city street': 'Улица Варшавы', 'Green city park': 'Зелёный городской парк', 'Elegant hotel room': 'Элегантный гостиничный номер', 'Office workspace': 'Рабочее офисное пространство', 'Outdoor cafe': 'Летнее кафе',
  'Standing naturally, full body': 'Естественная поза стоя, полный рост', 'Sitting casually': 'Непринуждённая поза сидя', 'Walking naturally': 'Естественная походка', 'Relaxed pose at home': 'Расслабленная поза дома', 'Three-quarter portrait': 'Портрет в три четверти', 'Cooking in the kitchen': 'Готовит на кухне', 'Looking out of a window': 'Смотрит в окно',
  'Full-body shot, camera at chest height, 50mm lens, no wide-angle distortion': 'Полный рост, камера на уровне груди, объектив 50 мм, без широкоугольных искажений', 'Three-quarter body shot, eye-level camera, 50mm lens': 'Кадр в три четверти, камера на уровне глаз, объектив 50 мм', 'Portrait, eye-level camera, 85mm lens': 'Портрет, камера на уровне глаз, объектив 85 мм', 'Full-body shot, camera at solar plexus height, 50mm lens': 'Полный рост, камера на уровне солнечного сплетения, объектив 50 мм',
  'Soft natural window daylight': 'Мягкий естественный свет из окна', 'Warm late-afternoon sunlight': 'Тёплый солнечный свет ближе к вечеру', 'Neutral professional studio lighting': 'Нейтральное профессиональное студийное освещение', 'Soft overcast outdoor daylight': 'Мягкий дневной свет в пасмурную погоду', 'Natural indoor ambient lighting': 'Естественное рассеянное освещение в помещении',
  'Natural candid lifestyle photography': 'Естественная повседневная фотография', 'Professional fashion editorial photography': 'Профессиональная модная журнальная фотография', 'Documentary photography': 'Документальная фотография', 'Elegant portrait photography': 'Элегантная портретная фотография', 'Realistic smartphone photo': 'Реалистичная фотография на смартфон',
  'Highly realistic photographic detail': 'Максимально реалистичная фотографическая детализация', 'Natural everyday photographic quality': 'Естественное качество повседневной фотографии', 'Professional editorial photographic finish': 'Профессиональная журнальная обработка',
  'Soft oval face with naturally balanced features': 'Мягкая овальная форма лица с гармоничными чертами',
  'Naturally shaped eyebrows': 'Брови естественной формы', 'Straight natural nose': 'Прямой нос естественной формы', 'Naturally full lips': 'Естественно объёмные губы',
  'A few natural imperfections and realistic tonal variation': 'Небольшие естественные несовершенства и реалистичные оттенки кожи',
  'Feminine figure with realistic natural proportions': 'Женственная фигура с реалистичными естественными пропорциями',
  'Natural proportional bust': 'Естественная грудь пропорционального размера', 'Naturally defined waist': 'Естественно выраженная талия', 'Balanced hips and thighs': 'Гармоничные бёдра и верхняя часть ног', 'Naturally shaped legs with realistic knees and calves': 'Ноги естественной формы с реалистичными коленями и икрами',
  'Soft fitted knit top': 'Мягкий трикотажный топ по фигуре', 'Comfortable lounge trousers': 'Удобные домашние брюки', 'Tasteful everyday underwear, not visible': 'Повседневное бельё без акцента, не видимое под одеждой', 'Minimal delicate jewelry': 'Минималистичные изящные украшения',
  'Kind, sincere, confident, warm and sociable': 'Добрая, искренняя, уверенная, душевная и общительная', 'No visible tattoos': 'Нет видимых татуировок', 'No visible piercing': 'Нет видимого пирсинга',
  'No extra fingers, missing fingers, fused fingers, malformed hands, extra toes, fused toes, distorted feet, melted shoe straps, floating objects, duplicated limbs, unnatural joints, pasted-on head, distorted anatomy, overexposed face, plastic skin, excessive smoothing, CGI look, 3D render appearance, watermark, text, logo or frame.': 'Без лишних, отсутствующих или сросшихся пальцев; без деформированных кистей и стоп; без лишних или сросшихся пальцев ног; без расплавленных ремешков обуви; без парящих объектов и дублированных конечностей; без неестественных суставов и анатомических искажений; без эффекта приклеенной головы, пересвеченного лица, пластиковой кожи, чрезмерного сглаживания, CGI и 3D-рендера, водяных знаков, текста, логотипов и рамок.'
};

Object.assign(ruOptions, {
  [STYLE_MUST.anime]: 'Без 3D-рендера, CGI-эффекта и фотореалистичной кожи; без лишних, отсутствующих или сросшихся пальцев; без деформированных кистей; без лишних пальцев ног и деформированных стоп; без дублированных конечностей и анатомических искажений; без водяных знаков, текста, логотипов и рамок.',
  [STYLE_MUST['3d']]: 'Без плоской 2D-иллюстрации, аниме-стиля, мультяшности и пластиковой игрушечности; без лишних, отсутствующих или сросшихся пальцев; без деформированных кистей; без лишних пальцев ног и деформированных стоп; без дублированных конечностей и анатомических искажений; без водяных знаков, текста, логотипов и рамок.',
  [STYLE_MUST['digital painting']]: 'Без фотографии, фотоколлажа и плоской векторной графики; без лишних, отсутствующих или сросшихся пальцев; без деформированных кистей; без лишних пальцев ног и деформированных стоп; без дублированных конечностей и анатомических искажений; без водяных знаков, текста, логотипов и рамок.',
  'Spending time together, talking and laughing naturally': 'Проводят время вместе, естественно общаются и смеются'
});

/* Русские переводы значений из расширенных наборов случайной генерации */
Object.assign(ruOptions, RANDOM_PACK.ru);

const enOptions = Object.fromEntries(Object.entries(ruOptions).map(([en, ru]) => [ru, en]));
const ALL_KEYS = Object.keys(groups).flatMap(g => groups[g]);

/* ================================================================== */
/* Application state                                                   */
/* ================================================================== */

let state = clone(defaults);
let characters = [];
let history = [];
let favorites = [];
let templates = [];
let settings = clone(defaultSettings);
let currentCharId = null;
let savedBaseline = stateSig(state);
let page = 'editor';
let editAvatar = null;
let undoStack = [];
let redoStack = [];
let undoKey = null;
let undoTime = 0;
let saveTimer = null;
let promptEditTimer = null;
let lastBatch = [];
let libFilter = { q: '', tag: '', folder: '', sort: 'new', fav: false };
let infoMount = null;

/* ================================================================== */
/* Small helpers                                                       */
/* ================================================================== */

function toast(text) {
  const el = $('toast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => el.classList.remove('show'), 2200);
}

function displayVal(v) {
  if (v === null || v === undefined) return '';
  return ruOptions[v] || v;
}

function allOptions(key) {
  const def = fieldDefs[key] || ['text'];
  const base = def[0] === 'select' ? def[1].slice() : [];
  const custom = (settings.customOptions && settings.customOptions[key]) || [];
  for (const item of custom) {
    if (item && !base.includes(item)) base.push(item);
  }
  return base;
}

function rand(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/* ================================================================== */
/* Random generation (expanded pools from random-pools.js)             */
/* ================================================================== */

/* Поля, которые случайная генерация никогда не меняет: стиль изображения,
   список «исключить» (он привязан к стилю) и пожелания пользователя. */
const RANDOM_SKIP = new Set(['artStyle', 'must', 'extra']);

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function ruAgeYears(n) {
  const n10 = n % 10;
  const n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return n + ' год';
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return n + ' года';
  return n + ' лет';
}

/* Случайный элемент списка; если возможно — не равный avoid */
function chooseFrom(list, avoid) {
  if (!Array.isArray(list) || !list.length) return '';
  if (avoid === undefined || avoid === null) return rand(list);
  const pool = list.filter(x => x !== avoid);
  return rand(pool.length ? pool : list);
}

function genderPack(gender) {
  return RANDOM_PACK[gender === 'man' ? 'man' : 'woman'];
}

function customOptionList(key) {
  const list = settings && settings.customOptions && settings.customOptions[key];
  return Array.isArray(list) ? list.filter(Boolean) : [];
}

/* Пул значений поля для пола персонажа: общий набор + гендерный набор + свои значения */
function randomPool(key, gender) {
  const common = RANDOM_PACK.common;
  const gp = genderPack(gender);
  let list;
  if (Array.isArray(common[key])) list = common[key].slice();
  else if (Array.isArray(gp[key]) && typeof gp[key][0] === 'string') list = gp[key].slice();
  else list = [];
  for (const item of customOptionList(key)) {
    if (!list.includes(item)) list.push(item);
  }
  return list;
}

/* Согласованная пара «цвет и длина волос + укладка» */
function randomHairPair(gender, prev) {
  const gp = genderPack(gender);
  const pairs = gp.hairPairs.map(p => p.slice());
  for (const item of customOptionList('hair')) pairs.push([item, null]);
  const avoid = prev ? [prev.hair, prev.hairStyle] : null;
  let pool = pairs;
  if (avoid) {
    const filtered = pairs.filter(p => p[0] !== avoid[0] && (!p[1] || p[1] !== avoid[1]));
    if (filtered.length) pool = filtered;
  }
  const pair = rand(pool);
  const styles = [...new Set(gp.hairPairs.map(p => p[1]).concat(customOptionList('hairStyle')).filter(Boolean))];
  return { hair: pair[0], hairStyle: pair[1] || chooseFrom(styles, avoid && avoid[1]) };
}

/* Согласованный комплект «образ + верх + низ» */
function randomOutfitSet(gender, prev) {
  const gp = genderPack(gender);
  const sets = gp.outfitSets.map(p => p.slice());
  for (const item of customOptionList('outfit')) sets.push([item, null, null]);
  const avoid = prev ? [prev.outfit, prev.top, prev.bottom] : null;
  let pool = sets;
  if (avoid) {
    const filtered = sets.filter(p => p[0] !== avoid[0] && (!p[1] || p[1] !== avoid[1]) && (!p[2] || p[2] !== avoid[2]));
    if (filtered.length) pool = filtered;
  }
  const set = rand(pool);
  const tops = [...new Set(gp.outfitSets.map(p => p[1]).concat(customOptionList('top')).filter(Boolean))];
  const bottoms = [...new Set(gp.outfitSets.map(p => p[2]).concat(customOptionList('bottom')).filter(Boolean))];
  return {
    outfit: set[0],
    top: set[1] || chooseFrom(tops, avoid && avoid[1]),
    bottom: set[2] || chooseFrom(bottoms, avoid && avoid[2])
  };
}

/*
 * Заполняет переданные ключи случайными значениями. opts.prev — предыдущее
 * состояние (для пакетной генерации): значения подбираются отличными от него.
 */
function randomizeState(s, keys, opts = {}) {
  const wanted = new Set(keys || []);
  const prev = opts.prev || null;
  if (wanted.has('charType')) s.charType = chooseFrom(['woman', 'man'], prev && prev.charType);
  const gender = s.charType === 'man' ? 'man' : 'woman';
  const gp = genderPack(gender);

  if (wanted.has('name')) s.name = chooseFrom(gp.names, prev && prev.name);

  if (wanted.has('age')) {
    const maxAge = gender === 'man' ? 64 : 60;
    let age = randomInt(18, maxAge);
    if (prev && parseInt(prev.age, 10) === age) age = age < maxAge ? age + 1 : age - 1;
    s.age = age + ' years old';
    if (!ruOptions[s.age]) ruOptions[s.age] = ruAgeYears(age);
  }

  if (wanted.has('height') || wanted.has('weight')) {
    const [minH, maxH] = gender === 'man' ? [165, 197] : [150, 181];
    let h = randomInt(minH, maxH);
    if (prev && parseInt(prev.height, 10) === h) h = h < maxH ? h + 1 : h - 1;
    if (wanted.has('height')) {
      s.height = h + ' cm';
      if (!ruOptions[s.height]) ruOptions[s.height] = h + ' см';
    }
    if (wanted.has('weight')) {
      const bmi = 18.5 + Math.random() * 10.5;
      let w = Math.round(bmi * (h / 100) * (h / 100));
      w = Math.max(gender === 'man' ? 55 : 43, w);
      if (prev && parseInt(prev.weight, 10) === w) w += 1;
      s.weight = w + ' kg';
      if (!ruOptions[s.weight]) ruOptions[s.weight] = w + ' кг';
    }
  }

  if (wanted.has('hair') || wanted.has('hairStyle')) {
    const hp = randomHairPair(gender, prev);
    s.hair = hp.hair;
    s.hairStyle = hp.hairStyle;
  }

  if (wanted.has('outfit') || wanted.has('top') || wanted.has('bottom')) {
    const os = randomOutfitSet(gender, prev);
    s.outfit = os.outfit;
    s.top = os.top;
    s.bottom = os.bottom;
  }

  const simple = [
    'ethnicity', 'face', 'eyes', 'eyeShape', 'brows', 'nose', 'lips', 'expression', 'skin', 'skinDetails',
    'makeup', 'body', 'bust', 'waist', 'hips', 'legs', 'underwear', 'hosiery', 'shoes', 'accessories', 'nails',
    'tattoos', 'piercing', 'personality', 'bio', 'job', 'finances', 'routine', 'scene', 'activity', 'pose',
    'camera', 'lighting', 'style', 'quality'
  ];
  for (const key of simple) {
    if (!wanted.has(key)) continue;
    const pool = randomPool(key, gender);
    if (!pool.length) continue;
    s[key] = chooseFrom(pool, prev ? prev[key] : undefined);
  }
  return s;
}

/* Наборы ключей для пакетной генерации по степени разнообразия */
function batchRandomKeys(level) {
  if (level === 'subtle') return ['hair', 'outfit', 'scene'];
  if (level === 'high') return ALL_KEYS.filter(k => !RANDOM_SKIP.has(k));
  return [
    'age', 'ethnicity', 'eyes', 'eyeShape', 'hair', 'makeup', 'body', 'bust', 'waist', 'hips', 'legs',
    'outfit', 'shoes', 'scene', 'pose'
  ];
}

function normalizeCharacter(c) {
  const st = { ...clone(defaults), ...((c && c.state) || {}) };
  return {
    id: (c && c.id) || crypto.randomUUID(),
    name: (c && c.name) || st.name || 'Без имени',
    note: (c && c.note) || '',
    state: st,
    updated: (c && c.updated) || Date.now(),
    avatar: (c && c.avatar) || null,
    tags: Array.isArray(c && c.tags) ? c.tags.filter(Boolean) : [],
    folder: String((c && c.folder) || '').trim(),
    favorite: !!(c && c.favorite),
    versions: Array.isArray(c && c.versions) ? c.versions : []
  };
}

function normalizeState(s) {
  const r = { ...clone(defaults), ...clone(s || {}) };
  if (!STYLE_INTRO[r.artStyle]) r.artStyle = 'photorealistic';
  if (r.charType !== 'man') r.charType = 'woman';
  const baseMusts = Object.values(STYLE_MUST);
  if ((!r.must || baseMusts.includes(r.must)) && r.must !== STYLE_MUST[r.artStyle]) r.must = STYLE_MUST[r.artStyle];
  return r;
}

/* Если в поле «Исключить» стоит базовый текст другого стиля — заменяем на текст нового стиля */
function syncStyleMust() {
  const baseMusts = Object.values(STYLE_MUST);
  if (baseMusts.includes(state.must) && state.must !== STYLE_MUST[state.artStyle]) {
    state.must = STYLE_MUST[state.artStyle];
    return true;
  }
  return false;
}

/* Стабильная подпись состояния: не зависит от порядка ключей и не учитывает активный модуль */
function stateSig(s) {
  const o = {};
  for (const k of ALL_KEYS) o[k] = s ? s[k] : undefined;
  return JSON.stringify(o);
}

/* ================================================================== */
/* Persistence (JSON file via Electron IPC, localStorage fallback)     */
/* ================================================================== */

function snapshotData() {
  return {
    version: 2,
    state: clone(state),
    characters: clone(characters),
    history: clone(history),
    favorites: clone(favorites),
    templates: clone(templates),
    settings: clone(settings),
    currentCharId
  };
}

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 350);
}

function saveNow() {
  saveTimer = null;
  const data = snapshotData();
  if (window.studio && window.studio.store) {
    window.studio.store.save(data).catch(() => toast('Не удалось сохранить данные на диск'));
  } else {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(data));
    } catch (error) {
      toast('Не удалось сохранить данные: возможно, переполнено хранилище браузера.');
    }
  }
}

window.addEventListener('beforeunload', () => {
  if (saveTimer && window.studio && window.studio.store && window.studio.store.saveSync) {
    clearTimeout(saveTimer);
    saveTimer = null;
    try { window.studio.store.saveSync(snapshotData()); } catch (error) { /* ignore */ }
  }
});

/* ================================================================== */
/* Prompt generation                                                   */
/* ================================================================== */

function promptFullEn(s) {
  const person = s.charType === 'man' ? 'adult man' : 'adult woman';
  const style = (STYLE_INTRO[s.artStyle] || STYLE_INTRO.photorealistic).en;
  let p = `Create a ${style} of a fictional ${person}${s.name ? ` named ${s.name}` : ''}, age ${s.age}, with ${s.ethnicity}.`;
  p += `\n\nIDENTITY AND APPEARANCE\nHeight: ${s.height}. Weight: ${s.weight}. Face: ${s.face}. ${s.eyes}, ${s.eyeShape}, ${s.brows}, ${s.nose}, ${s.lips}. Expression: ${s.expression}.`;
  p += `\n\nSKIN AND HAIR\n${s.skin}. ${s.skinDetails}. Hair: ${s.hair}; ${s.hairStyle}. Makeup: ${s.makeup}.`;
  p += `\n\nBODY AND ANATOMY\n${s.body}. Bust: ${s.bust}. Waist: ${s.waist}. Hips and upper legs: ${s.hips}. Legs: ${s.legs}. Preserve realistic human anatomy and natural body proportions.`;
  p += `\n\nWARDROBE AND DETAILS\nOutfit: ${s.outfit}. Top: ${s.top}. Bottom: ${s.bottom}. Underwear: ${s.underwear}. Hosiery: ${s.hosiery}. Footwear: ${s.shoes}. Accessories: ${s.accessories}. Nails: ${s.nails}. Tattoos: ${s.tattoos}. Piercing: ${s.piercing}.`;
  p += `\n\nCHARACTER AND LIFESTYLE\nPersonality: ${s.personality}. ${s.bio ? `Biography: ${s.bio}.` : ''} ${s.job ? `Occupation: ${s.job}.` : ''} ${s.finances ? `Financial background: ${s.finances}.` : ''} ${s.routine ? `Daily routine: ${s.routine}.` : ''}`;
  p += `\n\nSCENE AND PHOTOGRAPHY\nLocation: ${s.scene}. Activity: ${s.activity}. Pose: ${s.pose}. ${s.camera}. Lighting: ${s.lighting}. Style: ${s.style}.`;
  p += styleBlockEn(s.artStyle);
  p += `\n\nANATOMICAL QUALITY CONTROL\nBoth hands, when visible, must have five distinct fingers each, including clearly visible thumbs, with natural curvature and proportions. Each visible foot must have five clearly separated toes and a natural arch. Natural knees, balanced calf-to-thigh proportions, and hands proportionate to forearms.`;
  p += `\n\nMUST NOT INCLUDE\n${s.must}`;
  if (s.extra) p += `\n\nADDITIONAL USER REQUIREMENTS\n${s.extra}`;
  p += `\n\n${finalLineEn(s)}`;
  return p;
}

function styleBlockEn(artStyle) {
  if (artStyle === 'anime') {
    return `\n\nSTYLE REQUIREMENTS\nHigh-quality anime key visual, clean confident linework, consistent character design, expressive detailed eyes, vivid but harmonious colors, natural body proportions, coherent perspective and lighting. Avoid photorealistic skin rendering and 3D look.`;
  }
  if (artStyle === '3d') {
    return `\n\nSTYLE REQUIREMENTS\nHigh-quality 3D character render, physically based materials, subsurface scattering on skin, detailed hair strands, coherent cinematic lighting, realistic shadows, shallow depth of field, natural body proportions. Avoid flat 2D illustration and plastic toy look.`;
  }
  if (artStyle === 'digital painting') {
    return `\n\nSTYLE REQUIREMENTS\nDetailed digital painting, deliberate visible brushwork, painterly texture, rich color harmony, coherent lighting and composition, natural body proportions, expressive face. Avoid photo-bashing and flat vector look.`;
  }
  return `\n\nREALISM REQUIREMENTS\n${artStyle === 'cinematic' ? 'Cinematic film still quality. ' : ''}Authentic unretouched skin texture with visible pores, fine lines, subtle natural imperfections and realistic tonal variation. Believable facial asymmetry, natural body proportions, physically plausible fabric folds and gravity, accurate shadows and lifelike photographic color. Avoid beauty-filter smoothing and artificial CGI aesthetics.`;
}

function finalLineEn(s, group) {
  const person = group ? 'people' : (s.charType === 'man' ? 'man' : 'woman');
  const designs = group ? ' and consistent character designs' : '';
  const noun = group ? 'characters' : 'character';
  if (s.artStyle === 'anime') return `Final image must be a coherent, high-quality anime illustration with consistent anatomy${designs}, not a photograph or 3D render.`;
  if (s.artStyle === '3d') return `Final image must look like a polished 3D ${noun} render with consistent anatomy${designs} and materials.`;
  if (s.artStyle === 'digital painting') return `Final image must look like a finished digital painting with consistent anatomy${designs} and lighting.`;
  return `Final image must look like a genuine photograph of real adult ${person}, not an illustration, 3D render or synthetic ${noun}.`;
}

function promptFullRu(s) {
  const t = v => ruOptions[v] || v;
  const who = s.charType === 'man' ? 'вымышленного взрослого мужчины' : 'вымышленной взрослой женщины';
  const style = (STYLE_INTRO[s.artStyle] || STYLE_INTRO.photorealistic).ru;
  let p = `Создай ${style} ${who}${s.name ? ` по имени ${s.name}` : ''}, возраст ${t(s.age)}, внешность: ${t(s.ethnicity)}.`;
  p += `\n\nЛИЧНОСТЬ И ВНЕШНОСТЬ\nРост: ${t(s.height)}. Вес: ${t(s.weight)}. Лицо: ${t(s.face)}. ${t(s.eyes)}, ${t(s.eyeShape)}, ${t(s.brows)}, ${t(s.nose)}, ${t(s.lips)}. Выражение лица: ${t(s.expression)}.`;
  p += `\n\nКОЖА И ВОЛОСЫ\n${t(s.skin)}. ${t(s.skinDetails)}. Волосы: ${t(s.hair)}; ${t(s.hairStyle)}. Макияж: ${t(s.makeup)}.`;
  p += `\n\nТЕЛОСЛОЖЕНИЕ И АНАТОМИЯ\n${t(s.body)}. Грудь: ${t(s.bust)}. Талия: ${t(s.waist)}. Бёдра и верхняя часть ног: ${t(s.hips)}. Ноги: ${t(s.legs)}. Сохраняй реалистичную человеческую анатомию и естественные пропорции тела.`;
  p += `\n\nОДЕЖДА И ДЕТАЛИ\nОбраз: ${t(s.outfit)}. Верх: ${t(s.top)}. Низ: ${t(s.bottom)}. Нижнее бельё: ${t(s.underwear)}. Чулки и колготки: ${t(s.hosiery)}. Обувь: ${t(s.shoes)}. Украшения и аксессуары: ${t(s.accessories)}. Маникюр и педикюр: ${t(s.nails)}. Татуировки: ${t(s.tattoos)}. Пирсинг: ${t(s.piercing)}.`;
  p += `\n\nХАРАКТЕР И ОБРАЗ ЖИЗНИ\nХарактер: ${t(s.personality)}.${s.bio ? ` Биография: ${t(s.bio)}.` : ''}${s.job ? ` Профессия: ${t(s.job)}.` : ''}${s.finances ? ` Финансовое положение: ${t(s.finances)}.` : ''}${s.routine ? ` Распорядок дня: ${t(s.routine)}.` : ''}`;
  p += `\n\nСЦЕНА И СЪЁМКА\nМесто действия: ${t(s.scene)}. Занятие: ${t(s.activity)}. Поза: ${t(s.pose)}. ${t(s.camera)}. Освещение: ${t(s.lighting)}. Стиль: ${t(s.style)}.`;
  p += styleBlockRu(s.artStyle);
  p += `\n\nКОНТРОЛЬ КАЧЕСТВА АНАТОМИИ\nОбе кисти, если они видны, должны иметь по пять чётко различимых пальцев с естественными пропорциями и видимыми большими пальцами. Каждая видимая стопа должна иметь пять чётко разделённых пальцев и естественный подъём. Естественные колени, сбалансированные пропорции голени и бёдер, кисти соразмерны предплечьям.`;
  p += `\n\nИСКЛЮЧИТЬ\n${t(s.must)}`;
  if (s.extra) p += `\n\nДОПОЛНИТЕЛЬНЫЕ ПОЖЕЛАНИЯ\n${s.extra}`;
  p += `\n\n${finalLineRu(s)}`;
  return p;
}

function styleBlockRu(artStyle) {
  if (artStyle === 'anime') {
    return `\n\nТРЕБОВАНИЯ К СТИЛЮ\nКачественный аниме-ключевой визуал, чистый уверенный лайн, целостный дизайн персонажа, выразительные детализированные глаза, яркие гармоничные цвета, естественные пропорции тела, убедительная перспектива и освещение. Без фотореалистичной кожи и 3D-эффекта.`;
  }
  if (artStyle === '3d') {
    return `\n\nТРЕБОВАНИЯ К СТИЛЮ\nКачественный 3D-рендер персонажа, физически корректные материалы, подповерхностное рассеивание кожи, детализированные пряди волос, целостное кинематографичное освещение, реалистичные тени, малая глубина резкости, естественные пропорции тела. Без плоской 2D-иллюстрации и пластиковой игрушечности.`;
  }
  if (artStyle === 'digital painting') {
    return `\n\nТРЕБОВАНИЯ К СТИЛЮ\nДетализированная цифровая живопись, осознанные мазки, живописная текстура, богатая цветовая гармония, целостное освещение и композиция, естественные пропорции тела, выразительное лицо. Без фотоколлажа и плоской векторной графики.`;
  }
  return `\n\nТРЕБОВАНИЯ К РЕАЛИСТИЧНОСТИ\n${artStyle === 'cinematic' ? 'Качество кинематографичного кадра. ' : ''}Естественная неотретушированная текстура кожи с видимыми порами, мелкими морщинками, лёгкими несовершенствами и реалистичными оттенками. Правдоподобная асимметрия лица, естественные пропорции тела, физически убедительные складки ткани и гравитация, точные тени и живой фотографический цвет. Без бьюти-фильтров и искусственной CGI-эстетики.`;
}

function finalLineRu(s, group) {
  const person = group ? 'реальных взрослых людей' : (s.charType === 'man' ? 'реального взрослого мужчины' : 'реальной взрослой женщины');
  const designs = group ? ' и согласованными дизайнами персонажей' : '';
  const synth = group ? 'синтетические персонажи' : 'синтетический персонаж';
  if (s.artStyle === 'anime') return `Итоговое изображение должно быть целостной качественной аниме-иллюстрацией с корректной анатомией${designs}, а не фотографией или 3D-рендером.`;
  if (s.artStyle === '3d') return `Итоговое изображение должно выглядеть как качественный 3D-рендер${group ? ' персонажей' : ' персонажа'} с целостной анатомией${designs} и материалами.`;
  if (s.artStyle === 'digital painting') return `Итоговое изображение должно выглядеть как законченная цифровая живопись с целостной анатомией${designs} и освещением.`;
  return `Итоговое изображение должно выглядеть как настоящая фотография ${person}, а не иллюстрация, 3D-рендер или ${synth}.`;
}

function splitNegatives(s) {
  return String(s.must || '')
    .split(/[,\n]+|\.\s*/)
    .map(x => x.trim())
    .filter(Boolean)
    .map(x => x.replace(/\.$/, '').replace(/^(no|without|avoid)\s+/i, '').trim())
    .filter(Boolean);
}

function negativePrompt(s = state, presetKey = settings.negativePreset, custom = settings.customNegative) {
  const preset = NEG_PRESETS[presetKey] || NEG_PRESETS.standard;
  const parts = [];
  if (preset.custom) {
    parts.push(String(custom || ''));
  } else {
    if (preset.base) parts.push(NEG_BASE);
    if (preset.extra) parts.push(preset.extra);
    if (preset.must) parts.push(...splitNegatives(s));
  }
  const seen = new Set();
  const out = [];
  for (const chunk of parts) {
    for (const raw of String(chunk || '').split(',')) {
      const item = raw.trim();
      const key = item.toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
  }
  return out.join(', ');
}

function promptShortCoreEn(s) {
  const person = s.charType === 'man' ? 'adult man' : 'adult woman';
  const style = (STYLE_INTRO[s.artStyle] || STYLE_INTRO.photorealistic).en;
  const bits = [
    `${cap(style)} of a fictional ${person}${s.name ? ` named ${s.name}` : ''}, age ${s.age}, ${s.ethnicity}`,
    s.expression, `${s.hair}; ${s.hairStyle}`, `${s.eyes}, ${s.eyeShape}`, s.skin, s.body,
    `Wearing ${s.outfit}${s.shoes ? `, ${s.shoes}` : ''}`,
    `Scene: ${s.scene}; ${s.pose}; ${s.activity}`, `${s.camera}; ${s.lighting}; ${s.style}`, s.quality
  ].filter(Boolean);
  let p = bits.join('. ').replace(/\.\s*\./g, '.') + '.';
  if (s.extra) p += ` ${s.extra}`;
  return p;
}

function promptShortEn(s) {
  return `${promptShortCoreEn(s)}\nAvoid: ${negativePrompt(s)}`;
}

function promptShortRu(s) {
  const t = v => ruOptions[v] || v;
  const who = s.charType === 'man' ? 'вымышленного взрослого мужчины' : 'вымышленной взрослой женщины';
  const style = (STYLE_INTRO[s.artStyle] || STYLE_INTRO.photorealistic).ru;
  const bits = [
    `${cap(style)} ${who}${s.name ? ` по имени ${s.name}` : ''}, возраст ${t(s.age)}, ${t(s.ethnicity)}`,
    t(s.expression), `${t(s.hair)}; ${t(s.hairStyle)}`, `${t(s.eyes)}, ${t(s.eyeShape)}`, t(s.skin), t(s.body),
    `Одежда: ${t(s.outfit)}${s.shoes ? `, ${t(s.shoes)}` : ''}`, `Сцена: ${t(s.scene)}; ${t(s.pose)}; ${t(s.activity)}`,
    `${t(s.camera)}; ${t(s.lighting)}; ${t(s.style)}`, t(s.quality)
  ].filter(Boolean);
  let p = bits.join('. ') + '.';
  if (s.extra) p += ` ${s.extra}`;
  p += `\nИсключить: ${negativePromptRu(s)}`;
  return p;
}

function negativePromptRu(s) {
  if (ruOptions[s.must]) return ruOptions[s.must];
  return s.must || '';
}

const ETH_TAG = {
  'Slavic appearance': 'slavic', 'Eastern European appearance': 'eastern european', 'Nordic appearance': 'nordic',
  'Mediterranean appearance': 'mediterranean', 'Mixed European appearance': 'european', 'Random diverse appearance': 'diverse',
  'Western European appearance': 'western european', 'South Asian appearance': 'south asian',
  'East Asian appearance': 'east asian', 'Southeast Asian appearance': 'southeast asian',
  'Middle Eastern appearance': 'middle eastern', 'North African appearance': 'north african',
  'African appearance': 'african', 'Afro-Caribbean appearance': 'afro-caribbean',
  'Latin American appearance': 'latin american', 'Central Asian appearance': 'central asian',
  'Polynesian appearance': 'polynesian', 'Indigenous American appearance': 'indigenous american'
};

function tagify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[.;]+$/g, '')
    .replace(/\s+/g, ' ')
    .split(',')
    .map(x => x.trim())
    .filter(Boolean)
    .join(', ');
}

function promptTagsEn(s) {
  const quality = {
    photorealistic: 'masterpiece, best quality, ultra detailed, photorealistic, raw photo, 8k',
    cinematic: 'masterpiece, best quality, cinematic film still, photorealistic, anamorphic lens, 8k',
    anime: 'masterpiece, best quality, anime style, key visual, detailed eyes, clean lineart',
    '3d': 'masterpiece, best quality, 3d render, octane render, physically based rendering',
    'digital painting': 'masterpiece, best quality, digital painting, detailed brushwork'
  }[s.artStyle] || 'masterpiece, best quality, ultra detailed';
  const tags = [quality];
  tags.push(s.charType === 'man' ? '1boy, solo, adult male' : '1girl, solo, adult female');
  if (s.age) tags.push(tagify(s.age));
  if (ETH_TAG[s.ethnicity]) tags.push(ETH_TAG[s.ethnicity]);
  const fields = [s.face, s.eyes, s.eyeShape, s.hair, s.hairStyle, s.expression, s.makeup, s.skin, s.skinDetails, s.body, s.bust, s.waist, s.hips, s.legs, s.outfit, s.top, s.bottom, s.hosiery, s.shoes, s.accessories, s.nails, s.tattoos, s.piercing, s.scene, s.activity, s.pose, s.lighting, s.style, s.quality];
  for (const value of fields) {
    if (!value) continue;
    if (/^(no |none|without)/i.test(value)) continue;
    tags.push(tagify(value));
  }
  if (s.job) tags.push(tagify(s.job));
  if (s.extra) tags.push(tagify(s.extra));
  return tags.filter(Boolean).join(', ');
}

function promptMidjourney(s, aspect) {
  return `${promptShortCoreEn(s)} --ar ${aspect || '2:3'} --style raw --v 7 --no ${negativePrompt(s)}`;
}

function supportsLang(fmt) {
  return fmt === 'full' || fmt === 'short';
}

function buildPrompt(s0, opts = settings) {
  const s = normalizeState(s0);
  const fmt = opts.promptFormat || 'full';
  if (fmt === 'full') return opts.promptLang === 'ru' ? promptFullRu(s) : promptFullEn(s);
  if (fmt === 'short') return opts.promptLang === 'ru' ? promptShortRu(s) : promptShortEn(s);
  if (fmt === 'sd') return promptTagsEn(s);
  if (fmt === 'mj') return promptMidjourney(s, opts.mjAspect);
  return promptFullEn(s);
}

function promptText(s = state) {
  return buildPrompt(s, settings);
}

/* ================================================================== */
/* Undo / redo & dirty indicator                                       */
/* ================================================================== */

function recordUndo(coalesceKey, force = false) {
  const now = Date.now();
  if (!force && coalesceKey && coalesceKey === undoKey && now - undoTime < 800) {
    undoTime = now;
    return;
  }
  undoStack.push(clone(state));
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  redoStack = [];
  undoKey = coalesceKey || null;
  undoTime = now;
  updateDirtyPill();
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(clone(state));
  state = undoStack.pop();
  undoKey = null;
  if (page !== 'editor') { page = 'editor'; settings.lastPage = 'editor'; setNav(); }
  showEditor();
  refreshPrompt();
  toast('Отменено');
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(clone(state));
  state = redoStack.pop();
  undoKey = null;
  if (page !== 'editor') { page = 'editor'; settings.lastPage = 'editor'; setNav(); }
  showEditor();
  refreshPrompt();
  toast('Возвращено');
}

function updateDirtyPill() {
  const pill = $('dirtyPill');
  if (!pill) return;
  const dirty = stateSig(state) !== savedBaseline;
  if (currentCharId) {
    const c = characters.find(x => x.id === currentCharId);
    if (dirty) {
      pill.textContent = '● Не сохранено';
      pill.className = 'status-pill warn';
    } else {
      pill.textContent = `✓ Сохранено${c ? ' · ' + c.name : ''}`;
      pill.className = 'status-pill ok';
    }
  } else if (dirty) {
    pill.textContent = '● Новый персонаж (не сохранён)';
    pill.className = 'status-pill warn';
  } else {
    pill.textContent = 'Новый персонаж';
    pill.className = 'status-pill';
  }
  const ub = $('undoBtn'), rb = $('redoBtn');
  if (ub) ub.disabled = !undoStack.length;
  if (rb) rb.disabled = !redoStack.length;
}

/* ================================================================== */
/* Preview & prompt history                                            */
/* ================================================================== */

function refreshPrompt() {
  const fmt = settings.promptFormat || 'full';
  if (!supportsLang(fmt) && settings.promptLang === 'ru') {
    /* SD/MJ форматы всегда на английском, но настройку языка не трогаем */
  }
  const text = buildPrompt(state, settings);
  $('prompt').value = text;
  const names = { full: 'Подробный', short: 'Краткий', sd: 'SD-теги', mj: 'Midjourney' };
  const langLabel = supportsLang(fmt) ? (settings.promptLang === 'ru' ? ' · RU' : ' · EN') : ' · EN';
  $('promptMeta').textContent = `${text.length.toLocaleString('ru-RU')} символов · ${names[fmt] || fmt}${langLabel} · обновляется автоматически`;
  $('negWrap').classList.remove('hide');
  $('negPrompt').value = negativePrompt(state);
  $('negPrompt').readOnly = (settings.negativePreset || 'standard') !== 'custom';
  syncPreviewControls();
  updateDirtyPill();
  persist();
}

function syncPreviewControls() {
  $('promptFormat').value = settings.promptFormat || 'full';
  $('promptLang').value = settings.promptLang || 'en';
  $('promptLang').disabled = !supportsLang(settings.promptFormat || 'full');
  $('aspectWrap').classList.toggle('hide', (settings.promptFormat || 'full') !== 'mj');
  $('mjAspect').value = settings.mjAspect || '2:3';
  const presetSel = $('negPreset');
  if (presetSel) presetSel.value = NEG_PRESETS[settings.negativePreset] ? settings.negativePreset : 'standard';
}

function pushHistory(name, text, stateSnap = null, charId = null) {
  if (!text) return;
  const last = history[history.length - 1];
  if (last && last.text === text) {
    last.date = Date.now();
    if (name) last.name = name;
    if (stateSnap) last.state = clone(stateSnap);
    if (charId) last.charId = charId;
    return;
  }
  history.push({ name: name || 'Без названия', text, date: Date.now(), state: stateSnap ? clone(stateSnap) : null, charId: charId || null });
  if (history.length > MAX_HISTORY) history = history.slice(-MAX_HISTORY);
  persist();
}

/* ================================================================== */
/* Editor                                                              */
/* ================================================================== */

function cyrWarnHtml(key) {
  const hide = hasCyrillic(state[key]) ? '' : ' hide';
  return `<div class="cyr-warn${hide}" data-warn="${key}"><span>⚠ Кириллица в английском промпте</span><button type="button" class="mini" data-translate="${key}">Перевести</button></div>`;
}

function fieldHTML(k) {
  const def = fieldDefs[k] || ['text'];
  const v = state[k] ?? '';
  const label = esc(labels[k] || k);
  if (def[0] === 'select') {
    const opts = allOptions(k);
    if (!opts.includes(v) && v !== '') opts.push(v);
    const options = opts.map(x => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(displayVal(x))}</option>`).join('');
    return `<div class="field" data-field="${k}"><label>${label} <button type="button" class="mini" data-addopt="${k}" title="Добавить своё значение">＋</button></label><select data-key="${k}">${options}</select></div>`;
  }
  if (def[0] === 'textarea') {
    return `<div class="field full" data-field="${k}"><label>${label}</label><textarea data-key="${k}">${esc(v)}</textarea>${cyrWarnHtml(k)}</div>`;
  }
  return `<div class="field" data-field="${k}"><label>${label}</label><input data-key="${k}" value="${esc(v)}" placeholder="${k === 'name' ? 'Имя или название' : ''}">${cyrWarnHtml(k)}</div>`;
}

function updateFieldWarn(key) {
  const field = document.querySelector(`[data-field="${key}"]`);
  if (!field) return;
  const warn = field.querySelector('[data-warn]');
  if (warn) warn.classList.toggle('hide', !hasCyrillic(state[key]));
}

function showEditor() {
  page = 'editor';
  settings.lastPage = 'editor';
  setNav();
  const mod = modules[state.module] ? state.module : 'Весь персонаж';
  state.module = mod;
  const gs = modules[mod];
  let html = `<div class="workhead"><div><h1>Конструктор персонажа</h1><p>Настройки сохраняются локально, промпт обновляется автоматически.</p></div><button class="soft" id="saveCharacter">♥ Сохранить персонажа</button></div>`;
  html += `<div class="field"><label for="activeModule">Активный модуль</label><select id="activeModule">${Object.keys(modules).map(m => `<option ${m === mod ? 'selected' : ''}>${m}</option>`).join('')}</select></div>`;
  html += `<div class="module-note">Выбран модуль: <b>${esc(mod)}</b>. ${mod === 'Весь персонаж' ? 'Показаны все разделы конструктора.' : 'Показаны настройки выбранного раздела.'}</div>`;
  for (const g of gs) {
    html += `<div class="subhead">${groupTitle(g)}</div><div class="fieldgrid">${groups[g].map(fieldHTML).join('')}</div>`;
  }
  html += `<div class="subhead">Проверка качества</div><div class="checkrow"><label class="check"><input type="checkbox" checked disabled> Пять пальцев на руках</label><label class="check"><input type="checkbox" checked disabled> Пять пальцев на ногах</label><label class="check"><input type="checkbox" checked disabled> Естественная анатомия</label><label class="check"><input type="checkbox" checked disabled> Реалистичная кожа</label></div>`;
  html += `<div class="actions"><button class="soft" id="randomModule">⚄ Случайно заполнить модуль</button><button id="resetModule">Сбросить модуль</button><button class="primary" id="saveCharacter2">Сохранить персонажа</button></div>`;

  const main = $('main');
  main.innerHTML = html;

  $('activeModule').onchange = e => {
    state.module = e.target.value;
    showEditor();
    refreshPrompt();
  };

  main.querySelectorAll('select[data-key]').forEach(el => {
    el.addEventListener('change', e => {
      const key = e.target.dataset.key;
      recordUndo('sel:' + key, true);
      state[key] = enOptions[e.target.value] || e.target.value;
      if (key === 'artStyle' && syncStyleMust()) {
        showEditor();
      }
      refreshPrompt();
    });
  });

  main.querySelectorAll('input[data-key], textarea[data-key]').forEach(el => {
    el.addEventListener('input', e => {
      const key = e.target.dataset.key;
      recordUndo('in:' + key);
      state[key] = enOptions[e.target.value] || e.target.value;
      updateFieldWarn(key);
      refreshPrompt();
    });
  });

  main.querySelectorAll('[data-addopt]').forEach(btn => {
    btn.addEventListener('click', () => addCustomOption(btn.dataset.addopt));
  });

  main.querySelectorAll('[data-translate]').forEach(btn => {
    btn.addEventListener('click', () => translateField(btn.dataset.translate, btn));
  });

  $('saveCharacter').onclick = $('saveCharacter2').onclick = openSaveModal;
  $('randomModule').onclick = randomModule;
  $('resetModule').onclick = resetModule;
  updateDirtyPill();
}

function groupTitle(g) {
  return groupTitles[g] || g;
}

function randomModule() {
  const gs = modules[state.module] || modules['Весь персонаж'];
  const keys = [...new Set(gs.flatMap(g => groups[g]))].filter(k => !RANDOM_SKIP.has(k));
  recordUndo(null, true);
  randomizeState(state, keys, { prev: clone(state) });
  showEditor();
  refreshPrompt();
  toast('Параметры модуля случайно изменены');
}

function resetModule() {
  const gs = modules[state.module] || modules['Весь персонаж'];
  recordUndo(null, true);
  gs.flatMap(g => groups[g]).forEach(k => { state[k] = defaults[k]; });
  showEditor();
  refreshPrompt();
  toast('Настройки модуля сброшены');
}

async function addCustomOption(key) {
  const val = prompt('Новое значение для «' + (labels[key] || key) + '» (на английском):', '');
  if (!val || !val.trim()) return;
  const clean = val.trim();
  if (!settings.customOptions) settings.customOptions = {};
  if (!settings.customOptions[key]) settings.customOptions[key] = [];
  if (allOptions(key).includes(clean)) { toast('Такое значение уже есть'); return; }
  settings.customOptions[key].push(clean);
  recordUndo('opt:' + key, true);
  state[key] = clean;
  persist();
  showEditor();
  refreshPrompt();
  toast('Значение добавлено в список');
}

async function translateField(key, btn) {
  const raw = state[key];
  const el = document.querySelector(`[data-key="${key}"]`);
  const text = hasCyrillic(raw) ? raw : (el ? el.value : raw);
  if (!text || !hasCyrillic(text)) { toast('Нечего переводить'); return; }
  const oldLabel = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Перевожу…';
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const out = (data[0] || []).map(x => x[0]).join('').trim();
    if (!out) throw new Error('empty');
    recordUndo('tr:' + key, true);
    state[key] = out;
    showEditor();
    refreshPrompt();
    toast('Переведено на английский');
  } catch (error) {
    btn.disabled = false;
    btn.textContent = oldLabel;
    toast('Не удалось перевести (нужен интернет)');
  }
}

function customOptionRemove(key, index) {
  const list = settings.customOptions && settings.customOptions[key];
  if (!list) return;
  list.splice(index, 1);
  if (!list.length) delete settings.customOptions[key];
  persist();
  showSettings();
}

/* ================================================================== */
/* Saving characters (modal, avatar, versions)                         */
/* ================================================================== */

function currentChar() {
  return currentCharId ? characters.find(c => c.id === currentCharId) || null : null;
}

function openSaveModal() {
  const c = currentChar();
  $('charName').value = state.name || (c ? c.name : '') || '';
  $('charNote').value = c ? c.note || '' : '';
  $('charTags').value = c ? (c.tags || []).join(', ') : '';
  $('charFolder').value = c ? c.folder || '' : '';
  const folders = [...new Set(characters.map(x => x.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  $('charFolderList').innerHTML = folders.map(f => `<option value="${esc(f)}"></option>`).join('');
  $('charFav').checked = !!(c && c.favorite);
  editAvatar = c ? c.avatar || null : null;
  renderAvatarPreview();
  $('modalTitle').textContent = c ? 'Сохранить изменения' : 'Сохранить персонажа';
  $('modal').classList.add('show');
  $('charName').focus();
  $('charName').select();
}

function renderAvatarPreview() {
  const img = $('charAvatarPreview');
  if (editAvatar) {
    img.src = editAvatar;
    img.classList.remove('hide');
  } else {
    img.removeAttribute('src');
    img.classList.add('hide');
  }
}

function parseTags(str) {
  return String(str || '').split(',').map(x => x.trim()).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
}

function commitSave(name, note, tags, favorite, avatar, folder) {
  name = String(name || '').trim();
  if (!name) { toast('Введите имя персонажа'); return false; }
  state.name = name;
  state = normalizeState(state);
  const byId = currentChar();
  const byName = characters.find(c => c.name.toLowerCase() === name.toLowerCase() && (!byId || c.id !== byId.id));
  const target = byId || byName || null;
  const folderClean = folder === undefined ? (target ? target.folder || '' : '') : String(folder || '').trim();
  const normalizedState = state;
  let obj;
  if (target) {
    const prevState = clone(target.state);
    const changed = stateSig(prevState) !== stateSig(normalizedState);
    const versions = clone(target.versions || []);
    if (changed) {
      versions.push({ date: target.updated || Date.now(), state: prevState, note: target.note || '' });
      while (versions.length > MAX_VERSIONS) versions.shift();
    }
    obj = {
      ...target, id: target.id, name, note: String(note || ''), state: normalizedState, updated: Date.now(),
      avatar: avatar || null, tags: Array.isArray(tags) ? tags : parseTags(tags), folder: folderClean, favorite: !!favorite, versions
    };
    characters = characters.map(c => c.id === target.id ? obj : c);
  } else {
    obj = {
      id: crypto.randomUUID(), name, note: String(note || ''), state: normalizedState, updated: Date.now(),
      avatar: avatar || null, tags: Array.isArray(tags) ? tags : parseTags(tags), folder: folderClean, favorite: !!favorite, versions: []
    };
    characters.push(obj);
  }
  currentCharId = obj.id;
  savedBaseline = stateSig(state);
  undoKey = null;
  persist();
  refreshPrompt();
  updateDirtyPill();
  pushHistory(name, buildPrompt(state, settings), clone(state), obj.id);
  toast('Персонаж сохранён в библиотеку');
  return obj;
}

function confirmSaveFromModal() {
  const ok = commitSave($('charName').value, $('charNote').value, parseTags($('charTags').value), $('charFav').checked, editAvatar, $('charFolder').value);
  if (ok) $('modal').classList.remove('show');
}

function quickSave() {
  const c = currentChar();
  if (!c || !state.name) { openSaveModal(); return; }
  commitSave(c.name, c.note, clone(c.tags || []), c.favorite, c.avatar || null, c.folder || '');
}

function readAvatarFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 384;
        let w = img.width, h = img.height;
        const scale = Math.min(1, max / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('img'));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ================================================================== */
/* Character actions                                                   */
/* ================================================================== */

function openCharacter(id) {
  const c = characters.find(x => x.id === id);
  if (!c) return;
  state = normalizeState(c.state);
  currentCharId = c.id;
  savedBaseline = stateSig(state);
  undoStack = []; redoStack = []; undoKey = null;
  page = 'editor';
  settings.lastPage = 'editor';
  setNav();
  showEditor();
  refreshPrompt();
  toast('Открыт персонаж: ' + c.name);
}

function newCharacter() {
  state = clone(defaults);
  currentCharId = null;
  savedBaseline = stateSig(state);
  undoStack = []; redoStack = []; undoKey = null;
  editAvatar = null;
  page = 'editor';
  settings.lastPage = 'editor';
  setNav();
  showEditor();
  refreshPrompt();
  toast('Создан новый профиль');
}

function slug(name) {
  return String(name || 'character').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'character';
}

function characterMarkdown(c) {
  const s = normalizeState(c.state);
  const lines = [`# ${c.name}`, ''];
  if (c.note) lines.push(`*${c.note}*`, '');
  if (c.tags && c.tags.length) lines.push(`**Теги:** ${c.tags.join(', ')}`, '');
  lines.push('## Параметры', '', '| Поле | Значение |', '|---|---|');
  for (const k of ALL_KEYS) {
    if (k === 'must' || k === 'extra') continue;
    const v = s[k];
    if (v === '' || v === undefined || v === null) continue;
    lines.push(`| ${labels[k] || k} | ${String(displayVal(v)).replace(/\|/g, '\\|').replace(/\n/g, ' ')} |`);
  }
  lines.push('', '## Промпт (EN)', '', '```text', buildPrompt(s, { promptFormat: 'full', promptLang: 'en', mjAspect: settings.mjAspect }), '```');
  lines.push('', '## Negative prompt', '', '```text', negativePrompt(s), '```', '');
  return lines.join('\n');
}

function downloadBlob(name, blob) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 800);
}

function downloadText(text, name) {
  if (!text) { toast('Нет текста для сохранения'); return; }
  downloadBlob(name, new Blob([text], { type: 'text/plain;charset=utf-8' }));
}

function copyText(t) {
  if (!t) { toast('Нет текста для копирования'); return; }
  const fallback = () => {
    const a = document.createElement('textarea');
    a.value = t;
    document.body.appendChild(a);
    a.select();
    try { document.execCommand('copy'); } catch (error) { /* ignore */ }
    a.remove();
    toast('Скопировано');
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(t).then(() => toast('Скопировано в буфер обмена')).catch(fallback);
  } else {
    fallback();
  }
}

function exportCharacterJson(c) {
  const data = { app: 'CHARACTER STUDIO 3.0', kind: 'character', version: 3, exportedAt: new Date().toISOString(), character: c };
  downloadText(JSON.stringify(data, null, 2), `character-${slug(c.name)}.json`);
}

/* ================================================================== */
/* Library                                                             */
/* ================================================================== */

function showLibrary() {
  page = 'library';
  settings.lastPage = 'library';
  setNav();
  $('main').innerHTML = `
    <div class="workhead">
      <div><h1>Библиотека персонажей</h1><p>Сохранённые персонажи, папки, теги, версии и экспорт.</p></div>
      <div class="actions" style="margin-top:0">
        <button class="primary" id="addChar">＋ Новый</button>
        <button id="libImportBtn" title="Импорт одного или нескольких персонажей из JSON">Импорт персонажа</button>
        <input type="file" id="libImportFile" accept=".json,application/json" multiple class="hide">
      </div>
    </div>
    <div class="lib-controls four">
      <input class="search" id="libSearch" placeholder="Поиск по имени, заметке, тегам, папке...">
      <select id="libFolder"><option value="">Все папки</option></select>
      <select id="libTag"><option value="">Все теги</option></select>
      <select id="libSort"><option value="new">Сначала новые</option><option value="old">Сначала старые</option><option value="name">По имени</option><option value="fav">Избранные сверху</option></select>
    </div>
    <div class="lib-controls" style="grid-template-columns:1fr">
      <label class="check inline" style="justify-self:start"><input type="checkbox" id="libFavOnly"> Только избранные персонажи</label>
    </div>
    <div class="library-list" id="people"></div>`;

  $('libSearch').value = libFilter.q;
  $('libSort').value = libFilter.sort;
  $('libFavOnly').checked = libFilter.fav;

  const folders = [...new Set(characters.map(c => c.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  $('libFolder').innerHTML = '<option value="">Все папки</option>' + folders.map(f => `<option value="${esc(f)}">${esc(f)}</option>`).join('');
  if (!folders.includes(libFilter.folder)) libFilter.folder = '';
  $('libFolder').value = libFilter.folder;

  const tags = [...new Set(characters.flatMap(c => c.tags || []))].sort((a, b) => a.localeCompare(b, 'ru'));
  $('libTag').innerHTML = '<option value="">Все теги</option>' + tags.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  if (!tags.includes(libFilter.tag)) libFilter.tag = '';
  $('libTag').value = libFilter.tag;

  $('addChar').onclick = newCharacter;
  $('libSearch').oninput = e => { libFilter.q = e.target.value; renderPeople(); };
  $('libFolder').onchange = e => { libFilter.folder = e.target.value; renderPeople(); };
  $('libTag').onchange = e => { libFilter.tag = e.target.value; renderPeople(); };
  $('libSort').onchange = e => { libFilter.sort = e.target.value; renderPeople(); };
  $('libFavOnly').onchange = e => { libFilter.fav = e.target.checked; renderPeople(); };
  $('libImportBtn').onclick = () => $('libImportFile').click();
  $('libImportFile').onchange = async e => {
    const files = [...e.target.files];
    e.target.value = '';
    let total = { added: 0, updated: 0, skipped: 0 };
    for (const file of files) {
      try {
        const parsed = JSON.parse(await file.text());
        const bundle = parsed && parsed.character ? { characters: [parsed.character] } : parsed;
        const res = importBundle(bundle);
        total.added += res.added; total.updated += res.updated; total.skipped += res.skipped;
      } catch (error) {
        toast('Не удалось прочитать файл: ' + file.name);
      }
    }
    persist();
    showLibrary();
    toast(`Импорт: добавлено ${total.added}, обновлено ${total.updated}, пропущено ${total.skipped}`);
  };

  $('people').addEventListener('click', onLibraryClick);
  renderPeople();
}

function onLibraryClick(e) {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;
  const id = btn.dataset.id;
  const c = characters.find(x => x.id === id);
  if (!c) return;
  if (act === 'open') openCharacter(id);
  else if (act === 'copy') {
    const text = buildPrompt(c.state, settings);
    copyText(text);
    pushHistory(c.name, text, clone(c.state), c.id);
  } else if (act === 'fav') {
    c.favorite = !c.favorite;
    persist();
    renderPeople();
  } else if (act === 'ver') openVersions(id);
  else if (act === 'md') downloadText(characterMarkdown(c), `character-${slug(c.name)}.md`);
  else if (act === 'json') exportCharacterJson(c);
  else if (act === 'del') {
    if (confirm(`Удалить персонажа «${c.name}» из библиотеки?`)) {
      characters = characters.filter(x => x.id !== id);
      if (currentCharId === id) currentCharId = null;
      persist();
      showLibrary();
      updateDirtyPill();
    }
  }
}

function renderPeople() {
  const people = $('people');
  if (!people) return;
  const q = (libFilter.q || '').toLowerCase();
  let arr = characters.filter(c => {
    if (libFilter.fav && !c.favorite) return false;
    if (libFilter.tag && !(c.tags || []).includes(libFilter.tag)) return false;
    if (libFilter.folder && (c.folder || '') !== libFilter.folder) return false;
    const hay = [c.name, c.note, c.folder || '', (c.tags || []).join(' ')].join(' ').toLowerCase();
    return hay.includes(q);
  });
  if (libFilter.sort === 'old') arr = arr.slice().sort((a, b) => a.updated - b.updated);
  else if (libFilter.sort === 'name') arr = arr.slice().sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  else if (libFilter.sort === 'fav') arr = arr.slice().sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || b.updated - a.updated);
  else arr = arr.slice().sort((a, b) => b.updated - a.updated);

  if (!arr.length) {
    people.innerHTML = `<div class="empty">${characters.length ? 'Ничего не найдено по фильтрам.' : 'Библиотека пока пуста. Создайте персонажа и сохраните его.'}</div>`;
    return;
  }
  people.innerHTML = arr.map(c => {
    const avatar = c.avatar
      ? `<img class="avatar" src="${c.avatar}" alt="">`
      : `<div class="avatar ph">${esc((c.name || '?').trim().charAt(0).toUpperCase())}</div>`;
    const tags = (c.folder ? `<span class="tag folder" title="Папка">🗀 ${esc(c.folder)}</span>` : '') + (c.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('');
    return `<div class="person">
      <div class="person-main">
        ${avatar}
        <div style="min-width:0">
          <strong><button class="fav-star ${c.favorite ? 'on' : ''}" data-act="fav" data-id="${c.id}" title="В избранные">${c.favorite ? '★' : '☆'}</button> ${esc(c.name)}</strong>
          <small>${esc(c.note || 'Персонаж')} · ${fmtDate(c.updated)}${(c.versions || []).length ? ` · версий: ${c.versions.length}` : ''}</small>
          ${tags ? `<div class="tagchips">${tags}</div>` : ''}
        </div>
      </div>
      <div class="person-actions">
        <button data-act="open" data-id="${c.id}">Открыть</button>
        <button data-act="copy" data-id="${c.id}" title="Скопировать промпт в буфер">Промпт</button>
        <button data-act="ver" data-id="${c.id}" title="История версий и сравнение">Версии${(c.versions || []).length ? ` (${c.versions.length})` : ''}</button>
        <button data-act="md" data-id="${c.id}" title="Экспорт карточки в Markdown">MD</button>
        <button data-act="json" data-id="${c.id}" title="Экспорт персонажа в JSON">JSON</button>
        <button class="danger" data-act="del" data-id="${c.id}" title="Удалить">×</button>
      </div>
    </div>`;
  }).join('');
}

function openVersions(id) {
  const c = characters.find(x => x.id === id);
  if (!c) return;
  const versions = c.versions || [];
  const html = `<p class="hint">Текущая версия: ${fmtDateTime(c.updated)} · сохранённых предыдущих версий: ${versions.length}</p>
    ${versions.length ? `<div class="ver-list" style="margin-top:10px">${versions.slice().reverse().map((v, ri) => {
      const idx = versions.length - 1 - ri;
      return `<div class="ver-item"><div><strong>${fmtDateTime(v.date)}</strong><small>${esc(v.note || 'без заметки')}</small></div>
        <div class="ver-actions"><button class="mini" data-vload="${idx}">Загрузить</button><button class="mini" data-vcmp="${idx}">Сравнить</button></div></div>`;
    }).join('')}</div>` : '<div class="empty" style="margin-top:10px">Предыдущих версий пока нет — они появятся при следующих сохранениях персонажа.</div>'}`;
  openInfo(`Версии: ${c.name}`, html, body => {
    body.querySelectorAll('[data-vload]').forEach(b => b.onclick = () => {
      const v = versions[+b.dataset.vload];
      state = normalizeState(v.state);
      currentCharId = c.id;
      savedBaseline = stateSig(normalizeState(c.state));
      undoStack = []; redoStack = []; undoKey = null;
      $('infoModal').classList.remove('show');
      page = 'editor';
      settings.lastPage = 'editor';
      setNav();
      showEditor();
      refreshPrompt();
      toast('Версия загружена — сохраните персонажа, чтобы применить');
    });
    body.querySelectorAll('[data-vcmp]').forEach(b => b.onclick = () => showCompare(c, versions[+b.dataset.vcmp]));
  });
}

function showCompare(c, v) {
  const cur = normalizeState(c.state);
  const old = normalizeState(v.state);
  const rows = [];
  for (const k of ALL_KEYS) {
    const a = old[k], b = cur[k];
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      rows.push(`<tr><td>${esc(labels[k] || k)}</td><td>${esc(displayVal(a) || '—')}</td><td>${esc(displayVal(b) || '—')}</td></tr>`);
    }
  }
  const html = `<div class="actions" style="margin-top:0"><button class="mini" id="verBack">← К списку версий</button></div>
    <h3 class="cmp-title">Версия от ${fmtDateTime(v.date)} → текущая сохранённая версия</h3>
    ${rows.length ? `<div class="table-wrap"><table class="cmp"><thead><tr><th>Поле</th><th>Версия</th><th>Текущая</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : '<div class="empty">Отличий нет.</div>'}`;
  $('infoBody').innerHTML = html;
  $('verBack').onclick = () => openVersions(c.id);
}

/* ================================================================== */
/* History & favorites                                                 */
/* ================================================================== */

function loadSnapshot(snap, charId, overrideText) {
  state = normalizeState(snap);
  currentCharId = charId && characters.some(c => c.id === charId) ? charId : null;
  const cur = currentCharId ? characters.find(c => c.id === currentCharId) : null;
  savedBaseline = cur ? stateSig(normalizeState(cur.state)) : stateSig(clone(defaults));
  undoStack = []; redoStack = []; undoKey = null;
  page = 'editor';
  settings.lastPage = 'editor';
  setNav();
  showEditor();
  refreshPrompt();
  if (overrideText) {
    $('prompt').value = overrideText;
    $('promptMeta').textContent = `${overrideText.length.toLocaleString('ru-RU')} символов · загружено из истории`;
  }
  persist();
}

function showHistory() {
  page = 'history';
  settings.lastPage = 'history';
  setNav();
  $('main').innerHTML = `<div class="workhead"><div><h1>История промптов</h1><p>Последние сохранённые и скопированные версии. «Открыть» восстанавливает и настройки персонажа, и текст.</p></div><button id="clearHistory" class="danger">Очистить историю</button></div>
    <div class="library-list" id="historyList"></div>`;
  const list = history.slice().reverse().map((h, ri) => {
    const idx = history.length - 1 - ri;
    return `<div class="person"><div class="person-main"><div><strong>${esc(h.name || 'Без названия')}</strong><small>${fmtDateTime(h.date)} · ${(h.text || '').length} символов${h.state ? ' · есть снимок настроек' : ''}</small></div></div>
      <div class="person-actions"><button data-hopen="${idx}">Открыть</button><button data-hcopy="${idx}">Копировать</button></div></div>`;
  }).join('');
  $('historyList').innerHTML = list || '<div class="empty">История появится после сохранения или копирования промптов.</div>';
  $('clearHistory').onclick = () => { if (confirm('Очистить историю?')) { history = []; persist(); showHistory(); } };
  document.querySelectorAll('[data-hopen]').forEach(b => b.onclick = () => {
    const h = history[+b.dataset.hopen];
    if (!h) return;
    if (h.state) loadSnapshot(h.state, h.charId, h.text);
    else { $('prompt').value = h.text || ''; toast('Промпт загружен из истории'); }
  });
  document.querySelectorAll('[data-hcopy]').forEach(b => b.onclick = () => { const h = history[+b.dataset.hcopy]; if (h) copyText(h.text); });
}

function showFavorites() {
  page = 'favorites';
  settings.lastPage = 'favorites';
  setNav();
  const emptyText = '<div class="empty">Пока нет избранных промптов.</div>';
  $('main').innerHTML = `<div class="workhead"><div><h1>Избранное</h1><p>Текстовые запросы, отмеченные сердечком.</p></div></div><div class="library-list" id="favList"></div>`;
  const list = favorites.slice().reverse().map((f, ri) => {
    const idx = favorites.length - 1 - ri;
    return `<div class="person"><div class="person-main"><div><strong>${esc(f.name || 'Избранный промпт')}</strong><small>${fmtDateTime(f.date)} · ${(f.text || '').length} символов</small></div></div>
      <div class="person-actions"><button data-favopen="${idx}">Открыть</button><button class="danger" data-favdel="${idx}">×</button></div></div>`;
  }).join('');
  $('favList').innerHTML = list || emptyText;
  document.querySelectorAll('[data-favopen]').forEach(b => b.onclick = () => {
    const f = favorites[+b.dataset.favopen];
    if (!f) return;
    if (f.state) loadSnapshot(f.state, f.charId, f.text);
    else { $('prompt').value = f.text || ''; toast('Промпт загружен'); }
  });
  document.querySelectorAll('[data-favdel]').forEach(b => b.onclick = () => { favorites.splice(+b.dataset.favdel, 1); persist(); showFavorites(); });
}

/* ================================================================== */
/* Batch generation                                                    */
/* ================================================================== */

const HEADER_ALIASES = {
  'имя': 'name', 'name': 'name', 'возраст': 'age', 'age': 'age', 'внешность': 'ethnicity', 'ethnicity': 'ethnicity',
  'рост': 'height', 'height': 'height', 'вес': 'weight', 'weight': 'weight', 'волосы': 'hair', 'hair': 'hair',
  'глаза': 'eyes', 'eyes': 'eyes', 'фигура': 'body', 'телосложение': 'body', 'body': 'body', 'одежда': 'outfit', 'outfit': 'outfit',
  'обувь': 'shoes', 'shoes': 'shoes', 'сцена': 'scene', 'scene': 'scene', 'поза': 'pose', 'pose': 'pose',
  'занятие': 'activity', 'activity': 'activity', 'выражение': 'expression', 'expression': 'expression',
  'характер': 'personality', 'personality': 'personality', 'профессия': 'job', 'job': 'job',
  'стиль': 'style', 'style': 'style', 'освещение': 'lighting', 'lighting': 'lighting', 'заметка': 'note', 'note': 'note'
};

function parseCSV(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
  const delim = lines[0].split(';').length >= lines[0].split(',').length ? ';' : ',';
  const splitLine = line => {
    const out = [];
    let cur = '', quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted;
      } else if (ch === delim && !quoted) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitLine(lines[0]).map(h => HEADER_ALIASES[h.trim().toLowerCase()] || h.trim().toLowerCase());
  return lines.slice(1).map(line => {
    const cells = splitLine(line);
    const row = {};
    headers.forEach((h, i) => { if (h && cells[i] !== undefined && cells[i] !== '') row[h] = cells[i]; });
    return row;
  }).filter(r => Object.keys(r).length);
}

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    let c = (crc ^ buf[i]) & 0xFF;
    for (let k = 0; k < 8; k++) c = (c & 1) ? ((c >>> 1) ^ 0xEDB88320) : (c >>> 1);
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function makeZip(files) {
  const enc = new TextEncoder();
  const chunks = [], central = [];
  let offset = 0;
  for (const file of files) {
    const nameBuf = enc.encode(file.name);
    const data = enc.encode(file.text);
    const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
    lh.setUint16(26, nameBuf.length, true); lh.setUint16(28, 0, true);
    chunks.push(new Uint8Array(lh.buffer), nameBuf, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
    ch.setUint16(28, nameBuf.length, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const centralSize = central.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

function batchBlocks(list) {
  return list.map((v, i) => `ВАРИАНТ ${String(i + 1).padStart(2, '0')}${v.title ? ` — ${v.title}` : ''}\n\n${v.text}`).join('\n\n' + '='.repeat(55) + '\n\n');
}

function showBatch() {
  page = 'batch';
  settings.lastPage = 'batch';
  setNav();
  lastBatch = [];
  $('main').innerHTML = `<div class="workhead"><div><h1>Пакетная генерация</h1><p>Серия промптов со случайным разнообразием или из CSV-таблицы.</p></div></div>
    <div class="fieldgrid">
      <div class="field"><label for="batchCount">Количество вариантов</label><select id="batchCount"><option>5</option><option selected>10</option><option>20</option><option>50</option></select></div>
      <div class="field"><label for="batchVar">Степень разнообразия</label><select id="batchVar"><option value="high" selected>Максимальное разнообразие</option><option value="balanced">Сбалансированное разнообразие</option><option value="subtle">Небольшие изменения</option></select></div>
      <div class="field"><label for="batchFormat">Формат промптов</label><select id="batchFormat"><option value="full">Подробный (EN)</option><option value="short">Краткий (EN)</option><option value="sd">SD-теги</option><option value="mj">Midjourney</option></select></div>
      <div class="field"><label for="batchAspect">Формат кадра (для Midjourney)</label><select id="batchAspect"><option value="2:3">2:3</option><option value="3:4">3:4</option><option value="1:1">1:1</option><option value="16:9">16:9</option><option value="9:16">9:16</option></select></div>
    </div>
    <p class="hint">«Небольшие изменения» меняют волосы, одежду и место действия. «Сбалансированное разнообразие» — возраст, внешность, глаза, волосы, макияж, фигуру, одежду, обувь, сцену и позу. «Максимальное разнообразие» случайно меняет все параметры: пол, имя, возраст, рост, вес, черты лица, кожу, причёску, макияж, фигуру, гардероб, аксессуары, характер, биографию, работу, сцену, позу, камеру, свет, стиль и качество. Соседние варианты не повторяют друг друга. Стиль изображения, поле «Исключить» и дополнительные пожелания сохраняются из конструктора. CSV-колонки: name; age; ethnicity; hair; eyes; body; outfit; shoes; scene; pose; activity; expression; job; style; lighting.</p>
    <div class="actions">
      <button class="primary" id="makeBatch">Создать пакет</button>
      <button id="batchCsvBtn">Пакет из CSV…</button>
      <input type="file" id="batchCsvFile" accept=".csv,.txt" class="hide">
    </div>
    <div class="field" style="margin-top:16px"><label for="batchResult">Результат</label><textarea id="batchResult" style="min-height:260px" placeholder="Пакет промптов появится здесь..."></textarea></div>
    <div class="actions"><button id="copyBatch">Копировать пакет</button><button id="saveBatch">Скачать TXT</button><button id="zipBatch">Скачать ZIP</button></div>`;
  $('batchFormat').value = ['full', 'short', 'sd', 'mj'].includes(settings.promptFormat) ? settings.promptFormat : 'full';
  $('batchAspect').value = settings.mjAspect || '2:3';

  const opts = () => ({ promptFormat: $('batchFormat').value, promptLang: 'en', mjAspect: $('batchAspect').value });

  $('makeBatch').onclick = () => {
    const n = +$('batchCount').value;
    const vars = $('batchVar').value;
    const keys = batchRandomKeys(vars);
    const o = opts();
    const out = [];
    let prev = null;
    for (let i = 0; i < n; i++) {
      const s = normalizeState(state);
      randomizeState(s, keys, { prev });
      prev = s;
      out.push({ title: s.name || '', text: buildPrompt(s, o) });
    }
    lastBatch = out;
    $('batchResult').value = batchBlocks(out);
    toast(`Создано вариантов: ${out.length}`);
  };

  $('batchCsvBtn').onclick = () => $('batchCsvFile').click();
  $('batchCsvFile').onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const rows = parseCSV(await f.text());
      if (!rows.length) { toast('В CSV не найдено строк с данными'); return; }
      const o = opts();
      const out = rows.map(row => {
        const s = normalizeState(state);
        for (const [key, value] of Object.entries(row)) {
          if (key === 'note') continue;
          if (!(key in s)) continue;
          s[key] = enOptions[value] || value;
        }
        return { title: s.name || row.name || '', text: buildPrompt(s, o) };
      });
      lastBatch = out;
      $('batchResult').value = batchBlocks(out);
      toast(`Загружено строк из CSV: ${out.length}`);
    } catch (error) {
      toast('Не удалось прочитать CSV-файл');
    }
  };

  $('copyBatch').onclick = () => copyText($('batchResult').value);
  $('saveBatch').onclick = () => downloadText($('batchResult').value, 'character-studio-batch.txt');
  $('zipBatch').onclick = () => {
    if (!lastBatch.length) { toast('Сначала создайте пакет'); return; }
    const files = lastBatch.map((v, i) => ({ name: `variant-${String(i + 1).padStart(2, '0')}.txt`, text: `ВАРИАНТ ${String(i + 1).padStart(2, '0')}${v.title ? ` — ${v.title}` : ''}\n\n${v.text}\n` }));
    downloadBlob('character-studio-batch.zip', makeZip(files));
    toast('ZIP-архив сформирован');
  };
}

/* ================================================================== */
/* Character sheet page (angles & expressions)                         */
/* ================================================================== */

function sheetPrompts() {
  const base = normalizeState(state);
  const fmt = settings.promptFormat;
  const o = { promptFormat: supportsLang(fmt) ? fmt : 'full', promptLang: settings.promptLang === 'ru' ? 'ru' : 'en', mjAspect: settings.mjAspect };
  const ru = o.promptLang === 'ru';
  const angles = [
    { title: ru ? 'Фронтальный план (полный рост)' : 'Front view (full body)', pose: 'Standing naturally, facing the camera directly, full body, relaxed neutral pose, arms at sides', activity: 'Character reference pose' },
    { title: ru ? 'Профиль (вид сбоку, 90°)' : 'Side view (90° profile)', pose: 'Standing upright in a strict side profile view (90 degrees), full body, arms relaxed at sides', activity: 'Character reference pose' },
    { title: ru ? 'Три четверти' : 'Three-quarter view', pose: 'Standing in a three-quarter view, body angled about 45 degrees to the camera, full body, relaxed pose', activity: 'Character reference pose' },
    { title: ru ? 'Спина (вид сзади)' : 'Back view', pose: 'Standing with back to the camera, looking away, full body, relaxed posture', activity: 'Character reference pose' },
    { title: ru ? 'Крупный портрет' : 'Close-up portrait', pose: 'Head-and-shoulders close-up portrait, facing the camera, relaxed natural expression', camera: 'Portrait, eye-level camera, 85mm lens', activity: 'Portrait session' }
  ];
  const out = angles.map(a => {
    const s = clone(base);
    s.pose = a.pose;
    s.activity = a.activity;
    if (a.camera) s.camera = a.camera;
    return { title: a.title, text: buildPrompt(s, o) };
  });
  const exp = clone(base);
  exp.scene = 'Plain neutral studio background';
  exp.pose = 'Character expression sheet, 2x3 grid of six head-and-shoulders portraits of the same character with identical appearance, hairstyle and outfit, showing six expressions: neutral, gentle smile, serious, surprised, laughing, thoughtful';
  exp.activity = 'Expression reference sheet';
  exp.camera = 'Grid layout with consistent framing and lighting, identical character design in every cell';
  exp.lighting = 'Soft even studio lighting';
  out.push({ title: ru ? 'Лист эмоций (сетка 2×3)' : 'Expression sheet (2×3 grid)', text: buildPrompt(exp, o) });
  return out;
}

function showSheet() {
  page = 'sheet';
  settings.lastPage = 'sheet';
  setNav();
  const items = sheetPrompts();
  $('main').innerHTML = `<div class="workhead"><div><h1>Ракурсы и эмоции</h1><p>Набор промптов для консистентного персонажа: виды спереди, сбоку, сзади, портрет и лист эмоций. Используются текущие настройки из конструктора.</p></div>
      <button class="primary" id="sheetRefresh">↻ Обновить</button></div>
    <div class="field"><label for="sheetResult">Промпты (${items.length})</label><textarea id="sheetResult" style="min-height:420px" spellcheck="false"></textarea></div>
    <div class="actions"><button class="primary" id="sheetCopy">Копировать все</button><button id="sheetTxt">Скачать TXT</button></div>`;
  $('sheetResult').value = items.map((it, i) => `ВАРИАНТ ${String(i + 1).padStart(2, '0')} — ${it.title}\n\n${it.text}`).join('\n\n' + '='.repeat(55) + '\n\n');
  $('sheetRefresh').onclick = showSheet;
  $('sheetCopy').onclick = () => copyText($('sheetResult').value);
  $('sheetTxt').onclick = () => downloadText($('sheetResult').value, 'character-sheet.txt');
}

/* ================================================================== */
/* Group scenes                                                        */
/* ================================================================== */

const GROUP_RELATIONS = {
  friends: { en: 'close friends who genuinely enjoy spending time together', ru: 'близкие друзья, которым искренне хорошо вместе' },
  couple: { en: 'a loving couple in a long-term relationship', ru: 'любящая пара в длительных отношениях' },
  family: { en: 'close family members (sisters, brothers or cousins)', ru: 'близкие родственники (сёстры, братья или кузены)' },
  colleagues: { en: 'colleagues and work partners', ru: 'коллеги и рабочие партнёры' },
  rivals: { en: 'friendly rivals with a playful tension between them', ru: 'дружеские соперники с лёгким игривым напряжением' },
  strangers: { en: 'strangers who have just met and are getting acquainted', ru: 'незнакомцы, которые только что познакомились' },
  custom: { en: '', ru: '' }
};

const GROUP_RELATION_LABELS = {
  friends: 'Друзья', couple: 'Пара', family: 'Семья / родственники', colleagues: 'Коллеги',
  rivals: 'Соперники', strangers: 'Незнакомцы', custom: 'Свои отношения…'
};

const GROUP_COMPOSITIONS = {
  medium: { en: 'Medium group shot at eye level, characters arranged naturally at slightly different depths, 50mm lens, everyone clearly visible and in focus', ru: 'Средний групповой план на уровне глаз, персонажи естественно расположены на разной глубине, объектив 50 мм, все хорошо видны и в фокусе' },
  full: { en: 'Full-body group shot, camera at chest height, 50mm lens, characters standing naturally next to each other with realistic spacing', ru: 'Групповой план в полный рост, камера на уровне груди, объектив 50 мм, персонажи естественно стоят рядом с реалистичным расстоянием' },
  candid: { en: 'Candid lifestyle group photo, slightly informal framing, natural interaction and eye contact between characters, 35mm lens', ru: 'Естественная жизненная групповая фотография, слегка неформальное кадрирование, живое взаимодействие и зрительный контакт между персонажами, объектив 35 мм' }
};

const GROUP_COMPOSITION_LABELS = {
  medium: 'Средний групповой план (50 мм)', full: 'Полный рост в ряд (50 мм)', candid: 'Живая компания (35 мм)'
};

const groupDraft = {
  ids: [], relation: 'friends', relationCustom: '', scene: 'Cozy modern apartment interior',
  activity: 'Spending time together, talking and laughing naturally', composition: 'medium',
  format: 'full', lang: 'en', extra: ''
};

function charSummary(s, lang) {
  const ru = lang === 'ru';
  const t = v => (ru ? (ruOptions[v] || v) : v) || '';
  const isMan = s.charType === 'man';
  const head = ru
    ? `${isMan ? 'взрослый мужчина' : 'взрослая женщина'}, возраст ${t(s.age)}, ${t(s.ethnicity)}`
    : `adult ${isMan ? 'man' : 'woman'}, age ${t(s.age)}, ${t(s.ethnicity)}`;
  const bits = ru ? [
    `лицо: ${t(s.face)}`, `глаза: ${t(s.eyes)}, ${t(s.eyeShape)}`,
    `волосы: ${t(s.hair)}, ${t(s.hairStyle)}`, `кожа: ${t(s.skin)}`, `фигура: ${t(s.body)}`,
    `одежда: ${t(s.outfit)}${s.shoes ? `, ${t(s.shoes)}` : ''}`,
    `украшения и детали: ${t(s.accessories)}`, `выражение лица: ${t(s.expression)}`
  ] : [
    `face: ${t(s.face)}`, `eyes: ${t(s.eyes)}, ${t(s.eyeShape)}`,
    `hair: ${t(s.hair)}, ${t(s.hairStyle)}`, `skin: ${t(s.skin)}`, `build: ${t(s.body)}`,
    `outfit: ${t(s.outfit)}${s.shoes ? `, ${t(s.shoes)}` : ''}`,
    `accessories and details: ${t(s.accessories)}`, `expression: ${t(s.expression)}`
  ];
  return `${head}; ${bits.join('; ')}`;
}

function groupRelationText(g, lang) {
  if (g.relation === 'custom') {
    const custom = String(g.relationCustom || '').trim();
    return custom || (lang === 'ru' ? 'товарищи по общему делу' : 'companions sharing the same activity');
  }
  const rel = GROUP_RELATIONS[g.relation] || GROUP_RELATIONS.friends;
  return rel[lang === 'ru' ? 'ru' : 'en'];
}

function buildGroupPrompt(chars, draft = groupDraft) {
  if (!Array.isArray(chars) || !chars.length) return '';
  const g = { ...groupDraft, ...(draft || {}) };
  const lang = g.lang === 'ru' ? 'ru' : 'en';
  const ru = lang === 'ru';
  const states = chars.map(c => normalizeState(c.state));
  const first = states[0];
  const n = chars.length;
  const styleWord = (STYLE_INTRO[first.artStyle] || STYLE_INTRO.photorealistic)[ru ? 'ru' : 'en'];
  const relation = groupRelationText(g, lang);
  const comp = (GROUP_COMPOSITIONS[g.composition] || GROUP_COMPOSITIONS.medium)[ru ? 'ru' : 'en'];
  const tr = v => (ru ? (ruOptions[v] || v) : v) || '';
  const scene = tr(g.scene);
  const activity = tr(g.activity);
  const lighting = tr(first.lighting);
  const photoStyle = tr(first.style);
  const quality = tr(first.quality);
  const people = chars.map((c, i) => {
    const label = c.name || (ru ? `Персонаж ${i + 1}` : `Character ${i + 1}`);
    return `${i + 1}. ${label} — ${charSummary(states[i], lang)}.`;
  });
  const neg = negativePrompt(first);

  if (g.format === 'short') {
    if (ru) {
      const bits = [
        `${cap(styleWord)} групповой сцены с ${n} визуально разными вымышленными персонажами`,
        `Отношения: ${relation}`, `Персонажи: ${people.map(p => p.replace(/^\d+\.\s*/, '')).join(' ')}`,
        `Место: ${scene}`, `Занятие: ${activity}`, comp, `Освещение: ${lighting}`, `Стиль: ${photoStyle}`, quality,
        'Каждый персонаж сохраняет свою внешность, причёску и одежду; лица и тела не сливаются, лишних людей нет; естественные кисти с пятью пальцами',
        `Исключить: ${neg}`
      ];
      return bits.filter(Boolean).join('. ').replace(/\.\s*\./g, '.') + '.';
    }
    const bits = [
      `${cap(styleWord)} of a group scene with ${n} visually distinct fictional characters`,
      `Relationship: ${relation}`, `Characters: ${people.map(p => p.replace(/^\d+\.\s*/, '')).join(' ')}`,
      `Location: ${scene}`, `Activity: ${activity}`, comp, `Lighting: ${lighting}`, `Style: ${photoStyle}`, quality,
      'Each character keeps their own exact face, hair, body and outfit; no merged faces, fused bodies, duplicated people or extra figures; natural five-fingered hands',
      `Avoid: ${neg}`
    ];
    return bits.filter(Boolean).join('. ').replace(/\.\s*\./g, '.') + '.';
  }

  if (ru) {
    let p = `Создай ${styleWord} с групповой сценой, в которой участвуют ${n} визуально разных вымышленных персонажей.\n\nПЕРСОНАЖИ\n${people.join('\n')}`;
    p += `\n\nОТНОШЕНИЯ И ВЗАИМОДЕЙСТВИЕ\n${cap(relation)}. Персонажи взаимодействуют естественно, смотрят друг на друга или в камеру, их позы и жесты согласованы между собой.`;
    p += `\n\nСЦЕНА И КОМПОЗИЦИЯ\nМесто действия: ${scene}. Занятие: ${activity}. ${comp}. Освещение: ${lighting}. Стиль: ${photoStyle}. Качество: ${quality}.`;
    p += `\n\nСОГЛАСОВАННОСТЬ И АНАТОМИЯ\nКаждый персонаж сохраняет ровно свою внешность, возраст, причёску, телосложение и одежду из списка выше. Никакие два персонажа не выглядят одинаково; без слитых лиц, сросшихся тел, клонов и лишних людей. Естественные кисти с пятью пальцами, реалистичные пропорции, правдоподобные контакты и расстояние между фигурами.`;
    p += `\n\nИСКЛЮЧИТЬ\n${neg}, merged faces, cloned faces, duplicated people, extra people, fused bodies`;
    if (g.extra) p += `\n\nДОПОЛНИТЕЛЬНЫЕ ПОЖЕЛАНИЯ\n${g.extra}`;
    p += `\n\n${finalLineRu(first, true)}`;
    return p;
  }

  let p = `Create a ${styleWord} of a group scene with ${n} visually distinct fictional characters.\n\nCHARACTERS\n${people.join('\n')}`;
  p += `\n\nRELATIONSHIP AND INTERACTION\n${cap(relation)}. They interact naturally, look at each other or at the camera, and their poses and gestures feel connected and believable.`;
  p += `\n\nSCENE AND COMPOSITION\nLocation: ${scene}. Activity: ${activity}. ${comp}. Lighting: ${lighting}. Style: ${photoStyle}. Quality: ${quality}.`;
  p += `\n\nCONSISTENCY AND ANATOMY\nEvery character keeps exactly their own face, age, hairstyle, body type and outfit from the list above. No two characters look alike; no merged faces, fused bodies, clones or extra people. Natural hands with five fingers, realistic proportions, plausible spacing and contact between figures.`;
  p += `\n\nMUST NOT INCLUDE\n${neg}, merged faces, cloned faces, duplicated people, extra people, fused bodies`;
  if (g.extra) p += `\n\nADDITIONAL USER REQUIREMENTS\n${g.extra}`;
  p += `\n\n${finalLineEn(first, true)}`;
  return p;
}

function showGroup() {
  page = 'group';
  settings.lastPage = 'group';
  setNav();
  groupDraft.ids = (groupDraft.ids || []).filter(id => characters.some(c => c.id === id));
  const selected = groupDraft.ids;
  const listHtml = characters.length
    ? characters.map(c => {
        const av = c.avatar ? `<img src="${c.avatar}" alt="">` : `<span class="avph">${esc((c.name || '?').trim().charAt(0).toUpperCase())}</span>`;
        const meta = [c.folder, (c.tags || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ');
        return `<label class="checkitem"><input type="checkbox" data-gid="${c.id}" ${selected.includes(c.id) ? 'checked' : ''}>${av}<span>${esc(c.name)}</span><small>${esc(meta)}</small></label>`;
      }).join('')
    : '<div class="empty">В библиотеке пока нет персонажей. Сохраните хотя бы двух, чтобы собрать групповую сцену.</div>';

  $('main').innerHTML = `<div class="workhead"><div><h1>Групповые сцены</h1><p>Соберите несколько сохранённых персонажей в один кадр: отношения, место, занятие и композиция.</p></div></div>
    <div class="two-col">
      <div class="card">
        <h3>Персонажи <span class="hint" id="groupCount" style="text-transform:none;letter-spacing:0"></span></h3>
        <div class="checklist-tools"><button type="button" class="mini" id="groupAll">Выбрать всех</button><button type="button" class="mini" id="groupNone">Снять выбор</button></div>
        <div class="checklist" id="groupList">${listHtml}</div>
      </div>
      <div class="card">
        <h3>Сцена</h3>
        <div class="fieldgrid">
          <div class="field"><label for="groupRelation">Отношения</label><select id="groupRelation">${Object.keys(GROUP_RELATIONS).map(k => `<option value="${k}">${esc(GROUP_RELATION_LABELS[k] || k)}</option>`).join('')}</select></div>
          <div class="field"><label for="groupComposition">Композиция</label><select id="groupComposition">${Object.keys(GROUP_COMPOSITIONS).map(k => `<option value="${k}">${esc(GROUP_COMPOSITION_LABELS[k] || k)}</option>`).join('')}</select></div>
          <div class="field full hide" id="groupCustomWrap"><label for="groupRelationCustom">Свои отношения (EN для английского промпта)</label><input id="groupRelationCustom" value="${esc(groupDraft.relationCustom || '')}" placeholder="например: childhood friends who grew up together"></div>
          <div class="field"><label for="groupScene">Место действия (EN)</label><input id="groupScene" value="${esc(groupDraft.scene || '')}"></div>
          <div class="field"><label for="groupActivity">Занятие (EN)</label><input id="groupActivity" value="${esc(groupDraft.activity || '')}"></div>
          <div class="field full"><label for="groupExtra">Дополнительные пожелания (EN)</label><input id="groupExtra" value="${esc(groupDraft.extra || '')}"></div>
          <div class="field"><label for="groupFormat">Формат</label><select id="groupFormat"><option value="full">Подробный</option><option value="short">Краткий</option></select></div>
          <div class="field"><label for="groupLang">Язык</label><select id="groupLang"><option value="en">English</option><option value="ru">Русский</option></select></div>
        </div>
      </div>
    </div>
    <div class="field" style="margin-top:14px"><label for="groupResult">Готовый промпт</label><textarea id="groupResult" style="min-height:300px" spellcheck="false"></textarea></div>
    <div class="actions"><button class="primary" id="groupCopy">⧉ Копировать</button><button id="groupTxt">↓ Скачать TXT</button></div>
    <p class="hint">В промпт попадают внешность, причёска, одежда и детали выбранных персонажей. Для русского языка известные значения переводятся автоматически; поля «Место действия» и «Занятие» удобнее заполнять по-английски.</p>`;

  $('groupRelation').value = GROUP_RELATIONS[groupDraft.relation] ? groupDraft.relation : 'friends';
  $('groupComposition').value = GROUP_COMPOSITIONS[groupDraft.composition] ? groupDraft.composition : 'medium';
  $('groupFormat').value = groupDraft.format === 'short' ? 'short' : 'full';
  $('groupLang').value = groupDraft.lang === 'ru' ? 'ru' : 'en';
  $('groupCustomWrap').classList.toggle('hide', groupDraft.relation !== 'custom');

  const refresh = () => {
    const chosen = characters.filter(c => groupDraft.ids.includes(c.id));
    $('groupCount').textContent = `— выбрано: ${chosen.length}`;
    const out = chosen.length >= 2 ? buildGroupPrompt(chosen, groupDraft) : '';
    $('groupResult').value = out || (characters.length < 2
      ? 'Сохраните в библиотеку хотя бы двух персонажей.'
      : 'Выберите двух или более персонажей слева — промпт появится здесь.');
    $('groupResult').readOnly = !out;
    $('groupCopy').disabled = !out;
    $('groupTxt').disabled = !out;
  };

  $('groupList').addEventListener('change', e => {
    const cb = e.target.closest('input[data-gid]');
    if (!cb) return;
    const id = cb.dataset.gid;
    if (cb.checked) {
      if (!groupDraft.ids.includes(id)) groupDraft.ids.push(id);
    } else {
      groupDraft.ids = groupDraft.ids.filter(x => x !== id);
    }
    refresh();
  });
  $('groupAll').onclick = () => { groupDraft.ids = characters.map(c => c.id); showGroup(); };
  $('groupNone').onclick = () => { groupDraft.ids = []; showGroup(); };

  const bindInput = (id, prop) => $(id).addEventListener('input', e => { groupDraft[prop] = e.target.value; refresh(); });
  const bindSelect = (id, prop) => $(id).addEventListener('change', e => {
    groupDraft[prop] = e.target.value;
    if (id === 'groupRelation') $('groupCustomWrap').classList.toggle('hide', e.target.value !== 'custom');
    refresh();
  });
  bindSelect('groupRelation', 'relation');
  bindSelect('groupComposition', 'composition');
  bindSelect('groupFormat', 'format');
  bindSelect('groupLang', 'lang');
  bindInput('groupRelationCustom', 'relationCustom');
  bindInput('groupScene', 'scene');
  bindInput('groupActivity', 'activity');
  bindInput('groupExtra', 'extra');

  $('groupCopy').onclick = () => {
    const text = $('groupResult').value;
    copyText(text);
    pushHistory('Групповая сцена', text, null, null);
  };
  $('groupTxt').onclick = () => downloadText($('groupResult').value, 'group-scene-prompt.txt');
  refresh();
}

/* ================================================================== */
/* ComfyUI generation                                                  */
/* ================================================================== */

const COMFY_SAMPLERS = ['euler', 'euler_ancestral', 'dpmpp_2m', 'dpmpp_2m_sde', 'dpmpp_sde', 'heun', 'lms', 'ddim', 'uni_pc'];
const COMFY_SCHEDULERS = ['normal', 'karras', 'exponential', 'sgm_uniform', 'simple', 'ddim_uniform', 'beta'];
const genState = {
  busy: false, abort: false, promptId: null, images: [], message: { html: '', cls: '' },
  autoPositive: '', autoNegative: '', clientId: '', checkpointsLoaded: false
};
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const cleanIpcError = error => String(error && error.message ? error.message : error).replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '');

function comfyClient() {
  return window.studio && window.studio.comfy ? window.studio.comfy : null;
}

function comfySettings() {
  if (!settings.comfy || typeof settings.comfy !== 'object') settings.comfy = clone(defaultSettings.comfy);
  else settings.comfy = { ...clone(defaultSettings.comfy), ...settings.comfy };
  return settings.comfy;
}

async function comfyCall(payload) {
  const client = comfyClient();
  if (!client) throw new Error('Раздел доступен только в настольном приложении');
  try {
    return (await client.request(payload)) || {};
  } catch (error) {
    throw new Error(cleanIpcError(error));
  }
}

function comfyBase() {
  return String((settings.comfy && settings.comfy.base) || defaultSettings.comfy.base).trim().replace(/\/+$/, '');
}

function clampInt(value, min, max, fallback) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function clampNum(value, min, max, fallback) {
  const n = parseFloat(String(value).replace(',', '.'));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function genAutoText() {
  const src = (settings.comfy && settings.comfy.promptSource) || 'sd';
  const fmt = src === 'full' ? 'full' : src === 'short' ? 'short' : 'sd';
  return {
    positive: buildPrompt(state, { promptFormat: fmt, promptLang: 'en', mjAspect: settings.mjAspect }),
    negative: negativePrompt(state)
  };
}

function syncGenerateInputs(force) {
  if (page !== 'generate') return;
  const pos = $('genPositive'), neg = $('genNegative');
  if (!pos || !neg) return;
  const auto = genAutoText();
  if (force || !pos.value.trim() || pos.value === genState.autoPositive) pos.value = auto.positive;
  if (force || !neg.value.trim() || neg.value === genState.autoNegative) neg.value = auto.negative;
  genState.autoPositive = auto.positive;
  genState.autoNegative = auto.negative;
}

function setGenStatus(html, cls = '') {
  genState.message = { html: String(html || ''), cls };
  const el = $('genStatus');
  if (el) {
    el.className = 'gen-status' + (cls ? ' ' + cls : '');
    el.innerHTML = genState.message.html;
  }
}

function saveGenSettings() {
  if (!$('genBase')) return;
  const c = comfySettings();
  c.base = $('genBase').value.trim() || defaultSettings.comfy.base;
  c.checkpoint = $('genCkpt').value || c.checkpoint || '';
  c.width = clampInt($('genWidth').value, 64, 4096, 768);
  c.height = clampInt($('genHeight').value, 64, 4096, 1152);
  c.steps = clampInt($('genSteps').value, 1, 150, 25);
  c.cfg = clampNum($('genCfg').value, 0, 30, 6.5);
  c.sampler = $('genSampler').value;
  c.scheduler = $('genScheduler').value;
  c.seed = clampInt($('genSeed').value, -1, 2147483647, -1);
  c.promptSource = $('genSource').value;
  persist();
}

function buildComfyGraph(p) {
  return {
    1: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: p.checkpoint } },
    2: { class_type: 'CLIPTextEncode', inputs: { text: p.positive, clip: [1, 1] } },
    3: { class_type: 'CLIPTextEncode', inputs: { text: p.negative, clip: [1, 1] } },
    4: { class_type: 'EmptyLatentImage', inputs: { width: p.width, height: p.height, batch_size: 1 } },
    5: {
      class_type: 'KSampler',
      inputs: {
        seed: p.seed, steps: p.steps, cfg: p.cfg, sampler_name: p.sampler, scheduler: p.scheduler,
        denoise: 1, model: [1, 0], positive: [2, 0], negative: [3, 0], latent_image: [4, 0]
      }
    },
    6: { class_type: 'VAEDecode', inputs: { samples: [5, 0], vae: [1, 2] } },
    7: { class_type: 'SaveImage', inputs: { filename_prefix: 'character-studio', images: [6, 0] } }
  };
}

async function checkComfy() {
  if (!comfyClient()) { setGenStatus('Раздел доступен только в настольном приложении', 'error'); return false; }
  if (!$('genStatus')) return false;
  const cs = comfySettings();
  cs.base = ($('genBase').value.trim() || defaultSettings.comfy.base).replace(/\/+$/, '');
  const base = cs.base;
  setGenStatus('<span class="spin"></span>Проверяю соединение с ComfyUI…');
  try {
    const stats = await comfyCall({ base, path: '/system_stats' });
    const sys = (stats.json && stats.json.system) || {};
    const devices = (stats.json && stats.json.devices) || [];
    const dev = devices[0] || {};
    const info = [sys.comfyui_version ? `ComfyUI ${sys.comfyui_version}` : 'ComfyUI', dev.name || dev.type || ''].filter(Boolean).join(' · ');
    const cps = await comfyCall({ base, path: '/object_info/CheckpointLoaderSimple' });
    let list = [];
    try {
      list = cps.json.CheckpointLoaderSimple.input.required.ckpt_name[0] || [];
    } catch (error) {
      list = [];
    }
    const sel = $('genCkpt');
    if (sel) {
      const current = cs.checkpoint;
      const opts = list.slice();
      if (current && !opts.includes(current)) opts.unshift(current);
      sel.innerHTML = opts.length
        ? opts.map(n => `<option value="${esc(n)}" ${n === current ? 'selected' : ''}>${esc(n)}</option>`).join('')
        : '<option value="">— чекпойнты не найдены —</option>';
      if (current && opts.includes(current)) sel.value = current;
      else if (opts.length) {
        sel.value = opts[0];
        cs.checkpoint = opts[0];
      } else {
        cs.checkpoint = '';
      }
    }
    genState.checkpointsLoaded = true;
    persist();
    if (!list.length) {
      setGenStatus(`${esc(info)} · соединение есть, но чекпойнты не найдены (проверьте models/checkpoints)`, 'error');
    } else {
      setGenStatus(`${esc(info)} · чекпойнтов: ${list.length}`, 'ok');
    }
    return true;
  } catch (error) {
    genState.checkpointsLoaded = false;
    setGenStatus('Не удалось подключиться: ' + esc(cleanIpcError(error)), 'error');
    return false;
  }
}

function renderGenImages() {
  const box = $('genResults');
  if (!box) return;
  if (!genState.images.length) { box.innerHTML = ''; return; }
  box.innerHTML = genState.images.map((img, i) => `<figure>
      <img src="${img.dataUrl}" alt="Результат генерации">
      <figcaption><span>${esc(img.filename || 'image.png')} · seed ${esc(img.seed)}</span><button class="mini" data-gsave="${i}" title="Скачать изображение">↓</button></figcaption>
    </figure>`).join('');
  box.querySelectorAll('[data-gsave]').forEach(btn => btn.onclick = async () => {
    const img = genState.images[+btn.dataset.gsave];
    if (!img) return;
    try {
      const blob = await (await fetch(img.dataUrl)).blob();
      downloadBlob('comfy-' + String(img.filename || 'image.png').replace(/[^\w.-]+/g, '_'), blob);
    } catch (error) {
      toast('Не удалось сохранить изображение');
    }
  });
}

async function runGeneration() {
  if (genState.busy) return;
  if (!comfyClient()) { setGenStatus('Генерация доступна только в настольном приложении', 'error'); return; }
  comfySettings();
  saveGenSettings();
  const checkpoint = $('genCkpt').value;
  if (!checkpoint) { setGenStatus('Выберите чекпойнт: нажмите «Проверить соединение», чтобы загрузить список моделей', 'error'); return; }
  const positive = $('genPositive').value.trim();
  if (!positive) { setGenStatus('Введите положительный промпт', 'error'); return; }
  const negative = $('genNegative').value.trim();
  const seedInput = parseInt($('genSeed').value, 10);
  const seed = Number.isFinite(seedInput) && seedInput >= 0 ? seedInput : Math.floor(Math.random() * 2147483647);
  const graph = buildComfyGraph({
    checkpoint, positive, negative, seed,
    width: clampInt($('genWidth').value, 64, 4096, 768), height: clampInt($('genHeight').value, 64, 4096, 1152),
    steps: clampInt($('genSteps').value, 1, 150, 25), cfg: clampNum($('genCfg').value, 0, 30, 6.5),
    sampler: $('genSampler').value, scheduler: $('genScheduler').value
  });
  const base = comfyBase();
  genState.busy = true;
  genState.abort = false;
  const runBtn = $('genRun');
  if (runBtn) { runBtn.disabled = true; runBtn.textContent = 'Генерация…'; }
  const started = Date.now();
  try {
    if (!genState.clientId) genState.clientId = crypto.randomUUID ? crypto.randomUUID() : 'cs-' + Date.now();
    setGenStatus('<span class="spin"></span>Отправляю задание в ComfyUI…');
    const queued = await comfyCall({ base, path: '/prompt', method: 'POST', body: { prompt: graph, client_id: genState.clientId } });
    const json = queued.json || {};
    const nodeErrors = json.node_errors && Object.keys(json.node_errors);
    if (nodeErrors && nodeErrors.length) {
      const firstErr = json.node_errors[nodeErrors[0]];
      const detail = firstErr && firstErr.errors && firstErr.errors[0] ? (firstErr.errors[0].details || firstErr.errors[0].message) : '';
      throw new Error('ComfyUI отклонил граф: ' + (detail || nodeErrors.join(', ')));
    }
    const promptId = json.prompt_id;
    if (!promptId) throw new Error('ComfyUI не вернул идентификатор задания');
    genState.promptId = promptId;
    let entry = null;
    while (!genState.abort) {
      await sleep(1200);
      setGenStatus(`<span class="spin"></span>Генерация… ${Math.round((Date.now() - started) / 1000)} с · задание ${esc(String(promptId).slice(0, 8))}`);
      const h = await comfyCall({ base, path: '/history/' + encodeURIComponent(promptId) });
      const hist = h.json || {};
      if (hist[promptId]) { entry = hist[promptId]; break; }
    }
    if (genState.abort || !entry) { setGenStatus('Генерация прервана', 'error'); return; }
    const st = entry.status || {};
    if (st.status_str === 'error') throw new Error('ComfyUI завершил задание с ошибкой');
    const found = [];
    for (const nodeId of Object.keys(entry.outputs || {})) {
      for (const img of (entry.outputs[nodeId].images || [])) {
        const params = new URLSearchParams({ filename: img.filename || '', subfolder: img.subfolder || '', type: img.type || 'output' });
        const res = await comfyCall({ base, path: '/view?' + params.toString() });
        if (res.dataUrl) found.push({ dataUrl: res.dataUrl, filename: img.filename || 'image.png', seed });
      }
    }
    if (!found.length) throw new Error('ComfyUI не вернул изображений');
    genState.images = [...found, ...genState.images].slice(0, 12);
    renderGenImages();
    const secs = ((Date.now() - started) / 1000).toFixed(1);
    setGenStatus(`Готово за ${secs} с · seed ${seed}`, 'ok');
    toast('Изображение сгенерировано');
  } catch (error) {
    setGenStatus('Ошибка генерации: ' + esc(cleanIpcError(error)), 'error');
  } finally {
    genState.busy = false;
    genState.promptId = null;
    const btn = $('genRun');
    if (btn) { btn.disabled = false; btn.textContent = '▶ Сгенерировать'; }
  }
}

function showGenerate() {
  page = 'generate';
  settings.lastPage = 'generate';
  setNav();
  const cs = comfySettings();
  const options = (list, cur) => list.map(x => `<option value="${x}" ${x === cur ? 'selected' : ''}>${x}</option>`).join('');
  $('main').innerHTML = `<div class="workhead"><div><h1>ComfyUI генерация</h1><p>Локальная генерация изображений через ComfyUI: промпт берётся из конструктора или правится вручную. Нужен запущенный ComfyUI (обычно http://127.0.0.1:8188).</p></div></div>
    <div class="two-col">
      <div class="card">
        <h3>Сервер и модель</h3>
        <div class="field"><label for="genBase">Адрес ComfyUI</label><input id="genBase" value="${esc(cs.base || '')}" spellcheck="false"></div>
        <div class="actions" style="margin-top:8px"><button id="genCheck" type="button">⇄ Проверить соединение</button></div>
        <div class="field" style="margin-top:10px"><label for="genCkpt">Чекпойнт (модель)</label><select id="genCkpt"><option value="${esc(cs.checkpoint || '')}">${cs.checkpoint ? esc(cs.checkpoint) : '— сначала проверьте соединение —'}</option></select></div>
        <div class="inline-fields" style="margin-top:10px">
          <div class="field"><label for="genWidth">Ширина</label><input id="genWidth" type="number" min="64" max="4096" step="64" value="${Number(cs.width) || 768}"></div>
          <div class="field"><label for="genHeight">Высота</label><input id="genHeight" type="number" min="64" max="4096" step="64" value="${Number(cs.height) || 1152}"></div>
          <div class="field"><label for="genSteps">Шаги</label><input id="genSteps" type="number" min="1" max="150" value="${Number(cs.steps) || 25}"></div>
          <div class="field"><label for="genCfg">CFG</label><input id="genCfg" type="number" min="0" max="30" step="0.5" value="${Number(cs.cfg) || 6.5}"></div>
        </div>
        <div class="inline-fields" style="margin-top:8px">
          <div class="field"><label for="genSampler">Сэмплер</label><select id="genSampler">${options(COMFY_SAMPLERS, cs.sampler)}</select></div>
          <div class="field"><label for="genScheduler">Планировщик</label><select id="genScheduler">${options(COMFY_SCHEDULERS, cs.scheduler)}</select></div>
          <div class="field"><label for="genSeed">Seed (−1 = случайный)</label><input id="genSeed" type="number" min="-1" step="1" value="${Number.isFinite(Number(cs.seed)) ? Number(cs.seed) : -1}"></div>
          <div class="field"><label for="genSource">Промпт из конструктора</label><select id="genSource"><option value="sd">SD-теги</option><option value="short">Краткий (EN)</option><option value="full">Подробный (EN)</option></select></div>
        </div>
        <p class="hint">Используется стандартный граф: CheckpointLoaderSimple → CLIPTextEncode ×2 → EmptyLatentImage → KSampler → VAEDecode → SaveImage. Подходят любые стандартные чекпойнты SD/SDXL.</p>
      </div>
      <div class="card">
        <h3>Промпты</h3>
        <div class="field"><label for="genPositive">Positive prompt</label><textarea id="genPositive" style="min-height:92px" spellcheck="false"></textarea></div>
        <div class="field"><label for="genNegative">Negative prompt</label><textarea id="genNegative" style="min-height:64px" spellcheck="false"></textarea></div>
        <div class="actions" style="margin-top:6px"><button type="button" id="genUseEditor">↺ Взять из конструктора</button></div>
        <div class="actions">
          <button class="primary" id="genRun" type="button">▶ Сгенерировать</button>
          <button id="genStop" type="button" title="Прервать текущую генерацию в ComfyUI">■ Прервать</button>
        </div>
      </div>
    </div>
    <div class="gen-status ${genState.message.cls || ''}" id="genStatus">${genState.message.html || ''}</div>
    <div class="gen-result" id="genResults"></div>`;
  $('genSource').value = ['sd', 'short', 'full'].includes(cs.promptSource) ? cs.promptSource : 'sd';
  syncGenerateInputs(false);
  renderGenImages();
  const onChange = () => saveGenSettings();
  ['genBase', 'genCkpt', 'genWidth', 'genHeight', 'genSteps', 'genCfg', 'genSampler', 'genScheduler', 'genSeed', 'genSource'].forEach(id => $(id).addEventListener('change', onChange));
  $('genBase').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); checkComfy(); } });
  $('genCheck').onclick = () => checkComfy();
  $('genSource').addEventListener('change', () => syncGenerateInputs(true));
  $('genUseEditor').onclick = () => { syncGenerateInputs(true); toast('Промпт взят из конструктора'); };
  $('genRun').onclick = runGeneration;
  $('genStop').onclick = async () => {
    genState.abort = true;
    try { await comfyCall({ base: comfyBase(), path: '/interrupt', method: 'POST', body: {} }); } catch (error) { /* ignore */ }
    if (!genState.busy) setGenStatus('Генерация не запущена');
  };
  if (genState.busy) {
    $('genRun').disabled = true;
    $('genRun').textContent = 'Генерация…';
  } else if (!comfyClient()) {
    setGenStatus('Раздел доступен только в настольном приложении', 'error');
  } else if (!genState.checkpointsLoaded) {
    checkComfy();
  }
}

/* ================================================================== */
/* Templates                                                           */
/* ================================================================== */

function showTemplates() {
  page = 'templates';
  settings.lastPage = 'templates';
  setNav();
  $('main').innerHTML = `<div class="workhead"><div><h1>Шаблоны</h1><p>Сохранённые наборы параметров для быстрого начала работы.</p></div><button class="primary" id="saveTemplate">＋ Сохранить текущие настройки</button></div><div class="library-list" id="tplList"></div>`;
  const list = templates.map((t, i) => `<div class="person"><div class="person-main"><div><strong>${esc(t.name)}</strong><small>${fmtDate(t.date)}</small></div></div>
    <div class="person-actions"><button data-topen="${i}">Применить</button><button data-tjson="${i}" title="Экспорт шаблона">JSON</button><button class="danger" data-tdel="${i}">×</button></div></div>`).join('');
  $('tplList').innerHTML = list || '<div class="empty">Сохраните текущие настройки как шаблон.</div>';
  $('saveTemplate').onclick = () => {
    const n = prompt('Название шаблона:', 'Мой шаблон');
    if (n && n.trim()) {
      templates.push({ name: n.trim(), state: clone(state), date: Date.now() });
      persist();
      showTemplates();
      toast('Шаблон сохранён');
    }
  };
  document.querySelectorAll('[data-topen]').forEach(b => b.onclick = () => {
    const t = templates[+b.dataset.topen];
    if (!t) return;
    recordUndo(null, true);
    state = normalizeState(t.state);
    page = 'editor';
    settings.lastPage = 'editor';
    setNav();
    showEditor();
    refreshPrompt();
    toast('Шаблон применён');
  });
  document.querySelectorAll('[data-tjson]').forEach(b => b.onclick = () => {
    const t = templates[+b.dataset.tjson];
    if (t) downloadText(JSON.stringify({ app: 'CHARACTER STUDIO 3.0', kind: 'template', version: 3, template: t }, null, 2), `template-${slug(t.name)}.json`);
  });
  document.querySelectorAll('[data-tdel]').forEach(b => b.onclick = () => {
    const i = +b.dataset.tdel;
    if (confirm(`Удалить шаблон «${templates[i].name}»?`)) { templates.splice(i, 1); persist(); showTemplates(); }
  });
}

/* ================================================================== */
/* Settings                                                            */
/* ================================================================== */

function showSettings() {
  page = 'settings';
  settings.lastPage = 'settings';
  setNav();
  const customKeys = Object.keys(settings.customOptions || {}).filter(k => (settings.customOptions[k] || []).length);
  const customHtml = customKeys.length ? customKeys.map(k => `<div style="margin-top:6px"><span class="hint" style="display:block">${esc(labels[k] || k)}</span>${settings.customOptions[k].map((v, i) => `<span class="opt-chip">${esc(v)} <button type="button" data-delopt="${k}:${i}" title="Удалить">×</button></span>`).join('')}</div>`).join('') : '<p class="hint">Своих значений пока нет. Добавляйте их кнопкой «＋» рядом с выпадающими списками в конструкторе.</p>';

  $('main').innerHTML = `<div class="workhead"><div><h1>Настройки</h1><p>Оформление, обновления, хранение данных и свои пресеты.</p></div></div>
    <div class="settings-grid">
      <div class="card">
        <h3>Оформление</h3>
        <div class="row"><label for="setTheme">Тема</label>
          <select id="setTheme"><option value="light">Светлая</option><option value="dark">Тёмная</option><option value="system">Как в системе</option></select>
        </div>
      </div>
      <div class="card">
        <h3>Обновления</h3>
        <div class="row"><label class="check inline"><input type="checkbox" id="setAutoUpdate"> Автоматически проверять обновления при запуске</label></div>
        <div class="row"><button id="setCheckUpdates">Проверить обновления сейчас</button><span class="hint" id="setVersion">Версия ${esc(APP_VERSION)}</span></div>
        <p class="hint">При наличии новой версии она скачается в фоне и предложит перезапуск.</p>
      </div>
      <div class="card">
        <h3>Данные</h3>
        <p class="hint" id="setDataInfo">Данные хранятся в JSON-файле в папке приложения, резервные копии создаются автоматически (до 30 последних).</p>
        <div class="row">
          <button id="setOpenData">Открыть папку данных</button>
          <button id="setOpenBackups">Открыть папку бэкапов</button>
          <button id="setBackupNow">Создать резервную копию</button>
        </div>
        <div id="backupList" style="margin-top:10px"><p class="hint">Загрузка списка резервных копий…</p></div>
      </div>
      <div class="card">
        <h3>Свои пресеты</h3>
        <div id="customList">${customHtml}</div>
      </div>
    </div>`;

  $('setTheme').value = settings.theme || 'light';
  $('setAutoUpdate').checked = !!settings.autoUpdate;

  $('setTheme').onchange = e => { settings.theme = e.target.value; applyTheme(); persist(); };
  $('setAutoUpdate').onchange = e => {
    settings.autoUpdate = e.target.checked;
    if (window.studio && window.studio.app) window.studio.app.setAutoUpdate(settings.autoUpdate);
    persist();
  };
  $('setCheckUpdates').onclick = () => {
    if (window.studio && window.studio.app) window.studio.app.checkUpdates();
    else toast('Проверка обновлений доступна только в настольной версии');
  };
  if (window.studio && window.studio.app && window.studio.app.version) {
    window.studio.app.version().then(v => { if ($('setVersion')) $('setVersion').textContent = 'Версия ' + v; }).catch(() => {});
  }

  const hasStore = !!(window.studio && window.studio.store);
  if (!hasStore) {
    $('setDataInfo').textContent = 'Приложение запущено в браузере: данные хранятся в localStorage.';
    ['setOpenData', 'setOpenBackups', 'setBackupNow'].forEach(id => { $(id).disabled = true; });
    $('backupList').innerHTML = '';
  } else {
    $('setOpenData').onclick = () => window.studio.store.openData();
    $('setOpenBackups').onclick = () => window.studio.store.openBackups();
    $('setBackupNow').onclick = async () => {
      const name = await window.studio.store.backupNow();
      toast(name ? 'Создана копия: ' + name : 'Пока нечего копировать');
      loadBackupList();
    };
    loadBackupList();
  }

  $('main').querySelectorAll('[data-delopt]').forEach(btn => btn.onclick = () => {
    const [key, idx] = btn.dataset.delopt.split(':');
    customOptionRemove(key, +idx);
  });
}

async function loadBackupList() {
  const box = $('backupList');
  if (!box || !window.studio || !window.studio.store) return;
  try {
    const list = await window.studio.store.backups();
    if (!$('backupList')) return;
    if (!list.length) { $('backupList').innerHTML = '<p class="hint">Резервных копий пока нет — первая появится при следующем сохранении.</p>'; return; }
    $('backupList').innerHTML = `<div class="hint" style="margin-bottom:4px">Последние резервные копии (${list.length}):</div>` + list.slice(0, 10).map(b =>
      `<div class="backup-item"><span>${esc(b.name)} <small>· ${(b.size / 1024).toFixed(0)} КБ</small></span><button class="mini" data-restore="${esc(b.name)}">Восстановить</button></div>`).join('');
    $('backupList').querySelectorAll('[data-restore]').forEach(btn => btn.onclick = async () => {
      const name = btn.dataset.restore;
      if (!confirm(`Восстановить данные из копии ${name}? Текущие данные будут сначала сохранены в новую резервную копию.`)) return;
      try {
        const data = await window.studio.store.restore(name);
        if (!data) throw new Error('empty');
        applyLoadedData(data);
        applyTheme();
        const target = settings.lastPage || 'editor';
        page = target;
        renderPage();
        refreshPrompt();
        toast('Данные восстановлены из ' + name);
      } catch (error) {
        toast('Не удалось восстановить копию');
      }
    });
  } catch (error) {
    if ($('backupList')) $('backupList').innerHTML = '<p class="hint">Не удалось загрузить список копий.</p>';
  }
}

/* ================================================================== */
/* Import / export of whole library                                    */
/* ================================================================== */

function importBundle(d) {
  if (!d || typeof d !== 'object') throw new Error('bad');
  const res = { added: 0, updated: 0, skipped: 0 };
  const incomingChars = Array.isArray(d.characters) ? d.characters : [];
  for (const raw of incomingChars) {
    if (!raw || !raw.state) { res.skipped++; continue; }
    const c = normalizeCharacter(raw);
    const existing = characters.find(x => x.id === c.id) || characters.find(x => x.name.toLowerCase() === c.name.toLowerCase());
    if (existing) {
      if ((c.updated || 0) > (existing.updated || 0)) {
        characters = characters.map(x => x.id === existing.id ? { ...c, id: existing.id, versions: mergeVersions(existing.versions, c.versions) } : x);
        res.updated++;
      } else {
        res.skipped++;
      }
    } else {
      characters.push(c);
      res.added++;
    }
  }
  const mergeList = (target, source, keyFn) => {
    const seen = new Set(target.map(keyFn));
    let changed = false;
    for (const item of source) {
      if (!item || !item.text) { res.skipped++; continue; }
      const k = keyFn(item);
      if (seen.has(k)) { res.skipped++; continue; }
      seen.add(k);
      target.push(item);
      res.added++;
      changed = true;
    }
    return target;
  };
  history = mergeList(history, Array.isArray(d.history) ? d.history : [], h => `${h.date || 0}|${h.text}`);
  if (history.length > MAX_HISTORY) history = history.slice(-MAX_HISTORY);
  favorites = mergeList(favorites, Array.isArray(d.favorites) ? d.favorites : [], f => `${f.date || 0}|${f.text}`);
  for (const t of Array.isArray(d.templates) ? d.templates : []) {
    if (!t || !t.state || !t.name) { res.skipped++; continue; }
    if (templates.some(x => x.name === t.name && x.date === t.date)) { res.skipped++; continue; }
    templates.push(t);
    res.added++;
  }
  return res;
}

function mergeVersions(a, b) {
  const map = new Map();
  for (const v of [...(a || []), ...(b || [])]) {
    if (v && v.state) map.set(`${v.date}|${JSON.stringify(v.state).length}`, v);
  }
  return [...map.values()].sort((x, y) => x.date - y.date).slice(-MAX_VERSIONS);
}

function exportAll() {
  const data = { app: 'CHARACTER STUDIO 3.0', version: 3, exportedAt: new Date().toISOString(), characters, history, favorites, templates };
  downloadText(JSON.stringify(data, null, 2), 'character-studio-library.json');
  toast('Резервная копия подготовлена');
}

async function importAllFiles(fileList) {
  let total = { added: 0, updated: 0, skipped: 0 };
  for (const f of fileList) {
    try {
      const d = JSON.parse(await f.text());
      const res = importBundle(d);
      total.added += res.added; total.updated += res.updated; total.skipped += res.skipped;
    } catch (error) {
      toast('Не удалось прочитать JSON-файл: ' + f.name);
    }
  }
  persist();
  if (page === 'library') showLibrary();
  updateDirtyPill();
  toast(`Импорт: добавлено ${total.added}, обновлено ${total.updated}, пропущено ${total.skipped}`);
}

/* ================================================================== */
/* Theme                                                               */
/* ================================================================== */

function applyTheme() {
  const pref = settings.theme || 'light';
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.body.dataset.theme = dark ? 'dark' : 'light';
  const btn = $('themeBtn');
  if (btn) btn.textContent = dark ? '☀️' : '🌙';
}

/* ================================================================== */
/* Info modal                                                          */
/* ================================================================== */

function openInfo(title, html, mount) {
  $('infoTitle').textContent = title;
  $('infoBody').innerHTML = html;
  infoMount = mount || null;
  $('infoModal').classList.add('show');
  if (mount) mount($('infoBody'));
}

/* ================================================================== */
/* Navigation & page rendering                                         */
/* ================================================================== */

function setNav() {
  document.querySelectorAll('.navbtn[data-page]').forEach(b => b.classList.toggle('active', b.dataset.page === page));
}

const pageRenderers = {
  editor: showEditor, library: showLibrary, history: showHistory, favorites: showFavorites,
  batch: showBatch, sheet: showSheet, group: showGroup, generate: showGenerate,
  templates: showTemplates, settings: showSettings
};

function renderPage() {
  const fn = pageRenderers[page] || showEditor;
  fn();
  if (page !== 'editor' && page !== 'settings') updateDirtyPill();
}

function navigate(name) {
  if (!pageRenderers[name]) return;
  page = name;
  settings.lastPage = name;
  setNav();
  renderPage();
  if (name === 'editor') refreshPrompt();
  persist();
}

/* ================================================================== */
/* Static event bindings                                               */
/* ================================================================== */

function bindStatic() {
  document.querySelectorAll('.navbtn[data-page]').forEach(b => b.addEventListener('click', () => navigate(b.dataset.page)));
  document.querySelectorAll('.navbtn[data-page="editor"]').forEach(() => {});

  $('newCharacter').onclick = newCharacter;
  $('exportAll').onclick = exportAll;
  $('backupBtn').onclick = exportAll;
  $('importAll').onclick = () => $('importFile').click();
  $('importFile').onchange = async e => {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;
    if (!confirm('Импортировать данные? Существующие записи будут объединены без дублей.')) return;
    await importAllFiles(files);
  };

  $('undoBtn').onclick = undo;
  $('redoBtn').onclick = redo;
  $('themeBtn').onclick = () => {
    const pref = settings.theme || 'light';
    const darkNow = document.body.dataset.theme === 'dark';
    settings.theme = darkNow ? 'light' : 'dark';
    applyTheme();
    persist();
    if (page === 'settings') showSettings();
  };

  $('negPreset').innerHTML = Object.entries(NEG_PRESETS).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join('');
  $('negPreset').onchange = e => {
    settings.negativePreset = e.target.value;
    refreshPrompt();
    if (page === 'sheet') showSheet();
    if (page === 'generate') syncGenerateInputs(false);
  };
  $('negPrompt').addEventListener('input', () => {
    if ((settings.negativePreset || 'standard') !== 'custom') return;
    settings.customNegative = $('negPrompt').value;
    $('prompt').value = buildPrompt(state, settings);
    persist();
  });

  $('promptFormat').onchange = e => {
    settings.promptFormat = e.target.value;
    refreshPrompt();
    if (page === 'sheet') showSheet();
  };
  $('promptLang').onchange = e => {
    if (!supportsLang(settings.promptFormat)) { syncPreviewControls(); return; }
    settings.promptLang = e.target.value;
    refreshPrompt();
    if (page === 'sheet') showSheet();
  };
  $('mjAspect').onchange = e => { settings.mjAspect = e.target.value; refreshPrompt(); if (page === 'sheet') showSheet(); };

  $('copyPrompt').onclick = () => {
    const text = $('prompt').value;
    copyText(text);
    pushHistory(state.name || 'Промпт', text, clone(state), currentCharId);
  };
  $('copyNeg').onclick = () => copyText($('negPrompt').value);
  $('downloadPrompt').onclick = () => downloadText($('prompt').value, `character-prompt-${settings.promptFormat || 'full'}.txt`);
  $('savePrompt').onclick = () => {
    const text = $('prompt').value;
    if (!text) return;
    favorites.push({ name: state.name || 'Избранный промпт', text, date: Date.now(), state: clone(state), charId: currentCharId });
    pushHistory(state.name || 'Избранный промпт', text, clone(state), currentCharId);
    persist();
    toast('Добавлено в избранное');
  };
  $('openServiceBtn').onclick = () => {
    const url = $('openService').value;
    if (!url) { toast('Выберите сервис'); return; }
    copyText($('prompt').value);
    window.open(url, '_blank');
    toast('Промпт скопирован, открываю ' + $('openService').selectedOptions[0].textContent);
  };

  $('prompt').addEventListener('input', () => {
    const t = $('prompt').value;
    $('promptMeta').textContent = `${t.length.toLocaleString('ru-RU')} символов · изменено вручную`;
    clearTimeout(promptEditTimer);
    promptEditTimer = setTimeout(() => {
      const gen = buildPrompt(state, settings);
      if (t && t !== gen) pushHistory(state.name || 'Ручная правка', t, clone(state), currentCharId);
    }, 1500);
  });

  $('confirmSave').onclick = confirmSaveFromModal;
  $('cancelModal').onclick = () => $('modal').classList.remove('show');
  $('modal').addEventListener('click', e => { if (e.target === $('modal')) $('modal').classList.remove('show'); });
  $('infoClose').onclick = () => $('infoModal').classList.remove('show');
  $('infoModal').addEventListener('click', e => { if (e.target === $('infoModal')) $('infoModal').classList.remove('show'); });

  $('charAvatarPick').onclick = () => $('charAvatarFile').click();
  $('charAvatarFile').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      editAvatar = await readAvatarFile(file);
      renderAvatarPreview();
    } catch (error) {
      toast('Не удалось загрузить картинку');
    }
  };
  $('charAvatarRemove').onclick = () => { editAvatar = null; renderAvatarPreview(); };

  document.addEventListener('keydown', e => {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    const k = (e.key || '').toLowerCase();
    if (k === 's') {
      e.preventDefault();
      if (page !== 'editor') { navigate('editor'); }
      quickSave();
    } else if (k === 'c' && e.shiftKey) {
      e.preventDefault();
      $('copyPrompt').click();
    } else if (k === 'n') {
      e.preventDefault();
      newCharacter();
    } else if (k === 'z' && !e.shiftKey) {
      if (e.target && (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable)) return;
      e.preventDefault();
      undo();
    } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
      if (e.target && (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable)) return;
      e.preventDefault();
      redo();
    }
  });

  if (window.matchMedia) {
    try {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (settings.theme === 'system') applyTheme(); });
    } catch (error) { /* old chromium */ }
  }
}

/* ================================================================== */
/* Init                                                                */
/* ================================================================== */

function applyLoadedData(d) {
  state = normalizeState(d && d.state);
  characters = ((d && d.characters) || []).map(normalizeCharacter);
  history = ((d && d.history) || []).filter(x => x && typeof x.text === 'string');
  favorites = ((d && d.favorites) || []).filter(x => x && typeof x.text === 'string');
  templates = ((d && d.templates) || []).filter(x => x && x.state);
  settings = { ...clone(defaultSettings), ...((d && d.settings) || {}) };
  if (!settings.customOptions || typeof settings.customOptions !== 'object') settings.customOptions = {};
  settings.comfy = { ...clone(defaultSettings.comfy), ...((settings.comfy && typeof settings.comfy === 'object') ? settings.comfy : {}) };
  if (!NEG_PRESETS[settings.negativePreset]) settings.negativePreset = 'standard';
  currentCharId = (d && d.currentCharId) || null;
  if (currentCharId && !characters.some(c => c.id === currentCharId)) currentCharId = null;
  const cur = currentCharId ? characters.find(c => c.id === currentCharId) : null;
  savedBaseline = cur ? stateSig(normalizeState(cur.state)) : stateSig(clone(defaults));
  undoStack = []; redoStack = []; undoKey = null;
  lastBatch = [];
}

async function init() {
  let d = null;
  let fromFile = false;
  if (window.studio && window.studio.store) {
    try {
      d = await window.studio.store.load();
      fromFile = !!d;
    } catch (error) { d = null; }
  }
  let fromLocal = false;
  if (!d) {
    try {
      d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      fromLocal = !!d;
    } catch (error) { d = null; }
  }
  applyLoadedData(d);
  applyTheme();
  bindStatic();
  if (window.studio && window.studio.store && fromLocal) {
    /* миграция со старого localStorage в data.json */
    saveNow();
  }
  if (window.studio && window.studio.app) {
    try { window.studio.app.setAutoUpdate(!!settings.autoUpdate); } catch (error) { /* ignore */ }
  }
  page = pageRenderers[settings.lastPage] ? settings.lastPage : 'editor';
  setNav();
  renderPage();
  refreshPrompt();
  updateDirtyPill();
}

if (typeof document !== 'undefined' && !globalThis.__CS_TEST__) {
  init().catch(error => {
    console.error(error);
    const main = $('main');
    if (main) main.innerHTML = `<div class="empty">Ошибка запуска: ${esc(error && error.message ? error.message : error)}</div>`;
  });
}
