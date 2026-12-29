// Показ в общей ленте: пока макет на экране, он сам проходит свой сценарий. Первое нажатие посетителя отдаёт макет ему.
// Шаг: 'селектор' нажать; {t: 'слово'} набрать в поиске; {hs: 1|0} раскрыть рукав; w: пауза после шага, мс; {re: 1} начать заново.
const Q = {
  lazer: ['.tabs [data-z=face]', '[data-p="Лицо полностью"]', '.tabs [data-z=arm]', '[data-p="Подмышки"]', '[data-a=time]', '[data-d="1"]', '.box [data-t]:not(:disabled)', '[data-a=ok]', ['[data-a=cab]', 3000], '#nav [data-v=book]', '.tabs [data-z=leg]', ['[data-p="Голени"]', 2600]],
  remont: [['.l[data-k=bat]', 2200], '[data-m="iPhone 15"]', '.l[data-k=back]', '.l[data-k=scr]', '[data-o="1"]', '[data-a="1"]', '[data-t="16:00"]', ['[data-a="2"]', 3600], ['[data-a="0"]', 2600], '[data-m="iPhone 13"]', '[data-o="0"]'],
  snab: [{hs: 1}, {t: 'рукав'}, '#g [data-g="4"]', {t: 'шкаф'}, '#g [data-g="1"]', {t: ''}, {hs: 0}, '[data-c="Защита"]', '#g [data-g="3"]', '[data-c="Все"]', ['#send', 2800], ['#g [data-g="0"]', 2400]],
  kuhni: ['[data-front=cherry]', ['[data-wide]', 2600], '[data-wide]', '[data-front=mustard]', ['[data-at=top]', 2000], ['[data-top=stone]', 2200], ['[data-at=island]', 2000], ['[data-all]', 2600], '[data-all]', '[data-at=top]', '[data-top=oak]', ['[data-at=all]', 2000], ['[data-front=pine]', 2600]],
  app: ['[data-u="1"]', '[data-d="2"]', '[data-t="2"]', ['#ok', 2400], ['#n [data-v=bon]', 2400], '#n [data-v=vis]', '[data-x="0"]', '#n [data-v=book]', '[data-u="0"]', '[data-d="1"]', ['[data-t="1"]', 2400]],
  uchet: ['#n [data-v=ord]', '[data-o="5"]', '[data-o="2"]', ['[data-pay=n]', 2400], ['#n [data-v=day]', 2200], '#n [data-v=sale]', '[data-g="0"]', ['[data-pay=k]', 2400], '#n [data-v=stock]', ['[data-add="3"]', 2200], ['#n [data-v=fin]', 3200], {re: 1}],
  bot: [['#q button:nth-child(1)', 2600], ['#q button:nth-child(1)', 2600], ['#q button:nth-child(1)', 2600], ['#q button:nth-child(2)', 5000], {re: 1}]
};
const steps = Q[location.pathname.match(/(\w+)(\/index)?(\.html|\/)?$/)[1]];
if (location.hash == '#live' && frameElement && steps && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
  const $ = s => document.querySelector(s), nap = ms => new Promise(r => setTimeout(r, ms)), focus = HTMLElement.prototype.focus;
  const quiet = [...document.querySelectorAll('[aria-live],[role=status]')].map(e => [e, e.getAttribute('aria-live')]); quiet.forEach(([e]) => e.setAttribute('aria-live', 'off'));
  HTMLElement.prototype.focus = () => {}; // показ не забирает фокус у страницы
  const dot = Object.assign(document.createElement('i'), {ariaHidden: 'true'}); dot.className = 'avto'; document.body.append(dot);
  let mine = false, hold = 0;
  const take = e => { if (!e.isTrusted || mine) return; mine = true; HTMLElement.prototype.focus = focus; quiet.forEach(([e, v]) => v ? e.setAttribute('aria-live', v) : e.removeAttribute('aria-live')); dot.remove(); };
  for (const t of ['click', 'keydown', 'input']) addEventListener(t, take, true);
  // мышь пошла к макету или палец на нём: ждём, чтобы кнопки не менялись под рукой
  addEventListener('pointermove', e => { if (e.isTrusted && (e.movementX || e.movementY)) hold = Date.now() + 2500; }, {passive: true}); addEventListener('pointerdown', e => { if (e.isTrusted) hold = Date.now() + 2500; }, {passive: true, capture: true});
  const seen = () => { const r = frameElement.getBoundingClientRect(), H = parent.innerHeight; return r.height && !parent.document.hidden && Math.min(r.bottom, H) - Math.max(r.top, 0) >= Math.min(r.height * .5, H * .4); };
  const ready = async ms => { await nap(ms); while (!mine && (!seen() || Date.now() < hold)) await nap(250); return !mine; };
  const point = e => { const r = e.getBoundingClientRect(); dot.style.transform = `translate(${r.left + scrollX + r.width / 2}px,${r.top + scrollY + Math.min(r.height / 2, 40)}px)`; dot.classList.add('s'); };
  const word = async t => { const s = $('#s'); point(s); await nap(500); s.value = ''; for (const c of t || ' ') { if (mine) return; s.value = (s.value + c).trimStart(); s.dispatchEvent(new Event('input', {bubbles: true})); await nap(110); } };
  (async () => { if (!await ready(1400)) return;
    for (let i = 0; ; i = (i + 1) % steps.length) { const q = steps[i], [s, w] = Array.isArray(q) ? q : [q, 1500];
      if (s.re) { location.reload(); return; }
      if ('t' in Object(s)) await word(s.t); else if ('hs' in Object(s)) $('#hs').dispatchEvent(new PointerEvent(s.hs ? 'pointerenter' : 'pointerleave'));
      else { const e = $(s); if (e && !e.disabled) { point(e); await nap(520); if (mine) return; const b = $(s); if (b) { dot.classList.add('p'); b.click(); setTimeout(() => dot.classList.remove('p'), 260); } } }
      if (!await ready(w)) return; } })();
}
