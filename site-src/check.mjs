// Проверка сайта перед публикацией: node site-src/check.mjs (Node 18+, без установки пакетов).
// Ловит то, что ломает живой aibastau.kz: домен, вход в CRM, короткие адреса CRM, битые ссылки, секретные ключи в коде.
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, statSync} from 'node:fs';
import {dirname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), bad = [];
const read = f => readFileSync(join(root, f), 'utf8');
const isFile = f => existsSync(join(root, f)) && statSync(join(root, f)).isFile();
const files = execFileSync('git', ['ls-files', '-z'], {cwd: root, encoding: 'utf8'}).split('\0').filter(f => f && isFile(f));

if (!isFile('CNAME') || read('CNAME').trim() != 'aibastau.kz') bad.push('CNAME: домен должен быть aibastau.kz');
for (const f of ['.nojekyll', 'index.html', '404.html', 'privacy.html', 'app/index.html', 'app/sw.js', 'app/manifest.webmanifest', 'app/offer.html', 'app/consent.html'])
  if (!existsSync(join(root, f))) bad.push(`нет файла ${f}`);
if (isFile('app/index.html') && statSync(join(root, 'app/index.html')).size < 300000) bad.push('app/index.html: файл CRM подозрительно мал');

// Короткие адреса CRM: aibastau.kz/имя открывает /app/#c-имя, адрес с точкой или вложенный не трогаем.
if (isFile('404.html')) {
  const js = read('404.html').match(/<script>([\s\S]*?)<\/script>/)?.[1] || '';
  const go = p => { let to = null; try { new Function('location', js)({pathname: p, replace: u => { to = u; }}); } catch {} return to; };
  if (go('/Salon-1') != '/app/#c-salon-1' || go('/a/b') !== null) bad.push('404.html: сломан переход коротких адресов CRM');
}

// Внутренние ссылки страниц сайта (CRM собирается отдельно и проверяется своими проверками).
for (const f of files.filter(f => f.endsWith('.html') && !f.startsWith('app/')))
  for (const [, u] of read(f).matchAll(/\s(?:href|src|data-src)="([^"]+)"/g)) {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\$)/i.test(u)) continue;
    const p = decodeURI(u.split(/[?#]/)[0]); if (!p) continue;
    const t = normalize(p.startsWith('/') ? p.slice(1) || '.' : join(dirname(f), p));
    if (!isFile(t) && !isFile(join(t, 'index.html'))) bad.push(`${f}: битая ссылка ${u}`);
  }

// Секретные ключи. Сам ключ не печатаем: журнал проверок открыт всем. Публичный ключ Supabase (роль anon) разрешён.
const keys = {
  'секретный ключ Supabase': /sb_secret_[\w-]{10,}/, 'токен GitHub': /\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{30,}/, 'ключ ИИ': /\bsk-(?:ant-|proj-)[\w-]{20,}/,
  'токен Telegram': /\b\d{8,10}:AA[\w-]{30,}/, 'закрытый ключ': /-----BEGIN [A-Z ]*PRIVATE KEY/, 'пароль базы': /postgres(?:ql)?:\/\/[^\s:"']+:[^\s@"'$<{]{6,}@/,
};
for (const f of files.filter(f => !/\.(?:webp|png|jpe?g|ico|woff2|ttf|mp4)$/i.test(f))) {
  const s = read(f);
  for (const [name, re] of Object.entries(keys)) if (re.test(s)) bad.push(`${f}: похоже на ${name}`);
  for (const [, body] of s.matchAll(/eyJ[\w-]{10,}\.(eyJ[\w-]{10,})\.[\w-]{10,}/g)) {
    let role; try { role = JSON.parse(Buffer.from(body, 'base64url')).role; } catch {}
    if (role != 'anon') bad.push(`${f}: похоже на служебный ключ доступа`);
  }
}

if (bad.length) { console.error('Публиковать нельзя:\n- ' + [...new Set(bad)].join('\n- ')); process.exit(1); }
console.log(`Всё цело: проверено файлов ${files.length}`);
