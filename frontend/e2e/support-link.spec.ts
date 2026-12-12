import { expect, test, type Page } from '@playwright/test';
import { offline } from './support';

// 후원하기 in the credit strip. The server the tests run against has no Support:Url, as most
// have not; "with it" is that server's own answer with the field added, as it adds it.

const ADDRESS = 'https://example.com/support';

test.beforeEach(async ({ page }) => {
  await offline(page);
});

async function withSupportUrl(page: Page) {
  await page.route('**/api/venues', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), supportUrl: ADDRESS } });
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
  await expect(page.locator('.credit__support')).toHaveCount(0);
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
  // Once on the page, and never in or over a tile.
  await expect(page.getByText('후원')).toHaveCount(1);

  const opened = context.waitForEvent('page');
  await link.click();
  const tab = await opened;
  await expect(tab).toHaveURL(ADDRESS);
  expect(await tab.evaluate(() => window.opener)).toBeNull();
  expect(new URL(page.url()).pathname).toBe('/');
});

test('Tab reaches it, and its focus shows', async ({ page }) => {
  await withSupportUrl(page);
  await withState(page, 'closed');
  await page.goto('/?venue=taikolabs');
  const link = page.locator('.credit__support');
  await expect(link).toBeVisible();
  // 지난 방송 보기 is the stop before it.
  await page.locator('.credit__replay').focus();
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS('outline-style', 'solid');
  await expect(link).toHaveCSS('outline-width', '2px');
});

// The strip's words differ with the venue's state, 편집 and 다시보기, so each is tried, on a
// venue with views and on one without (whose switch takes a phone's line of its own).
for (const state of ['on air', 'closed', 'closed, public pages'] as const) {
  test(`never makes the strip taller nor runs into anything in it (${state})`, async ({ page, isMobile }) => {
    test.setTimeout(120_000);
    await withSupportUrl(page);
    await withState(page, state);
    const sizes = isMobile
      ? [[320, 568], [360, 740], [375, 667], [393, 852], [412, 915], [667, 375], [852, 393]]
      : [[1920, 1080], [1280, 720], [1200, 768], [1199, 768], [1120, 768], [1024, 768], [900, 768]];

    for (const venue of ['taikolabs', 'p2zone']) {
      for (const mode of ['wall', 'editing', 'replay'] as const) {
        await page.goto(`/?venue=${venue}${mode === 'replay' ? '&mode=replay' : '&view=all-grid'}`);
        await expect(page.locator('.credit__support')).toBeVisible();
        await expect(page.locator('.credit__updated')).toBeAttached();
        if (mode === 'editing') {
          await page.locator('.wall-edit-toggle:visible').click();
          await expect(page.getByTestId('wall-editbar')).toBeVisible();
        }
        await page.evaluate(() => document.fonts.ready);
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(100);
          const strip = await measureStrip(page);
          const where = `${venue}, ${mode}, ${width}×${height}`;
          expect(strip.withLink, where).toBeLessThanOrEqual(strip.without);
          // The time stays beside it where there is room for both whatever the strip says.
          expect(strip.timeShown, where).toBe(width >= 1200);
          expect(strip.overlaps, where).toEqual([]);
          expect(strip.pageSpillsAcross, where).toBeLessThanOrEqual(0);
        }
      }
    }
  });
}

/** The strip as it stands, and its height again as it is on a server without the link. */
function measureStrip(page: Page) {
  return page.evaluate(() => {
    const credit = document.querySelector('footer.credit')!;
    const link = credit.querySelector<HTMLElement>('.credit__support')!;
    const time = credit.querySelector<HTMLElement>('.credit__updated')!;
    const box = (element: Element) => element.getBoundingClientRect();

    const shown = [...credit.querySelectorAll('.credit__readout > *, button')].filter((element) => box(element).width > 0);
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
    const timeShown = box(time).width > 0;
    const pageSpillsAcross = document.documentElement.scrollWidth - window.innerWidth;

    const withLink = box(credit).height;
    link.style.display = 'none';
    time.classList.remove('credit__updated--wide-only');
    const without = box(credit).height;
    link.style.display = '';
    time.classList.add('credit__updated--wide-only');
    return { withLink, without, timeShown, overlaps, pageSpillsAcross };
  });
}
