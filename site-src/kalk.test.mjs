// Проверка расчёта: node site-src/kalk.test.mjs. Первые четыре строки: примеры бухгалтеров (pbo.kz, profinance.kz), остальное посчитано по статьям закона.
import assert from 'node:assert/strict';
import {calc, oklad, itog, START, RATE} from './kalk.js';
for (const [o, all, net] of [[110000, 129558, 96800], [300000, 351840, 251679], [500000, 586400, 410079], [1000000, 1166300]]) { assert.equal(calc(o).all, all); if (net) assert.equal(calc(o).net, net); }
assert.equal(calc(300000, 'upr').all, 336000);                       // без соцналога
assert.equal(calc(300000, 'ip').all, 336000 + RATE.mrp);             // 1 МРП за сотрудника
assert.equal(calc(300000, 'too', true).all, 351840 - 13500);         // без ОПВР
assert.equal(calc(50000).so, 5500); assert.equal(calc(50000).opvr, 4950); assert.equal(calc(50000).sn, 3942); // нижние границы
const big = calc(9000000); assert.deepEqual([big.opv, big.vosms, big.opvr, big.so, big.oosms], [550000, 44000, 247500, 38500, 132000]); // верхние границы
assert.equal(big.ipn, Math.round((39890500 * .1 + ((9000000 - 594000 - 140790) * 12 - 39890500) * .15) / 12));
for (const n of [90000, 251679, 410079, 1500000, 6000000]) assert.ok(Math.abs(calc(oklad(n)).net - n) <= 1);
const i = itog(START); assert.equal(i.mes, 391840); assert.equal(i.god, 4702080); assert.equal(i.ruch, 146940); assert.equal(Math.round(i.chas), 2555);
assert.equal(i.net + i.opv + i.vosms + i.ipn + i.opvr + i.so + i.oosms + i.sn + START.mesto, i.mes);
assert.equal(itog({...START, sum: 0}).mes, 0); assert.equal(calc(0).all, 0);
console.log('расчёт сходится');
