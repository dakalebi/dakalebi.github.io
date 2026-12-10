/**
 * Relays Formula's episode files while cdn.formula.ge serves an expired
 * certificate.
 *
 * On 9 December 2026 cdn.formula.ge started presenting a ZeroSSL certificate that
 * had expired, although a valid Let's Encrypt one had already been issued for it.
 * Browsers, AirPlay receivers and TVs all refuse the https link, and a page cannot
 * tell them to skip the check. The files still answer on plain http, but the site
 * is https, and browsers upgrade a plain http video back to https before loading
 * it. The same goes for the episode stills. So both go through here instead:
 *
 *   GET /media/tvseries/series_1/season_16/episode_75/<file>.mp4
 *   → http://cdn.formula.ge/tvseries/series_1/season_16/episode_75/<file>.mp4
 *
 * The answer comes back from an https address with a valid certificate, byte
 * ranges and all, so seeking, the iPhone's player and AirPlay work as before.
 *
 * - **Formula's files only.** The upstream host is fixed and only `.mp4` videos
 *   and `.jpg`, `.jpeg`, `.png` and `.webp` stills are relayed, so this cannot
 *   fetch anything for anyone else.
 * - **Nothing is stored.** Every request goes to Formula, and Cloudflare's cache
 *   is told not to keep the answer. Browsers keep stills for a day.
 * - **Temporary.** The site sends files here only while `MEDIA_RELAY_ENDPOINT`
 *   in `MediaRelay.kt` is set. Once Formula serves a valid certificate again,
 *   set it to `null` and delete this worker.
 */

import { isImagePath, upstreamUrl } from './upstream.js';

/** What the browser sends that decides which bytes, or whether any, come back. */
const FORWARDED_REQUEST_HEADERS = ['range', 'if-range', 'if-none-match', 'if-modified-since'];

/** What the player needs from Formula's answer. Cookies and the rest stay behind. */
const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'content-length',
  'content-range',
  'accept-ranges',
  'etag',
  'last-modified',
];

/** Statuses passed on as they are. Anything else from Formula is a 502. */
const PASSED_STATUSES = new Set([200, 206, 304, 404, 416]);

function plain(status, message, headers = {}) {
  return new Response(`${message}\n`, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', ...headers },
  });
}

function pick(from, names) {
  const out = new Headers();
  for (const name of names) {
    const value = from.get(name);
    if (value !== null) out.set(name, value);
  }
  return out;
}

export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    const upstream = upstreamUrl(pathname);
    if (upstream === null) return plain(404, 'not found');
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return plain(405, 'method not allowed', { allow: 'GET, HEAD' });
    }

    let answer;
    try {
      answer = await fetch(upstream, {
        method: request.method,
        headers: pick(request.headers, FORWARDED_REQUEST_HEADERS),
        cache: 'no-store',
      });
    } catch {
      return plain(502, 'cdn.formula.ge did not answer');
    }
    if (!PASSED_STATUSES.has(answer.status)) {
      return plain(502, `cdn.formula.ge answered ${answer.status}`);
    }

    const headers = pick(answer.headers, FORWARDED_RESPONSE_HEADERS);
    // The browser may keep it; Cloudflare's edge may not (see the file comment).
    // A still never changes and a page shows dozens, so it is kept longer.
    headers.set('cache-control', isImagePath(pathname) ? 'private, max-age=86400' : 'private, max-age=3600');
    headers.set('x-content-type-options', 'nosniff');
    return new Response(request.method === 'HEAD' ? null : answer.body, {
      status: answer.status,
      headers,
    });
  },
};
