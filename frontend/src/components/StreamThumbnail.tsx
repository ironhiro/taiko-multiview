import { useLayoutEffect, useRef, useState } from 'react';
import { thumbnailSizes, thumbnailSourcesOf } from '../lib/thumbnails';
import type { LiveStream } from '../lib/types';

/**
 * A stream's thumbnail, no larger than the picture it is drawn as (lib/thumbnails.ts). The
 * image is given no URL until it has been measured, so the browser chooses once, from the
 * true width, and does not fetch a size only to drop it.
 *
 * It follows the picture as it grows - the tile 크게 보기 makes large wants a larger
 * thumbnail - but not as it shrinks: the larger one is already there. `still` stops it
 * following, for a cover that has faded out and would only fetch what no one sees.
 */
export function StreamThumbnail({
  stream,
  className,
  loading,
  still,
}: {
  stream: Pick<LiveStream, 'videoId' | 'thumbnailUrl'>;
  className: string;
  loading?: 'lazy';
  still?: boolean;
}) {
  const sources = thumbnailSourcesOf(stream);
  const imageRef = useRef<HTMLImageElement>(null);
  const widest = useRef(0);
  const [sizes, setSizes] = useState<string>();
  const measurable = sources.srcSet !== undefined && typeof ResizeObserver !== 'undefined';

  useLayoutEffect(() => {
    const image = imageRef.current;
    if (!image || !measurable || still) {
      return;
    }

    const measure = () => {
      const width = image.offsetWidth;
      if (width <= widest.current) {
        return;
      }
      widest.current = width;
      setSizes(thumbnailSizes(width, window.devicePixelRatio));
    };
    // Not measured here but when the observer first reports, after the page's layout has
    // settled: 크게 보기 lays its grid out only once the wall has measured its own box, in an
    // effect after this one, and a thumbnail measured before that took a small tile's size
    // and then, a moment later, the large tile's too.
    const observer = new ResizeObserver(measure);
    observer.observe(image);
    return () => observer.disconnect();
  }, [measurable, still]);

  // Without a way to measure, or nothing to choose from, the URL as it is: what tiles
  // showed before they chose.
  if (!measurable) {
    return <img ref={imageRef} className={className} src={sources.src} alt="" loading={loading} decoding="async" />;
  }

  // `sizes` and `srcSet` before `src`, so none of them reaches the image without the others.
  return (
    <img
      ref={imageRef}
      className={className}
      sizes={sizes}
      srcSet={sizes ? sources.srcSet : undefined}
      src={sizes ? sources.src : undefined}
      alt=""
      loading={loading}
      decoding="async"
    />
  );
}
