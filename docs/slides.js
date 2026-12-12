/* 설교 PPT · 장 모양(레이아웃)과 그리기·애니메이션
 * 모든 장은 1600×900 크기 무대 위에 그리고, 화면 크기에 맞게 줄여서 보여 줍니다.
 * 각 요소의 s(단계): 0은 장이 열릴 때 바로, 1부터는 누를 때마다 하나씩 나타납니다.
 */
(function () {
  'use strict';
  const W = 1600, H = 900;

  const FX = [
    ['fade', '나타나기'], ['up', '올라오기'], ['zoom', '커지기'], ['type', '한 글자씩'], ['pulse', '강조(반짝)']
  ];

  // 장 모양 정의: fields = 편집 칸, els = 무대 위 요소
  const LAYOUTS = {
    cover: {
      name: '표지', hint: '교회 · 부서 · 날짜',
      fields: [
        { k: 'church', label: '교회 이름', ph: '세계로 중앙교회' },
        { k: 'dept', label: '부서', ph: '아론 & 훌 청년부' },
        { k: 'date', label: '날짜', ph: '2026년 12월 13일' }
      ],
      els: [
        { k: 'church', t: 'text', x: 100, y: 210, w: 1400, h: 170, f: 'church', cls: 'xl center bold', s: 0 },
        { k: 'dept', t: 'text', x: 100, y: 420, w: 1400, h: 120, f: 'dept', cls: 'lg center acc', s: 0 },
        { k: 'date', t: 'text', x: 100, y: 660, w: 1400, h: 90, f: 'date', cls: 'md center mute', s: 0 }
      ]
    },
    titleVerse: {
      name: '제목 · 본문 · 질문', hint: '제목 → 본문 말씀 → 질문',
      fields: [
        { k: 'title', label: '설교 제목', ph: '당연한 것은 하나도 없다' },
        { k: 'ref', label: '본문 구절', kind: 'ref', verse: 'verse', ph: '시 103:2' },
        { k: 'verse', label: '본문 말씀', kind: 'area', ph: '구절을 적으면 자동으로 채워져요' },
        { k: 'question', label: '질문', kind: 'area', ph: '질문을 입력하세요' }
      ],
      els: [
        { k: 'title', t: 'box', x: 70, y: 350, w: 650, h: 200, f: 'title', cls: 'lg bold center', s: 0, head: '제목' },
        { k: 'verse', t: 'verse', x: 880, y: 70, w: 650, h: 440, f: 'verse', ref: 'ref', s: 1, head: '본문' },
        { k: 'a1', t: 'arrow', from: 'title', to: 'verse', s: 1 },
        { k: 'question', t: 'box', x: 900, y: 610, w: 630, h: 220, f: 'question', cls: 'md', s: 2, head: '질문' },
        { k: 'a2', t: 'arrow', from: 'title', to: 'question', s: 2 }
      ]
    },
    heart: {
      name: '♥ 모아지는 마인드맵', hint: '왼쪽 3칸 → ♥ → 오른쪽 두 갈래',
      fields: [
        { k: 'left1', label: '왼쪽 칸 1', ph: '당연하다고 생각' },
        { k: 'left2', label: '왼쪽 칸 2', ph: '누군가의 수고' },
        { k: 'left3', label: '왼쪽 칸 3', ph: '보이지 않는 손길' },
        { k: 'b1', label: '갈래 1 제목', ph: '1. 부모님의 보이지 않는 수고' },
        { k: 'b1Points', label: '갈래 1 점 목록 (한 줄에 하나)', kind: 'area', ph: '어린아이' },
        { k: 'b1Ref', label: '갈래 1 말씀 구절', kind: 'ref', verse: 'b1Verse', ph: '엡 6:2-3' },
        { k: 'b1Verse', label: '갈래 1 말씀 내용', kind: 'area', ph: '구절을 적으면 자동으로 채워져요' },
        { k: 'b1Note', label: '갈래 1 덧붙임', kind: 'area', ph: '공경은 부모님의 수고를 "당연하지 않았다"고 인정하는 데서 시작' },
        { k: 'b2', label: '갈래 2 제목', ph: '2. 보이지 않는 또 한 분의 아버지' }
      ],
      els: [
        { k: 'left1', t: 'box', x: 40, y: 110, w: 560, h: 130, f: 'left1', cls: 'md bold center', s: 1 },
        { k: 'left2', t: 'box', x: 40, y: 335, w: 560, h: 130, f: 'left2', cls: 'md bold center', s: 2 },
        { k: 'left3', t: 'box', x: 40, y: 560, w: 560, h: 130, f: 'left3', cls: 'md bold center', s: 3 },
        { k: 'al1', t: 'arrow', from: 'left1', to: 'heart', s: 4 },
        { k: 'al2', t: 'arrow', from: 'left2', to: 'heart', s: 4 },
        { k: 'al3', t: 'arrow', from: 'left3', to: 'heart', s: 4 },
        { k: 'heart', t: 'heart', x: 690, y: 330, w: 170, h: 160, s: 4, fx: 'zoom', alwaysIf: ['left1', 'left2', 'left3', 'b1', 'b2'] },
        { k: 'b1', t: 'text', x: 930, y: 40, w: 650, h: 90, f: 'b1', cls: 'lg bold', s: 5 },
        { k: 'ab1', t: 'arrow', from: 'heart', fromAt: [0.85, 0.3], to: 'b1', s: 5 },
        { k: 'b1Points', t: 'list', x: 960, y: 140, w: 610, h: 130, f: 'b1Points', cls: 'md', s: 6 },
        { k: 'b1Verse', t: 'verse', x: 960, y: 285, w: 610, h: 240, f: 'b1Verse', ref: 'b1Ref', s: 7 },
        { k: 'b1Note', t: 'text', x: 960, y: 540, w: 610, h: 200, f: 'b1Note', cls: 'md', s: 8 },
        { k: 'b2', t: 'text', x: 930, y: 770, w: 650, h: 90, f: 'b2', cls: 'lg bold', s: 9 },
        { k: 'ab2', t: 'arrow', from: 'heart', fromAt: [0.6, 0.95], to: 'b2', s: 9 }
      ]
    },
    fork: {
      name: '한 주제 → 두 갈래', hint: '가운데 주제에서 두 갈래로',
      fields: [
        { k: 'topic', label: '주제', ph: '광야 생활' },
        { k: 'a1', label: '갈래 1', ph: '1. 처음에는 기적' },
        { k: 'a1Sub', label: '갈래 1 [보충]', ph: '만나와 메추라기' },
        { k: 'a2', label: '갈래 2', ph: '2. 당연한 일' },
        { k: 'a2Sub', label: '갈래 2 [보충]', ph: '매일 내리니까' }
      ],
      els: [
        { k: 'topic', t: 'box', x: 60, y: 370, w: 480, h: 160, f: 'topic', cls: 'lg bold center', s: 0 },
        { k: 'a1', t: 'text', x: 720, y: 130, w: 830, h: 110, f: 'a1', cls: 'xl bold', s: 1 },
        { k: 'ar1', t: 'arrow', from: 'topic', to: 'a1', s: 1 },
        { k: 'a1Sub', t: 'text', x: 780, y: 245, w: 770, h: 90, f: 'a1Sub', cls: 'md acc bracket', s: 1 },
        { k: 'a2', t: 'text', x: 720, y: 450, w: 830, h: 110, f: 'a2', cls: 'xl bold', s: 2 },
        { k: 'ar2', t: 'arrow', from: 'topic', to: 'a2', s: 2 },
        { k: 'a2Sub', t: 'text', x: 780, y: 565, w: 770, h: 90, f: 'a2Sub', cls: 'md acc bracket', s: 2 }
      ]
    },
    warning: {
      name: '주제 → 말씀 · 소제목 · 맺음', hint: '말씀과 소제목, 아래 맺음 상자',
      fields: [
        { k: 'topic', label: '주제', ph: '하나님의 경고' },
        { k: 'ref', label: '말씀 구절', kind: 'ref', verse: 'verse', ph: '신 8:17' },
        { k: 'verse', label: '말씀 내용', kind: 'area', ph: '구절을 적으면 자동으로 채워져요' },
        { k: 'side', label: '소제목 [ ]', ph: '청년들의 착각' },
        { k: 'quote', label: '인용 문장', ph: '내가 열심히 해서' },
        { k: 'closing', label: '맺음 상자', kind: 'area', ph: '노력할 수 있는 건강과 기회의 시간을 주신 하나님' }
      ],
      els: [
        { k: 'topic', t: 'box', x: 50, y: 300, w: 470, h: 160, f: 'topic', cls: 'lg bold center', s: 0 },
        { k: 'verse', t: 'verse', x: 700, y: 50, w: 850, h: 330, f: 'verse', ref: 'ref', s: 1 },
        { k: 'av', t: 'arrow', from: 'topic', to: 'verse', s: 1 },
        { k: 'side', t: 'text', x: 720, y: 430, w: 830, h: 90, f: 'side', cls: 'lg bold bracket', s: 2 },
        { k: 'as', t: 'arrow', from: 'topic', to: 'side', s: 2 },
        { k: 'quote', t: 'text', x: 770, y: 525, w: 780, h: 110, f: 'quote', cls: 'lg quote', s: 2 },
        { k: 'closing', t: 'box', x: 240, y: 690, w: 1310, h: 160, f: 'closing', cls: 'lg bold center closing', s: 3, fx: 'pulse' }
      ]
    },
    apply: {
      name: '적용 질문 · 맺음', hint: '질문 3개와 맺음 문장',
      fields: [
        { k: 'topic', label: '주제', ph: '당연하게 여기던 것 하나' },
        { k: 'head', label: '오른쪽 제목 [ ]', ph: '감사로 바꾸기' },
        { k: 'q1', label: '질문 1', kind: 'area', ph: '내가 지금까지 당연하게 여겨 온 것 한 가지는 무엇인가?' },
        { k: 'q2', label: '질문 2', kind: 'area' },
        { k: 'q3', label: '질문 3', kind: 'area' },
        { k: 'closing', label: '맺음 상자', kind: 'area', ph: '당연한 것이 아니라 은혜였습니다.' }
      ],
      els: [
        { k: 'topic', t: 'box', x: 50, y: 360, w: 560, h: 170, f: 'topic', cls: 'lg bold center', s: 0 },
        { k: 'head', t: 'text', x: 740, y: 40, w: 820, h: 90, f: 'head', cls: 'lg bold bracket', s: 1 },
        { k: 'ah', t: 'arrow', from: 'topic', to: 'head', s: 1 },
        { k: 'q1', t: 'text', x: 760, y: 150, w: 800, h: 145, f: 'q1', cls: 'md', pre: '1. ', s: 2 },
        { k: 'q2', t: 'text', x: 760, y: 310, w: 800, h: 145, f: 'q2', cls: 'md', pre: '2. ', s: 3 },
        { k: 'q3', t: 'text', x: 760, y: 470, w: 800, h: 145, f: 'q3', cls: 'md', pre: '3. ', s: 4 },
        { k: 'closing', t: 'box', x: 200, y: 680, w: 1350, h: 170, f: 'closing', cls: 'lg bold center closing', s: 5, fx: 'pulse' }
      ]
    }
  };
  const ORDER = ['cover', 'titleVerse', 'heart', 'fork', 'warning', 'apply'];
  const DEFAULT_FX = { box: 'up', text: 'fade', list: 'fade', verse: 'fade', heart: 'zoom' };

  /* ---------- 도구 ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const val = (slide, k) => String((slide.fields && slide.fields[k]) || '').trim();
  function fxOf(slide, el) { return (slide.anim && slide.anim[el.k]) || el.fx || DEFAULT_FX[el.t] || 'fade'; }

  function visible(slide, el, map) {
    if (el.t === 'arrow') return !!(map[el.from] && map[el.to]);
    if (el.t === 'heart') return (el.alwaysIf || []).some(k => val(slide, k));
    if (el.t === 'verse') return !!(val(slide, el.f) || val(slide, el.ref));
    return !!val(slide, el.f);
  }

  // 화살표: 출발 상자의 오른쪽(또는 지정 지점) → 도착 상자의 왼쪽 가운데
  function anchor(box, at, side) {
    if (at) return [box.x + box.w * at[0], box.y + box.h * at[1]];
    return side === 'from' ? [box.x + box.w + 14, box.y + box.h / 2] : [box.x - 16, box.y + Math.min(box.h / 2, 60)];
  }
  function arrowPath(a, b) {
    const dx = Math.max(60, (b[0] - a[0]) * 0.55);
    return `M${a[0]},${a[1]} C${a[0] + dx},${a[1]} ${b[0] - dx},${b[1]} ${b[0]},${b[1]}`;
  }
  function headPoints(b, from) {
    // 끝 방향(조절점 → 끝)으로 화살촉
    const ang = Math.atan2(b[1] - from[1], b[0] - from[0]);
    const L = 26, Wd = 15;
    const p1 = [b[0] - L * Math.cos(ang) + Wd * Math.sin(ang), b[1] - L * Math.sin(ang) - Wd * Math.cos(ang)];
    const p2 = [b[0] - L * Math.cos(ang) - Wd * Math.sin(ang), b[1] - L * Math.sin(ang) + Wd * Math.cos(ang)];
    return `${b[0]},${b[1]} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]}`;
  }

  const HEART = 'M50,88 C20,66 4,48 4,28 C4,14 15,4 28,4 C38,4 46,10 50,19 C54,10 62,4 72,4 C85,4 96,14 96,28 C96,48 80,66 50,88 Z';

  /* ---------- 그리기 ---------- */
  // slide를 stage(1600×900 div)에 그리고, 단계 조절기를 돌려줍니다.
  function render(slide, stage, opts) {
    opts = opts || {};
    const lay = LAYOUTS[slide.type] || LAYOUTS.cover;
    stage.innerHTML = '';
    stage.className = 'stage theme-' + (opts.theme || 'night');
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'arrows');
    stage.appendChild(svg);

    const map = {};
    lay.els.forEach(el => { if (el.t !== 'arrow' && visible(slide, el, map)) map[el.k] = el; });
    const items = [];
    lay.els.forEach(el => {
      if (!visible(slide, el, map)) return;
      let node;
      if (el.t === 'arrow') {
        const A = map[el.from], B = map[el.to];
        const a = anchor(A, el.fromAt, 'from'), b = anchor(B, el.toAt, 'to');
        const dx = Math.max(60, (b[0] - a[0]) * 0.55);
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'arrow el');
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', arrowPath(a, b));
        p.setAttribute('pathLength', '1');
        const head = document.createElementNS(NS, 'polygon');
        head.setAttribute('points', headPoints(b, [b[0] - dx, b[1]]));
        g.append(p, head);
        svg.appendChild(g);
        node = g;
      } else {
        node = document.createElement('div');
        node.className = 'el ' + el.t + ' ' + (el.cls || '');
        Object.assign(node.style, { left: el.x + 'px', top: el.y + 'px', width: el.w + 'px', height: el.h + 'px' });
        if (el.t === 'heart') {
          node.innerHTML = `<svg viewBox="0 0 100 92"><path d="${HEART}"/></svg>`;
        } else if (el.t === 'verse') {
          const ref = val(slide, el.ref);
          node.innerHTML = `<div class="vhead"><span class="bracket">${esc(ref || el.head || '말씀')}</span><span class="ver">개역한글</span></div><div class="tx"></div>`;
          node.querySelector('.tx').textContent = val(slide, el.f);
        } else if (el.t === 'list') {
          const ul = document.createElement('ul');
          ul.className = 'tx';
          val(slide, el.f).split('\n').map(s => s.trim()).filter(Boolean).forEach(s => { const li = document.createElement('li'); li.textContent = s; ul.appendChild(li); });
          node.appendChild(ul);
        } else {
          if (el.head && el.t === 'box' && opts.showHeads) { const h = document.createElement('div'); h.className = 'bhead'; h.textContent = el.head; node.appendChild(h); }
          const tx = document.createElement('div');
          tx.className = 'tx';
          tx.textContent = (el.pre || '') + val(slide, el.f);
          node.appendChild(tx);
        }
        stage.appendChild(node);
      }
      items.push({ el, node, fx: fxOf(slide, el) });
    });

    fitAll(stage);
    const steps = items.reduce((m, it) => Math.max(m, it.el.s), 0);
    let shown = -1;
    const timers = [];

    function reveal(it, delay, animate) {
      const node = it.node;
      node.classList.remove('on', 'now', 'fx-fade', 'fx-up', 'fx-zoom', 'fx-type', 'fx-pulse');
      if (!animate) { node.classList.add('on', 'now'); restoreType(it); return; }
      timers.push(setTimeout(() => {
        node.classList.add('on', 'fx-' + (it.el.t === 'arrow' ? 'draw' : it.fx));
        if (it.fx === 'type' && it.el.t !== 'arrow') typeOut(it);
        if (it.el.t === 'list') node.querySelectorAll('li').forEach((li, i) => { li.style.animationDelay = (i * 0.35) + 's'; });
      }, delay));
    }
    function hide(it) { it.node.classList.remove('on', 'now', 'fx-fade', 'fx-up', 'fx-zoom', 'fx-type', 'fx-pulse', 'fx-draw'); }

    // step 단계까지 보이게. animate=true면 새로 나오는 것만 효과
    function show(step, animate) {
      timers.splice(0).forEach(clearTimeout);
      const from = shown;
      const fresh = [];
      items.forEach(it => {
        if (it.el.s > step) { hide(it); return; }
        if (animate && it.el.s > from) fresh.push(it);
        else if (!it.node.classList.contains('on') || !animate) reveal(it, 0, false);
      });
      // 같은 단계 안에서는 화살표가 먼저 그려지고, 상자가 뒤따라 나옵니다
      fresh.sort((a, b) => (a.el.s - b.el.s) || ((a.el.t === 'arrow' ? 0 : 1) - (b.el.t === 'arrow' ? 0 : 1)));
      fresh.forEach((it, i) => reveal(it, i * 420, true));
      shown = step;
    }
    return { steps, show, items, get shown() { return shown; }, stop() { timers.splice(0).forEach(clearTimeout); } };
  }

  function typeOut(it) {
    const tx = it.node.querySelector('.tx');
    if (!tx) return;
    const full = tx.dataset.full !== undefined ? tx.dataset.full : tx.textContent;
    tx.dataset.full = full;
    tx.textContent = '';
    const step = Math.max(14, Math.min(55, 2600 / Math.max(1, full.length)));
    let i = 0;
    clearInterval(it.typer);
    it.typer = setInterval(() => {
      i += 1;
      tx.textContent = full.slice(0, i);
      if (i >= full.length) clearInterval(it.typer);
    }, step);
  }
  function restoreType(it) {
    clearInterval(it.typer);
    const tx = it.node.querySelector('.tx');
    if (tx && tx.dataset.full !== undefined) tx.textContent = tx.dataset.full;
  }

  // 칸 크기에 맞게 글자 크기 줄이기
  function fitAll(stage) {
    stage.querySelectorAll('.el .tx').forEach(tx => {
      const box = tx.closest('.el');
      tx.style.fontSize = '';
      let size = parseFloat(getComputedStyle(tx).fontSize) || 40;
      let guard = 0;
      while ((box.scrollHeight > box.clientHeight + 2 || box.scrollWidth > box.clientWidth + 2) && size > 18 && guard < 40) {
        size -= 2; tx.style.fontSize = size + 'px'; guard += 1;
      }
    });
  }

  function esc(v) { return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  function blank(type) { return { type, fields: {}, anim: {} }; }

  window.SermonSlides = { W, H, FX, LAYOUTS, ORDER, render, blank, fitAll };
})();
