// Общие мелочи живых макетов: деньги, даты, экранирование
export const $ = i => document.getElementById(i);
export const money = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('ru-RU') + ' ₸';
export const esc = v => String(v).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
export const days = n => { const out = [], t = new Date(); while (out.length < n) { t.setDate(t.getDate() + 1); out.push(new Date(t)); } return out; };
export const fmt = (d, o) => d.toLocaleDateString('ru-RU', o);
export const long = d => fmt(d, {weekday: 'long', day: 'numeric', month: 'long'});
export const short = d => fmt(d, {weekday: 'short', day: 'numeric', month: 'short'});
