#!/bin/sh
# Демо-сборка без сервера (данные в памяти браузера): sh crm/build-demo.sh -> crm/dist/demo.html
set -eu
cd "$(dirname "$0")"
OUT="${1:-dist/demo.html}"; mkdir -p "$(dirname "$OUT")"
{
cat <<'H'
<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AiBastau CRM</title>
<meta name="claude:search" content="Рабочий прототип CRM-конструктора: кабинет платформы, где подключают бизнесы разных ниш и включают им модули, панель бизнеса с журналом записи, клиентами, кассой, складом и аналитикой, и приложение клиента для онлайн-записи. Похоже на YCLIENTS, Altegio и amoCRM.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Geist:wght@400..700&family=Geist+Mono:wght@500;600&display=swap" rel="stylesheet">
<style>
H
cat src/style.css
echo '</style></head><body><div id="app"></div><div id="modal"></div>'
echo '<script>'
cat vendor/qrcode.js
cat <<'Q'
window.QRCode=function(el,o){ try{ qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8']; var q=qrcode(0,'M'); q.addData(String(o.text)); q.make(); var n=q.getModuleCount(), w=o.width||128; var cs=Math.max(1,Math.floor(w/(n+8))); el.innerHTML=q.createSvgTag(cs,cs*4); var s=el.querySelector('svg'); if(s){ s.setAttribute('width',w); s.setAttribute('height',o.height||w); s.setAttribute('role','img'); s.setAttribute('aria-label','QR-код'); } }catch(e){ el.textContent='QR'; } };
Q
echo '</script>'
echo '<script>'
grep -v "module.exports" src/core.js
cat src/app.js
echo '</script></body></html>'
} > "$OUT"
echo "built $OUT $(wc -c < "$OUT") bytes"
