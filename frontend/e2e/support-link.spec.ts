import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { offline } from './support';

// 후원하기 in the credit strip. The server the tests run against has no Support:Url, as most
// have not; "with it" is that server's own answer with the field added, as it adds it.

const ADDRESS = 'https://example.com/support';
const KAKAOPAY = 'https://link.kakaopay.com/__/example';

test.beforeEach(async ({ page }) => {
  await offline(page);
});

async function withSupportUrl(page: Page, supportUrl = ADDRESS) {
  await page.route('**/api/venues', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), supportUrl } });
  });
}

type StripState = 'on air' | 'closed' | 'closed, public pages';

/** Serves `/api/live` with every venue in `state`, read at as wide a time as the strip shows. */
async function withState(page: Page, state: StripState) {
  await page.unroute(/\/api\/live$/);
  await page.route(/\/api\/live$/, async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as {
      venues: { updatedAt: string; streams: unknown[]; unmatched: unknown[]; isFallbackSource: boolean; source: string; venue?: object }[];
    };
    for (const venue of body.venues) {
      venue.updatedAt = '2026-10-28T03:59:59Z';
      venue.isFallbackSource = state === 'closed, public pages';
      venue.source = venue.isFallbackSource ? 'Public' : 'Api';
      if (state !== 'on air') {
        venue.streams = [];
        venue.unmatched = [];
        venue.venue = {
          ...venue.venue,
          state: 'OutsideHours',
          localTime: '2026-10-28T23:00:00+09:00',
          opensAt: '2026-10-29T10:00:00+09:00',
        };
      }
    }
    await route.fulfill({ response, json: body });
  });
}

test('a server with no support address has no link in the page, and the time stays', async ({ page }) => {
  await page.goto('/?venue=taikolabs');
  await expect(page.locator('.credit__updated')).toBeVisible();
  await expect(page.locator('.credit__support, .credit__kakaopay')).toHaveCount(0);
  await expect(page.getByText('후원')).toHaveCount(0);
});

test('with one, 후원하기 in the credit strip opens it in a new tab, cut off from this page', async ({ page, context }) => {
  await withSupportUrl(page);
  await context.route(`${ADDRESS}*`, (route) => route.fulfill({ contentType: 'text/html', body: '<title>support</title>' }));
  await page.goto('/?venue=taikolabs');

  const link = page.locator('footer.credit').getByRole('link', { name: '후원하기', exact: true });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', ADDRESS);
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  // KakaoPay's button is for KakaoPay alone.
  await expect(page.locator('.credit__kakaopay')).toHaveCount(0);
  // Once on the page, and never in or over a tile.
  await expect(page.getByText('후원')).toHaveCount(1);

  const opened = context.waitForEvent('page');
  await link.click();
  const tab = await opened;
  await expect(tab).toHaveURL(ADDRESS);
  expect(await tab.evaluate(() => window.opener)).toBeNull();
  expect(new URL(page.url()).pathname).toBe('/');
});

test("a KakaoPay address gets KakaoPay's own button, the file untouched at its own size", async ({ page, context, isMobile }) => {
  await withSupportUrl(page, KAKAOPAY);
  await context.route(`${KAKAOPAY}*`, (route) => route.fulfill({ contentType: 'text/html', body: '<title>pay</title>' }));
  await page.goto('/?venue=taikolabs');

  const link = page.locator('footer.credit').getByRole('link', { name: /후원하기/ });
  await expect(link).toHaveAccessibleName(/카카오페이 송금/);
  await expect(link).toHaveAttribute('href', KAKAOPAY);
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(page.locator('.credit__support')).toHaveCount(0);
  // The words before it only where a computer's strip has room for them.
  await expect(page.getByText('서버비 후원')).toBeVisible({ visible: !isMobile });

  const image = link.locator('img');
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(140);
  const drawn = await image.evaluate((img: HTMLImageElement) => {
    const { width, height } = img.getBoundingClientRect();
    const style = getComputedStyle(img);
    return { width, height, filter: style.filter, opacity: style.opacity, radius: style.borderRadius, transform: style.transform };
  });
  expect(drawn).toEqual({ width: 140, height: 32, filter: 'none', opacity: '1', radius: '0px', transform: 'none' });
  // From this site rather than KakaoPay's, and byte for byte the file they give out.
  const source = new URL(await image.evaluate((img: HTMLImageElement) => img.src));
  expect(source.origin).toBe(new URL(page.url()).origin);
  const served = await (await page.request.get(source.href)).body();
  expect(served.equals(readFileSync('public/kakaopay/btn_send_tiny.png'))).toBe(true);
  expect(served.length).toBe(3265);

  const opened = context.waitForEvent('page');
  await link.click();
  await expect(await opened).toHaveURL(KAKAOPAY);
});

for (const [what, address, selector] of [
  ['the link', ADDRESS, '.credit__support'],
  ["KakaoPay's button", KAKAOPAY, '.credit__kakaopay-button'],
] as const) {
  test(`Tab reaches ${what}, and its focus shows`, async ({ page }) => {
    await withSupportUrl(page, address);
    await withState(page, 'closed');
    await page.goto('/?venue=taikolabs');
    const link = page.locator(selector);
    await expect(link).toBeVisible();
    // 지난 방송 보기 is the stop before it.
    await page.locator('.credit__replay').focus();
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS('outline-style', 'solid');
    await expect(link).toHaveCSS('outline-width', '2px');
    await expect(link).toHaveCSS('outline-offset', '2px');
  });
}

// The strip's words differ with the venue's state, 편집 and 다시보기, so each is tried, on a
// venue with views and on one without (whose switch takes a phone's line of its own).
for (const [what, address] of [
  ['the link', ADDRESS],
  ["KakaoPay's button", KAKAOPAY],
] as const) {
  for (const state of ['on air', 'closed', 'closed, public pages'] as const) {
    test(`${what} keeps the strip's height and runs into nothing in it (${state})`, async ({ page, isMobile }) => {
      test.setTimeout(120_000);
      await withSupportUrl(page, address);
      await withState(page, state);
      const sizes = isMobile
        ? [[320, 568], [360, 740], [375, 667], [393, 852], [412, 915], [667, 375], [852, 393]]
        : [[1920, 1080], [1360, 768], [1359, 768], [1280, 720], [1279, 768], [1120, 768], [1024, 768], [900, 768]];

      for (const venue of ['taikolabs', 'p2zone']) {
        for (const mode of ['wall', 'editing', 'replay'] as const) {
          await page.goto(`/?venue=${venue}${mode === 'replay' ? '&mode=replay' : '&view=all-grid'}`);
          await expect(page.locator('.credit__support, .credit__kakaopay-button')).toBeVisible();
          await expect(page.locator('.credit__updated')).toBeAttached();
          if (mode === 'editing') {
            await page.locator('.wall-edit-toggle:visible').click();
            await expect(page.getByTestId('wall-editbar')).toBeVisible();
          }
          await page.evaluate(() => document.fonts.ready);
          if (state === 'on air') {
            // Two digits: the largest venue has ten cabinets, the mock server fewer on air.
            await page.locator('.tally__count').evaluate((count) => (count.textContent = '12'));
          }
          for (const [width, height] of sizes) {
            await page.setViewportSize({ width, height });
            await page.waitForTimeout(100);
            const strip = await measureStrip(page);
            const where = `${venue}, ${mode}, ${width}×${height}`;
            expect(strip.grows, where).toBeLessThanOrEqual(mayGrow(address, state, width, isMobile));
            // The words before the button go first, then the time; the link never does.
            expect(strip.labelShown, where).toBe(address === KAKAOPAY && width >= 1360);
            expect(strip.timeShown, where).toBe(width >= 1280);
            expect(strip.linkShown, where).toBe(true);
            expect(strip.overlaps, where).toEqual([]);
            expect(strip.pageSpillsAcross, where).toBeLessThanOrEqual(0);
          }
        }
      }
    });
  }
}

/**
 * How much taller than without a link the strip may be. KakaoPay's button is 140×32 and not to
 * be made smaller, so beside "영업 종료 · 내일 10:00 오픈" a phone held upright has no room for it
 * on 새로고침's line, and it takes one of its own: 15px. The public-page note, which a server
 * with an API key never shows, can cost another line of words.
 */
function mayGrow(address: string, state: StripState, width: number, isMobile: boolean): number {
  if (address !== KAKAOPAY || state === 'on air') {
    return 0;
  }
  if (state === 'closed, public pages') {
    return isMobile || width < 1024 ? 33 : 0;
  }
  return isMobile && width < 500 ? 16.5 : 0;
}

/** The strip as it stands, against its height on a server without the link. */
function measureStrip(page: Page) {
  return page.evaluate(() => {
    const credit = document.querySelector('footer.credit')!;
    const link = credit.querySelector<HTMLElement>('.credit__support, .credit__kakaopay')!;
    const time = credit.querySelector<HTMLElement>('.credit__updated')!;
    const box = (element: Element) => element.getBoundingClientRect();
    const isShown = (element: Element | null) => element !== null && box(element).width > 0;

    const shown = [...credit.querySelectorAll('.credit__readout > *, button')].filter(isShown);
    const overlaps = shown.flatMap((a, i) =>
      shown
        .slice(i + 1)
        .filter((b) => {
          const across = Math.min(box(a).right, box(b).right) - Math.max(box(a).left, box(b).left);
          const down = Math.min(box(a).bottom, box(b).bottom) - Math.max(box(a).top, box(b).top);
          return across > 0.5 && down > 0.5;
        })
        .map((b) => `${a.className} / ${b.className}`),
    );
    const strip = box(credit);
    const measured = {
      overlaps,
      timeShown: isShown(time),
      labelShown: isShown(credit.querySelector('.credit__kakaopay-label')),
      // Whole, inside the strip.
      linkShown:
        box(link).width > 0 &&
        box(link).left >= strip.left &&
        box(link).right <= strip.right &&
        box(link).top >= strip.top &&
        box(link).bottom <= strip.bottom,
      pageSpillsAcross: document.documentElement.scrollWidth - window.innerWidth,
    };

    const classes = [credit.className, time.className];
    link.style.display = 'none';
    credit.classList.remove('credit--kakaopay');
    time.classList.remove('credit__updated--wide-only');
    const without = box(credit).height;
    link.style.display = '';
    [credit.className, time.className] = classes;
    return { ...measured, grows: Math.round((strip.height - without) * 10) / 10 };
  });
}
