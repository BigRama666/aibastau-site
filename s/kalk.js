// Калькулятор «Сколько стоит час работы сотрудника»: расчёт, разметка и поведение.
// Ставки 2027 года сверены 01.01.2027 с adilet.zan.kz. Каждый январь менять RATE и HOURS и прогонять node site-src/kalk.test.mjs.
// МЗП и МРП: закон о бюджете на 2027–2029, ст. 8. ОПВ, ОПВР: Социальный кодекс, ст. 249, 251; СО: ст. 244, 245.
// ВОСМС, ООСМС: закон об ОСМС, ст. 27, 28. ИПН: Налоговый кодекс, ст. 363, 403; соцналог: ст. 555–557.
import {TEL} from './data.js?v=ad2fe043';
export const RATE = {god: 2027, mzp: 110000, mrp: 4693, opv: .1, vosms: .02, opvr: .045, so: .05, oosms: .03, sn: .06};
// 247 рабочих дней минус 17 рабочих дней отпуска (24 календарных), по 8 часов
export const HOURS = (247 - 17) * 8;
const R = Math.round, lim = (x, a, b) => Math.min(Math.max(x, a), b);

/* o: оклад; rej: too | ip | upr; old: родился до 1975 года, ОПВР не платят */
export function calc(o, rej = 'too', old = false) {
  const {mzp, mrp} = RATE; if (!(o > 0)) return {o: 0, opv: 0, vosms: 0, ipn: 0, net: 0, opvr: 0, so: 0, oosms: 0, sn: 0, top: 0, all: 0};
  const opv = R(Math.min(o, 50 * mzp) * RATE.opv), vosms = R(Math.min(o, 20 * mzp) * RATE.vosms);
  // ИПН в среднем за месяц: 10%, а с годового дохода свыше 8 500 МРП 15%
  const god = Math.max(0, o - opv - vosms - 30 * mrp) * 12, por = 8500 * mrp, ipn = R((Math.min(god, por) * .1 + Math.max(0, god - por) * .15) / 12);
  const opvr = old ? 0 : R(lim(o, mzp, 50 * mzp) * RATE.opvr), so = R(lim(o - opv, mzp, 7 * mzp) * RATE.so), oosms = R(Math.min(o, 40 * mzp) * RATE.oosms);
  const sn = rej == 'too' ? R(Math.max(o - opv - vosms, 14 * mrp) * RATE.sn) : rej == 'ip' ? mrp : 0, top = opvr + so + oosms + sn;
  return {o, opv, vosms, ipn, net: o - opv - vosms - ipn, opvr, so, oosms, sn, top, all: o + top};
}
/* оклад по сумме на руки */
export function oklad(net) { if (!(net > 0)) return 0; let a = net, b = net * 2; while (b - a > 1) { const m = Math.floor((a + b) / 2); calc(m).net < net ? a = m : b = m; } return b; }

export const START = {sum: 300000, ruki: false, rej: 'too', old: false, mesto: 40000, h: [1, 1, 1, 0, 0, 0, 0, 0]};
const num = n => String(R(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0'), T = n => num(n) + '\u00a0₸', chas = k => k == 1 ? 'час' : k > 1 && k < 5 ? 'часа' : 'часов';
export function itog(S) { const c = calc(S.ruki ? oklad(S.sum) : S.sum, S.rej, S.old), m = c.o ? c.all + S.mesto : 0, k = S.h.reduce((a, b) => a + b, 0); return {...c, mes: m, god: m * 12, chas: m * 12 / HOURS, k, ruch: m * k / 8}; }
const REJ = {too: 'ТОО, общий режим', ip: 'ИП, общий режим', upr: 'Упрощённая декларация'};
const rows = (S, i) => [['Сотрудник получает на руки', '', i.net], ['Пенсионные взносы, ОПВ', '10% оклада', i.opv], ['Медстрахование сотрудника, ВОСМС', '2% оклада', i.vosms], ['Подоходный налог, ИПН', '10% после взносов и вычета 30 МРП', i.ipn],
  ['Пенсионные взносы компании, ОПВР', S.old ? 'не платится' : '4,5% оклада', i.opvr], ['Социальные отчисления, СО', '5% оклада без ОПВ', i.so], ['Медстрахование от компании, ООСМС', '3% оклада', i.oosms], ['Социальный налог', {too: '6% оклада без ОПВ и ВОСМС', ip: '1 МРП за сотрудника', upr: 'не платится'}[S.rej], i.sn], ['Рабочее место', 'сумма, которую вы указали', i.o ? S.mesto : 0]];
const table = (S, i) => rows(S, i).map(([n, p, s]) => `<div><dt>${n}${p ? `<small>${p}</small>` : ''}</dt><dd>${T(s)}</dd></div>`).join('') + `<div class="ks"><dt>Всего в месяц</dt><dd>${T(i.mes)}</dd></div>`;
const href = (S, i) => `https://wa.me/${TEL}?text=${encodeURIComponent(['Здравствуйте! Хочу обсудить автоматизацию.', i.o && `Расчёт с сайта: оклад ${num(i.o)} ₸, расход компании ${num(i.mes)} ₸ в месяц.`, i.o && i.k && `Ручная работа: ${i.k} ${chas(i.k)} в день, это ${num(i.ruch)} ₸ в месяц.`].filter(Boolean).join('\n').replace(/\u00a0/g, ' '))}`;
const per = i => i.k ? `в месяц, ${i.k} ${chas(i.k)} в день` : 'отметьте хотя бы один час';

/* разметка страницы: сразу с посчитанным примером, читается и без скрипта */
export function kalkHTML() {
  const S = START, i = itog(S), b = (on, a, t) => `<button type="button" ${a} aria-pressed="${on}">${t}</button>`, law = (d, t) => `<a href="https://adilet.zan.kz/rus/docs/${d}" target="_blank" rel="noopener">${t}</a>`;
  return `<section class="hed" id="kalk"><div class="in"><h1 tabindex="-1">Сколько стоит час работы сотрудника</h1><p class="lead">Укажите зарплату и отметьте часы, которые уходят на ручную работу: отчёты, переписку, перенос данных. Сейчас заполнен пример.</p>
<div class="kl"><div class="kf"><div><div class="kr"><label for="ksum">Зарплата сотрудника в месяц</label><div class="ch" role="group" aria-label="Какая сумма указана">${b(1, 'data-ruki=""', 'Оклад')}${b(0, 'data-ruki="1"', 'На руки')}</div></div><div class="ki"><input id="ksum" inputmode="numeric" autocomplete="off" value="${num(S.sum)}"><span aria-hidden="true">₸</span></div></div>
<div><p id="krej">Ваша компания</p><div class="ch" role="group" aria-labelledby="krej">${Object.entries(REJ).map(([k, t]) => b(k == S.rej, `data-rej="${k}"`, t)).join('')}</div></div>
<div><label for="kmes">Рабочее место в месяц: аренда, связь, программы</label><div class="ki s"><input id="kmes" inputmode="numeric" autocomplete="off" value="${num(S.mesto)}"><span aria-hidden="true">₸</span></div></div>
<div class="bl"><button type="button" id="kold" aria-pressed="false"><i></i>Сотрудник родился до 1975 года</button></div></div>
<div><div class="k3n"><div><span>Месяц</span><b id="km">${T(i.mes)}</b></div><div><span>Год</span><b id="kg">${T(i.god)}</b></div><div><span>Рабочий час</span><b id="kc">${T(i.chas)}</b></div></div>
<h2 id="kd">Рабочий день: нажмите на часы ручной работы</h2><div class="kh" role="group" aria-labelledby="kd">${S.h.map((v, n) => b(!!v, `data-h="${n}"`, `${n + 1}-й час<em>ручная работа</em>`)).join('')}</div>
<div class="kx"><div aria-live="polite"><span>Ручная работа обходится компании</span><b id="kr">${T(i.ruch)}</b><span id="kp">${per(i)}</span></div><div><a class="go" id="kw" href="${href(S, i)}" target="_blank" rel="noopener">Обсудить автоматизацию</a></div></div>
<p class="pd">Кнопка откроет WhatsApp с готовым расчётом. Отправляя сообщение, вы даёте <a href="/politika/#soglasie">согласие на обработку данных</a>.</p></div></div></div></section>
<section><div class="in g2"><div><h2>Из чего складывается сумма</h2><dl class="kt" id="kt">${table(S, i)}</dl></div><div class="kz"><h2>Как считаем</h2><p>Ставки ${RATE.god} года: минимальная зарплата ${T(RATE.mzp)}, МРП ${T(RATE.mrp)}. Источники: ${law('Z2600000014', 'закон о бюджете')}, ${law('K2500000214', 'Налоговый кодекс')}, ${law('K2300000224', 'Социальный кодекс')}, ${law('Z1500000405', 'закон о медстраховании')}.</p>
<p>Час считаем по рабочему времени за год: ${num(HOURS)} часов при пятидневке, без праздников и 24 дней отпуска.</p>
<p>Расчёт для сотрудника, который работает полный месяц, с вычетом 30 МРП. Он не учитывает пенсионеров, людей с инвалидностью, иностранных работников, вредные условия и единый платёж. Для зарплаты ниже минимальной взносы считаются с минимальной, верхние пределы взносов учтены.</p><p>Это оценка расхода, а не консультация бухгалтера.</p></div></div></section>`;
}

/* поведение */
export function kalk() {
  const $ = i => document.getElementById(i), S = {...START, h: [...START.h]}, box = $('kalk'), set = (q, f) => box.querySelectorAll(q).forEach(b => b.setAttribute('aria-pressed', f(b)));
  const draw = () => { const i = itog(S); for (const [id, n] of [['km', i.mes], ['kg', i.god], ['kc', i.chas], ['kr', i.ruch]]) $(id).textContent = T(n); $('kp').textContent = i.o ? per(i) : 'укажите зарплату'; $('kt').innerHTML = table(S, i); $('kw').href = href(S, i);
    set('[data-ruki]', b => !!b.dataset.ruki == S.ruki); set('[data-rej]', b => b.dataset.rej == S.rej); set('[data-h]', b => !!S.h[b.dataset.h]); set('#kold', () => S.old); };
  // число с пробелами: курсор остаётся у той же цифры
  const field = (id, key) => { const e = $(id); e.oninput = () => { const left = e.value.slice(0, e.selectionStart).replace(/\D/g, '').length, d = e.value.replace(/\D/g, '').slice(0, 8); S[key] = +d; e.value = d ? num(+d) : ''; let p = 0, k = Math.min(left, e.value.replace(/\D/g, '').length); while (k && p < e.value.length) if (/\d/.test(e.value[p++])) k--; e.setSelectionRange(p, p); draw(); }; };
  field('ksum', 'sum'); field('kmes', 'mesto');
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if ('ruki' in d) S.ruki = !!d.ruki; else if (d.rej) S.rej = d.rej; else if (d.h) S.h[d.h] = S.h[d.h] ? 0 : 1; else if (b.id == 'kold') S.old = !S.old; draw(); });
  // браузер мог вернуть прежние числа в поля
  for (const [id, k] of [['ksum', 'sum'], ['kmes', 'mesto']]) S[k] = +$(id).value.replace(/\D/g, ''); draw();
}
