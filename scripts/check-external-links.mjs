import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createDocument } from '@mixmark-io/domino';
import pkg from '../package.json' with { type: 'json' };

const dir = process.argv[2] ?? 'dist';
const site = new URL(pkg.homepage);
const links = new Map();
let missing = 0, unverified = 0, invalid = 0;
for (const file of globSync('**/*.html', { cwd: dir }).sort()) {
  const doc = createDocument(readFileSync(join(dir, file), 'utf8'));
  const page = new URL(file, site);
  const base = URL.parse(doc.querySelector('base[href]')?.getAttribute('href') ?? '', page) ?? page;
  for (const anchor of doc.querySelectorAll('a[href], area[href]')) {
    const href = anchor.getAttribute('href');
    const url = URL.parse(href, base);
    if (!url) {
      console.warn(`[links] warning: invalid URL ${JSON.stringify(href)} in ${file}`);
      invalid++;
      continue;
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.origin === site.origin) continue;
    url.hash = '';
    if (!links.has(url.href)) links.set(url.href, file);
  }
}

async function check(url) {
  let status;
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'ConsentTheater-LinkCheck/1.0 (+https://consenttheater.org)' },
      signal: AbortSignal.timeout(10000),
    });
    status = response.status;
    await response.body?.cancel();
    if (response.ok) return;
  } catch (error) {
    status = error.cause?.code ?? error.name;
  }
  const gone = status === 404 || status === 410;
  if (gone) missing++; else unverified++;
  console.warn(`[links] warning: ${gone ? 'missing' : 'unverified'} (${status}) ${url} in ${links.get(url)}`);
}

const hosts = Object.groupBy(links.keys(), url => new URL(url).host);
const queues = Object.values(hosts).sort((a, b) => b.length - a.length).flatMap(urls => {
  const iterator = urls.values();
  return urls.length > 1 ? [iterator, iterator] : [iterator];
}).values();
await Promise.all(Array.from({ length: 16 }, async () => {
  for (const queue of queues) for (const url of queue) await check(url);
}));
console.log(`[links] ${links.size} external URLs: ${links.size - missing - unverified} reachable, ${missing} missing, ${unverified} unverified; ${invalid} invalid hrefs.`);
