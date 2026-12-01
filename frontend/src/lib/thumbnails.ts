/**
 * Which of a stream's YouTube thumbnails a tile asks for. The API hands over the largest it
 * has - the 1280×720 `maxresdefault`, 150-300KB a frame on a live broadcast - and nine of
 * those were most of a first visit's bytes on a phone that draws each one at about 380 CSS
 * px. A tile is offered the sizes YouTube keeps for every video, up to the one the API
 * chose, and the browser takes the smallest as wide as the picture is drawn (`sizes`).
 *
 * Measured on the venue's broadcasts (2026-12-01): `mqdefault` 320×180 11-24KB,
 * `hqdefault` 480×360 17-37KB, `sddefault` 640×480 63-95KB, `maxresdefault` 1280×720
 * 157-327KB. `hq` and `sd` are 4:3 with the 16:9 picture letterboxed in the middle; every
 * box they are drawn in is 16:9 and covers them (`object-fit: cover`), which cuts exactly
 * the bars off, and the picture is as wide as the image, so their `w` is true of it too.
 */

export interface ThumbnailSources {
  src: string;
  /** Absent when the URL is not one of YouTube's own sizes, or there is nothing smaller. */
  srcSet?: string;
}

/** Narrowest first: what each of YouTube's sizes is called and how wide its picture is. */
const YOUTUBE_SIZES = [
  { name: 'default', width: 120 },
  { name: 'mqdefault', width: 320 },
  { name: 'hqdefault', width: 480 },
  { name: 'sddefault', width: 640 },
  { name: 'maxresdefault', width: 1280 },
] as const;

/**
 * Never offered: at 120×90 it is blurred at any tile's size, and a tile asking for less
 * than `mq` is drawn too small for the bytes it saves to matter.
 */
const SMALLEST_OFFERED = 'mqdefault';

/**
 * `https://i.ytimg.com/vi/<id>/<size>.jpg`, from the Data API, or `i1`-`i4.ytimg.com` from the
 * RSS feed; `_live` while a broadcast is on air; and `?v=` naming the frame, which YouTube
 * moves on as the broadcast goes. Host, suffix and query are kept for every size: the same
 * `?v=` asks each of them for the same frame, and lets a newer frame past the cache.
 */
const YOUTUBE_THUMBNAIL = /^(https:\/\/i\d?\.ytimg\.com\/vi\/[^/?#]+\/)([a-z]+)(_live)?\.jpg(\?[^#]*)?$/;

/**
 * The image a stream's tile shows while it has no picture of its own: the thumbnail the
 * server sent and the smaller sizes of it, or - with none sent - YouTube's `mq` and `hq`,
 * which every video has. A URL that is not one of YouTube's sizes is used as it is.
 */
export function thumbnailSourcesOf(stream: { videoId: string; thumbnailUrl?: string }): ThumbnailSources {
  if (!stream.thumbnailUrl) {
    const base = `https://i.ytimg.com/vi/${encodeURIComponent(stream.videoId)}/`;
    return {
      src: `${base}hqdefault.jpg`,
      srcSet: `${base}mqdefault.jpg 320w, ${base}hqdefault.jpg 480w`,
    };
  }

  const match = YOUTUBE_THUMBNAIL.exec(stream.thumbnailUrl);
  const sent = match ? YOUTUBE_SIZES.findIndex((size) => size.name === match[2]) : -1;
  const smallest = YOUTUBE_SIZES.findIndex((size) => size.name === SMALLEST_OFFERED);
  if (!match || sent <= smallest) {
    return { src: stream.thumbnailUrl };
  }

  const [, base, , live = '', query = ''] = match;
  const urlOf = (name: string) => `${base}${name}${live}.jpg${query}`;
  // Only sizes up to the one sent: a larger one may not exist (YouTube answers a missing
  // maxres with a grey 120×90 placeholder), and the API sends the largest there is.
  const offered = YOUTUBE_SIZES.slice(smallest, sent + 1);
  return {
    src: stream.thumbnailUrl,
    srcSet: offered.map((size) => `${urlOf(size.name)} ${size.width}w`).join(', '),
  };
}

/**
 * How many image pixels a thumbnail gets for each CSS pixel it is drawn across, whatever
 * the screen's density. It stands in for the player under a scrim for a few seconds, or
 * under the play button of a tile that waits for a tap; a phone's 3x is three times the
 * width and nine times the pixels of a picture nobody studies. At one, a phone's
 * full-width tile takes `hq` (480) instead of `maxres`, and nine of them fit a first visit
 * in well under 400KB.
 */
const IMAGE_PIXELS_PER_CSS_PIXEL = 1;

/**
 * The `sizes` that makes the browser take the smallest thumbnail at least as wide, in
 * image pixels, as the picture is drawn in CSS pixels. The browser multiplies `sizes` by
 * the screen's density before it chooses, so the density is divided out here.
 */
export function thumbnailSizes(drawnWidth: number, devicePixelRatio: number): string {
  const density = devicePixelRatio > 0 ? devicePixelRatio : 1;
  const wanted = drawnWidth * Math.min(density, IMAGE_PIXELS_PER_CSS_PIXEL);
  return `${Math.max(1, Math.ceil(wanted / density))}px`;
}
