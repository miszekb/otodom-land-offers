'use strict';

const puppeteer = require('puppeteer');

// Update these selectors if otodom.pl changes its markup.
const SELECTORS = {
  cookieAccept: '#onetrust-accept-btn-handler',
  listingContainer: 'div[data-cy="search.listing.organic"]',
  listings: 'div[data-cy="search.listing.organic"] article',
  title: 'p[data-cy="listing-item-title"]',
  link: 'a[data-cy="listing-item-link"]',
  address: 'p[data-cy="advert-card-address"]',
  nextPage: 'ul[data-cy="nexus-pagination-component"] li:last-child a',
};

function buildUrl(searchConfig, page) {
  const base = 'https://www.otodom.pl/pl/wyniki/sprzedaz/dzialka/cala-polska';

  const parts = ['limit=36'];

  const priceMax = process.env.SEARCH_PRICE_MAX || searchConfig.priceMax;
  const areaMin  = process.env.SEARCH_AREA_MIN  || searchConfig.areaMin;
  const plotType = process.env.SEARCH_PLOT_TYPE;
  const geometry = process.env.SEARCH_GEOMETRY;
  const mapBounds = process.env.SEARCH_MAP_BOUNDS;

  if (priceMax != null) parts.push(`priceMax=${priceMax}`);
  if (areaMin  != null) parts.push(`areaMin=${areaMin}`);
  if (plotType) {
    parts.push(`plotType=${encodeURIComponent('[' + plotType + ']')}`);
  }

  parts.push('by=DEFAULT', 'direction=DESC', 'viewType=listing');

  // geometry is stored pre-encoded in .env — insert verbatim
  if (geometry) parts.push(`geometry=${geometry}`);

  if (page > 1) parts.push(`page=${page}`);

  return `${base}?${parts.join('&')}`;
}

async function dismissCookieBanner(page) {
  try {
    await page.waitForSelector(SELECTORS.cookieAccept, { timeout: 5000 });
    await page.click(SELECTORS.cookieAccept);
    await new Promise(r => setTimeout(r, 500));
  } catch {
    // Banner not present or already dismissed — continue
  }
}

async function extractListingsFromPage(page) {
  await page.waitForSelector(SELECTORS.listingContainer, { timeout: 15000 });

  return page.evaluate((sel) => {
    const items = [];

    document.querySelectorAll(sel.listings).forEach(article => {
      const anchor = article.querySelector(sel.link) || article.querySelector('a[href*="/pl/oferta/"]');
      const href = anchor ? anchor.getAttribute('href') : null;
      const url = href
        ? (href.startsWith('http') ? href : `https://www.otodom.pl${href}`)
        : null;

      const titleEl = article.querySelector(sel.title);

      // Price: first span whose text matches a PLN amount (e.g. "399 000 zł")
      let price = null;
      let pricePerSqm = null;
      article.querySelectorAll('span').forEach(span => {
        const t = span.textContent.trim();
        if (!price && /^\d[\d\s]*zł$/.test(t)) price = t;
        if (!pricePerSqm && /^\d[\d\s]*zł\/m²$/.test(t)) pricePerSqm = t;
      });

      // Area: span matching "NNN m²" pattern
      let area = null;
      article.querySelectorAll('span').forEach(span => {
        const t = span.textContent.trim();
        if (!area && /^\d[\d\s,.]*\s*m²$/.test(t)) area = t;
      });

      const addressEl = article.querySelector(sel.address);
      const location = addressEl ? addressEl.textContent.trim() : null;

      // Thumbnail: first image in the article, resized to 220x165 via CDN param
      const imgEl = article.querySelector('img[data-cy="listing-item-image-source"]');
      let thumbnail = imgEl ? imgEl.getAttribute('src') : null;
      if (thumbnail) thumbnail = thumbnail.replace(/;s=\d+x\d+/, ';s=220x165');

      items.push({
        title: titleEl ? titleEl.textContent.trim() : null,
        price,
        pricePerSqm,
        area,
        location,
        url,
        thumbnail,
      });
    });

    return items;
  }, SELECTORS);
}

async function hasNextPage(page) {
  // The last <li> in the pagination list is the "next" arrow.
  // If it contains a disabled/aria-disabled link it's the last page.
  return page.evaluate((sel) => {
    const lastLi = document.querySelector(sel.nextPage);
    if (!lastLi) return false;
    const a = lastLi.tagName === 'A' ? lastLi : lastLi.querySelector('a');
    if (!a) return false;
    return a.getAttribute('aria-disabled') !== 'true' && !a.hasAttribute('disabled');
  }, SELECTORS);
}

async function scrape(config) {
  const { search } = config;
  const maxPages = search.maxPages || 10;

  console.log('Launching browser...');

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  await page.setUserAgent(
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
  );
  await page.setViewport({ width: 1280, height: 800 });

  const allListings = [];

  try {
    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const url = buildUrl(search, pageNum);
      console.log(`Fetching page ${pageNum}: ${url}`);

      await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

      if (pageNum === 1) {
        await dismissCookieBanner(page);
      }

      let listings;
      try {
        listings = await extractListingsFromPage(page);
      } catch (err) {
        console.error(`Failed to extract listings on page ${pageNum}: ${err.message}`);
        break;
      }

      if (listings.length === 0) {
        console.log('No listings found on this page, stopping.');
        break;
      }

      console.log(`  Found ${listings.length} listings.`);
      allListings.push(...listings);

      const more = await hasNextPage(page);
      if (!more) {
        console.log('Reached last page.');
        break;
      }

      // Polite delay between pages
      await new Promise(r => setTimeout(r, 1500 + Math.random() * 1000));
    }
  } finally {
    await browser.close();
  }

  // Deduplicate by URL
  const seen = new Set();
  return allListings.filter(l => {
    if (!l.url || seen.has(l.url)) return false;
    seen.add(l.url);
    return true;
  });
}

module.exports = { scrape };
