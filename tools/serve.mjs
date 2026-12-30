// The site on http://localhost:4173 under its own path, built again when a file changes. HOST=0.0.0.0 shows it to the local network.
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync, watch } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, '..');
const { base } = JSON.parse(readFileSync(join(root, 'site.json'), 'utf8'));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.xml': 'application/xml' };
const build = () => spawnSync('node', [join(root, 'build.mjs'), '--draft'], { stdio: 'inherit' });
build();
let timer;
for (const folder of ['content', 'site']) watch(join(root, folder), { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(build, 200); });
createServer(async (request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  if (!path.startsWith(base)) { response.writeHead(302, { location: base }).end(); return; }
  path = normalize(path.slice(base.length - 1));
  if (path.endsWith('/')) path += 'index.html';
  try {
    const body = await readFile(join(root, 'dist', path));
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch { response.writeHead(404, { 'content-type': types['.html'] }).end(await readFile(join(root, 'dist/404.html'))); }
}).listen(4173, process.env.HOST ?? '127.0.0.1', () => console.log(`http://localhost:4173${base}`));
