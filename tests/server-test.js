// 구글 서비스를 흉내 내서 Code.js 를 검사합니다.  실행: node tests/server-test.js
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');
const dir = path.join(__dirname, '..', '구글시트판');
class Range { constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
  setNumberFormat() { return this; } setFontWeight() { return this; }
  setValues(v) { if (v.length !== this.nr) throw new Error('row count'); v.forEach((row, i) => { const rr = this.r + i - 1; while (this.sh.data.length <= rr) this.sh.data.push([]); row.forEach((x, j) => { if (typeof x === 'string' && x.length > 50000) throw new Error('cell too long'); this.sh.data[rr][this.c + j - 1] = x; }); }); return this; }
  getValues() { return Array.from({ length: this.nr }, (_, i) => Array.from({ length: this.nc }, (_, j) => { const v = (this.sh.data[this.r + i - 1] || [])[this.c + j - 1]; return v === undefined ? '' : v; })); }
}
class Sheet { constructor(n) { this.name = n; this.data = []; } getRange(r, c, nr = 1, nc = 1) { return new Range(this, r, c, nr, nc); } getMaxRows() { return 1000; }
  getLastRow() { return this.data.length; } setFrozenRows() {} deleteRow(r) { this.data.splice(r - 1, 1); } }
const book = { sheets: [new Sheet('시트1')], getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }, insertSheet(n) { const s = new Sheet(n); this.sheets.push(s); return s; }, getSheets() { return this.sheets; }, deleteSheet(s) { this.sheets = this.sheets.filter(x => x !== s); } };
const cache = new Map();
const toSigned = b => Array.from(b, x => x > 127 ? x - 256 : x);
const toBuf = v => Buffer.from(typeof v === 'string' ? v : v.map(x => x & 255));
const logs = [];
const ctx = {
  console: { log: m => logs.push(String(m)), error: console.error, warn: console.warn },
  Date, Math, JSON,
  SpreadsheetApp: { getActive: () => book, flush() {} },
  Utilities: { getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 'sha256' },
    computeDigest: (a, v) => toSigned(crypto.createHash('sha256').update(toBuf(v)).digest()),
    computeHmacSha256Signature: (v, k) => toSigned(crypto.createHmac('sha256', toBuf(k)).update(toBuf(v)).digest()),
    newBlob: s => ({ getBytes: () => toSigned(Buffer.from(s)) }) },
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k) }) },
  LockService: { getScriptLock: () => ({ tryLock() { return true; }, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ text: t, setMimeType() { return this; } }) }
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(dir, 'Code.js'), 'utf8'), ctx, { filename: 'Code.js' });
const run = name => vm.runInContext(name, ctx);
const api = (...a) => JSON.parse(JSON.stringify(run('api')(...a)));
const ok = (cond, msg) => { if (!cond) { console.error('FAIL', msg); process.exitCode = 1; } else console.log('ok', msg); };

ok(api('list').status === 503, 'not ready before initialize');
run('initialize')();
const temp = (logs.find(l => l.includes('임시 비밀번호')) || '').match(/(\d{6})/)[1];
ok(!!temp && !book.getSheetByName('시트1'), 'temp pw printed, 시트1 removed');
ok(api('list', {}, 'nope').status === 401, 'list needs session');
ok(api('login', { password: 'wrong1' }).status === 403, 'wrong pw');
let r = api('login', { password: temp });
ok(r.status === 200 && r.data.mustChange === true, 'login with temp → mustChange');
const t = r.data.token;
r = api('list', {}, t);
ok(r.data.mustChange && r.data.sermons.length === 1 && r.data.sermons[0].slides === 6 && r.data.sermons[0].day === '2026-12-13', 'sample sermon seeded (6 slides)');
const g = api('get', { id: 1 }, t).data;
ok(g.data.slides[1].fields.verse.includes('내 영혼아') && g.data.slides[2].fields.b1Verse.startsWith('2 네 아버지와'), 'sample verses');
ok(api('password', { current: temp, password: '12345' }, t).status === 400, 'short pw rejected');
ok(api('password', { current: 'bad', password: '123456' }, t).status === 403, 'wrong current rejected');
ok(api('password', { current: temp, password: 'sermon1' }, t).status === 200 && api('list', {}, t).data.mustChange === false, 'pw changed, mustChange cleared');
ok(api('login', { password: temp }).status === 403 && api('login', { password: 'sermon1' }).status === 200, 'old pw dead, new works');
r = api('save', { title: '새 설교', day: '2026-12-20', data: { slides: [{ type: 'cover', fields: { church: 'x' }, anim: {} }], theme: 'paper' } }, t);
ok(r.status === 200 && r.data.id === 2, 'create');
ok(api('save', { id: 2, title: '고친 설교', day: '2026-12-20', data: { slides: [{ type: 'cover', fields: {}, anim: {} }, { type: 'fork', fields: {}, anim: {} }] } }, t).status === 200, 'update');
r = api('list', {}, t).data.sermons;
ok(r[0].id === 2 && r[0].title === '고친 설교' && r[0].slides === 2, 'list sorted by day desc');
ok(api('save', { day: '12/20', data: { slides: [] } }, t).status === 400, 'bad day');
ok(api('save', { data: { slides: Array(41).fill({ type: 'cover' }) } }, t).status === 400, 'too many slides');
ok(api('save', { data: { slides: [{ type: 'cover', fields: { a: 'x'.repeat(46000) } }] } }, t).status === 400, 'too long');
ok(api('save', { data: 'x' }, t).status === 400, 'bad data');
r = api('copy', { id: 1 }, t);
ok(r.status === 200 && api('get', { id: r.data.id }, t).data.title.endsWith('(복사)'), 'copy');
ok(api('delete', { id: 2 }, t).status === 200 && api('get', { id: 2 }, t).status === 404, 'delete');
for (let i = 0; i < 8; i++) api('login', { password: 'wrongxx' });
ok(api('login', { password: 'sermon1' }).status === 429, 'lockout after 8 failures');
api('logout', {}, t);
ok(api('list', {}, t).status === 401, 'logout kills session');
run('initialize')();
ok(api('get', { id: 1 }, api('login', { password: 'sermon1' }).data?.token || '').status !== 500, 're-initialize is harmless');
