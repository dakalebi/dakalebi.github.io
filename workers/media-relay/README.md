# Media relay worker

A temporary Cloudflare Worker that relays Formula's episode files and stills
while `cdn.formula.ge` serves an expired certificate.

```
GET /media/tvseries/series_1/season_16/episode_75/<file>.mp4   (Range: bytes=0-1)
→ http://cdn.formula.ge/tvseries/series_1/season_16/episode_75/<file>.mp4
→ 206 video/mp4, Content-Range: bytes 0-1/407815387
```

- **Why it exists.** Since 9 December 2026 `cdn.formula.ge` presents a ZeroSSL
  certificate that has expired, although a valid Let's Encrypt certificate was
  already issued for it. Browsers, AirPlay receivers and TVs refuse the https
  link, and a page cannot tell them to skip the check. The files still answer on
  plain http, but the site is https, and browsers upgrade a plain http video or
  image back to https before loading it.
- **Formula's files only.** The upstream host is fixed, and only `.mp4` videos
  and `.jpg`, `.jpeg`, `.png` and `.webp` stills under `/media/` are relayed, in
  any letter case. Everything else is a 404. Three stills in the catalog have no
  extension; they keep the site's gradient stand-in.
- **Byte ranges.** `Range`, `If-Range`, `If-None-Match` and `If-Modified-Since`
  go to Formula, and the 200, 206, 304, 404 or 416 comes back with its type,
  length, range and ETag. Seeking, the iPhone's player and AirPlay work as with
  a direct link. Any other answer from Formula is a 502.
- **Nothing is stored.** Every request goes to Formula, and Cloudflare's cache is
  told not to keep the answer. The browser may cache a video for an hour and a
  still for a day.

The site sends videos and stills here while `MEDIA_RELAY_ENDPOINT` in
`MediaRelay.kt` (package `ge.dakalebi.domain.service`: `:shared` on master,
`:domain` on the redesign) is set to
`https://dakalebi-media.bachanamosulishvili.workers.dev/media/`. Only links on
`cdn.formula.ge` are rewritten. The stored links, "Open in VLC" and "Copy link"
keep Formula's own address.

## Turning it off

Once `cdn.formula.ge` serves a valid certificate again:

1. Set `MEDIA_RELAY_ENDPOINT` to `null` and merge that.
2. Delete the worker in the Cloudflare dashboard, or with `npx wrangler delete`
   from this folder.
3. Delete this folder.

To check the certificate:

```bash
curl -sS -o /dev/null -w "%{http_code}\n" -r 0-1 "https://cdn.formula.ge/tvseries/series_1/season_16/episode_75/d3c68e02-f688-47c7-ab3f-35681de7134d.mp4"
```

`206` means it is fixed. A certificate error means the relay is still needed.

## Test

No dependencies. Needs Node 18+.

```bash
node --test
```

CI does not run it, so run it by hand.

## Deploy

Nothing deploys the worker automatically. It runs on the free plan in the
owner's Cloudflare account, next to the VLC playlist worker. Log in once in the
browser, then deploy from this folder:

```bash
npx wrangler login
```

```bash
npx wrangler deploy
```

From another account it prints a different address,
`https://dakalebi-media.<your-subdomain>.workers.dev`; that address plus
`/media/` would then have to go into `MEDIA_RELAY_ENDPOINT`.
