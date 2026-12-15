// Проверка собранного файла: каждый встроенный <script> должен компилироваться без синтаксических ошибок.
// Запуск: node crm/tools/check-build.mjs app/index.html
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const file = process.argv[2] || 'app/index.html';
const html = readFileSync(file, 'utf8');
const re = /<script>([\s\S]*?)<\/script>/g;
let m, n = 0, bad = 0;
while ((m = re.exec(html))) {
  n++;
  try { new vm.Script(m[1], { filename: `${file}#script${n}` }); }
  catch (e) { bad++; console.error(`✗ script ${n}: ${e.message}`); }
}
if (!n) { console.error('✗ в файле нет встроенных скриптов'); process.exit(1); }
console.log(`${bad ? '✗' : '✓'} ${file}: скриптов ${n}, с ошибками ${bad}`);
process.exit(bad ? 1 : 0);
