'use strict';

require('dotenv').config();

const cron = require('node-cron');
const { scrape } = require('./scraper');
const { sendReport } = require('./emailer');
const config = require('../config.json');

async function run() {
  console.log(`[${new Date().toISOString()}] Starting scrape...`);

  let listings;
  try {
    listings = await scrape(config);
  } catch (err) {
    console.error('Scraping failed:', err.message);
    process.exit(1);
  }

  console.log(`Scraped ${listings.length} listings total.`);

  if (listings.length === 0) {
    console.log('No listings found — skipping email.');
    return;
  }

  try {
    await sendReport(listings, config);
  } catch (err) {
    console.error('Email failed:', err.message);
    process.exit(1);
  }

  console.log('Done.');
}

const runOnce = process.argv.includes('--once');

if (runOnce) {
  run();
} else {
  // Run immediately, then repeat every 7 days at the same time via cron.
  // We compute the weekday/hour of "now + 7 days" so the cron fires exactly once a week.
  run().then(() => {
    const now = new Date();
    const dow  = now.getDay();          // 0 (Sun) – 6 (Sat)
    const hour = now.getHours();
    const min  = now.getMinutes();
    const expr = `${min} ${hour} * * ${dow}`;
    console.log(`Next run scheduled weekly on weekday ${dow} at ${hour}:${String(min).padStart(2,'0')} (cron: "${expr}")`);
    cron.schedule(expr, run, { timezone: 'Europe/Warsaw' });
  });
}
