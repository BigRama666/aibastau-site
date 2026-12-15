#!/bin/sh
# Боевая сборка CRM в один файл: sh crm/build-prod.sh [выходной файл, по умолчанию app/index.html]
# Адрес Supabase, публичный ключ и WhatsApp поддержки берутся из crm/prod.env.
# Автопроверка в GitHub собирает заново и сверяет с app/index.html: на сайте всегда то, что лежит в исходниках.
set -eu
cd "$(dirname "$0")"
. ./prod.env
URL="$SUPABASE_URL"; KEY="$SUPABASE_ANON_KEY"; WA="${SUPPORT_WA:-}"
OUT="${1:-../app/index.html}"; mkdir -p "$(dirname "$OUT")"
{
cat <<'H'
<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>AiBastau CRM</title>
<meta name="description" content="AiBastau CRM: онлайн-запись, клиенты, касса и приложение для клиентов вашего бизнеса.">
<meta name="theme-color" content="#0F1226">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="AiBastau">
<link rel="icon" type="image/png" href="icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Geist:wght@400..700&family=Geist+Mono:wght@500;600&display=swap" rel="stylesheet">
<style>
H
cat src/style.css
echo '</style></head><body><div id="app"></div><div id="modal"></div>'
printf '<script>window.AIB_CFG={url:"%s",key:"%s",supportWa:"%s"};</script>\n' "$URL" "$KEY" "$WA"
echo '<script>'; cat vendor/supabase-js-2.120.0.js; echo; echo '</script>'
echo '<script>'
cat vendor/qrcode.js
cat <<'Q'
window.QRCode=function(el,o){ try{ qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8']; var q=qrcode(0,'M'); q.addData(String(o.text)); q.make(); var n=q.getModuleCount(), w=o.width||128; var cs=Math.max(1,Math.floor(w/(n+8))); el.innerHTML=q.createSvgTag(cs,cs*4); var s=el.querySelector('svg'); if(s){ s.setAttribute('width',w); s.setAttribute('height',o.height||w); s.setAttribute('role','img'); s.setAttribute('aria-label','QR-код'); } }catch(e){ el.textContent='QR'; } };
Q
echo '</script>'
echo '<script>'
grep -v "module.exports" src/core.js
PYTHONIOENCODING=utf-8 python3 - <<'PY'
s=open('src/app.js',encoding='utf-8').read(); p=open('src/prod.js',encoding='utf-8').read()
assert s.count('/*PROD*/')==1
s=s.replace('/*PROD*/', p)
s=s.replace('ИИ недоступен в этом просмотре. Откройте страницу на claude.ai, войдя в аккаунт.','ИИ-помощник подключается отдельно. Напишите в AiBastau, и мы его включим.')
print(s)
PY
echo '</script></body></html>'
} > "$OUT"
echo "built $OUT $(wc -c < "$OUT") bytes"
