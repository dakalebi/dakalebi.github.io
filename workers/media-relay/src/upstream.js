/**
 * Which Formula file a relay path stands for. Kept apart from `index.js` because
 * the Workers runtime reads every named export of the main module as an entry
 * point and refuses to start on a plain value such as a string.
 */

export const MEDIA_PREFIX = '/media/';
export const MEDIA_ORIGIN = 'http://cdn.formula.ge';

/**
 * The upstream link for a request path, or null when the path is not an `.mp4`
 * under `/media/`. The path stays percent-encoded as the browser sent it, so a
 * file name with spaces reaches Formula as `%20`, the way a direct link would.
 */
export function upstreamUrl(pathname) {
  if (!pathname.startsWith(MEDIA_PREFIX)) return null;
  const path = pathname.slice(MEDIA_PREFIX.length - 1);
  if (path === '/' || path.includes('//')) return null;
  const segments = path.split('/');
  if (segments.some((segment) => segment === '.' || segment === '..')) return null;
  if (!/\.mp4$/i.test(path)) return null;
  return MEDIA_ORIGIN + path;
}
