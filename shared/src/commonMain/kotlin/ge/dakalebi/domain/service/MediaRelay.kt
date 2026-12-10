package ge.dakalebi.domain.service

/**
 * The media relay worker's `/media/` address (`workers/media-relay`), or null to
 * play Formula's links directly.
 *
 * Since 9 December 2026 cdn.formula.ge presents an expired certificate. Browsers,
 * AirPlay receivers and TVs refuse its https links, and a page cannot tell them to
 * skip the check, so every episode failed to load. The worker fetches the same
 * file over plain http and serves it from an https address with a valid
 * certificate, byte ranges included.
 *
 * Temporary: once Formula serves a valid certificate again, set this to null and
 * delete the worker (see its README).
 */
val MEDIA_RELAY_ENDPOINT: String? = "https://dakalebi-media.bachanamosulishvili.workers.dev/media/"

/** Formula's CDN, the only host the relay fetches from. */
private val RELAYED_PREFIXES = listOf("https://cdn.formula.ge/", "http://cdn.formula.ge/")

/**
 * The address the video element should load [url] from: through the relay at
 * [endpoint] for an `.mp4` on Formula's CDN, and [url] itself for anything else or
 * when [endpoint] is null.
 *
 * Only the element's source goes through here. The stored links, the quality menu,
 * the retry comparison, "Open in VLC" and "Copy link" keep Formula's own address.
 * Apply it before [withStartFragment]; a fragment already on [url] is kept.
 */
fun playableVideoUrl(url: String, endpoint: String? = MEDIA_RELAY_ENDPOINT): String {
    if (endpoint == null) return url
    val prefix = RELAYED_PREFIXES.firstOrNull { url.startsWith(it, ignoreCase = true) } ?: return url
    val path = url.substring(prefix.length)
    // The worker relays `.mp4` files only and answers 404 for anything else.
    val file = path.substringBefore('#').substringBefore('?')
    if (!file.endsWith(".mp4", ignoreCase = true)) return url
    return endpoint + path
}
