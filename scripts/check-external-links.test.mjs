import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import test from 'node:test';
import { promisify } from 'node:util';

test('build reports missing and blocked links without failing or rechecking fragments', async t => {
  const calls = [];
  const server = createServer((req, res) => {
    calls.push(req.url);
    if (req.url === '/moved') res.writeHead(302, { location: '/ok' });
    else res.writeHead(({ '/ok': 200, '/blocked': 403 })[req.url] ?? 404);
    res.end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  await mkdir('_temp', {recursive: true});
  const dir = await mkdtemp('_temp/link-check-');
  t.after(() => rm(dir, {recursive: true, force: true}));
  await mkdir(`${dir}/nested`);
  await writeFile(`${dir}/index.html`, `<a href="${origin}/moved">Moved</a><a href="${origin}/gone?a=1&amp;b=2#one">Gone</a><a href="/internal/">Internal</a>`);
  await writeFile(`${dir}/nested/index.html`, `<a href="${origin}/gone?a=1&amp;b=2#two">Gone again</a><a href="${origin}/blocked">Blocked</a><a href="mailto:test@example.com">Mail</a>`);
  const run = await promisify(execFile)('npm', ['run', '--if-present', 'postbuild', '--', dir]);
  assert.match(run.stderr, /warning: missing \(404\).*\/gone\?a=1&b=2/i);
  assert.match(run.stderr, /warning: unverified \(403\).*\/blocked.*nested\/index\.html/i);
  assert.match(run.stdout, /3 external URLs: 1 reachable, 1 missing, 1 unverified/);
  assert.deepEqual(calls.sort(), ['/blocked', '/gone?a=1&b=2', '/moved', '/ok']);
});
