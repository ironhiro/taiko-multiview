import { describe, expect, it } from 'vitest';
import { thumbnailSizes, thumbnailSourcesOf } from './thumbnails';

/** The width, in image pixels, of each candidate in a `srcset`, narrowest first. */
function widthsOf(srcSet: string | undefined): number[] {
  return (srcSet ?? '').split(', ').map((candidate) => Number(candidate.split(' ')[1].replace('w', '')));
}

/**
 * The candidate a browser takes for a picture drawn `drawnWidth` CSS px wide on a screen of
 * `density`: the narrowest whose width, over `sizes`, reaches the density (Chromium and
 * WebKit both did so for every width tried, 2026-12-01).
 */
function chosen(srcSet: string, drawnWidth: number, density: number): string {
  const slot = Number.parseFloat(thumbnailSizes(drawnWidth, density));
  const candidates = srcSet.split(', ').map((candidate) => {
    const [url, width] = candidate.split(' ');
    return { url, width: Number(width.replace('w', '')) };
  });
  const enough = candidates.find((candidate) => candidate.width / slot >= density);
  return (enough ?? candidates[candidates.length - 1]).url;
}

describe('thumbnailSourcesOf', () => {
  it("offers a live broadcast's smaller sizes, keeping the frame it names", () => {
    const sources = thumbnailSourcesOf({
      videoId: 'yYU0WP9_Kb8',
      thumbnailUrl: 'https://i.ytimg.com/vi/yYU0WP9_Kb8/maxresdefault.jpg?v=41',
    });

    expect(sources.src).toBe('https://i.ytimg.com/vi/yYU0WP9_Kb8/maxresdefault.jpg?v=41');
    expect(sources.srcSet).toBe(
      'https://i.ytimg.com/vi/yYU0WP9_Kb8/mqdefault.jpg?v=41 320w, ' +
        'https://i.ytimg.com/vi/yYU0WP9_Kb8/hqdefault.jpg?v=41 480w, ' +
        'https://i.ytimg.com/vi/yYU0WP9_Kb8/sddefault.jpg?v=41 640w, ' +
        'https://i.ytimg.com/vi/yYU0WP9_Kb8/maxresdefault.jpg?v=41 1280w',
    );
  });

  it('offers nothing larger than the size the server sent, which may be the largest there is', () => {
    const sources = thumbnailSourcesOf({
      videoId: 'abc',
      thumbnailUrl: 'https://i.ytimg.com/vi/abc/sddefault.jpg',
    });

    expect(widthsOf(sources.srcSet)).toEqual([320, 480, 640]);
  });

  it("keeps the RSS feed's host and the _live suffix", () => {
    const sources = thumbnailSourcesOf({
      videoId: 'abc',
      thumbnailUrl: 'https://i3.ytimg.com/vi/abc/hqdefault_live.jpg',
    });

    expect(sources.srcSet).toBe(
      'https://i3.ytimg.com/vi/abc/mqdefault_live.jpg 320w, https://i3.ytimg.com/vi/abc/hqdefault_live.jpg 480w',
    );
  });

  it("falls back to YouTube's mq and hq when the server sent no thumbnail", () => {
    expect(thumbnailSourcesOf({ videoId: 'a b' })).toEqual({
      src: 'https://i.ytimg.com/vi/a%20b/hqdefault.jpg',
      srcSet: 'https://i.ytimg.com/vi/a%20b/mqdefault.jpg 320w, https://i.ytimg.com/vi/a%20b/hqdefault.jpg 480w',
    });
  });

  it('uses a URL that is not one of YouTube sizes as it is', () => {
    for (const thumbnailUrl of [
      'https://example.com/poster.jpg',
      'https://i.ytimg.com/vi_webp/abc/maxresdefault.webp',
      'https://i.ytimg.com/vi/abc/hq720.jpg',
      'https://i.ytimg.com/vi/abc/maxresdefault.jpg#frame',
    ]) {
      expect(thumbnailSourcesOf({ videoId: 'abc', thumbnailUrl })).toEqual({ src: thumbnailUrl });
    }
  });

  it('has nothing smaller to offer for mq or the 120px default', () => {
    for (const name of ['mqdefault', 'default']) {
      const thumbnailUrl = `https://i.ytimg.com/vi/abc/${name}.jpg`;
      expect(thumbnailSourcesOf({ videoId: 'abc', thumbnailUrl })).toEqual({ src: thumbnailUrl });
    }
  });
});

describe('thumbnailSizes', () => {
  const live = thumbnailSourcesOf({
    videoId: 'v',
    thumbnailUrl: 'https://i.ytimg.com/vi/v/maxresdefault.jpg?v=1',
  }).srcSet!;
  const sizeOf = (drawnWidth: number, density: number) =>
    chosen(live, drawnWidth, density).replace('https://i.ytimg.com/vi/v/', '').replace('.jpg?v=1', '');

  it('gives a full-width phone tile hq, whatever the screen density', () => {
    // iPhone SE (2x), iPhone 15 Pro (3x), Pixel 7 (2.625x), iPhone Pro Max (3x).
    expect(sizeOf(367, 2)).toBe('hqdefault');
    expect(sizeOf(381, 3)).toBe('hqdefault');
    expect(sizeOf(400, 2.625)).toBe('hqdefault');
    expect(sizeOf(418, 3)).toBe('hqdefault');
  });

  it('gives a computer the size its tiles are drawn at', () => {
    expect(sizeOf(300, 1)).toBe('mqdefault');
    expect(sizeOf(420, 1.25)).toBe('hqdefault');
    expect(sizeOf(560, 1)).toBe('sddefault');
    expect(sizeOf(1200, 1)).toBe('maxresdefault');
  });

  it('takes the next size up for a picture a pixel wider than one size', () => {
    expect(sizeOf(480, 3)).toBe('hqdefault');
    expect(sizeOf(481, 3)).toBe('sddefault');
  });

  it('never asks for less than a pixel, and reads a missing density as 1', () => {
    expect(thumbnailSizes(0, 2)).toBe('1px');
    expect(thumbnailSizes(400, 0)).toBe('400px');
    expect(thumbnailSizes(400, 0.5)).toBe('400px');
  });
});
