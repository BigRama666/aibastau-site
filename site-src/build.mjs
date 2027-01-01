// Сборка сайта: node site-src/build.mjs. Пишет страницы в корень репозитория, общие файлы в /s/. Папку /app/ (CRM), CNAME и privacy.html не трогает.
import {readFileSync as rd, writeFileSync, mkdirSync, cpSync} from 'fs';
import {createHash} from 'crypto';
import {PAGE} from './pages.js';
import {SERV, MOCK, WORK, FIRM, TEL, TEAM, URL_} from './data.js';
const SRC = new URL('.', import.meta.url).pathname, OUT = SRC + '../', SITE = 'https://aibastau.kz', TODAY = process.env.DATE || new Date().toISOString().slice(0, 10);
const wr = (p, t) => { mkdirSync((OUT + p).replace(/[^/]*$/, ''), {recursive: true}); writeFileSync(OUT + p, t); }, att = t => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// код и стили: из site-src в /s/. Картинки, шрифты, макеты и 3D лежат сразу в /s/
for (const f of ['site.js', 'agr.js', 'bylo.js', 'kalk.js', 'data.js', 'site.css']) cpSync(SRC + f, `${OUT}s/${f}`);
const V = createHash('sha1').update(['site.js', 'agr.js', 'bylo.js', 'kalk.js', 'data.js', 'site.css'].map(f => rd(SRC + f, 'utf8')).join('')).digest('hex').slice(0, 8);
for (const f of ['site.js', 'agr.js', 'bylo.js', 'kalk.js']) writeFileSync(`${OUT}s/${f}`, rd(SRC + f, 'utf8').replace(/from '\.\/(\w+)\.js'/g, `from './$1.js?v=${V}'`));

// заголовок вкладки и описание для поиска
const META = {
  home: ['AI BASTAU: сайты, CRM и автоматизация для бизнеса', 'Студия разработки в Атырау: сайты, веб-приложения, CRM и учёт, автоматизация с ИИ-ассистентом. Готовые макеты можно попробовать прямо на сайте.'],
  saity: ['Разработка сайтов для бизнеса', 'Сайты с ценами, записью, каталогом и заявками. Клиент видит цену, выбирает время и оставляет заявку без звонка. Четыре макета можно попробовать.'],
  prilozheniya: ['Разработка веб-приложений', 'Запись, заказы и бонусы под именем вашей компании. Приложение открывается в браузере телефона, скачивать не нужно.'],
  crm: ['CRM и учёт для бизнеса', 'Заказы, касса, склад, клиенты и зарплаты в одной системе. Попробуйте макет учёта мастерской прямо на сайте.'],
  avtomatizaciya: ['Автоматизация бизнеса и ИИ-ассистент', 'ИИ-ассистент в WhatsApp, документы и 1С, программные роботы и отчёты для руководителя. Повторяющуюся работу выполняет система.'],
  makety: ['Макеты сайтов, CRM и ИИ-ассистента', 'Семь макетов, которые работают прямо на странице: лазерная студия, ремонт телефонов, снабжение, кухни, веб-приложение, учёт и ИИ-ассистент.'],
  raboty: ['Наши работы', 'Три проекта, которые работают сейчас: DÈVA, ServicePRO и Gemini Corporation. Задача, что сделали и ссылка на каждый.'],
  'kak-rabotaem': ['Как мы работаем', 'Пять этапов: переговоры, техническое задание, код, тесты и запуск. Что нужно от вас и что вы получите на каждом.'],
  'o-nas': ['О нас', 'AI BASTAU, студия разработки в Атырау. Много лет оказываем услуги людям и компаниям, поэтому знаем, как бизнес устроен внутри.'],
  kontakty: ['Контакты и реквизиты', 'Телефон и WhatsApp +7 778 825 75 51, почта info@aibastau.kz. Атырау, пр. Азаттык, 26, офис 3. ТОО «AiBastau», БИН 170140010271.'],
  kalkulyator: ['Калькулятор: сколько стоит сотрудник в 2027 году', 'Полный расход на сотрудника в Казахстане по ставкам 2027 года: месяц, год и рабочий час. Сколько стоит ручная работа.'],
  politika: ['Политика данных', 'Какие данные ТОО «AiBastau» получает через сайт, для чего они нужны и как их удалить.']
};
for (const m of MOCK) META[m.id] = [`${m.n}: живой макет`, `${m.p} ${m.kind} можно попробовать на странице. Компания и цены вымышлены.`];
for (const w of WORK) META['rabota-' + w.id] = [`${w.n}: ${w.serv.toLowerCase()}`, `${w.k}. ${w.t}`];

const url = id => { if (!URL_[id]) throw Error('нет страницы: ' + id); return URL_[id]; };
const real = h => h.replace(/href="#([\w-]+)"/g, (_, i) => `href="${url(i)}"`).replace(/(src)="(img|demo)\//g, '$1="/s/$2/').replace(/url\((img)\//g, 'url(/s/$1/');
/* соседние блоки чередуются по тону, цветные полосы не считаются */
const paint = h => { let k = 0; return h.replace(/<section(?: class="([^"]*)")?/g, (t, c = '') => /\b(ok|hed|cta|view|bs|fin|ms)\b/.test(c) ? t : `<section class="${(c + ' ' + (k++ % 2 ? 'b' : 'a')).trim()}"`); };
const ORG = {'@context': 'https://schema.org', '@type': 'Organization', name: 'AI BASTAU', legalName: 'ТОО «AiBastau»', url: SITE + '/', logo: SITE + '/s/icon-512.png', telephone: '+' + TEL, email: 'info@aibastau.kz', taxID: '170140010271', address: {'@type': 'PostalAddress', streetAddress: 'пр. Азаттык, 26, офис 3', addressLocality: 'Атырау', addressCountry: 'KZ'}};
const MENU = [['raboty', 'Работы'], ['makety', 'Макеты'], ['kak-rabotaem', 'Как работаем'], ['o-nas', 'О нас'], ['kontakty', 'Контакты']];
const icons = '<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/s/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/s/icon-180.png"><meta name="theme-color" content="#1c1326">';
const styles = `<link rel="preload" href="/s/fonts/commissioner-cyrillic.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/s/fonts/fonts.css"><link rel="stylesheet" href="/s/site.css?v=${V}">`;
const nav = id => { const cur = x => x == id || x == 'raboty' && id.startsWith('rabota-') || x == 'makety' && id.startsWith('maket-') ? ' aria-current="page"' : '';
  return `<header class="nv"><a class="lg" href="/" aria-label="AI BASTAU, на главную"><img src="/s/img/name-w.svg" alt="" width="91" height="17"></a><button id="bg" aria-expanded="false" aria-controls="mn">Меню</button><nav id="mn" aria-label="Разделы"><span class="us"><button id="ub" aria-expanded="false" aria-controls="ul"${SERV.some(s => s.id == id) ? ' aria-current="true"' : ''}>Услуги</button><span id="ul">${SERV.map(s => `<a href="${url(s.id)}"${cur(s.id)}>${s.n}</a>`).join('')}</span></span>${MENU.map(([i, n]) => `<a href="${url(i)}"${cur(i)}>${n}</a>`).join('')}</nav><a class="go nc" href="${url('kontakty')}">Обсудить задачу</a></header>`; };
const foot = `<footer class="en"><div class="in"><img src="/s/img/name-w.svg" alt="AI BASTAU" width="128" height="24"><p>Разработка и автоматизация для бизнеса и государства</p><a href="/app/">Вход в CRM</a><a href="${url('politika')}">Политика данных</a><a href="${url('kontakty')}">Контакты и реквизиты</a></div></footer>`;
const bar = `<div id="bar"><a class="go" href="https://wa.me/${TEL}?text=${encodeURIComponent('Здравствуйте! ')}" target="_blank" rel="noopener">Написать в WhatsApp</a><a class="ln" href="tel:+${TEL}">Позвонить</a></div>`;

function page(id) {
  const [t, d] = META[id], title = id == 'home' ? t : `${t} | AI BASTAU`, u = SITE + url(id), body = paint(real(PAGE[id]()[1])).replace(/ id="send" /, ` id="send" href="https://wa.me/${TEL}" `).replace(/ id="(fg|pg)" /g, ` id="$1" href="https://wa.me/${TEL}" `);
  return `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><title>${att(title)}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${att(d)}"><link rel="canonical" href="${u}">
<meta property="og:type" content="website"><meta property="og:site_name" content="AI BASTAU"><meta property="og:locale" content="ru_RU"><meta property="og:title" content="${att(t)}"><meta property="og:description" content="${att(d)}"><meta property="og:url" content="${u}"><meta property="og:image" content="${SITE}/s/oblozhka.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
${icons}
${styles}${id == 'home' ? `\n<script type="application/ld+json">${JSON.stringify(ORG)}</script>` : ''}
</head><body${id == 'home' ? ' class="home"' : ''}>
${nav(id)}
<main id="page">${body}</main>
${foot}
${id == 'home' ? bar + '\n' : ''}<div id="t" role="status"></div>
<script type="module" src="/s/site.js?v=${V}"></script></body></html>
`; }
// дата в карте сайта меняется только у страниц, где изменилось содержание: иначе проверка на GitHub падала бы на следующий день после сборки
const old = f => { try { return rd(OUT + f, 'utf8'); } catch { return ''; } }, bare = h => h.replace(/\?v=[0-9a-f]{8}/g, ''), MAP = old('sitemap.xml'), DAY = {};
for (const id in URL_) { const f = url(id).slice(1) + 'index.html', h = page(id), was = MAP.match(new RegExp(`<loc>${SITE}${url(id)}</loc><lastmod>([\\d-]+)`))?.[1]; DAY[url(id)] = was && bare(old(f)) == bare(h) ? was : TODAY; wr(f, h); }

// 404: сначала короткие адреса бизнесов из CRM (aibastau.kz/имя), так их открывают клиенты
wr('404.html', `<!DOCTYPE html>
<html lang="ru"><head>
<script>(function(){var m=location.pathname.match(/^\\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])\\/?$/i);if(m)location.replace('/app/#c-'+m[1].toLowerCase());})();</script>
<meta charset="utf-8"><title>Страница не найдена | AI BASTAU</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
${icons}
${styles}</head><body>
${nav('404')}
<main id="page"><section class="hed" style="min-height:60vh"><div class="in"><h1>Такой страницы нет</h1><p class="lead">Возможно, ссылка устарела или в адресе опечатка.</p><div class="acts"><a class="go" href="/">На главную</a><a class="ln" href="${url('kontakty')}">Контакты</a></div></div></section></main>
${foot}<div id="t" role="status"></div><script type="module" src="/s/site.js?v=${V}"></script></body></html>
`);
wr('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.values(URL_).map(u => `<url><loc>${SITE}${u}</loc><lastmod>${DAY[u]}</lastmod></url>`).join('\n')}\n</urlset>\n`);
wr('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
cpSync(SRC + 'favicon.ico', OUT + 'favicon.ico');
console.log(`страниц: ${Object.keys(URL_).length}, версия ${V}`, TEAM.every(x => x.f && x.r && x.b && x.img) ? '' : 'блок команды скрыт: нет данных');
