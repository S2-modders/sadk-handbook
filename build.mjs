// Builds the handbook's website: content/<language>/handbook.md and content/pictures/ into dist/, a page per chapter.
//   npm run build            the site for the address in site.json
//   npm run dev              the same, then served on http://localhost:4173 and rebuilt on every change
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';

const root = dirname(fileURLToPath(import.meta.url));
const site = JSON.parse(readFileSync(join(root, 'site.json'), 'utf8'));
const text = JSON.parse(readFileSync(join(root, 'site/text.json'), 'utf8'));
const languages = Object.keys(text);
const dist = join(root, 'dist');
const md = new MarkdownIt({ html: false, linkify: false, typographer: false });

// the addresses of the chapters, in the handbook's order
const chapters = ['getting-started', 'first-map', 'menus', 'modes', 'dialogs', 'overlays', 'check-map', 'saving', 'keys', 'tips'];
// the mode icons by the key of the mode
const modeIcons = { A: 'add', R: 'remove', H: 'heights', K: 'cliffs', B: 'brushes', C: 'copy', F: 'fill', M: 'select', S: 'starts', P: 'harbours', T: 'routes', O: 'rotate', I: 'mirror' };
// the parts of the editor's screen in percent of the picture (left, top, width, height), in the order of the handbook's table
const screenParts = [[0, 0, 88.4, 4.4], [0, 4.7, 88.4, 5.8], [0, 11, 19.7, 84.4], [78.2, 69.6, 21, 25], [88.8, 0, 11.2, 19.6], [0, 95.8, 99.6, 4], [20.2, 11, 57.6, 84]];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = s => s.toLowerCase().replace(/['’]/g, '').replace(/\([a-z]\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plain = tokens => (tokens ?? []).map(t => t.type === 'image' ? '' : t.children ? plain(t.children) : t.type === 'softbreak' ? ' ' : t.content).join('');
const keyWord = /^(Ctrl|Strg|Shift|Umschalt|Alt|Space|Leertaste|Esc|Enter|Delete|Entf|F\d+|[A-Z])$/;
const keys = s => s.split(' + ').every(k => keyWord.test(k)) ? s.split(' + ').map(k => `<kbd>${esc(k)}</kbd>`).join('<span class="plus">+</span>') : null;
// "Rotate (O) and Mirror (I)": the keys as key caps
const titleHtml = s => esc(s).replace(/ \(([A-Z])\)/g, ' <kbd>$1</kbd>');

md.renderer.rules.code_inline = (tokens, i) => keys(tokens[i].content) ?? `<code>${esc(tokens[i].content)}</code>`;
md.renderer.rules.table_open = () => '<div class="scroll"><table>\n';
md.renderer.rules.table_close = () => '</table></div>\n';

/** The Markdown as chapters (its second-level headings) of sections (its third-level ones), each with its tokens. */
function read(language) {
  const tokens = md.parse(readFileSync(join(root, 'content', language, 'handbook.md'), 'utf8'), {});
  const book = { title: '', intro: [], chapters: [] };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'heading_open' && t.level === 0 && t.tag !== 'h4') {
      const title = plain(tokens[i + 1].children);
      if (t.tag === 'h1') book.title = title;
      else if (t.tag === 'h2') book.chapters.push({ title, sections: [{ title: null, tokens: [] }] });
      else book.chapters.at(-1).sections.push({ title, tokens: [] });
      i += 2;
      continue;
    }
    (book.chapters.at(-1)?.sections.at(-1).tokens ?? book.intro).push(t);
  }
  return book;
}

const books = Object.fromEntries(languages.map(l => [l, read(l)]));
const problems = [];
// every language has the same chapters and sections: the addresses are made from the English headings and hold in all of them
books.en.chapters.forEach((c, i) => {
  c.sections.forEach((s, k) => {
    for (const l of languages) {
      const other = books[l].chapters[i]?.sections[k];
      if (!other) problems.push(`${l}: no counterpart of "${c.title} / ${s.title}"`);
      else other.id = s.title === null ? '' : slug(s.title.replace(/^\d+\. /, ''));
    }
  });
});
for (const l of languages)
  if (books[l].chapters.length !== chapters.length) problems.push(`${l}: ${books[l].chapters.length} chapters, ${chapters.length} addresses`);

const url = path => site.base + path;
const pictureUrl = (language, name, small) => url(`pictures/${language}/${name}${small ? '-800' : ''}.webp`);
const imageName = t => t.attrGet('src').replace(/^pictures\/(?:\w\w\/)?/, '').replace(/\.\w+$/, '');

function image(language, name, alt, extra = '') {
  if (!existsSync(join(root, 'content/pictures', language, name + '.webp'))) problems.push(`${language}: no picture ${name}`);
  return `<img src="${pictureUrl(language, name)}" srcset="${pictureUrl(language, name, true)} 800w, ${pictureUrl(language, name)} 1600w" sizes="(max-width: 860px) 94vw, 800px" width="1600" height="900" alt="${esc(alt)}"${extra}>`;
}

/** A section's tokens as HTML; a picture alone in its paragraph becomes a figure that opens large. */
function render(language, tokens) {
  let html = '', run = [];
  const flush = () => { html += md.renderer.render(run, md.options, {}); run = []; };
  for (let i = 0; i < tokens.length; i++) {
    const inline = tokens[i + 1];
    if (tokens[i].type === 'paragraph_open' && inline.children?.length === 1 && inline.children[0].type === 'image') {
      flush();
      const picture = inline.children[0], alt = plain(picture.children) || picture.content;
      html += `<figure><button type="button" class="shot" aria-label="${esc(text[language].enlarge)}: ${esc(alt)}">${image(language, imageName(picture), alt, ' loading="lazy"')}</button><figcaption>${esc(alt)}</figcaption></figure>\n`;
      i += 2;
      continue;
    }
    run.push(tokens[i]);
  }
  flush();
  return html;
}

const chapterUrl = (language, i) => url(`${language}/${chapters[i]}/`);

function layout(language, { title, description, path, body, current = -1, home = false }) {
  const t = text[language], book = books[language];
  const nav = book.chapters.map((c, i) => {
    const open = i === current;
    const sub = open && c.sections.length > 1
      ? `<ol>${c.sections.filter(s => s.title).map(s => `<li><a href="#${s.id}">${titleHtml(s.title)}</a></li>`).join('')}</ol>` : '';
    return `<li><a href="${chapterUrl(language, i)}"${open ? ' aria-current="page"' : ''}>${esc(c.title)}</a>${sub}</li>`;
  }).join('');
  const alternates = languages.map(l => `<link rel="alternate" hreflang="${l}" href="${site.origin}${url(`${l}/${path}`)}">`).join('');
  const switcher = languages.map(l => l === language ? `<span aria-current="true">${text[l].name}</span>`
    : `<a href="${url(`${l}/${path}`)}" hreflang="${l}" lang="${l}" data-language="${l}">${text[l].name}</a>`).join('');
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website">
<meta property="og:image" content="${site.origin}${pictureUrl(language, 'screen')}">
<meta name="theme-color" content="#20120d">
<link rel="canonical" href="${site.origin}${url(`${language}/${path}`)}">${alternates}
<link rel="icon" href="${url('icon.svg')}" type="image/svg+xml">
<link rel="preload" href="${url('fonts/InstrumentSerif-400-latin.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${url('style.css')}">
</head>
<body class="${home ? 'home' : 'chapter'}" data-base="${site.base}" data-language="${language}">
<a class="skip" href="#content">${t.skip}</a>
<header class="bar">
<button type="button" class="menu" aria-expanded="false" aria-controls="banner"><span class="lines" aria-hidden="true"></span><span>${t.menu}</span></button>
<a class="name" href="${url(`${language}/`)}"><span class="long">${esc(t.short)}</span><span class="brief">${esc(t.brief)}</span></a>
<button type="button" class="search" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg><span>${t.search}</span><kbd>/</kbd></button>
<div class="languages" role="group" aria-label="${t.language}">${switcher}</div>
</header>
<nav id="banner" class="banner" aria-label="${t.chapters}">
<p class="bannertitle"><a href="${url(`${language}/`)}">${esc(t.short)}</a></p>
<ol class="toc">${nav}</ol>
</nav>
<main id="content">
${body}
</main>
<footer>
<p><a href="${site.download}">${t.download}</a><a href="${site.game}">${t.source}</a><a href="${site.issues}">${t.issue}</a></p>
<p class="small">${esc(t.edition.replace('{0}', site.edition))} ${esc(t.legal)}</p>
</footer>
<dialog class="find" aria-label="${t.search}"><form method="dialog"><label for="q">${t.search}</label><input id="q" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(t.searchHint)}"><button class="close" aria-label="${t.close}">×</button></form><ol id="hits"></ol><p id="none" hidden>${esc(t.nothing)}</p></dialog>
<dialog class="large" aria-label="${t.enlarge}"><div><img alt=""></div><p></p><button type="button" class="back" aria-label="${t.previousPicture}">‹</button><button type="button" class="on" aria-label="${t.nextPicture}">›</button><button type="button" class="close" aria-label="${t.close}">×</button></dialog>
<script src="${url('site.js')}" defer></script>
</body>
</html>
`;
}

/** The rows of the first table in a section, each as its cells' HTML. */
function rows(tokens) {
  const found = [];
  let cells = null, inBody = false;
  for (const [i, t] of tokens.entries()) {
    if (t.type === 'tbody_open') inBody = true;
    if (t.type === 'tbody_close') break;
    if (!inBody) continue;
    if (t.type === 'tr_open') found.push(cells = []);
    if (t.type === 'td_open') cells.push(md.renderer.renderInline(tokens[i + 1].children, md.options, {}));
  }
  return found;
}

/** The modes of the chapter's headings: name, key and place; one heading may hold several. */
function modes(language) {
  const list = [];
  for (const s of books[language].chapters[3].sections)
    for (const m of (s.title ?? '').matchAll(/([^(),]+?) \(([A-Z])\)/g))
      list.push({ name: m[1].replace(/^(and|und) /, '').replace(/^\s*(and|und)?\s+/, ''), key: m[2], href: `${chapterUrl(language, 3)}#${s.id}` });
  return list;
}

function home(language) {
  const t = text[language], book = books[language];
  const intro = md.renderer.render(book.intro.filter((_, i, all) => {
    // the paragraph that marks the table of contents' place goes
    const at = all.slice(Math.max(0, i - 2), i + 3).find(x => x.type === 'inline' && x.content === '[TOC]');
    return !(at && Math.abs(all.indexOf(at) - i) <= 1);
  }), md.options, {});
  const parts = rows(book.chapters[0].sections[2].tokens);
  if (parts.length !== screenParts.length) problems.push(`${language}: ${parts.length} parts of the screen in the table, ${screenParts.length} on the picture`);
  const spots = parts.map(([name], i) => {
    const [x, y, w, h] = screenParts[i] ?? [0, 0, 0, 0];
    return `<button type="button" class="spot" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%" aria-controls="part${i}" aria-pressed="false"><span>${name}</span></button>`;
  }).join('');
  const explained = parts.map(([name, what], i) => `<li id="part${i}"><button type="button">${name}</button><p>${what}</p></li>`).join('');
  const bar = modes(language).map(m => `<li><a href="${m.href}" data-key="${m.key}"><span class="round"><img src="${url(`icons/${modeIcons[m.key]}.svg`)}" alt="" width="26" height="26"></span><span class="label">${esc(m.name)}</span><kbd>${m.key}</kbd></a></li>`).join('');
  const contents = book.chapters.map((c, i) => `<li><a class="thumb" href="${chapterUrl(language, i)}" tabindex="-1" aria-hidden="true"><img src="${pictureUrl(language, 'chapter-' + chapters[i])}" alt="" width="480" height="300" loading="lazy"></a><div><h3><a href="${chapterUrl(language, i)}">${esc(c.title)}</a></h3>${c.sections.length > 1 ? `<p>${c.sections.filter(s => s.title).map(s => `<a href="${chapterUrl(language, i)}#${s.id}">${esc(s.title.replace(/ \([A-Z]\)/g, '').replace(/^\d+\. /, ''))}</a>`).join(' ')}</p>` : `<p>${esc(t.about[chapters[i]])}</p>`}</div></li>`).join('');
  return layout(language, {
    title: book.title, description: t.description, path: '', home: true,
    body: `<section class="hero">
<h1>${esc(book.title)}</h1>
<div class="lead">${intro}</div>
<p class="actions"><a class="button" href="${chapterUrl(language, 1)}">${esc(t.start)}</a><button type="button" class="button search">${esc(t.searchLong)}</button></p>
<div class="town"></div>
</section>
<section class="framed screen">
<h2>${esc(t.screenTitle)}</h2>
<p>${esc(t.screenText)}</p>
<div class="split"><div class="picture">${image(language, 'screen', t.screenAlt).replace(/sizes="[^"]*"/, 'sizes="(max-width: 1000px) 94vw, 900px"')}${spots}</div>
<ol class="parts">${explained}</ol></div>
</section>
<section class="framed modes">
<h2>${esc(t.modesTitle)}</h2>
<p>${esc(t.modesText)}</p>
<ul class="iconbar">${bar}</ul>
</section>
<section class="framed contents">
<h2>${esc(t.contentsTitle)}</h2>
<ol>${contents}</ol>
</section>`,
  });
}

function chapter(language, i) {
  const t = text[language], book = books[language], c = book.chapters[i];
  const step = (k, rel, label) => book.chapters[k] ? `<a rel="${rel}" href="${chapterUrl(language, k)}"><span>${label}</span>${esc(book.chapters[k].title)}</a>` : '<span></span>';
  const body = c.sections.map(s => s.title === null ? render(language, s.tokens)
    : `<section id="${s.id}"><h2>${titleHtml(s.title)} <a class="link" href="#${s.id}" aria-label="${esc(t.link)}: ${esc(s.title)}">#</a></h2>\n${render(language, s.tokens)}</section>\n`).join('');
  return layout(language, {
    title: `${c.title} – ${t.short}`, path: `${chapters[i]}/`, current: i,
    description: `${c.title}: ${c.sections.filter(s => s.title).map(s => s.title.replace(/^\d+\. /, '')).join(', ') || t.about[chapters[i]]}`.slice(0, 300),
    body: `<article class="framed"><h1>${esc(c.title)}</h1>\n<div class="text">${body}</div></article>
<nav class="steps" aria-label="${t.steps}">${step(i - 1, 'prev', t.previous)}${step(i + 1, 'next', t.next)}</nav>`,
  });
}

/** What the search looks through: a record per section, its text without markup. */
function index(language) {
  const words = tokens => tokens.filter(t => t.type === 'inline').map(t => plain(t.children)).join(' ').replace(/\s+/g, ' ').trim();
  return books[language].chapters.flatMap((c, i) => c.sections.filter(s => s.title || s.tokens.length).map(s => ({
    t: s.title ?? c.title, c: s.title ? c.title : '', u: `${chapterUrl(language, i)}${s.id ? '#' + s.id : ''}`, x: words(s.tokens),
  })));
}

function write(path, content) {
  mkdirSync(dirname(join(dist, path)), { recursive: true });
  writeFileSync(join(dist, path), content);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const folder of ['fonts', 'art', 'icons']) cpSync(join(root, 'site', folder), join(dist, folder), { recursive: true });
cpSync(join(root, 'content/pictures'), join(dist, 'pictures'), { recursive: true });
write('style.css', readFileSync(join(root, 'site/fonts.css'), 'utf8') + readFileSync(join(root, 'site/style.css'), 'utf8'));
for (const file of ['site.js', 'icon.svg']) write(file, readFileSync(join(root, 'site', file)));
for (const l of languages) {
  write(`${l}/index.html`, home(l));
  chapters.forEach((_, i) => write(`${l}/${chapters[i]}/index.html`, chapter(l, i)));
  write(`search.${l}.json`, JSON.stringify(index(l)));
}
// the site's root: the reader's language
const choices = languages.map(l => `<a href="${url(l + '/')}" lang="${l}" hreflang="${l}">${esc(books[l].title)}</a>`).join('<br>');
write('index.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(books.en.title)}</title><meta name="description" content="${esc(text.en.description)}">
<script>{let l;try{l=localStorage.getItem('language')}catch{}const known=${JSON.stringify(languages)};if(!known.includes(l))l=(navigator.languages||[]).map(x=>x.slice(0,2)).find(x=>known.includes(x))||'en';location.replace('${site.base}'+l+'/')}</script>
<link rel="stylesheet" href="${url('style.css')}"></head><body class="choose"><p>${choices}</p></body></html>`);
write('404.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found</title><link rel="stylesheet" href="${url('style.css')}"></head><body class="choose"><p>${languages.map(l => esc(text[l].notFound)).join('<br>')}</p><p>${choices}</p></body></html>`);
write('.nojekyll', '');
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${languages.flatMap(l => ['', ...chapters.map(c => c + '/')].map(p => `<url><loc>${site.origin}${url(`${l}/${p}`)}</loc></url>`)).join('')}</urlset>\n`);

// every link inside the site leads somewhere
const pages = new Map();
const walk = d => readdirSync(d, { withFileTypes: true }).forEach(e => e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.html') && pages.set(join(d, e.name), readFileSync(join(d, e.name), 'utf8')));
walk(dist);
for (const [file, html] of pages)
  for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^https?:/.test(link)) continue;
    const [path, hash] = link.split('#');
    let target = path ? join(dist, path.slice(site.base.length)) : file;
    if (path.endsWith('/')) target = join(target, 'index.html');
    if (!existsSync(target)) problems.push(`${file.slice(dist.length)}: ${link} leads nowhere`);
    else if (hash && !pages.get(target)?.includes(`id="${hash}"`)) problems.push(`${file.slice(dist.length)}: ${link} has no such place`);
  }
const told = [...new Set(problems)];
console.log(`${pages.size} pages, ${told.length} problems`);
for (const p of told) console.error('  ' + p);
if (told.length && !process.argv.includes('--draft')) process.exit(1);
