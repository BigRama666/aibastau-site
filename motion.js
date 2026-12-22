/* AI BASTAU — движение сайта: загрузка, первый экран, прокрутка.
   GSAP + ScrollTrigger (vendor/), плавная прокрутка Lenis только на компьютере.
   «Уменьшить движение» в системе = без анимаций; телефон = облегчённый режим без «замираний». */
(function () {
  var html = document.documentElement;
  var U = window.__U || function (k) { return k; };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pre = document.getElementById('pre');
  var rot = document.getElementById('rot');
  var mf = document.getElementById('mf');
  var words = [], wi = 0, rotTimer = null;

  function setWords() { words = String(U('rot')).split('|'); wi = 0; if (rot) rot.textContent = words[0]; }

  /* манифест: каждое слово в своём span */
  var KEY = /дизайн|функци|design|features|шаблон|template|өз /i;
  function splitMf() {
    if (!mf) return [];
    var t = mf.textContent.trim().split(/\s+/);
    mf.innerHTML = t.map(function (w) { return '<span class="w' + (KEY.test(w) ? ' c' : '') + '">' + w.replace(/[<>&]/g, '') + '</span>'; }).join(' ');
    return [].slice.call(mf.querySelectorAll('.w'));
  }

  var ok = !reduce && window.gsap && window.ScrollTrigger;
  if (!ok) {
    html.classList.remove('js-motion', 'loading');
    if (pre) pre.parentNode.removeChild(pre);
    setWords();
    document.addEventListener('aib:lang', setWords);
    window.__introDone = true;
    return;
  }

  var gsap = window.gsap, ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);
  var desk = matchMedia('(min-width: 901px)').matches;
  var fine = matchMedia('(pointer: fine)').matches;

  /* ---------- плавная прокрутка ---------- */
  var lenis = null;
  if (desk && fine && window.Lenis) {
    try {
      lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true });
      window.__lenis = lenis;
      lenis.on('scroll', ST.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
      html.style.scrollBehavior = 'auto';
    } catch (e) { lenis = null; }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href');
    if (id.length < 2) return;
    var el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(el, { offset: id === '#top' ? 0 : -10, duration: 1.4 });
    else el.scrollIntoView({ behavior: 'smooth' });
  });

  /* ---------- шапка прячется вниз / появляется вверх ---------- */
  var hdr = document.getElementById('hdr'), lastY = 0;
  function onScrollY(y) {
    var menuOpen = document.getElementById('menu').classList.contains('open');
    if (!menuOpen) hdr.classList.toggle('hide', y > 320 && y > lastY + 2);
    if (y < lastY - 2) hdr.classList.remove('hide');
    lastY = y;
  }
  if (lenis) lenis.on('scroll', function (e) { onScrollY(e.scroll); });
  else addEventListener('scroll', function () { onScrollY(scrollY); }, { passive: true });

  /* ---------- загрузка ---------- */
  var t0 = Date.now(), target = 12, shown = 0, finished = false;
  var bar = document.getElementById('preBar'), num = document.getElementById('preN');
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { target = Math.max(target, 55); });
  else target = 55;
  function loaded() { target = 100; }
  if (document.readyState === 'complete') loaded(); else addEventListener('load', loaded);
  setTimeout(loaded, 3500);
  setTimeout(function () { if (!finished && pre) pre.classList.add('wait'); }, 2200);
  (function tick() {
    shown += (target - shown) * 0.12 + 0.4;
    if (shown > target) shown = target;
    var v = Math.round(shown);
    if (bar) bar.style.width = v + '%';
    if (num) num.textContent = ('00' + v).slice(-3);
    if (v >= 100 && Date.now() - t0 > 1150) return done();
    requestAnimationFrame(tick);
  })();

  function done() {
    if (finished) return; finished = true;
    if (pre) { pre.classList.add('done'); setTimeout(function () { pre.style.display = 'none'; }, 900); }
    html.classList.remove('loading');
    intro();
  }

  /* ---------- первый экран ---------- */
  function intro() {
    window.__introDone = true;
    var tl = gsap.timeline({ defaults: { ease: 'expo.out', duration: 1.2 } });
    tl.fromTo('.hero .lbl', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.05)
      .fromTo('.hero .mark', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0 }, 0.1)
      .fromTo('.hero .mark .bar', { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.9 }, 0.2)
      .fromTo('.hero .mark .scale', { scaleX: 0, transformOrigin: '0 50%' }, { scaleX: 1, duration: 1.4 }, 0.3)
      .fromTo('.hero-h .li', { autoAlpha: 1, yPercent: 110 }, { yPercent: 0, stagger: 0.12 }, 0.25)
      .fromTo('.hero .sub', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0 }, 0.5)
      .fromTo('.hero .actions', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0 }, 0.6)
      .fromTo('.facts>div', { autoAlpha: 0, x: 30 }, { autoAlpha: 1, x: 0, stagger: 0.08 }, 0.55)
      .fromTo('.wall-in', { autoAlpha: 0, scale: 1.6 }, { autoAlpha: 1, scale: 1.15, duration: 2.2, ease: 'expo.out' }, 0)
      .add(startRot, 1.0);
    /* знак слегка уходит вверх при прокрутке */
    gsap.to('.wall-in', { rotateX: 8, rotateZ: -6, scale: 1.5, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero .mark', { yPercent: -35, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  }

  /* ---------- меняющееся слово ---------- */
  function startRot() {
    clearInterval(rotTimer);
    rotTimer = setInterval(function () {
      if (!rot || document.hidden) return;
      wi = (wi + 1) % words.length;
      gsap.timeline()
        .to(rot, { yPercent: -110, autoAlpha: 0, duration: 0.42, ease: 'power3.in' })
        .add(function () { rot.textContent = words[wi]; })
        .fromTo(rot, { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.7, ease: 'expo.out' });
    }, 2600);
  }
  setWords();

  /* ---------- заголовки разделов выезжают из-под маски ---------- */
  function maskTitles() {
    [].forEach.call(document.querySelectorAll('main section .tt'), function (h) {
      if (h.querySelector('.lm')) return;
      h.innerHTML = '<span class="lm"><span>' + h.innerHTML + '</span></span>';
      var inner = h.querySelector('.lm>span');
      gsap.fromTo(inner, { yPercent: 105 }, { yPercent: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
    });
  }
  maskTitles();

  /* ---------- манифест: слова загораются ---------- */
  var mw = splitMf(), mfST = null;
  function lightUp(p) {
    var n = Math.round(p * mw.length);
    for (var i = 0; i < mw.length; i++) mw[i].classList.toggle('on', i < n);
  }
  if (mf) {
    mfST = ST.create(desk ? {
      trigger: '#manifest', start: 'top top', end: '+=45%', pin: true, scrub: 0.15, anticipatePin: 1,
      onUpdate: function (s) { lightUp(Math.min(1, s.progress / 0.7)); }
    } : {
      trigger: '#mf', start: 'top 85%', end: 'center 60%', scrub: 0.15,
      onUpdate: function (s) { lightUp(s.progress); }
    });
  }

  /* ---------- избранные проекты: горизонтальная прокрутка ---------- */
  var track = document.getElementById('showTrack');
  if (track && desk) {
    var dist = function () { return Math.max(0, track.scrollWidth - innerWidth); };
    var hz = gsap.to(track, {
      x: function () { return -dist(); }, ease: 'none',
      scrollTrigger: { trigger: '#show', start: 'top top', end: function () { return '+=' + dist(); }, pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true }
    });
    [].forEach.call(track.querySelectorAll('.sc'), function (c) {
      gsap.fromTo(c, { scale: 0.9, rotate: -1.5 }, { scale: 1, rotate: 0, ease: 'none', scrollTrigger: { trigger: c, containerAnimation: hz, start: 'left right', end: 'center 60%', scrub: true } });
    });
  } else if (track) {
    gsap.fromTo(track.children, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, stagger: 0.1, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: track, start: 'top 85%', once: true } });
  }

  /* ---------- услуги: появление по очереди, свечение и наклон за курсором ---------- */
  var svc = document.querySelector('.svc');
  if (svc) {
    svc.classList.remove('reveal');
    gsap.fromTo(svc.children, { autoAlpha: 0, y: 70 }, { autoAlpha: 1, y: 0, stagger: 0.1, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: svc, start: 'top 82%', once: true } });
    if (fine) [].forEach.call(svc.children, function (c) {
      c.addEventListener('pointermove', function (e) {
        var r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        c.style.setProperty('--mx', x + 'px'); c.style.setProperty('--my', y + 'px');
        gsap.to(c, { rotationY: (x / r.width - 0.5) * 5, rotationX: -(y / r.height - 0.5) * 5, transformPerspective: 900, duration: 0.5, ease: 'power2.out' });
      });
      c.addEventListener('pointerleave', function () { gsap.to(c, { rotationX: 0, rotationY: 0, duration: 0.8, ease: 'expo.out' }); });
    });
  }

  /* ---------- этапы: шкала рисуется, шаги выезжают ---------- */
  var steps = document.querySelector('.steps');
  if (steps) {
    steps.classList.remove('reveal');
    var o = { d: 0 };
    gsap.to(o, { d: 1, ease: 'none', onUpdate: function () { steps.style.setProperty('--draw', o.d); }, scrollTrigger: { trigger: steps, start: 'top 85%', end: 'top 35%', scrub: 0.5 } });
    gsap.fromTo(steps.querySelectorAll('.step'), { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, stagger: 0.12, duration: 1, ease: 'expo.out', clearProps: 'opacity,visibility', scrollTrigger: { trigger: steps, start: 'top 80%', once: true } });
  }

  /* ---------- кнопки-магниты ---------- */
  if (fine) [].forEach.call(document.querySelectorAll('.hero .btn, .cta .btn-a, .sc-go'), function (b) {
    b.addEventListener('pointermove', function (e) {
      var r = b.getBoundingClientRect();
      gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * 0.25, y: (e.clientY - r.top - r.height / 2) * 0.35, duration: 0.4, ease: 'power3.out' });
    });
    b.addEventListener('pointerleave', function () { gsap.to(b, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1,0.4)' }); });
  });

  /* ---------- лента экранов ускоряется от прокрутки ---------- */
  var rt = document.querySelector('.wall-col'), ra = rt && rt.getAnimations ? rt.getAnimations()[0] : null, rv = 1;
  if (ra) {
    var boost = 0;
    if (lenis) lenis.on('scroll', function (e) { boost = Math.min(7, Math.abs(e.velocity) * 0.35); });
    else { var ly = scrollY; addEventListener('scroll', function () { boost = Math.min(7, Math.abs(scrollY - ly) * 0.12); ly = scrollY; }, { passive: true }); }
    gsap.ticker.add(function () { var tgt = 1 + boost; rv += (tgt - rv) * 0.08; boost *= 0.92; try { ra.playbackRate = rv; } catch (e) {} });
  }

  /* бегущие строки тоже ускоряются от прокрутки */
  gsap.ticker.add(function () {
    [].forEach.call(document.querySelectorAll('.mq-track, .wall-col'), function (t) {
      var a = t.getAnimations ? t.getAnimations()[0] : null; if (a) try { a.playbackRate = rv; } catch (e) {}
    });
  });

  /* ---------- живой фон первого экрана ---------- */
  var cv = document.getElementById('blobs');
  if (cv && cv.getContext) {
    var cx = cv.getContext('2d'), heroEl = document.querySelector('.hero'), vis = true, W = 0, H = 0;
    var mx = 0.7, my = 0.35, fx = 0.7, fy = 0.35;
    var B = [
      { c: '95,212,200', a: 0.55, r: 0.42, x: 0.78, y: 0.28, sx: 0.00021, sy: 0.00017, ax: 0.12, ay: 0.12 },
      { c: '14,159,154', a: 0.30, r: 0.36, x: 0.62, y: 0.62, sx: 0.00015, sy: 0.00023, ax: 0.16, ay: 0.10 },
      { c: '236,208,160', a: 0.65, r: 0.46, x: 0.25, y: 0.75, sx: 0.00012, sy: 0.00019, ax: 0.14, ay: 0.08 },
      { c: '167,232,237', a: 0.50, r: 0.32, x: 0.95, y: 0.80, sx: 0.00025, sy: 0.00013, ax: 0.08, ay: 0.14 }
    ];
    var size = function () { var r = heroEl.getBoundingClientRect(); W = cv.width = Math.max(1, Math.round(r.width / 4)); H = cv.height = Math.max(1, Math.round(r.height / 4)); };
    size(); addEventListener('resize', size);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { vis = e[0].isIntersecting; }).observe(heroEl);
    heroEl.addEventListener('pointermove', function (e) { var r = heroEl.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height; });
    var draw = function (t) {
      if (!vis) return;
      fx += (mx - fx) * 0.04; fy += (my - fy) * 0.04;
      cx.clearRect(0, 0, W, H);
      var m = Math.max(W, H);
      B.forEach(function (b, i) {
        var x = (b.x + Math.sin(t * b.sx * 1000 / 16 + i) * b.ax) * W, y = (b.y + Math.cos(t * b.sy * 1000 / 16 + i * 2) * b.ay) * H;
        if (i === 0) { x = x * 0.5 + fx * W * 0.5; y = y * 0.5 + fy * H * 0.5; }
        var g = cx.createRadialGradient(x, y, 0, x, y, b.r * m);
        g.addColorStop(0, 'rgba(' + b.c + ',' + b.a + ')'); g.addColorStop(1, 'rgba(' + b.c + ',0)');
        cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      });
    };
    gsap.ticker.add(function (time) { draw(time); });
  }

  /* ---------- свой курсор ---------- */
  var cur = document.getElementById('cur'), curT = document.getElementById('curT');
  if (cur && fine) {
    html.classList.add('has-cur');
    var qx = gsap.quickTo(cur, 'x', { duration: 0.35, ease: 'power3.out' }), qy = gsap.quickTo(cur, 'y', { duration: 0.35, ease: 'power3.out' });
    addEventListener('pointermove', function (e) { qx(e.clientX); qy(e.clientY); }, { passive: true });
    document.addEventListener('pointerover', function (e) {
      var t = e.target;
      var off = t.closest('#screen, input, textarea, select, iframe, .modal');
      var lab = !off && t.closest('.sc, .shot');
      var big = !off && !lab && t.closest('a, button, .chip, [data-open-form]');
      cur.classList.toggle('off', !!off);
      cur.classList.toggle('lab', !!lab);
      cur.classList.toggle('big', !!big);
      if (lab) curT.textContent = U('cur');
    });
    document.addEventListener('pointerleave', function () { cur.classList.add('off'); });
    document.addEventListener('pointerenter', function () { cur.classList.remove('off'); });
    addEventListener('pointerdown', function () { gsap.to(cur, { scale: 0.8, duration: 0.15 }); });
    addEventListener('pointerup', function () { gsap.to(cur, { scale: 1, duration: 0.4, ease: 'elastic.out(1,0.4)' }); });
  }

  /* ---------- конструктор: чипы выезжают по очереди ---------- */
  var chips = document.getElementById('bChips');
  if (chips) gsap.fromTo('#bChips .chip', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, stagger: 0.04, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: chips, start: 'top 85%', once: true } });
  var mapEl = document.getElementById('bMap');
  if (mapEl) gsap.fromTo(mapEl, { autoAlpha: 0, scale: 0.92 }, { autoAlpha: 1, scale: 1, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: mapEl, start: 'top 85%', once: true } });

  /* ---------- смена проекта в «Попробуйте сами» ---------- */
  document.addEventListener('aib:case', function () {
    gsap.fromTo('#screen', { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'expo.out' });
    gsap.fromTo('#cinfo>*', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, stagger: 0.05, duration: 0.6, ease: 'expo.out' });
    gsap.fromTo('#cnum', { yPercent: 40, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.5, ease: 'expo.out' });
  });

  /* ---------- окно заявки: прокрутка стоит ---------- */
  document.addEventListener('aib:modal', function (e) { if (lenis) { if (e.detail) lenis.stop(); else lenis.start(); } });

  /* ---------- смена языка ---------- */
  document.addEventListener('aib:lang', function () {
    setWords();
    mw = splitMf();
    if (mfST) lightUp(mfST.progress);
    maskTitles();
    ST.refresh();
  });

  addEventListener('load', function () { ST.refresh(); });
})();
