/**
 * @OnlyCurrentDoc
 * 설교 PPT 앱 · 구글 시트판 (저장 담당)
 * 화면은 GitHub Pages(docs/)에 있고, 이 스크립트는 doPost로 요청을 받습니다.
 * 사용자는 마스터 한 명. 비밀번호는 솔트+해시로 settings 시트에 저장합니다.
 */
'use strict';

const SESSION_SECONDS = 6 * 3600;
const HASH_ROUNDS = 800;
const MAX_DATA = 45000; // 시트 한 칸에 넣을 수 있는 글자 수(50,000) 안쪽
const TABLES = {
  sermons: ['id', 'title', 'day', 'updated', 'data'],
  settings: ['key', 'value']
};
const NUMERIC = ['updated'];

class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/* ---------- 웹 진입 ---------- */
function doGet() {
  return ContentService.createTextOutput('설교 PPT 앱 서버가 동작 중입니다.');
}

function doPost(e) {
  let request = {};
  try { request = JSON.parse(e && e.postData ? e.postData.contents : '{}') || {}; } catch (err) { request = {}; }
  const result = api(request.path, request.body, request.token);
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- 시트 저장소 ---------- */
function sheet(name) {
  const book = SpreadsheetApp.getActive();
  let tab = book.getSheetByName(name);
  if (!tab) {
    tab = book.insertSheet(name);
    tab.getRange(1, 1, tab.getMaxRows(), TABLES[name].length).setNumberFormat('@');
    tab.getRange(1, 1, 1, TABLES[name].length).setValues([TABLES[name]]).setFontWeight('bold');
    tab.setFrozenRows(1);
  }
  return tab;
}

function readRows(name) {
  const tab = sheet(name);
  const count = tab.getLastRow() - 1;
  if (count < 1) return [];
  const columns = TABLES[name];
  return tab.getRange(2, 1, count, columns.length).getValues().map((values, index) => {
    const row = { _row: index + 2 };
    columns.forEach((key, i) => { row[key] = NUMERIC.includes(key) ? Number(values[i]) || 0 : String(values[i]); });
    return row;
  });
}

function cells(name, item) {
  return [TABLES[name].map(key => item[key] === undefined || item[key] === null ? '' : String(item[key]))];
}

function insert(name, item) {
  const tab = sheet(name);
  tab.getRange(tab.getLastRow() + 1, 1, 1, TABLES[name].length).setNumberFormat('@').setValues(cells(name, item));
}

function update(name, row) {
  sheet(name).getRange(row._row, 1, 1, TABLES[name].length).setValues(cells(name, row));
}

function removeRows(name, predicate) {
  const tab = sheet(name);
  readRows(name).filter(predicate).reverse().forEach(row => tab.deleteRow(row._row));
}

function nextId(name) {
  return String(readRows(name).reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1);
}

function setting(key) {
  const row = readRows('settings').find(item => item.key === key);
  return row ? row.value : '';
}

function saveSetting(key, value) {
  const row = readRows('settings').find(item => item.key === key);
  if (row) { row.value = value; update('settings', row); } else insert('settings', { key, value });
}

function removeSetting(key) {
  removeRows('settings', row => row.key === key);
}


/* 스케치 6장으로 만든 예시 설교 (처음 준비할 때 한 번 넣습니다) */
const SAMPLE = {"theme": "night", "slides": [{"type": "cover", "fields": {"church": "세계로 중앙교회", "dept": "아론 & 훌 청년부", "date": "2026년 12월 13일"}, "anim": {}}, {"type": "titleVerse", "fields": {"title": "당연한 것은 하나도 없다", "ref": "시편 103:2", "verse": "내 영혼아 여호와를 송축하며 그 모든 은택을 잊지 말찌어다", "question": "오늘 내가 당연하게 누리고 있는 것은 무엇인가요?"}, "anim": {}}, {"type": "heart", "fields": {"left1": "당연하다고 생각", "left2": "누군가의 수고", "left3": "보이지 않는 손길", "b1": "1. 부모님의 보이지 않는 수고", "b1Points": "어린아이", "b1Ref": "에베소서 6:2-3", "b1Verse": "2 네 아버지와 어머니를 공경하라 이것이 약속 있는 첫계명이니\n3 이는 네가 잘 되고 땅에서 장수하리라", "b1Note": "공경은 부모님의 수고를 \"당연하지 않았다\"고 인정하는 데서 시작", "b2": "2. 보이지 않는 또 한 분의 아버지"}, "anim": {}}, {"type": "fork", "fields": {"topic": "광야 생활", "a1": "1. 처음에는 기적", "a1Sub": "만나와 메추라기", "a2": "2. 당연한 일", "a2Sub": "매일 내리니까"}, "anim": {}}, {"type": "warning", "fields": {"topic": "하나님의 경고", "ref": "신명기 8:17", "verse": "또 두렵건대 네가 마음에 이르기를 내 능과 내 손의 힘으로 내가 이 재물을 얻었다 할까 하노라", "side": "청년들의 착각", "quote": "내가 열심히 해서", "closing": "노력할 수 있는 건강과 기회의 시간을 주신 하나님"}, "anim": {}}, {"type": "apply", "fields": {"topic": "당연하게 여기던 것 하나", "head": "감사로 바꾸기", "q1": "내가 지금까지 당연하게 여겨 온 것 한 가지는 무엇인가?", "q2": "부모님이 지금까지 나를 돌봐주신 수고에 감사 표현을 해본 적이 있는가?", "q3": "\"내 힘으로 했다\"고 생각했지만 돌아보면 하나님의 은혜였던 일이 있나?", "closing": "당연한 것이 아니라 은혜였습니다."}, "anim": {}}]};

/* ---------- 처음 한 번: 편집기에서 initialize 실행 ---------- */
// 준비 여부는 시트로 판단한다(스크립트 속성이 실수로 지워져도 멈추지 않게).
function isReady() {
  const tab = SpreadsheetApp.getActive().getSheetByName('settings');
  return !!tab && readRows('settings').some(row => row.key === 'master');
}

function initialize() {
  if (isReady()) {
    console.log('이미 준비되었습니다. 임시 비밀번호가 필요하면 resetMasterPassword 를 실행하세요.');
    return;
  }
  Object.keys(TABLES).forEach(sheet);
  const book = SpreadsheetApp.getActive();
  const first = book.getSheetByName('시트1') || book.getSheetByName('Sheet1');
  if (first && first.getLastRow() === 0 && book.getSheets().length > 1) book.deleteSheet(first);
  if (!readRows('sermons').length) insert('sermons', { id: '1', title: '당연한 것은 하나도 없다', day: '2026-12-13', updated: Date.now(), data: JSON.stringify(SAMPLE) });
  resetMasterPassword();
}

function resetMasterPassword() {
  const temp = String(Math.floor(100000 + Math.random() * 900000));
  saveSetting('master', passwordHash(temp));
  saveSetting('temp', '1');
  console.log('마스터 임시 비밀번호: ' + temp + '  (처음 입장할 때 새 비밀번호로 바꾸게 됩니다)');
  return temp;
}

/* ---------- 보안 도구 ---------- */
function bytesToHex(bytes) {
  return bytes.map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}

function passwordHash(password, salt) {
  salt = salt || bytesToHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid())).slice(0, 32);
  let value = Utilities.newBlob(password).getBytes();
  const key = Utilities.newBlob(salt).getBytes();
  for (let i = 0; i < HASH_ROUNDS; i += 1) value = Utilities.computeHmacSha256Signature(value, key);
  return salt + ':' + bytesToHex(value);
}

function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function checkPassword(password) {
  const stored = setting('master');
  const salt = stored ? stored.split(':')[0] : '0'.repeat(32);
  return !!stored && sameText(passwordHash(password, salt), stored);
}

function digest(token) {
  return bytesToHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token));
}

function newSession() {
  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put('s:' + digest(token), 'master', SESSION_SECONDS);
  return token;
}

function requireSession(token) {
  const who = token ? CacheService.getScriptCache().get('s:' + digest(String(token))) : null;
  if (who !== 'master') throw new Problem(401, '다시 입장해 주세요.');
}

/* ---------- 입력 검사 ---------- */
function text(data, key, limit, required) {
  const value = data[key] === undefined ? '' : data[key];
  if (typeof value !== 'string' || value.length > limit) throw new Problem(400, '입력 형식과 글자 수를 확인해 주세요.');
  const result = value.trim();
  if (required && !result) throw new Problem(400, '필수 항목을 입력해 주세요.');
  return result;
}

function newPassword(value) {
  if (typeof value !== 'string' || value.length < 6 || value.length > 128) throw new Problem(400, '새 비밀번호를 6자 이상으로 입력해 주세요.');
  return value;
}

/* ---------- 단일 진입점 ---------- */
function api(path, body, token) {
  try {
    if (!isReady()) throw new Problem(503, '앱 준비 중입니다. 편집기에서 initialize를 실행해야 합니다.');
    body = body && typeof body === 'object' ? body : {};
    return { status: 200, data: route(String(path || ''), body, token) };
  } catch (error) {
    if (error instanceof Problem) return { status: error.status, error: error.message };
    console.error(error && error.stack || error);
    return { status: 500, error: '요청을 처리하지 못했습니다. 다시 시도해 주세요.' };
  }
}

function withLock(work) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Problem(503, '저장 중입니다. 잠시 뒤 다시 시도해 주세요.');
  try { return work(); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}

function route(path, body, token) {
  if (path === 'login') return login(body);
  if (path === 'logout') {
    if (token) CacheService.getScriptCache().remove('s:' + digest(String(token)));
    return {};
  }
  requireSession(token);
  if (path === 'list') return list();
  if (path === 'get') return getSermon(body);
  return withLock(() => mutate(path, body));
}

function login(body) {
  const password = body.password;
  if (typeof password !== 'string' || !password || password.length > 128) throw new Problem(400, '비밀번호를 입력해 주세요.');
  const cache = CacheService.getScriptCache();
  const failures = Number(cache.get('f:master')) || 0;
  if (failures >= 8) throw new Problem(429, '입장 시도가 많습니다. 5분 뒤 다시 시도해 주세요.');
  if (!checkPassword(password)) {
    cache.put('f:master', String(failures + 1), 300);
    throw new Problem(403, '비밀번호가 맞지 않습니다.');
  }
  cache.remove('f:master');
  return { token: newSession(), mustChange: setting('temp') === '1' };
}

/* ---------- 조회 ---------- */
function summary(row) {
  let slides = 0;
  try { slides = (JSON.parse(row.data || '{}').slides || []).length; } catch (e) { slides = 0; }
  return { id: Number(row.id), title: row.title, day: row.day, updated: row.updated, slides };
}

function list() {
  const sermons = readRows('sermons')
    .sort((a, b) => b.day.localeCompare(a.day) || b.updated - a.updated)
    .map(summary);
  return { sermons, mustChange: setting('temp') === '1' };
}

function findSermon(id) {
  const row = readRows('sermons').find(r => r.id === String(id));
  if (!row) throw new Problem(404, '설교를 찾을 수 없습니다.');
  return row;
}

function getSermon(body) {
  const row = findSermon(body.id);
  let data = {};
  try { data = JSON.parse(row.data || '{}'); } catch (e) { data = {}; }
  return { id: Number(row.id), title: row.title, day: row.day, updated: row.updated, data };
}

/* ---------- 저장 ---------- */
function cleanData(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.slides)) throw new Problem(400, '설교 내용 형식이 올바르지 않습니다.');
  if (raw.slides.length > 40) throw new Problem(400, '한 설교는 40장까지 만들 수 있어요.');
  const json = JSON.stringify({ slides: raw.slides, theme: raw.theme || '' });
  if (json.length > MAX_DATA) throw new Problem(400, '내용이 너무 길어요. 장을 나누거나 줄여 주세요.');
  return json;
}

function mutate(path, body) {
  if (path === 'save') {
    const title = text(body, 'title', 120, false) || '제목 없는 설교';
    const day = text(body, 'day', 10, false);
    if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Problem(400, '날짜 형식이 올바르지 않습니다.');
    const data = cleanData(body.data);
    if (body.id) {
      const row = findSermon(body.id);
      Object.assign(row, { title, day, data, updated: Date.now() });
      update('sermons', row);
      return { id: Number(row.id), updated: row.updated };
    }
    const id = nextId('sermons');
    const updated = Date.now();
    insert('sermons', { id, title, day, updated, data });
    return { id: Number(id), updated };
  }
  if (path === 'copy') {
    const src = findSermon(body.id);
    const id = nextId('sermons');
    const updated = Date.now();
    insert('sermons', { id, title: (src.title + ' (복사)').slice(0, 120), day: src.day, updated, data: src.data });
    return { id: Number(id) };
  }
  if (path === 'delete') {
    findSermon(body.id);
    removeRows('sermons', r => r.id === String(body.id));
    return {};
  }
  if (path === 'password') {
    if (typeof body.current !== 'string' || !checkPassword(body.current)) throw new Problem(403, '지금 비밀번호가 맞지 않습니다.');
    const next = newPassword(body.password);
    saveSetting('master', passwordHash(next));
    removeSetting('temp');
    return {};
  }
  throw new Problem(404, '요청한 기능을 찾을 수 없습니다.');
}
