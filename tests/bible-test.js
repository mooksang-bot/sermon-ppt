// 성경 찾기 시험: node tests/bible-test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'docs');
const ctx = { window: {}, fetch: async u => { const p = path.join(dir, u); return { ok: fs.existsSync(p), json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) }; } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(dir, 'bible.js'), 'utf8'), ctx);
const L = ctx.window.Bible.lookup;
let fail = 0;
const check = async (q, want) => { const r = await L(q); const ok = want === null ? !r.ok : (r.ok && r.text.includes(want)); if (!ok) fail++; console.log(ok ? 'ok  ' : 'FAIL', q, '→', r.ok ? r.label + ' | ' + r.text.slice(0, 40).replace(/\n/g, ' / ') : r.error); };
(async () => {
  await check('시 103:2', '내 영혼아 여호와를 송축하며');
  await check('시편 103편 2절', '그 모든 은택을');
  await check('엡 6:2-3', '3 이는 네가 잘 되고');
  await check('에베소서 6:2~3', '2 네 아버지와');
  await check('신 8:17', '내 능과 내 손의 힘으로');
  await check('신명기 8장 17절', '재물을 얻었다');
  await check('요 3:16', '하나님이 세상을');
  await check('요일 4:8', '사랑');
  await check('계 22:21', '은혜');
  await check('고전 13:4-7', '7 ');
  await check('롬 8:28,31', '31 ');
  await check('창 1:1', '태초에');
  await check('시 23', '6 ');
  await check('없는책 1:1', null);
  await check('시 151:1', null);
  console.log(fail ? fail + ' FAILED' : 'all passed');
})();
