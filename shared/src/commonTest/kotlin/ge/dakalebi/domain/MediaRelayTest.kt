package ge.dakalebi.domain

import ge.dakalebi.domain.service.relayedMediaUrl
import ge.dakalebi.domain.service.withStartFragment
import kotlin.test.Test
import kotlin.test.assertEquals

/** What the page loads videos and stills from while cdn.formula.ge has an expired certificate. */
class MediaRelayTest {

    private val endpoint = "https://dakalebi-media.example.workers.dev/media/"
    private val file = "tvseries/series_1/season_16/episode_75/d3c68e02-f688-47c7-ab3f-35681de7134d.mp4"

    @Test
    fun a_cdn_link_goes_through_the_relay_with_the_same_path() {
        assertEquals(endpoint + file, relayedMediaUrl("https://cdn.formula.ge/$file", endpoint))
    }

    @Test
    fun a_plain_http_cdn_link_goes_through_the_relay_too() {
        assertEquals(endpoint + file, relayedMediaUrl("http://cdn.formula.ge/$file", endpoint))
    }

    /** Many season 15 and 16 files sit at the CDN's root, not under `tvseries/`. */
    @Test
    fun a_video_at_the_cdn_root_goes_through_the_relay() {
        val name = "b71c4f76-0731-417b-affa-fdde4879cf6f_1000000_16_01_Georgian_300.mp4"
        assertEquals(endpoint + name, relayedMediaUrl("https://cdn.formula.ge/$name", endpoint))
    }

    /** Season 16 stores some file names with raw spaces; the browser encodes them on load. */
    @Test
    fun the_file_name_is_kept_exactly() {
        val name = "tvseries/series_1/season_16/episode_01/78d9_CHCD SE16 E 1 HD.mp4"
        assertEquals(endpoint + name, relayedMediaUrl("https://cdn.formula.ge/$name", endpoint))
    }

    /** Every still type in the catalog, `.JPG` included. */
    @Test
    fun stills_go_through_the_relay() {
        listOf("a.jpg", "a.JPG", "a.jpeg", "a.png", "a.webp").forEach { name ->
            val path = "tvseries/series_1/season_15/episode_5/$name"
            assertEquals(endpoint + path, relayedMediaUrl("https://cdn.formula.ge/$path", endpoint), name)
        }
    }

    @Test
    fun the_start_fragment_still_applies_after_the_relay() {
        assertEquals(
            "$endpoint$file#t=754",
            withStartFragment(relayedMediaUrl("https://cdn.formula.ge/$file", endpoint), 754),
        )
    }

    @Test
    fun a_fragment_already_on_the_link_is_kept() {
        assertEquals("$endpoint$file#t=60", relayedMediaUrl("https://cdn.formula.ge/$file#t=60", endpoint))
    }

    /** The worker would answer 404 for these, so they keep Formula's address. */
    @Test
    fun links_off_the_cdn_and_other_file_types_stay_as_they_are() {
        listOf(
            "https://example.invalid/1.mp4",
            "https://ge.cdn.formula.ge/$file",
            "https://cdn.formula.ge.example.com/$file",
            "https://cdn.formula.ge:8443/$file",
            "https://cdn.formula.ge/tvseries/series_1/season_10/episode_54/50ec4dfd.",
            "https://cdn.formula.ge/tvseries/a.gif",
            "https://cdn.formula.ge/",
        ).forEach { url -> assertEquals(url, relayedMediaUrl(url, endpoint), url) }
    }

    @Test
    fun without_an_endpoint_every_link_stays_as_it_is() {
        assertEquals("https://cdn.formula.ge/$file", relayedMediaUrl("https://cdn.formula.ge/$file", endpoint = null))
    }
}
