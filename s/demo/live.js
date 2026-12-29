// Макет внутри общей ленты (адрес с #live): своей прокрутки нет, колёсико и палец листают страницу сайта, высоту сообщаем странице.
if (location.hash == '#live') { const r = document.documentElement; r.classList.add('live');
  const tell = () => { const h = r.scrollHeight; if (h > innerHeight + 1) parent.postMessage({maket: 1, h}, '*'); };
  addEventListener('pointerdown', e => r.style.setProperty('--y', e.clientY + 'px'), {passive: true});
  addEventListener('DOMContentLoaded', () => { new ResizeObserver(tell).observe(document.body); new MutationObserver(() => requestAnimationFrame(tell)).observe(document.body, {childList: true, subtree: true}); }); addEventListener('load', tell); addEventListener('resize', tell); }
