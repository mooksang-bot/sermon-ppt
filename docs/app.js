'use strict';
(() => {
  const API = window.APP_CONFIG.api;
  const S = window.SermonSlides;
  const app = document.getElementById('app');
  const MAX_SLIDES = 40;

  const store = {
    get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* 저장 못 해도 동작 */ } },
    del(key) { try { localStorage.removeItem(key); } catch (e) { /* 무시 */ } }
  };

  let token = store.get('stoken') || '';
  let ed = null;        // 편집 중인 설교 상태
  let saveTimer = null;

  /* ---------- 도구 ---------- */
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  function nextSunday() { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); return ymd(d); }
  function dayKo(day, withWeek) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day || '');
    if (!m) return '날짜 없음';
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const w = d.getDay() === 0 ? '주일' : WEEK[d.getDay()] + '요일';
    return `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일` + (withWeek ? ` (${w})` : '');
  }

  function toast(text) {
    const box = document.getElementById('toast');
    box.textContent = text;
    box.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => box.classList.remove('show'), 2600);
  }

  async function call(path, body) {
    let response;
    try {
      response = await fetch(API, { method: 'POST', body: JSON.stringify({ path, body: body || {}, token }) });
    } catch (e) {
      throw new Error('인터넷 연결을 확인해 주세요.');
    }
    let data;
    try { data = await response.json(); } catch (e) { throw new Error('서버 응답을 읽지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
    if (data.status === 401 && path !== 'login') { signOut(true); throw new Error(data.error); }
    if (data.status !== 200) throw new Error(data.error || '요청을 처리하지 못했어요.');
    return data.data;
  }

  function signOut(silent) {
    if (!silent) call('logout').catch(() => {});
    token = '';
    store.del('stoken');
    ed = null;
    showEntrance();
  }

  /* ---------- 입장 ---------- */
  function showEntrance() {
    app.innerHTML = `
      <div class="gate">
        <h1>설교 PPT</h1>
        <p class="muted">세계로 중앙교회 · 아론 &amp; 훌 청년부</p>
        <form id="login" class="card">
          <label for="pw">마스터 비밀번호</label>
          <input id="pw" type="password" autocomplete="current-password" required>
          <button class="btn primary">입장</button>
          <p id="msg" class="err" role="alert"></p>
        </form>
      </div>`;
    const form = document.getElementById('login');
    const msg = document.getElementById('msg');
    form.onsubmit = async ev => {
      ev.preventDefault();
      const pw = document.getElementById('pw').value;
      const btn = form.querySelector('button');
      btn.disabled = true; msg.textContent = '확인하는 중…';
      try {
        const r = await call('login', { password: pw });
        token = r.token; store.set('stoken', token);
        if (r.mustChange) showChangePassword(pw); else showList();
      } catch (e) { msg.textContent = e.message; btn.disabled = false; }
    };
  }

  // current를 알면(방금 입장) 새 비밀번호 두 칸만, 모르면 지금 비밀번호 칸도 보여 줍니다.
  function showChangePassword(current, optional) {
    app.innerHTML = `
      <div class="gate">
        <h1>${optional ? '비밀번호 바꾸기' : '새 비밀번호 정하기'}</h1>
        <p class="muted">${optional ? '' : '처음 입장하셨어요. 앞으로 쓸 비밀번호를 정해 주세요.'}</p>
        <form id="pwf" class="card">
          ${current ? '' : '<label for="cur">지금 비밀번호</label><input id="cur" type="password" autocomplete="current-password" required>'}
          <label for="np">새 비밀번호 (6자 이상)</label>
          <input id="np" type="password" autocomplete="new-password" minlength="6" required>
          <label for="np2">새 비밀번호 확인</label>
          <input id="np2" type="password" autocomplete="new-password" minlength="6" required>
          <button class="btn primary">저장</button>
          ${optional ? '<button type="button" class="btn" id="cancel">취소</button>' : ''}
          <p id="msg" class="err" role="alert"></p>
        </form>
      </div>`;
    const form = document.getElementById('pwf');
    const msg = document.getElementById('msg');
    if (optional) document.getElementById('cancel').onclick = showList;
    form.onsubmit = async ev => {
      ev.preventDefault();
      const np = document.getElementById('np').value, np2 = document.getElementById('np2').value;
      if (np.length < 6) { msg.textContent = '6자 이상으로 정해 주세요.'; return; }
      if (np !== np2) { msg.textContent = '두 칸의 비밀번호가 서로 달라요.'; return; }
      const cur = current || document.getElementById('cur').value;
      const btn = form.querySelector('button.primary');
      btn.disabled = true; msg.textContent = '저장하는 중…';
      try {
        await call('password', { current: cur, password: np });
        toast('비밀번호를 바꿨어요.');
        showList();
      } catch (e) { msg.textContent = e.message; btn.disabled = false; }
    };
  }

  /* ---------- 설교 목록 ---------- */
  async function showList() {
    ed = null;
    app.innerHTML = '<p class="center muted">불러오는 중…</p>';
    let r;
    try { r = await call('list'); } catch (e) { if (token) app.innerHTML = `<div class="note">${esc(e.message)}</div><button class="btn" id="retry">다시 시도</button>`; const b = document.getElementById('retry'); if (b) b.onclick = showList; return; }
    if (r.mustChange) { showChangePassword('', false); return; }
    const groups = [];
    r.sermons.forEach(s => {
      const key = s.day || '';
      let g = groups.find(x => x.key === key);
      if (!g) { g = { key, items: [] }; groups.push(g); }
      g.items.push(s);
    });
    app.innerHTML = `
      <div class="top">
        <div class="grow"><h1>설교 PPT</h1><div class="muted small">아론 &amp; 훌 청년부 · 마스터</div></div>
        <button class="btn small" id="pwbtn">비밀번호</button>
        <button class="btn small" id="out">나가기</button>
      </div>
      <button class="btn primary big-new" id="new">+ 새 설교 만들기</button>
      ${groups.length ? '' : '<p class="muted center">아직 만든 설교가 없어요.</p>'}
      ${groups.map(g => `
        <h3 class="dayhead">${esc(dayKo(g.key, true))}</h3>
        ${g.items.map(s => `
          <div class="row">
            <button class="item grow" data-id="${s.id}">
              <div class="grow"><div class="t">${esc(s.title)}</div><div class="m">${s.slides}장</div></div>
            </button>
            <button class="btn icon" data-play="${s.id}" aria-label="발표">▶</button>
          </div>`).join('')}`).join('')}
      <p class="attrib">성경 본문: 개역한글판 © 대한성서공회</p>`;
    document.getElementById('out').onclick = () => signOut(false);
    document.getElementById('pwbtn').onclick = () => showChangePassword('', true);
    document.getElementById('new').onclick = () => openEditor(null);
    app.querySelectorAll('[data-id]').forEach(b => b.onclick = () => openEditor(Number(b.dataset.id)));
    app.querySelectorAll('[data-play]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { const s = await call('get', { id: Number(b.dataset.play) }); present(s.data.slides || [], 0, s.data.theme); } catch (e) { toast(e.message); }
      b.disabled = false;
    });
  }

  /* ---------- 편집 ---------- */
  function newSermon() {
    const day = nextSunday();
    const slides = S.ORDER.map(t => S.blank(t));
    slides[0].fields = { church: '세계로 중앙교회', dept: '아론 & 훌 청년부', date: dayKo(day) };
    return { id: null, title: '', day, data: { slides, theme: 'night' } };
  }

  async function openEditor(id) {
    let sermon;
    if (id) {
      app.innerHTML = '<p class="center muted">불러오는 중…</p>';
      try { sermon = await call('get', { id }); } catch (e) { toast(e.message); showList(); return; }
      sermon.data = sermon.data || {};
      if (!Array.isArray(sermon.data.slides) || !sermon.data.slides.length) sermon.data.slides = [S.blank('cover')];
    } else sermon = newSermon();
    ed = { s: sermon, cur: 0, dirty: false, saving: false, again: false, pv: null, pvStep: null };
    drawEditor();
  }

  function slideDesc(sl) {
    const f = sl.fields || {};
    const lay = S.LAYOUTS[sl.type];
    const first = lay ? lay.fields.map(x => f[x.k]).find(v => v && String(v).trim()) : '';
    return first || '(비어 있음)';
  }

  function drawEditor() {
    const s = ed.s;
    app.innerHTML = `
      <div class="edtop">
        <div class="row">
          <button class="btn icon" id="back" aria-label="목록으로">←</button>
          <input type="text" class="titlein grow" id="title" placeholder="설교 제목" maxlength="120">
          <span class="status" id="status"></span>
          <button class="btn primary" id="play">▶ 발표</button>
        </div>
      </div>
      <div class="row small">
        <label class="grow" style="margin:0">설교 날짜 <input type="date" id="day"></label>
        <label style="margin:0">화면 색 <select id="theme"><option value="night">밤(어두운 바탕)</option><option value="paper">종이(밝은 바탕)</option></select></label>
      </div>
      <div class="strip" id="strip"></div>
      <div class="edgrid">
        <div>
          <div class="card" id="form"></div>
          <div class="row">
            <button class="btn small" id="copy">설교 복사</button>
            <button class="btn small danger" id="del">설교 삭제</button>
          </div>
        </div>
        <div class="preview">
          <div class="stagebox" id="pvbox"><div class="stage" id="pv"></div></div>
          <div class="pvbar">
            <button class="btn small" id="pvPrev" aria-label="이전 단계">◀</button>
            <span class="stepno" id="pvNo"></span>
            <button class="btn small" id="pvNext" aria-label="다음 단계">▶</button>
            <button class="btn small" id="pvPlay">▶ 이 장 미리 재생</button>
            <button class="btn small" id="pvAll">전체 보기</button>
          </div>
          <p class="muted small">발표 때는 화면을 누르거나 → 키를 누를 때마다 다음 상자가 화살표와 함께 나타나요.</p>
        </div>
      </div>
      <p class="attrib">성경 본문: 개역한글판 © 대한성서공회 · 개역개정은 말씀 칸에 직접 붙여 넣으세요.</p>`;
    const title = document.getElementById('title');
    title.value = s.title;
    title.oninput = () => { s.title = title.value; changed(false); };
    const day = document.getElementById('day');
    day.value = s.day || '';
    day.onchange = () => { s.day = day.value; changed(false); };
    const theme = document.getElementById('theme');
    theme.value = s.data.theme || 'night';
    theme.onchange = () => { s.data.theme = theme.value; changed(true); };
    document.getElementById('back').onclick = async () => { await flushSave(); showList(); };
    document.getElementById('play').onclick = () => present(s.data.slides, ed.cur, s.data.theme);
    document.getElementById('copy').onclick = copySermon;
    document.getElementById('del').onclick = deleteSermon;
    document.getElementById('pvPrev').onclick = () => pvStep(-1);
    document.getElementById('pvNext').onclick = () => pvStep(1);
    document.getElementById('pvPlay').onclick = pvPlay;
    document.getElementById('pvAll').onclick = () => { stopPlay(); ed.pvStep = null; drawPreview(); };
    const box = document.getElementById('pvbox');
    if (window.ResizeObserver) new ResizeObserver(scalePreview).observe(box);
    window.onresize = scalePreview;
    drawStrip(); drawForm(); drawPreview(); setStatus();
  }

  function drawStrip() {
    const strip = document.getElementById('strip');
    const slides = ed.s.data.slides;
    strip.innerHTML = slides.map((sl, i) => `
      <button class="chip${i === ed.cur ? ' on' : ''}" data-i="${i}">
        <div class="n">${i + 1}</div>
        <div class="k">${esc((S.LAYOUTS[sl.type] || {}).name || sl.type)}</div>
        <div class="d">${esc(slideDesc(sl))}</div>
      </button>`).join('') + '<button class="chip add" id="addSlide">+ 장 추가</button>';
    strip.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { ed.cur = Number(b.dataset.i); ed.pvStep = null; stopPlay(); drawStrip(); drawForm(); drawPreview(); });
    document.getElementById('addSlide').onclick = addSlideSheet;
    const on = strip.querySelector('.chip.on');
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function fxSelect(sl, el) {
    const def = el.fx || { box: 'up', text: 'fade', list: 'fade', verse: 'fade', heart: 'zoom' }[el.t] || 'fade';
    const name = (S.FX.find(f => f[0] === def) || [])[1];
    const cur = (sl.anim && sl.anim[el.k]) || '';
    return `<select data-fx="${esc(el.k)}" aria-label="나타나는 효과">
      <option value=""${cur ? '' : ' selected'}>효과: 기본(${esc(name)})</option>
      ${S.FX.map(f => `<option value="${f[0]}"${cur === f[0] ? ' selected' : ''}>효과: ${esc(f[1])}</option>`).join('')}
    </select>`;
  }

  function drawForm() {
    const form = document.getElementById('form');
    const slides = ed.s.data.slides;
    const sl = slides[ed.cur];
    const lay = S.LAYOUTS[sl.type] || S.LAYOUTS.cover;
    sl.fields = sl.fields || {}; sl.anim = sl.anim || {};
    const extra = lay.els.filter(el => el.t !== 'arrow' && !el.f);
    form.innerHTML = `
      <div class="row">
        <b class="grow">${ed.cur + 1}장 · ${esc(lay.name)}</b>
        <button class="btn small icon" id="mvL" aria-label="앞으로" ${ed.cur ? '' : 'disabled'}>◀</button>
        <button class="btn small icon" id="mvR" aria-label="뒤로" ${ed.cur < slides.length - 1 ? '' : 'disabled'}>▶</button>
        <button class="btn small" id="dup">복제</button>
        <button class="btn small danger" id="rm" ${slides.length > 1 ? '' : 'disabled'}>삭제</button>
      </div>
      <div class="muted small">${esc(lay.hint)}</div>
      ${lay.fields.map(f => {
        const el = lay.els.find(e => e.f === f.k && e.t !== 'arrow');
        const id = 'f_' + f.k;
        let input;
        if (f.kind === 'ref') input = `<div class="refrow"><input type="text" id="${id}" data-k="${f.k}" placeholder="${esc(f.ph || '')}" enterkeyhint="search"><button class="btn" data-find="${f.k}">말씀 찾기</button></div><div class="refmsg" id="m_${f.k}"></div>`;
        else if (f.kind === 'area') input = `<textarea id="${id}" data-k="${f.k}" placeholder="${esc(f.ph || '')}"></textarea>`;
        else input = `<input type="text" id="${id}" data-k="${f.k}" placeholder="${esc(f.ph || '')}">`;
        return `<div class="fld"><div class="lab"><span><label for="${id}" style="margin:0;display:inline">${esc(f.label)}</label></span>${el ? fxSelect(sl, el) : ''}</div>${input}</div>`;
      }).join('')}
      ${extra.map(el => `<div class="fld"><div class="lab"><span>${el.t === 'heart' ? '가운데 ♥' : esc(el.k)}</span>${fxSelect(sl, el)}</div></div>`).join('')}`;
    form.querySelectorAll('[data-k]').forEach(inp => {
      const k = inp.dataset.k;
      inp.value = sl.fields[k] || '';
      inp.oninput = () => { sl.fields[k] = inp.value; changed(true); };
    });
    form.querySelectorAll('[data-fx]').forEach(sel => sel.onchange = () => {
      if (sel.value) sl.anim[sel.dataset.fx] = sel.value; else delete sl.anim[sel.dataset.fx];
      changed(true);
      // 바꾼 효과를 바로 보여 주기
      const it = ed.pv && ed.pv.items.find(x => x.el.k === sel.dataset.fx);
      if (it) { ed.pvStep = it.el.s; drawPreview(true, it.el.s - 1); }
    });
    lay.fields.filter(f => f.kind === 'ref').forEach(f => {
      const inp = document.getElementById('f_' + f.k);
      const run = () => findVerse(sl, f);
      form.querySelector(`[data-find="${f.k}"]`).onclick = run;
      inp.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); run(); } };
      inp.onchange = run;
    });
    document.getElementById('mvL').onclick = () => moveSlide(-1);
    document.getElementById('mvR').onclick = () => moveSlide(1);
    document.getElementById('dup').onclick = dupSlide;
    document.getElementById('rm').onclick = removeSlide;
  }

  async function findVerse(sl, f) {
    const inp = document.getElementById('f_' + f.k);
    const msg = document.getElementById('m_' + f.k);
    if (!inp || !inp.value.trim()) return;
    if (inp.dataset.last === inp.value.trim() && sl.fields[f.verse]) return; // 같은 구절을 두 번 찾지 않기
    msg.className = 'refmsg'; msg.textContent = '찾는 중…';
    let r;
    try { r = await window.Bible.lookup(inp.value); } catch (e) { r = { ok: false, error: '성경 파일을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.' }; }
    if (!r.ok) { msg.className = 'refmsg bad'; msg.textContent = r.error; return; }
    const target = document.getElementById('f_' + f.verse);
    const had = (sl.fields[f.verse] || '').trim();
    if (had && had !== r.text && !confirm('말씀 칸에 이미 내용이 있어요. 찾은 구절로 바꿀까요?')) { msg.textContent = ''; return; }
    sl.fields[f.k] = r.label; inp.value = r.label; inp.dataset.last = r.label;
    sl.fields[f.verse] = r.text; if (target) target.value = r.text;
    msg.className = 'refmsg ok'; msg.textContent = '✓ ' + r.label + ' (개역한글) 넣었어요';
    changed(true);
  }

  function addSlideSheet() {
    if (ed.s.data.slides.length >= MAX_SLIDES) { toast('한 설교는 40장까지 만들 수 있어요.'); return; }
    const bg = document.createElement('div');
    bg.className = 'sheet-bg';
    bg.innerHTML = `<div class="sheet" role="dialog" aria-label="장 추가">
      <h2 style="margin-top:0">어떤 모양의 장을 넣을까요?</h2>
      <div class="types">${S.ORDER.map(t => `<button data-t="${t}"><b>${esc(S.LAYOUTS[t].name)}</b><span>${esc(S.LAYOUTS[t].hint)}</span></button>`).join('')}</div>
      <button class="btn" style="width:100%;margin-top:14px" id="cl">닫기</button></div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = ev => { if (ev.target === bg) close(); };
    bg.querySelector('#cl').onclick = close;
    bg.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      ed.s.data.slides.splice(ed.cur + 1, 0, S.blank(b.dataset.t));
      ed.cur += 1; ed.pvStep = null; close();
      changed(false); drawStrip(); drawForm(); drawPreview();
    });
  }
  function moveSlide(d) {
    const a = ed.s.data.slides, i = ed.cur, j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]]; ed.cur = j;
    changed(false); drawStrip(); drawForm();
  }
  function dupSlide() {
    const a = ed.s.data.slides;
    if (a.length >= MAX_SLIDES) { toast('한 설교는 40장까지 만들 수 있어요.'); return; }
    a.splice(ed.cur + 1, 0, JSON.parse(JSON.stringify(a[ed.cur])));
    ed.cur += 1; changed(false); drawStrip(); drawForm(); drawPreview();
  }
  function removeSlide() {
    const a = ed.s.data.slides;
    if (a.length <= 1 || !confirm(`${ed.cur + 1}장을 지울까요?`)) return;
    a.splice(ed.cur, 1); ed.cur = Math.min(ed.cur, a.length - 1); ed.pvStep = null;
    changed(false); drawStrip(); drawForm(); drawPreview();
  }

  async function copySermon() {
    await flushSave();
    if (!ed.s.id) return;
    try { const r = await call('copy', { id: ed.s.id }); toast('복사본을 만들었어요.'); openEditor(r.id); } catch (e) { toast(e.message); }
  }
  async function deleteSermon() {
    if (!confirm('이 설교를 지울까요? 되돌릴 수 없어요.')) return;
    clearTimeout(saveTimer);
    if (ed.s.id) { try { await call('delete', { id: ed.s.id }); } catch (e) { toast(e.message); return; } }
    ed = null; toast('지웠어요.'); showList();
  }

  /* ---------- 자동 저장 ---------- */
  function changed(redraw) {
    if (!ed) return;
    ed.dirty = true; setStatus();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 1500);
    if (redraw) { clearTimeout(changed.t); changed.t = setTimeout(() => { if (ed) { drawPreview(); refreshChip(); } }, 160); }
  }
  function refreshChip() {
    const chip = document.querySelector(`.chip[data-i="${ed.cur}"] .d`);
    if (chip) chip.textContent = slideDesc(ed.s.data.slides[ed.cur]);
  }
  function setStatus(text) {
    const el = document.getElementById('status');
    if (!el || !ed) return;
    el.textContent = text || (ed.saving ? '저장 중…' : ed.dirty ? '고치는 중' : ed.s.id ? '저장됨 ✓' : '');
  }
  async function save() {
    if (!ed || !ed.dirty) return;
    if (ed.saving) { ed.again = true; return; }
    const mine = ed;
    mine.saving = true; mine.dirty = false; setStatus();
    try {
      const r = await call('save', { id: mine.s.id || undefined, title: mine.s.title, day: mine.s.day, data: mine.s.data });
      mine.s.id = r.id;
    } catch (e) {
      mine.dirty = true;
      if (ed === mine) { setStatus('저장 안 됨'); toast(e.message); }
    }
    mine.saving = false;
    if (ed === mine) setStatus();
    if (mine.again) { mine.again = false; if (mine.dirty) save(); }
  }
  async function flushSave() {
    clearTimeout(saveTimer);
    if (!ed) return;
    for (let i = 0; i < 40 && ed && ed.saving; i += 1) await new Promise(r => setTimeout(r, 150));
    if (ed && ed.dirty) await save();
  }
  window.addEventListener('beforeunload', ev => { if (ed && (ed.dirty || ed.saving)) { ev.preventDefault(); ev.returnValue = ''; } });

  /* ---------- 미리보기 ---------- */
  function scalePreview() {
    const box = document.getElementById('pvbox'), st = document.getElementById('pv');
    if (!box || !st) return;
    st.style.transform = `scale(${box.clientWidth / S.W})`;
  }
  // animate=true면 fromStep 다음 단계부터 효과를 보여 줍니다.
  function drawPreview(animate, fromStep) {
    if (!ed) return;
    const st = document.getElementById('pv');
    if (!st) return;
    if (ed.pv) ed.pv.stop();
    const sl = ed.s.data.slides[ed.cur];
    ed.pv = S.render(sl, st, { theme: ed.s.data.theme, showHeads: true });
    scalePreview();
    const target = ed.pvStep == null ? ed.pv.steps : Math.min(ed.pvStep, ed.pv.steps);
    if (animate) { ed.pv.show(fromStep, false); ed.pv.show(target, true); } else ed.pv.show(target, false);
    pvLabel();
  }
  function pvLabel() {
    const no = document.getElementById('pvNo');
    if (!no || !ed.pv) return;
    const cur = ed.pv.shown;
    no.textContent = ed.pv.steps ? `단계 ${Math.max(0, cur)} / ${ed.pv.steps}` : '한 단계';
  }
  function pvStep(d) {
    stopPlay();
    if (!ed.pv) return;
    const cur = ed.pv.shown, next = Math.max(0, Math.min(ed.pv.steps, cur + d));
    ed.pvStep = next;
    ed.pv.show(next, d > 0);
    pvLabel();
  }
  function stopPlay() { clearTimeout(pvPlay.t); }
  function pvPlay() {
    stopPlay();
    if (!ed.pv) return;
    ed.pvStep = 0;
    ed.pv.show(-1, false);
    ed.pv.show(0, true);
    pvLabel();
    const tick = () => {
      if (!ed || !ed.pv || ed.pv.shown >= ed.pv.steps) return;
      ed.pv.show(ed.pv.shown + 1, true); ed.pvStep = ed.pv.shown; pvLabel();
      pvPlay.t = setTimeout(tick, 1700);
    };
    pvPlay.t = setTimeout(tick, 1500);
  }

  /* ---------- 발표(전체 화면) ---------- */
  function present(slides, start, theme) {
    if (!slides || !slides.length) { toast('보여 줄 장이 없어요.'); return; }
    stopPlay();
    const root = document.createElement('div');
    root.id = 'show';
    root.innerHTML = `<div class="holder"><div class="stage"></div></div>
      <div class="ctrl" role="toolbar">
        <button data-a="prev" aria-label="이전">◀</button>
        <span class="pos"></span>
        <button data-a="next" aria-label="다음">▶</button>
        <button data-a="exit" aria-label="발표 끝내기">✕</button>
      </div>`;
    document.body.appendChild(root);
    document.body.style.overflow = 'hidden';
    const holder = root.querySelector('.holder');
    const pos = root.querySelector('.pos');
    let idx = Math.max(0, Math.min(start || 0, slides.length - 1));
    let ctl = null;

    const fs = root.requestFullscreen || root.webkitRequestFullscreen;
    if (fs) { try { const p = fs.call(root); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 안 되면 화면 꽉 채우기만 */ } }

    function fit() {
      const w = window.innerWidth, h = window.innerHeight;
      const k = Math.min(w / S.W, h / S.H);
      holder.style.transform = `translate(${(w - S.W * k) / 2}px, ${(h - S.H * k) / 2}px) scale(${k})`;
    }
    function label() { pos.textContent = `${idx + 1} / ${slides.length}`; }
    function open(i, atEnd) {
      if (ctl) ctl.stop();
      idx = i;
      const old = holder.querySelector('.stage');
      const st = document.createElement('div');
      st.className = 'stage';
      holder.replaceChild(st, old);
      ctl = S.render(slides[idx], st, { theme });
      if (atEnd) ctl.show(ctl.steps, false);
      else { st.classList.add('fade-in'); ctl.show(0, true); }
      label();
    }
    function next() {
      if (ctl.shown < ctl.steps) ctl.show(ctl.shown + 1, true);
      else if (idx < slides.length - 1) open(idx + 1, false);
      else toast('마지막 장이에요.');
      wake();
    }
    function prev() {
      if (ctl.shown > 0) ctl.show(ctl.shown - 1, false);
      else if (idx > 0) open(idx - 1, true);
      wake();
    }
    function exit() {
      if (ctl) ctl.stop();
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', fit);
      document.removeEventListener('fullscreenchange', fit);
      document.removeEventListener('webkitfullscreenchange', fit);
      clearTimeout(wake.t);
      const fe = document.fullscreenElement || document.webkitFullscreenElement;
      if (fe) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* 무시 */ } }
      root.remove();
      document.body.style.overflow = '';
      if (ed && ed.s.data.slides === slides) { ed.cur = idx; ed.pvStep = null; drawStrip(); drawForm(); drawPreview(); }
    }
    function wake() {
      root.classList.remove('idle');
      clearTimeout(wake.t);
      wake.t = setTimeout(() => root.classList.add('idle'), 2500);
    }
    function onKey(ev) {
      const k = ev.key;
      if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter'].includes(k)) { ev.preventDefault(); next(); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { ev.preventDefault(); prev(); }
      else if (k === 'Escape') exit();
      else if (k === 'Home') open(0, false);
    }
    root.querySelector('.ctrl').addEventListener('click', ev => {
      ev.stopPropagation();
      const a = ev.target.closest('button');
      if (!a) return;
      if (a.dataset.a === 'next') next(); else if (a.dataset.a === 'prev') prev(); else exit();
    });
    // 화면 누르기: 왼쪽 1/3은 이전, 나머지는 다음. 밀기: 왼쪽으로 밀면 다음.
    let tx = null, ty = null, swiped = false;
    root.addEventListener('touchstart', ev => { const t = ev.touches[0]; tx = t.clientX; ty = t.clientY; swiped = false; }, { passive: true });
    root.addEventListener('touchend', ev => {
      if (tx == null) return;
      const t = ev.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { swiped = true; if (dx < 0) next(); else prev(); }
      tx = null;
    }, { passive: true });
    root.addEventListener('click', ev => {
      if (swiped) { swiped = false; return; }
      if (ev.clientX < window.innerWidth / 3) prev(); else next();
    });
    root.addEventListener('mousemove', wake);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', fit);
    document.addEventListener('fullscreenchange', fit);
    document.addEventListener('webkitfullscreenchange', fit);
    fit(); open(idx, false); wake();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (root.isConnected && ctl) { const st = holder.querySelector('.stage'); S.fitAll(st); } });
  }

  /* ---------- 시작 ---------- */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (ed) drawPreview(); });
  if (token) showList(); else showEntrance();
})();
