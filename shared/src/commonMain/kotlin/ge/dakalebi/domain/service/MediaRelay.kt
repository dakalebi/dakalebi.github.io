package ge.dakalebi.domain.service

/**
 * The media relay worker's `/media/` address (`workers/media-relay`), or null to
 * load Formula's links directly.
 *
 * Since 9 December 2026 cdn.formula.ge presents an expired certificate. Browsers,
 * AirPlay receivers and TVs refuse its https links, and a page cannot tell them to
 * skip the check, so every episode and every still failed to load. The worker
 * fetches the same file over plain http and serves it from an https address with
 * a valid certificate, byte ranges included.
 *
 * Temporary: once Formula serves a valid certificate again, set this to null and
 * delete the worker (see its README).
 */
val MEDIA_RELAY_ENDPOINT: String? = "https://dakalebi-media.bachanamosulishvili.workers.dev/media/"

/** Formula's CDN, the only host the relay fetches from. */
private val RELAYED_PREFIXES = listOf("https://cdn.formula.ge/", "http://cdn.formula.ge/")

/** The file types the worker relays: videos and the catalog's stills. It answers 404 for the rest. */
private val RELAYED_EXTENSIONS = listOf(".mp4", ".jpg", ".jpeg", ".png", ".webp")

/**
 * The address a `<video>` or `<img>` should load [url] from: through the relay at
 * [endpoint] for a video or still on Formula's CDN, and [url] itself for anything
 * else or when [endpoint] is null.
 *
 * Only what the page loads goes through here. The stored links, the quality menu,
 * the retry comparison, "Open in VLC" and "Copy link" keep Formula's own address.
 * Apply it before [withStartFragment]; a fragment already on [url] is kept.
 */
fun relayedMediaUrl(url: String, endpoint: String? = MEDIA_RELAY_ENDPOINT): String {
    if (endpoint == null) return url
    val prefix = RELAYED_PREFIXES.firstOrNull { url.startsWith(it, ignoreCase = true) } ?: return url
    val path = url.substring(prefix.length)
    val file = path.substringBefore('#').substringBefore('?')
    if (RELAYED_EXTENSIONS.none { file.endsWith(it, ignoreCase = true) }) return url
    return endpoint + path
}
