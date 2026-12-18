// Загружает модули web/src/*.js (без интерфейса) в общий контекст Node для тестов.
const fs = require('fs'), path = require('path'), vm = require('vm');
// Частотные списки других языков — как их встраивает web/build.py: {код: "слово\nслово…"}
const freqLists = () => {
  const dir = path.join(__dirname, '..', 'web', 'data', 'freq');
  return Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith('.txt')).sort().map(f => [f.slice(0, -4), fs.readFileSync(path.join(dir, f), 'utf8').trim()]));
};
module.exports = function load(upto = '19') {
  const dir = path.join(__dirname, '..', 'web', 'src');
  // 24-report.js — скрипт отдельного HTML-отчёта (сборка его тоже не включает в приложение)
  const files = fs.readdirSync(dir).filter(f => /^\d\d-.*\.js$/.test(f) && f.slice(0, 2) <= upto && f !== '24-report.js').sort();
  let code = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n');
  const names = [...code.matchAll(/^(?:const|function|async function|class|let)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
  code += `\n;({${[...new Set(names)].join(',')}})`;
  const ctx = vm.createContext({ console, setTimeout, Date, Intl, Math, TextDecoder, TextEncoder, DecompressionStream, CompressionStream, Blob, Response, Uint8Array, DataView, __RU_FREQ__: fs.readFileSync(path.join(__dirname, '..', 'web', 'data', 'ru_freq.txt'), 'utf8'), __FREQ__: freqLists() });
  return vm.runInContext(code, ctx, { filename: 'between-us-core.js' });
};
