// The preview and test server: it serves one built folder under the site's base path, and nothing outside that folder.
// ISTQB: equivalence classes (a file, a folder, a missing file, an address outside the base path) and security tests
// on path traversal: plain and encoded "..", towards a neighbour whose name starts like the served folder's.
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { PREFIX, startServer } from '../../scripts/serve.mjs';

let tmp;
let server;

/** GET a raw path (no client-side tidying of ".." as fetch would do). */
const get = (rawPath) =>
  new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port: server.address().port, path: rawPath }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ status: res.statusCode, body, type: res.headers['content-type'], location: res.headers.location }));
      })
      .on('error', reject);
  });

before(async () => {
  tmp = mkdtempSync(path.join(tmpdir(), 'oqm-serve-'));
  mkdirSync(path.join(tmp, 'dist', 'en'), { recursive: true });
  mkdirSync(path.join(tmp, 'dist-old'));
  writeFileSync(path.join(tmp, 'dist', 'index.html'), 'home page');
  writeFileSync(path.join(tmp, 'dist', 'en', 'index.html'), 'english home page');
  writeFileSync(path.join(tmp, 'dist', '404.html'), 'the missing page');
  writeFileSync(path.join(tmp, 'dist-old', 'kept.txt'), 'outside the served folder');
  writeFileSync(path.join(tmp, 'outside.txt'), 'outside the served folder');
  // the folder written with forward slashes, as a caller on Windows may write it
  server = await startServer(0, path.join(tmp, 'dist').replaceAll('\\', '/'));
});

after(async () => {
  await new Promise((done) => server.close(done));
  rmSync(tmp, { recursive: true, force: true });
});

test('serves a file and a folder of the given built folder under the base path', async () => {
  const home = await get(`${PREFIX}index.html`);
  assert.equal(home.status, 200);
  assert.equal(home.body, 'home page');
  assert.match(home.type, /^text\/html/);
  assert.equal((await get(PREFIX)).body, 'home page');
  assert.equal((await get(`${PREFIX}en/`)).body, 'english home page');
  assert.equal((await get(`${PREFIX}en`)).body, 'english home page');
});

test('a missing file and an address outside the base path get the 404 page', { skip: PREFIX === '/' && 'the site sits at a domain root' }, async () => {
  for (const p of [`${PREFIX}khong-co.html`, '/index.html', '/khac/index.html']) {
    const r = await get(p);
    assert.equal(r.status, 404, p);
    assert.equal(r.body, 'the missing page', p);
  }
  const rootHit = await get('/');
  assert.equal(rootHit.status, 302);
  assert.equal(rootHit.location, PREFIX);
});

test('security: nothing outside the served folder is given out, however the ".." is written', async () => {
  const attempts = [
    `${PREFIX}../outside.txt`,
    `${PREFIX}..%2foutside.txt`,
    `${PREFIX}..%2Fdist-old/kept.txt`, // a neighbour whose name starts like the served folder's
    `${PREFIX}..%5cdist-old%5ckept.txt`,
    `${PREFIX}%2e%2e%2fdist-old%2fkept.txt`,
    `${PREFIX}en/..%2f..%2fdist-old/kept.txt`,
    `${PREFIX}..%2f..%2f..%2f..%2f..%2f..%2fWindows/win.ini`,
  ];
  for (const p of attempts) {
    const r = await get(p);
    assert.equal(r.status, 404, p);
    assert.doesNotMatch(r.body, /outside the served folder|\[fonts\]/, p);
  }
});
