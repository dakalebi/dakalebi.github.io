import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import worker from '../src/index.js';
import { isImagePath, upstreamUrl } from '../src/upstream.js';

const HOST = 'https://dakalebi-media.example.workers.dev';
const FILE = '/tvseries/series_1/season_16/episode_75/d3c68e02-f688-47c7-ab3f-35681de7134d.mp4';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Stands in for Formula: records each call and answers with [answer]. */
function formula(answer) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return calls;
}

function request(path, init = {}) {
  return worker.fetch(new Request(`${HOST}${path}`, init));
}

test('maps a media path to the same path on Formula over http', () => {
  assert.equal(upstreamUrl(`/media${FILE}`), `http://cdn.formula.ge${FILE}`);
});

test('keeps the file name encoded as the browser sent it', () => {
  const path = '/media/tvseries/series_1/season_16/episode_01/78d9_CHCD%20SE16%20E%201%20HD.mp4';
  assert.equal(
    upstreamUrl(path),
    'http://cdn.formula.ge/tvseries/series_1/season_16/episode_01/78d9_CHCD%20SE16%20E%201%20HD.mp4',
  );
});

test('relays only videos and stills under /media/', () => {
  for (const path of [
    '/',
    '/media/',
    '/media',
    FILE,
    '/media/tvseries/a.gif',
    '/media/tvseries/a.svg',
    '/media/tvseries/a.html',
    '/media/tvseries/a.mp4.html',
    '/media/tvseries/a.jpg.html',
    '/media/tvseries/a.',
    '/media//evil.example/a.mp4',
    '/media/tvseries/../a.mp4',
    '/media/./a.jpg',
    '/playlist.m3u',
  ]) {
    assert.equal(upstreamUrl(path), null, path);
  }
  for (const name of ['A.MP4', 'a.jpg', 'a.JPG', 'a.jpeg', 'a.png', 'a.webp']) {
    assert.equal(upstreamUrl(`/media/tvseries/${name}`), `http://cdn.formula.ge/tvseries/${name}`, name);
  }
});

test('relays a video at the CDN root, where many season 15 and 16 files are', () => {
  assert.equal(
    upstreamUrl('/media/b71c_1000000_16_01_Georgian_300.mp4'),
    'http://cdn.formula.ge/b71c_1000000_16_01_Georgian_300.mp4',
  );
});

test('tells stills from videos', () => {
  assert.equal(isImagePath('/media/tvseries/a.JPG'), true);
  assert.equal(isImagePath('/media/tvseries/a.webp'), true);
  assert.equal(isImagePath(`/media${FILE}`), false);
});

test('serves a still with its type and a day of browser caching', async () => {
  const still = '/tvseries/series_1/season_15/episode_5/1fbb_n.jpg';
  const calls = formula(new Response('jpg', {
    status: 200,
    headers: { 'content-type': 'image/jpeg', 'content-length': '3', 'cache-control': 'max-age=31536000' },
  }));

  const response = await request(`/media${still}`);

  assert.equal(calls[0].url, `http://cdn.formula.ge${still}`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/jpeg');
  assert.equal(response.headers.get('cache-control'), 'private, max-age=86400');
  assert.equal(await response.text(), 'jpg');
});

test('passes the byte range on and the partial answer back', async () => {
  const calls = formula(new Response('ab', {
    status: 206,
    headers: {
      'content-type': 'video/mp4',
      'content-length': '2',
      'content-range': 'bytes 0-1/407815387',
      'accept-ranges': 'bytes',
      etag: '"5f1dbb53-184ec4db"',
      'last-modified': 'Sun, 26 Jul 2020 17:20:19 GMT',
      'set-cookie': 'session=1',
      server: 'XSG-CDN',
    },
  }));

  const response = await request(`/media${FILE}`, { headers: { range: 'bytes=0-1', cookie: 'a=b' } });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `http://cdn.formula.ge${FILE}`);
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.cache, 'no-store');
  assert.equal(calls[0].init.headers.get('range'), 'bytes=0-1');
  assert.equal(calls[0].init.headers.get('cookie'), null);

  assert.equal(response.status, 206);
  assert.equal(await response.text(), 'ab');
  assert.equal(response.headers.get('content-type'), 'video/mp4');
  assert.equal(response.headers.get('content-range'), 'bytes 0-1/407815387');
  assert.equal(response.headers.get('accept-ranges'), 'bytes');
  assert.equal(response.headers.get('etag'), '"5f1dbb53-184ec4db"');
  assert.equal(response.headers.get('set-cookie'), null);
  assert.equal(response.headers.get('server'), null);
  assert.equal(response.headers.get('cache-control'), 'private, max-age=3600');
});

test('answers a HEAD with the headers and no body', async () => {
  const calls = formula(new Response(null, {
    status: 200,
    headers: { 'content-type': 'video/mp4', 'content-length': '407815387' },
  }));

  const response = await request(`/media${FILE}`, { method: 'HEAD' });

  assert.equal(calls[0].init.method, 'HEAD');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-length'), '407815387');
  assert.equal(await response.text(), '');
});

test('passes on a missing file and an unsatisfiable range', async () => {
  formula(new Response('gone', { status: 404 }));
  assert.equal((await request(`/media${FILE}`)).status, 404);

  formula(new Response(null, { status: 416, headers: { 'content-range': 'bytes */407815387' } }));
  const response = await request(`/media${FILE}`, { headers: { range: 'bytes=999999999999-' } });
  assert.equal(response.status, 416);
  assert.equal(response.headers.get('content-range'), 'bytes */407815387');
});

test('answers 502 when Formula fails or does not answer', async () => {
  formula(new Response('oops', { status: 500 }));
  assert.equal((await request(`/media${FILE}`)).status, 502);

  formula(new Response(null, { status: 301, headers: { location: 'https://evil.example/' } }));
  assert.equal((await request(`/media${FILE}`)).status, 502);

  formula(new TypeError('network'));
  assert.equal((await request(`/media${FILE}`)).status, 502);
});

test('answers 404 and 405 without calling Formula', async () => {
  const calls = formula(new Response('should not be called'));

  assert.equal((await request('/media/tvseries/a.gif')).status, 404);
  assert.equal((await request('/')).status, 404);
  const post = await request(`/media${FILE}`, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
  assert.equal(calls.length, 0);
});
