// python/intl_rules.json и tests/python_parity.json должны совпадать с тем, что сейчас в web/src:
// иначе Python-версия отстанет от браузерной. Обновить: node python/export_rules.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { files } = require('../python/export_rules.js');

test('словари Python-версии совпадают с web/src', () => {
  for (const [f, s] of files) assert.ok(fs.existsSync(f) && fs.readFileSync(f, 'utf8') === s, `${f} устарел — запустите node python/export_rules.js`);
});
