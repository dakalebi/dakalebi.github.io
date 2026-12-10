package ge.dakalebi.domain

import ge.dakalebi.domain.service.playableVideoUrl
import ge.dakalebi.domain.service.withStartFragment
import kotlin.test.Test
import kotlin.test.assertEquals

/** The video element's source while cdn.formula.ge has an expired certificate. */
class MediaRelayTest {

    private val endpoint = "https://dakalebi-media.example.workers.dev/media/"
    private val file = "tvseries/series_1/season_16/episode_75/d3c68e02-f688-47c7-ab3f-35681de7134d.mp4"

    @Test
    fun a_cdn_link_goes_through_the_relay_with_the_same_path() {
        assertEquals(endpoint + file, playableVideoUrl("https://cdn.formula.ge/$file", endpoint))
    }

    @Test
    fun a_plain_http_cdn_link_goes_through_the_relay_too() {
        assertEquals(endpoint + file, playableVideoUrl("http://cdn.formula.ge/$file", endpoint))
    }

    /** Season 16 stores some file names with raw spaces; the browser encodes them on load. */
    @Test
    fun the_file_name_is_kept_exactly() {
        val name = "tvseries/series_1/season_16/episode_01/78d9_CHCD SE16 E 1 HD.mp4"
        assertEquals(endpoint + name, playableVideoUrl("https://cdn.formula.ge/$name", endpoint))
    }

    @Test
    fun the_start_fragment_still_applies_after_the_relay() {
        assertEquals(
            "$endpoint$file#t=754",
            withStartFragment(playableVideoUrl("https://cdn.formula.ge/$file", endpoint), 754),
        )
    }

    @Test
    fun a_fragment_already_on_the_link_is_kept() {
        assertEquals("$endpoint$file#t=60", playableVideoUrl("https://cdn.formula.ge/$file#t=60", endpoint))
    }

    @Test
    fun links_off_the_cdn_and_non_video_files_stay_as_they_are() {
        listOf(
            "https://example.invalid/1.mp4",
            "https://ge.cdn.formula.ge/$file",
            "https://cdn.formula.ge.example.com/$file",
            "https://cdn.formula.ge:8443/$file",
            "https://cdn.formula.ge/trimmer/THUMBNAIL/a.jpg",
            "https://cdn.formula.ge/",
        ).forEach { url -> assertEquals(url, playableVideoUrl(url, endpoint), url) }
    }

    @Test
    fun without_an_endpoint_every_link_stays_as_it_is() {
        assertEquals("https://cdn.formula.ge/$file", playableVideoUrl("https://cdn.formula.ge/$file", endpoint = null))
    }
}
