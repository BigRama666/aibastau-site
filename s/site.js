// AI BASTAU: поведение страниц. Сами страницы готовы в HTML, без этого файла их можно читать.
import {TEL, TEL_T, FIRM} from './data.js?v=ad2fe043';
import {bylo} from './bylo.js?v=ad2fe043';
import {agr} from './agr.js?v=ad2fe043';
import {kalk} from './kalk.js?v=ad2fe043';
const $ = i => document.getElementById(i), map = (a, f) => a.map(f).join(''), wa = t => `https://wa.me/${TEL}?text=${encodeURIComponent(t)}`;
const drop = v => { $('ub').parentElement.classList.toggle('on', v); $('ub').setAttribute('aria-expanded', v); }, close = () => { drop(false); $('mn').classList.remove('on'); $('bg').setAttribute('aria-expanded', 'false'); $('bg').textContent = 'Меню'; };
/* живые макеты в ленте: грузятся заранее при подходе */
function feed() { const L = [...document.querySelectorAll('.lv iframe')]; if (!L.length) return null; let w = innerWidth;
  // на компьютере следующий макет грузится сразу за предыдущим, на телефоне при подходе
  const next = () => innerWidth > 900 && document.readyState == 'complete' && start(L.find(f => !f.src)), start = f => { if (!f || f.src) return; f.onload = () => { f.parentElement.classList.add('ok1'); f.onload = null; next(); }; f.src = f.dataset.src; io.unobserve(f); };
  const io = new IntersectionObserver(a => a.forEach(e => { if (e.isIntersecting) { start(e.target); } }), {rootMargin: '1400px 0px'}); L.forEach(f => io.observe(f)); addEventListener('load', next);
  const grow = e => { const f = e.data?.maket && L.find(f => f.contentWindow == e.source), h = Math.min(+e.data?.h || 0, 4000); if (f && (innerWidth < 900 || !f.parentElement.classList.contains('fix')) && h > f.offsetHeight) f.style.height = h + 'px'; };
  const size = () => { if (innerWidth != w) { w = innerWidth; L.forEach(f => { f.style.height = ''; }); } };
  addEventListener('message', grow); addEventListener('resize', size); return () => { io.disconnect(); removeEventListener('message', grow); removeEventListener('resize', size); }; }
function form() { let old = {}, need = ''; try { need = sessionStorage.need || ''; sessionStorage.removeItem('need'); } catch {} try { old = JSON.parse(sessionStorage.zayavka || '{}'); } catch {} // набранное не теряется при переходах
  const S = {n: [...new Set([...(old.n || []), ...(need ? [need] : [])])], m: old.m || ''}; $('about').value = old.t || '';
  const text = () => ['Здравствуйте! Хочу обсудить задачу.', S.n.length && `Нужно: ${S.n.join(', ')}`, S.m && (S.m == 'Нужен новый' ? 'Макет: нужен новый' : `Понравился макет: ${S.m}`), $('about').value.trim() && `О компании: ${$('about').value.trim()}`].filter(Boolean).join('\n');
  const draw = () => { try { sessionStorage.zayavka = JSON.stringify({...S, t: $('about').value}); } catch {} if ($('msg')) $('msg').textContent = text(); $('send').href = wa(text()); document.querySelectorAll('#need button').forEach(b => b.setAttribute('aria-pressed', S.n.includes(b.dataset.n))); document.querySelectorAll('#like button').forEach(b => b.setAttribute('aria-pressed', S.m == b.dataset.m)); };
  $('need').onclick = e => { const n = e.target.dataset.n; if (n) { S.n = S.n.includes(n) ? S.n.filter(x => x != n) : [...S.n, n]; draw(); } }; if ($('like')) $('like').onclick = e => { const m = e.target.dataset.m; if (m) { S.m = S.m == m ? '' : m; draw(); } }; $('about').oninput = draw; draw(); }
const say = t => { $('t').textContent = t; $('t').classList.add('s'); clearTimeout(say.t); say.t = setTimeout(() => $('t').classList.remove('s'), 2800); };

/* меню */
$('ub').onclick = () => drop(!$('ub').parentElement.classList.contains('on'));
$('bg').onclick = () => { const on = $('mn').classList.toggle('on'); $('bg').setAttribute('aria-expanded', on); $('bg').textContent = on ? 'Закрыть' : 'Меню'; };
addEventListener('keydown', e => { if (e.key == 'Escape') { if ($('mn').classList.contains('on') || $('ub').ariaExpanded == 'true') { const b = $('mn').classList.contains('on') ? $('bg') : $('ub'); close(); b.focus(); } else if ($('view')?.classList.contains('full')) $('full').click(); } });
document.addEventListener('click', e => { if (!e.target.closest('#mn,#bg')) close(); const a = e.target.closest('a[data-need]'), b = e.target.closest('button'); if (a?.dataset.need) try { sessionStorage.need = a.dataset.need; } catch {}
  if (b?.id == 'copy') navigator.clipboard?.writeText([['Телефон', TEL_T], ...FIRM].map(f => f.join(': ')).join('\n')).then(() => say('Реквизиты скопированы'), () => say('Не получилось скопировать, выделите текст'));
  if (b?.dataset.k) { document.querySelectorAll('#fl button').forEach(x => x.setAttribute('aria-pressed', x == b)); document.querySelectorAll('.lv').forEach(x => { x.hidden = b.dataset.k != 'Все' && x.dataset.kind != b.dataset.k; }); }
  if (b?.dataset.w) { document.querySelectorAll('.dev').forEach(x => x.setAttribute('aria-pressed', x == b)); $('fr').classList.toggle('ph', b.dataset.w == 'ph'); }
  if (b?.id == 'full') { const on = $('view').classList.toggle('full'); b.textContent = on ? 'Закрыть' : 'На весь экран'; document.body.style.overflow = on ? 'hidden' : ''; } });
/* первый экран: колонки проектов плывут сами, стена чуть поворачивается за мышью, блик на стекле сдвигается */
function glass() { const ok = $('ok'), wl = ok.querySelector('.wl'), T = ['s-gem-2', 's-crm-2', 's-deva-2', 's-crm-1', 's-gem-3', 's-sp-2', 's-sp-1', 's-gem-1', 's-deva-1', 's-deva-1', 's-crm-3', 's-gem-1', 's-gem-3', 'k-deva-3', 's-crm-1'];
  wl.innerHTML = map([0, 1, 2, 3, 4], c => { const h = map(T.slice(c * 3, c * 3 + 3), n => `<img src="/s/img/${n}.webp" alt="" decoding="async">`); return `<div class="c"><div>${h}${h}</div></div>`; });
  let on = true, raf = 0, x = 0, y = 0, X = 0, Y = 0; const go = () => { raf ||= requestAnimationFrame(draw); };
  function draw() { raf = 0; x += (X - x) * .07; y += (Y - y) * .07; wl.style.transform = `rotateX(${22 - y * 2.4}deg) rotateY(${x * 3}deg) rotateZ(-13deg) scale(1.14)`; ok.style.setProperty('--s', `${x * 26}px`); if (on && Math.abs(X - x) + Math.abs(Y - y) > .002) go(); }
  if (matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) ok.onpointermove = e => { X = e.clientX / innerWidth * 2 - 1; Y = e.clientY / innerHeight * 2 - 1; go(); };
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; ok.classList.toggle('off', !on); }); io.observe(ok); return () => { on = false; io.disconnect(); }; }
if ($('need')) form(); bylo(); agr(); feed(); if ($('ok')) glass(); if ($('kalk')) kalk();
// при возврате кнопкой «Назад» меню закрыто
addEventListener('pageshow', e => { if (e.persisted) close(); });
