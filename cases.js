/* Живые демо кейсов на главной AI BASTAU.
   Каждый кейс — уменьшенная кликабельная копия проекта в его собственном стиле.
   Все имена, цены и цифры в демо условные. */
(function () {
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const money = n => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ₸';
  const toastIn = (root, text) => {
    let t = root.querySelector('.dm-toast');
    if (!t) { t = document.createElement('div'); t.className = 'dm-toast'; root.appendChild(t); }
    t.textContent = text; t.classList.add('on');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200);
  };

  /* ---------- DÈVA: студия лазерной эпиляции ---------- */
  const DEVA_ZONES = {
    'Лицо': [['Зона над верхней губой', 20, 3000], ['Бакенбарды', 15, 3000], ['Лицо полностью', 30, 10000]],
    'Подмышки': [['Подмышки', 15, 5000]],
    'Руки': [['Руки до локтя', 30, 9000], ['Руки полностью', 45, 14000]],
    'Бикини': [['Классическое бикини', 20, 8000], ['Глубокое бикини', 30, 12000]],
    'Ноги': [['Голени', 30, 12000], ['Ноги полностью', 60, 22000]]
  };
  const deva = {
    name: 'DÈVA Laser Studio', url: 'devalaserstudio.kz', href: 'https://devalaserstudio.kz',
    init(el) {
      const s = { zone: 'Лицо', pick: [], step: 'menu', day: 0, time: '', bonus: 1240 };
      const days = ['Сегодня', 'Завтра', 'Ср, 23', 'Чт, 24'];
      const times = ['11:00', '12:30', '14:00', '16:30', '18:00'];
      const total = () => s.pick.reduce((a, x) => a + x[2], 0);
      const mins = () => s.pick.reduce((a, x) => a + x[1], 0);
      const draw = () => {
        const head = `<div class="dv-h"><span class="dv-logo">DÈVA<small>студия лазерной эпиляции</small></span><nav><span>Цены</span><span>Комплексы</span><span>Отзывы</span></nav><button data-a="book" class="dv-btn">Записаться</button></div>`;
        let body = '';
        if (s.step === 'menu') {
          body = `<div class="dv-grid"><div><p class="dv-k">Зоны и цены</p><h3 class="dv-t">Прайс на лазерную эпиляцию</h3>
            <div class="dv-tabs">${Object.keys(DEVA_ZONES).map(z => `<button data-z="${z}" class="${z === s.zone ? 'on' : ''}">${z}</button>`).join('')}</div>
            <div class="dv-list">${DEVA_ZONES[s.zone].map((x, i) => { const on = s.pick.some(p => p[0] === x[0]); return `<button data-p="${i}" class="${on ? 'on' : ''}"><span><b>${x[0]}</b><small>${x[1]} мин</small></span><span>${money(x[2])} <i>${on ? '✓' : '+'}</i></span></button>`; }).join('')}</div></div>
            <aside class="dv-side"><div class="dv-card"><span>DÈVA</span><span class="dv-lv">RUBY · 3%</span><small>БОНУСЫ</small><b class="dv-bn">${s.bonus.toLocaleString('ru-RU')}</b><em>АЛИНА С.</em><em>DV 0000 0417</em></div>
            <div class="dv-sum"><p class="dv-k">Ваш визит</p>${s.pick.length ? s.pick.map(p => `<div><span>${p[0]}</span><span>${money(p[2])}</span></div>`).join('') + `<div class="dv-tot"><span>${mins()} мин</span><span>${money(total())}</span></div><button data-a="time" class="dv-btn w">Выбрать время</button>` : '<p class="dv-mut">Нажмите на зону в прайсе, чтобы добавить её в визит.</p>'}</div></aside></div>`;
        } else if (s.step === 'time') {
          body = `<div class="dv-one"><button data-a="back" class="dv-link">← К прайсу</button><h3 class="dv-t">Когда вам удобно?</h3>
            <div class="dv-tabs">${days.map((d, i) => `<button data-d="${i}" class="${i === s.day ? 'on' : ''}">${d}</button>`).join('')}</div>
            <div class="dv-times">${times.map((t, i) => { const busy = (i + s.day) % 3 === 1; return `<button data-t="${t}" ${busy ? 'disabled' : ''} class="${t === s.time ? 'on' : ''}">${t}${busy ? '<small>занято</small>' : ''}</button>`; }).join('')}</div>
            <div class="dv-sum">${s.pick.map(p => `<div><span>${p[0]}</span><span>${money(p[2])}</span></div>`).join('')}<div class="dv-tot"><span>${mins()} мин</span><span>${money(total())}</span></div>
            <button data-a="ok" class="dv-btn w" ${s.time ? '' : 'disabled'}>${s.time ? 'Записаться на ' + days[s.day].toLowerCase() + ', ' + s.time : 'Выберите время'}</button></div></div>`;
        } else {
          const add = Math.round(total() * 0.03);
          body = `<div class="dv-one dv-done"><div class="dv-ok">✓</div><h3 class="dv-t">Вы записаны</h3><p>${days[s.day]}, ${s.time} · ${mins()} мин · ${money(total())}</p>
            <div class="dv-card big"><span>DÈVA</span><span class="dv-lv">RUBY · 3%</span><small>БОНУСЫ</small><b class="dv-bn" data-to="${s.bonus}">${(s.bonus - add).toLocaleString('ru-RU')}</b><em>+${add} после визита</em><em>DV 0000 0417</em></div>
            <p class="dv-mut">Напоминание придёт за день до визита. Бонусами можно оплатить часть следующего.</p><button data-a="again" class="dv-btn">Записаться ещё</button></div>`;
        }
        el.innerHTML = `<div class="dm dv">${head}${body}</div>`;
        const bn = el.querySelector('.dv-bn[data-to]');
        if (bn) { const to = +bn.dataset.to, from = to - Math.round(total() * 0.03); let i = 0; const st = setInterval(() => { i++; bn.textContent = Math.round(from + (to - from) * i / 20).toLocaleString('ru-RU'); if (i >= 20) clearInterval(st); }, 40); }
      };
      el.onclick = e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.z) s.zone = b.dataset.z;
        else if (b.dataset.p) { const x = DEVA_ZONES[s.zone][+b.dataset.p], i = s.pick.findIndex(p => p[0] === x[0]); i < 0 ? s.pick.push(x) : s.pick.splice(i, 1); }
        else if (b.dataset.d) { s.day = +b.dataset.d; s.time = ''; }
        else if (b.dataset.t) s.time = b.dataset.t;
        else if (b.dataset.a === 'book') { if (!s.pick.length) s.pick.push(DEVA_ZONES['Подмышки'][0]); s.step = 'time'; }
        else if (b.dataset.a === 'time') s.step = 'time';
        else if (b.dataset.a === 'back') s.step = 'menu';
        else if (b.dataset.a === 'ok') { s.bonus += Math.round(total() * 0.03); s.step = 'done'; }
        else if (b.dataset.a === 'again') { s.pick = []; s.time = ''; s.step = 'menu'; }
        draw();
      };
      draw();
    }
  };

  /* ---------- ServicePRO: сайт сервиса и система учёта ---------- */
  const SP_MODELS = { 'iPhone 11': 0.75, 'iPhone 12': 0.85, 'iPhone 13': 1, 'iPhone 14': 1.2, 'iPhone 15': 1.45 };
  const SP_REP = [['Замена экрана', [['Копия Incell', 30000], ['Копия OLED', 45000], ['Оригинал', 70000, 'Гарантия 90 дней']]], ['Замена аккумулятора', [['Под ключ', 27000, 'Гарантия 90 дней']]], ['Замена разъёма зарядки', [['Под ключ', 35000, 'Гарантия 90 дней']]]];
  const sp = {
    name: 'ServicePRO', url: 'ServicePRO · Атырау', href: '',
    init(el) {
      const s = { tab: 'site', model: 'iPhone 13', scr: 'today', pay: null,
        goods: [{ n: 'Чехол iPhone 15', p: 6000, c: 2100, q: 12 }, { n: 'Защитное стекло', p: 4000, c: 900, q: 30 }, { n: 'Зарядка 20W', p: 9000, c: 4200, q: 4 }, { n: 'Кабель Lightning', p: 3500, c: 1100, q: 2 }, { n: 'Наушники', p: 15000, c: 8500, q: 6 }],
        acc: 58000, accCost: 19500, parts: 15000, partsCost: 7300, rep: 40000, cash: 61000, kaspi: 52000, days: [148, 202, 170, 239, 180, 172, 199, 224, 229, 251, 96, 285, 128] };
      const rev = () => s.acc + s.parts + s.rep;
      const net = () => rev() - s.accCost - s.partsCost - Math.round(rev() * 0.04) - 24000;
      const site = () => {
        const k = SP_MODELS[s.model];
        return `<div class="dm spw"><div class="spw-h"><b>ServicePRO</b><small>Атырау</small><nav><span class="on">Главная</span><span>Цены</span><span>Акции</span></nav><span class="spw-wa">WhatsApp</span></div>
          <div class="spw-g"><div><h3>Ремонт телефонов. Цена видна сразу.</h3><p>Выберите модель и узнайте цену ремонта под ключ, вместе с запчастью.</p>
          <div class="spw-m">${Object.keys(SP_MODELS).map(m => `<button data-m="${m}" class="${m === s.model ? 'on' : ''}">${m}</button>`).join('')}</div></div>
          <div class="spw-box"><b>Сколько стоит ремонт?</b><small>${s.model}</small>${SP_REP.map(r => `<div class="spw-r"><b>${r[0]}</b>${r[1].map(x => `<div><span>${x[0]}${x[2] ? `<small>${x[2]}</small>` : ''}</span><span><b>${money(Math.round(x[1] * k / 500) * 500)}</b><button data-a="rec">Записаться</button></span></div>`).join('')}</div>`).join('')}</div></div></div>`;
      };
      const crm = () => {
        const nav = [['today', 'Сегодня'], ['sale', 'Продажи'], ['stock', 'Склад'], ['money', 'Деньги']];
        let main = '';
        if (s.scr === 'today') {
          const d = s.days.concat([Math.round(rev() / 1000)]), mx = Math.max(...d);
          main = `<h4>Сегодня <small>понедельник · демо</small></h4>
            <div class="sp-3"><div class="sp-c"><small>Выручка сегодня</small><b>${money(rev())}</b></div><div class="sp-c"><small>Чистыми сегодня</small><b>${money(net())}</b><i style="--w:${Math.round(net() / rev() * 100)}%"></i></div><div class="sp-c"><small>Деньги в кассах</small><b>${money(s.cash + s.kaspi)}</b><em>наличные ${money(s.cash)} · Kaspi ${money(s.kaspi)}</em></div></div>
            <div class="sp-c"><small>Три кассы сегодня</small><div class="sp-3 in"><div><span>Аксессуары</span><b>${money(s.acc)}</b></div><div><span>Запчасти</span><b>${money(s.parts)}</b></div><div><span>Ремонт</span><b>${money(s.rep)}</b></div></div></div>
            <div class="sp-c"><small>Выручка по дням, тыс. ₸</small><div class="sp-bars">${d.map((v, i) => `<span style="--h:${Math.max(6, v / mx * 100)}%" class="${i === d.length - 1 ? 'now' : ''}"><em>${v}</em></span>`).join('')}</div></div>`;
        } else if (s.scr === 'sale') {
          main = `<h4>Продать аксессуары</h4><p class="sp-mut">Нажмите «Продать», выберите оплату. Касса, склад и прибыль пересчитаются сами.</p>
            <div class="sp-c sp-tbl">${s.goods.map((g, i) => `<div><span><b>${g.n}</b><small>на складе ${g.q} шт.${g.q <= 3 ? ' · заканчивается' : ''}</small></span><span>${money(g.p)}</span>${s.pay === i ? `<span class="sp-pay"><button data-buy="${i}" data-how="cash">Наличные</button><button data-buy="${i}" data-how="kaspi">Kaspi</button></span>` : `<button data-sel="${i}" ${g.q ? '' : 'disabled'}>${g.q ? 'Продать' : 'Нет'}</button>`}</div>`).join('')}</div>`;
        } else if (s.scr === 'stock') {
          main = `<h4>Склад</h4><div class="sp-c sp-tbl">${s.goods.map(g => `<div><span><b>${g.n}</b><small>закуп ${money(g.c)} · цена ${money(g.p)}</small></span><span class="${g.q <= 3 ? 'warn' : ''}">${g.q} шт.</span></div>`).join('')}</div>`;
        } else {
          const rows = [['Выручка', rev()], ['Закуп проданного', -(s.accCost + s.partsCost)], ['Банк и налог', -Math.round(rev() * 0.04)], ['Зарплата и авансы', -24000]], mx = rev();
          main = `<h4>Деньги</h4><div class="sp-c"><small>Как получилась прибыль</small>${rows.map(r => `<div class="sp-pl"><span>${r[0]}</span><i style="--w:${Math.abs(r[1]) / mx * 100}%"></i><b>${money(r[1])}</b></div>`).join('')}<div class="sp-pl tot"><span>Чистыми</span><i style="--w:${net() / mx * 100}%"></i><b>${money(net())}</b></div></div>`;
        }
        return `<div class="dm sp"><aside><b class="sp-logo">ServicePRO</b>${nav.map(n => `<button data-s="${n[0]}" class="${n[0] === s.scr ? 'on' : ''}">${n[1]}</button>`).join('')}</aside><main>${main}</main></div>`;
      };
      const draw = () => {
        el.innerHTML = `<div class="dm-sw"><button data-tab="site" class="${s.tab === 'site' ? 'on' : ''}">Сайт для клиентов</button><button data-tab="crm" class="${s.tab === 'crm' ? 'on' : ''}">Система учёта</button></div>${s.tab === 'site' ? site() : crm()}`;
      };
      el.onclick = e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.tab) s.tab = b.dataset.tab;
        else if (b.dataset.m) s.model = b.dataset.m;
        else if (b.dataset.a === 'rec') { toastIn(el, 'Демо: заявка ушла бы в WhatsApp сервиса'); return; }
        else if (b.dataset.s) { s.scr = b.dataset.s; s.pay = null; }
        else if (b.dataset.sel) s.pay = +b.dataset.sel;
        else if (b.dataset.buy) {
          const g = s.goods[+b.dataset.buy]; g.q--; s.acc += g.p; s.accCost += g.c; b.dataset.how === 'cash' ? s.cash += g.p : s.kaspi += g.p; s.pay = null;
          draw(); toastIn(el, `Продано: ${g.n} · ${money(g.p)}. Касса и склад обновлены`); return;
        }
        draw();
      };
      draw();
    }
  };

  /* ---------- Gemini Corporation: промышленное снабжение ---------- */
  const GM_CAT = [['Шкаф для ЛВЖ, 45 галлонов', 'Absolute Safety'], ['Шкаф для кислот', 'Absolute Safety'], ['Шкаф для газовых баллонов', 'Absolute Safety'], ['Аварийный душ с фонтанчиком', 'Absolute Safety'], ['РВД DN 12, 350 бар', 'XINCHI'], ['Мембрана RO 8040', 'Frere']];
  const GM_STEPS = [['Заявка и спецификация', 'Перечень, количество, место назначения и срок. Подойдёт таблица, PDF или фото шильдика.'], ['Подбор производителей', 'Бренд, артикул, характеристики и допустимые аналоги.'], ['Коммерческое предложение', 'Одно КП на всю потребность: условия оплаты, сроки и документы.'], ['ВЭД и таможня', 'Работа с зарубежными поставщиками, таможенное оформление, сертификация ЕАЭС.'], ['Консолидация и доставка', 'Объединяем заказы разных поставщиков и выбираем маршрут.'], ['Контроль и передача', 'Проверяем количество, комплектность и документы.']];
  const gem = {
    name: 'Gemini Corporation', url: 'geminicorp.kz', href: 'https://geminicorp.kz',
    init(el) {
      const s = { view: 'demo', lang: 'RU', req: {}, step: 0, open: false };
      const n = () => Object.values(s.req).reduce((a, x) => a + x, 0);
      const T = { RU: 'Комплексное снабжение промышленных предприятий', KZ: 'Өнеркәсіптік кәсіпорындарды кешенді жабдықтау', EN: 'Integrated supply for industrial companies' };
      const draw = () => {
        if (s.view === 'live') {
          el.innerHTML = `<div class="dm-sw"><button data-v="demo">Демо</button><button data-v="live" class="on">Живой сайт</button></div><div class="gm-live"><iframe src="https://geminicorp.kz/?lang=ru" title="geminicorp.kz" loading="lazy" referrerpolicy="no-referrer"></iframe><p>Если окно пустое, <a href="https://geminicorp.kz" target="_blank" rel="noopener">откройте сайт в новой вкладке →</a></p></div>`;
          return;
        }
        el.innerHTML = `<div class="dm-sw"><button data-v="demo" class="on">Демо</button><button data-v="live">Живой сайт</button></div>
          <div class="dm gm"><div class="gm-h"><b class="gm-logo">G<span>GEMINI</span></b><div class="gm-lang">${['RU', 'EN', 'KZ'].map(l => `<button data-l="${l}" class="${l === s.lang ? 'on' : ''}">${l}</button>`).join('')}</div><button data-a="req" class="gm-req">Заявка <i>${n()}</i></button></div>
          <div class="gm-hero"><p class="gm-k">— Атырау · поиск · закупка · ВЭД · доставка</p><h3>${T[s.lang]}</h3></div>
          ${s.open ? `<div class="gm-panel"><b>Ваша заявка</b>${n() ? Object.entries(s.req).map(([k, v]) => `<div><span>${esc(k)}</span><span><button data-m="${esc(k)}">−</button>${v}<button data-p2="${esc(k)}">+</button></span></div>`).join('') + `<button data-a="send" class="gm-btn">Отправить спецификацию</button>` : '<p>Пока пусто. Добавьте позиции из каталога.</p>'}</div>` : ''}
          <div class="gm-g"><div><p class="gm-k">01 · Каталог</p>${GM_CAT.map(c => `<div class="gm-it"><span><b>${c[0]}</b><small>${c[1]}</small></span><button data-add="${esc(c[0])}">${s.req[c[0]] ? 'В заявке · ' + s.req[c[0]] : 'В заявку'}</button></div>`).join('')}</div>
          <div><p class="gm-k">03 · Как мы работаем</p><div class="gm-steps">${GM_STEPS.map((x, i) => `<button data-st="${i}" class="${i === s.step ? 'on' : ''}">${String(i + 1).padStart(2, '0')}</button>`).join('')}</div><div class="gm-step"><b>${GM_STEPS[s.step][0]}</b><p>${GM_STEPS[s.step][1]}</p></div></div></div></div>`;
      };
      el.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.v) s.view = b.dataset.v;
        else if (b.dataset.l) s.lang = b.dataset.l;
        else if (b.dataset.add) { s.req[b.dataset.add] = (s.req[b.dataset.add] || 0) + 1; }
        else if (b.dataset.p2) s.req[b.dataset.p2]++;
        else if (b.dataset.m) { if (--s.req[b.dataset.m] <= 0) delete s.req[b.dataset.m]; }
        else if (b.dataset.st) s.step = +b.dataset.st;
        else if (b.dataset.a === 'req') s.open = !s.open;
        else if (b.dataset.a === 'send') { s.req = {}; s.open = false; draw(); toastIn(el, 'Демо: менеджер получил бы спецификацию'); return; }
        draw();
      };
      draw();
    }
  };

  window.CASE_DEMOS = [deva, sp, gem];
})();
