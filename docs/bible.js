/* 성경 구절 찾기 (개역한글판, 대한성서공회)
 * "시 103:2", "엡 6:2-3", "신명기 8장 17절", "요 3:16,18" 같은 표기를 알아듣고 본문을 돌려줍니다.
 * 권별 파일(bible/01.json …)은 처음 찾을 때 한 번만 받아 둡니다.
 */
(function () {
  'use strict';
  let books = null;
  const cache = {};
  const ALIAS = { '아가서': 22, '계시록': 66, '요한계시록': 66, '시편': 19, '시': 19, '애가': 25 };

  async function loadBooks() {
    if (books) return books;
    const res = await fetch('bible/books.json');
    books = await res.json();
    return books;
  }
  async function loadBook(n) {
    if (cache[n]) return cache[n];
    const res = await fetch('bible/' + String(n).padStart(2, '0') + '.json');
    if (!res.ok) throw new Error('성경 파일을 불러오지 못했어요.');
    cache[n] = await res.json();
    return cache[n];
  }

  // 책 이름 찾기: 전체 이름과 줄임말 중 가장 길게 맞는 것
  function matchBook(s) {
    let best = null;
    const tryName = (name, n) => { if (s.startsWith(name) && (!best || name.length > best.len)) best = { n, len: name.length }; };
    books.forEach(b => { tryName(b.name, b.n); tryName(b.abbr, b.n); });
    Object.keys(ALIAS).forEach(a => tryName(a, ALIAS[a]));
    return best;
  }

  // 결과: { ok, label, text, error }
  async function lookup(input) {
    const raw = String(input || '').trim();
    if (!raw) return { ok: false, error: '' };
    await loadBooks();
    const s = raw.replace(/\s+/g, '');
    const m = matchBook(s);
    if (!m) return { ok: false, error: '책 이름을 알아보지 못했어요. 예: 시 103:2, 엡 6:2-3' };
    const rest = s.slice(m.len).replace(/[편장]/g, ':').replace(/절/g, '').replace(/[~∼〜–—]/g, '-').replace(/::+/g, ':').replace(/^:/, '').replace(/:$/, '');
    const mm = /^(\d+)(?::(\d+)(?:-(\d+)(?::(\d+))?)?((?:,\d+(?:-\d+)?)*))?$/.exec(rest);
    if (!mm) return { ok: false, error: '장과 절을 알아보지 못했어요. 예: 시 103:2' };
    const book = books[m.n - 1];
    const data = await loadBook(m.n);
    const ch = Number(mm[1]);
    if (!data[ch - 1]) return { ok: false, error: `${book.name}은 ${data.length}장까지 있어요.` };
    const out = [];
    const push = (c, v) => { const t = data[c - 1] && data[c - 1][v - 1]; if (t) out.push({ c, v, t }); };
    if (!mm[2]) {
      data[ch - 1].forEach((t, i) => out.push({ c: ch, v: i + 1, t }));
    } else if (mm[4]) {
      // 장을 넘는 범위: 3:16-4:2
      const ch2 = Number(mm[3]), v2 = Number(mm[4]);
      for (let c = ch; c <= ch2 && c <= data.length; c += 1) {
        const last = c === ch2 ? v2 : data[c - 1].length;
        for (let v = c === ch ? Number(mm[2]) : 1; v <= last; v += 1) push(c, v);
      }
    } else {
      const v1 = Number(mm[2]), v2 = mm[3] ? Number(mm[3]) : v1;
      for (let v = v1; v <= Math.min(v2, v1 + 60); v += 1) push(ch, v);
      (mm[5] || '').split(',').filter(Boolean).forEach(part => {
        const [a, b] = part.split('-').map(Number);
        for (let v = a; v <= (b || a); v += 1) push(ch, v);
      });
    }
    if (!out.length) return { ok: false, error: '그 절을 찾지 못했어요. 장과 절 번호를 확인해 주세요.' };
    const many = out.length > 1;
    const multiCh = out.some(o => o.c !== out[0].c);
    const text = out.map(o => (many ? (multiCh ? `${o.c}:${o.v} ` : `${o.v} `) : '') + o.t).join('\n');
    return { ok: true, label: `${book.name} ${rest}`, short: `${book.abbr} ${rest}`, text };
  }

  window.Bible = { lookup };
})();
