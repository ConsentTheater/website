import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createDocument, createWindow } from '@mixmark-io/domino';
import vm from 'node:vm';

const base = '/law/countries/';
const file = (url) => `dist${url}index.html`;
assert.ok(existsSync(file(base)), 'Build the country directory first');
const html = (url) => readFileSync(file(url), 'utf8');
const doc = (url) => createDocument(html(url));
const index = doc(base);
for (const [path, current] of [[base, 'Countries and territories'], [`${base}brazil/`, 'Brazil'], [`${base}united-states/california/`, 'California']]) {
  const page = doc(path);
  const trail = page.querySelector('main nav[aria-label="Breadcrumb"] ol');
  assert.equal(trail?.querySelector('a')?.getAttribute('href'), '/law/', path);
  assert.equal(trail.querySelector('[aria-current="page"]').textContent.trim(), current, path);
  if (current === 'California') assert.ok(trail.querySelector(`a[href="${base}united-states/"]`));
  assert.ok(page.querySelector('main header p.uppercase + h1'), path);
  for (const link of Array.from(page.querySelectorAll('main article a[href]'))) {
    const external = new URL(link.href, 'https://consenttheater.org').origin !== 'https://consenttheater.org';
    assert.equal(link.getAttribute('target') === '_blank', external, link.href);
    if (external) for (const rel of ['external', 'noopener']) assert.ok(link.rel.split(/\s+/).includes(rel), link.href);
  }
}
const rows = Array.from(index.querySelectorAll('[data-place]'));
assert.equal(rows.length, 301, '249 ISO countries/areas, Kosovo, 50 states and DC');
assert.equal(new Set(rows.map(r => r.id)).size, rows.length);
assert.equal(new Set(rows.map(r => r.querySelector('a').getAttribute('href'))).size, rows.length);
const states = doc(`${base}united-states/`);
assert.equal(states.querySelectorAll('[data-place]').length, 51);
assert.equal(index.querySelectorAll('[data-place][data-topic]').length, rows.length);
assert.ok(doc('/law/').querySelector(`main a[href="${base}"]`));
const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
let pages = 0;
for (const row of rows) {
  const href = row.querySelector('a')?.getAttribute('href');
  assert.ok(href?.startsWith(base), row.id);
  const page = doc(href);
  const main = page.querySelector('main');
  assert.equal(main.querySelectorAll('h1').length, 1, href);
  assert.ok(main.querySelector('ul li a[href^="https://"], ul li a[href^="http://"]'), `Missing cited law or guidance: ${href}`);
  assert.ok(existsSync(`dist${href.slice(0, -1)}.md`), href);
  assert.equal(new URL(page.querySelector('link[rel=canonical]').getAttribute('href')).pathname, href);
  assert.ok(existsSync(`dist${new URL(page.querySelector('meta[property="og:image"]').getAttribute('content')).pathname}`));
  assert.equal(sitemap.includes(`https://consenttheater.org${href}</loc>`), !page.querySelector('meta[name=robots][content*=noindex]'), href);
  pages++;
}
const window = createWindow(html(base));
const document = window.document;
const script = document.querySelector('script[data-law-filter]');
assert.ok(script, 'Directory filter must run on the built page');
vm.runInNewContext(script.textContent, {document});
const input = document.querySelector('input[type=search]');
const select = document.querySelector('select');
const topic = document.querySelector('[name=topic]');
const visible = () => Array.from(document.querySelectorAll('[data-place]')).filter(el => !el.hasAttribute('hidden'));
function update(control, value, event) {
  control.value = value;
  control.dispatchEvent(new window.Event(event, {bubbles: true}));
}
update(input, 'california', 'input');
assert.deepEqual(visible().map(el => el.id), ['US-CA']);
update(select, 'Africa', 'change');
assert.equal(visible().length, 0);
assert.match(document.querySelector('[role=status]').textContent, /no matches/i);
update(input, '', 'input');
assert.ok(visible().some(el => el.id === 'KE'));
assert.ok(!visible().some(el => el.id === 'US-CA'));
update(select, '', 'change');
assert.equal(visible().length, rows.length);
update(topic, 'Cookies and tracking', 'change');
assert.ok(visible().some(row => row.id === 'BT') && visible().every(row => row.getAttribute('data-topic') === 'Cookies and tracking'));
assert.ok(!visible().some(row => row.id === 'AF'));
update(select, 'Asia', 'change');
assert.ok(visible().some(row => row.id === 'BT') && !visible().some(row => row.id === 'BR'));
update(topic, '', 'change');
update(select, '', 'change');
update(input, 'ccpa', 'input');
assert.ok(visible().some(el => el.id === 'US-CA'));
update(input, 'LGPD', 'input');
assert.ok(visible().some(el => el.id === 'BR'), 'Find Brazil by the common name of its privacy law');
console.log(`Verified ${pages} sourced pages, state navigation and combined search, region and topic filters.`);
