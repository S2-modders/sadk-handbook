// The handbook's behaviour: the chapter cloth on small screens, the search, the large pictures, the editor's screen explained.
{
  const { base, language } = document.body.dataset;
  const $ = (q, from = document) => from.querySelector(q), $$ = (q, from = document) => [...from.querySelectorAll(q)];

  // links on the page scroll to their place; the place an address names is there at once
  addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('read'), 100));

  // the language chosen is kept, and the same section opens in the other one
  $$('[data-language][hreflang]').forEach(a => a.addEventListener('click', () => {
    try { localStorage.setItem('language', a.dataset.language); } catch { /* private window */ }
    a.href = a.href.split('#')[0] + location.hash;
  }));

  // the cloth
  const banner = $('.banner'), menu = $('.bar .menu');
  const show = open => { banner.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); if (open) $('a[aria-current]', banner)?.focus(); };
  menu.addEventListener('click', () => show(!banner.classList.contains('open')));
  document.addEventListener('click', e => { if (banner.classList.contains('open') && !menu.contains(e.target) && (!banner.contains(e.target) || e.target.closest('a'))) show(false); });

  // the section being read is marked on it
  const places = new Map($$('.toc ol a').map(a => [a.hash.slice(1), a]));
  if (places.size) {
    const sections = $$('.text > section');
    const mark = () => {
      let at = null;
      for (const s of sections) if (s.getBoundingClientRect().top < innerHeight * .33) at = s;
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) at = sections.at(-1);
      places.forEach((a, id) => a.classList.toggle('here', id === at?.id));
    };
    let waiting = false;
    addEventListener('scroll', () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; mark(); }); } }, { passive: true });
    mark();
  }

  // the editor's screen: a part and its explanation light up together
  const spots = $$('.spot'), parts = $$('.parts li');
  const choose = i => {
    spots.forEach((s, k) => { s.classList.toggle('on', k === i); s.setAttribute('aria-pressed', k === i); });
    parts.forEach((p, k) => p.classList.toggle('on', k === i));
  };
  spots.forEach((s, i) => { s.addEventListener('mouseenter', () => choose(i)); s.addEventListener('focus', () => choose(i)); s.addEventListener('click', () => choose(i)); });
  parts.forEach((p, i) => $('button', p).addEventListener('click', () => choose(i)));
  if (parts.length) choose(1);

  // the large pictures
  const large = $('dialog.large'), shots = $$('.shot');
  let shown = 0;
  const open = i => {
    shown = (i + shots.length) % shots.length;
    const img = $('img', shots[shown]);
    $('img', large).src = img.src; $('img', large).alt = img.alt; $('p', large).textContent = img.alt;
    if (!large.open) large.showModal();
    // on a phone the picture is wider than the screen: its middle first, where the dialogs are
    const frame = $('div', large);
    $('img', large).decode().then(() => { frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2; }, () => {});
  };
  shots.forEach((s, i) => s.addEventListener('click', () => open(i)));
  $('.back', large).addEventListener('click', () => open(shown - 1));
  $('.on', large).addEventListener('click', () => open(shown + 1));
  $$('.back, .on', large).forEach(b => b.hidden = shots.length < 2);
  $('.close', large).addEventListener('click', () => large.close());
  large.addEventListener('click', e => { if (e.target === large || e.target.parentElement === large && e.target.tagName === 'DIV' || e.target.tagName === 'IMG' && matchMedia('(min-width: 701px)').matches) large.close(); });
  large.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') open(shown - 1); if (e.key === 'ArrowRight') open(shown + 1); });

  // the search
  const find = $('dialog.find'), q = $('#q'), hits = $('#hits'), none = $('#none');
  const fold = s => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let records = null, at = 0;
  const load = async () => {
    if (records) return;
    const list = await (await fetch(`${base}search.${language}.json`)).json();
    records = list.map(r => ({ ...r, title: fold(r.t), text: fold(r.x), chapter: fold(r.c) }));
  };
  const openSearch = () => { if (!find.open) find.showModal(); q.select(); load().then(look, () => { none.hidden = false; }); };
  $$('button.search').forEach(b => b.addEventListener('click', openSearch));
  $('.close', find).addEventListener('click', e => { e.preventDefault(); find.close(); });
  find.addEventListener('click', e => { if (e.target === find) find.close(); });
  $('form', find).addEventListener('submit', e => { e.preventDefault(); $('a.at', hits)?.click(); });

  const score = (r, words, whole) => {
    // the letter of a mode, as its heading names it
    if (/^[a-z]$/.test(whole)) return r.title.includes(`(${whole})`) ? 100 : 0;
    let sum = 0;
    for (const w of words) {
      const start = new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
      const s = start.test(r.title) ? 12 : r.title.includes(w) ? 7 : 0;
      const x = start.test(r.text) ? 3 + Math.min(4, r.text.split(w).length - 2) : r.text.includes(w) ? 1 : 0;
      if (s + x === 0 && !r.chapter.includes(w)) return 0;
      sum += s + x + (r.chapter.includes(w) ? 1 : 0);
    }
    return sum + (words.length > 1 && r.text.includes(whole) ? 8 : 0) + (r.title === whole ? 10 : 0);
  };
  // a text with the words marked, as nodes; folding keeps lengths but for ß, which the search of a piece at a time gets around
  const marked = (s, words) => {
    const out = document.createDocumentFragment();
    for (const piece of s.split(/(\s+)/)) {
      const hit = words.some(w => w.split(' ').some(p => p && fold(piece).includes(p)));
      if (hit && piece.trim()) { const m = document.createElement('mark'); m.textContent = piece; out.append(m); } else out.append(piece);
    }
    return out;
  };
  const cut = (s, most) => s.length <= most ? s : s.slice(0, s.lastIndexOf(' ', most)) + ' …';
  const extract = (r, words) => {
    const from = Math.min(...words.map(w => r.text.indexOf(w)).filter(i => i >= 0), r.x.length);
    if (from >= r.x.length) return cut(r.x, 170);
    let begin = Math.max(0, from - 50);
    if (begin > 0) begin = r.x.indexOf(' ', begin) + 1;
    return (begin ? '… ' : '') + cut(r.x.slice(begin), 170);
  };
  const point = i => { const all = $$('a', hits); if (!all.length) return; at = (i + all.length) % all.length; all.forEach((a, k) => a.classList.toggle('at', k === at)); all[at].scrollIntoView({ block: 'nearest' }); };
  function look() {
    if (!records) return;
    const whole = fold(q.value.trim()), words = whole.split(/\s+/).filter(w => w && w !== '+');
    hits.replaceChildren();
    none.hidden = true;
    if (!words.length) return;
    const found = records.map(r => [score(r, words, whole), r]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).slice(0, 12);
    none.hidden = found.length > 0;
    for (const [, r] of found) {
      const li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('b'), i = document.createElement('i'), x = document.createElement('span');
      a.href = r.u; b.append(marked(r.t, words)); i.textContent = r.c; x.append(marked(extract(r, words), words));
      a.append(b, i, x); a.addEventListener('click', () => find.close()); li.append(a); hits.append(li);
    }
    point(0);
  }
  q.addEventListener('input', look);
  q.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); point(at + 1); } if (e.key === 'ArrowUp') { e.preventDefault(); point(at - 1); } });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && banner.classList.contains('open')) { show(false); menu.focus(); }
    if (find.open || large.open || e.target instanceof Element && e.target.closest('input, textarea')) return;
    if (e.key === '/' && !e.ctrlKey && !e.metaKey || e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); openSearch(); }
  });
}
