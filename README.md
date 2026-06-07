# otodom-dzialka

Weekly email digest of land (`działka`) listings from [otodom.pl](https://www.otodom.pl), filtered by a custom geofence polygon and search criteria. Each email contains thumbnail cards with price, area, location, and a direct link for every matching offer.

## How it works

1. On startup the scraper runs immediately and sends the first email.
2. A `node-cron` job is then scheduled to repeat at the same weekday and time every 7 days.
3. Puppeteer opens a headless Chromium browser, navigates the Otodom list-view URL with the configured filters, scrapes all result pages, and de-duplicates by URL.
4. Nodemailer sends an HTML email (with thumbnails) to all addresses in `EMAIL_RECIPIENTS`.

## Requirements

- Node.js 18+
- A Gmail account with an [App Password](https://support.google.com/accounts/answer/185833) (2FA must be enabled)

## Setup

### 1. Install dependencies

```bash
npm install
```

Puppeteer will download Chromium automatically on first install.

### 2. Configure environment

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

| Variable | Description |
|---|---|
| `SMTP_HOST` | SMTP server (default: `smtp.gmail.com`) |
| `SMTP_PORT` | SMTP port (default: `587`) |
| `SMTP_SECURE` | `true` for port 465, `false` otherwise |
| `SMTP_USER` | Your Gmail address |
| `SMTP_PASS` | Gmail App Password (not your account password) |
| `EMAIL_FROM` | Sender address (defaults to `SMTP_USER`) |
| `EMAIL_RECIPIENTS` | Comma-separated list of recipient addresses |
| `SEARCH_PRICE_MAX` | Maximum listing price in PLN |
| `SEARCH_AREA_MIN` | Minimum plot area in m² |
| `SEARCH_PLOT_TYPE` | Comma-separated plot types: `BUILDING`, `AGRICULTURAL_BUILDING` |
| `SEARCH_GEOMETRY` | Geofence polygon — percent-encoded polyline from the Otodom map URL (see below) |
| `SEARCH_MAP_BOUNDS` | Bounding box (informational, not used in scraping) |

### 3. Updating the geofence

1. Open [otodom.pl](https://www.otodom.pl), switch to map view, draw your search area.
2. Copy the full URL from the browser address bar.
3. Extract the value after `geometry=` (everything up to the next `&`).
4. Paste it as `SEARCH_GEOMETRY` in `.env` — keep it percent-encoded as-is.

Example URL fragment:
```
...&geometry=%7Bfo%7BHcpbtB...IsK&mapBounds=...
```

### 4. Adding recipients

Edit `EMAIL_RECIPIENTS` in `.env`:

```
EMAIL_RECIPIENTS=alice@example.com,bob@example.com
```

## Usage

### Start the scheduler (runs now, then every 7 days)

```bash
npm start
```

### Send one email immediately and exit

```bash
npm run scrape
```

## Project structure

```
src/
  main.js      — entry point; immediate run + weekly cron scheduling
  scraper.js   — Puppeteer scraper; builds URL, paginates, extracts listings
  emailer.js   — Nodemailer transport; resolves recipients from env
  template.js  — HTML and plain-text email builders
config.json    — non-secret config: maxPages, email subject, cron schedule
.env           — secrets and search parameters (not committed)
.env.example   — template for .env
```

## Running as a background service (Linux)

Create a systemd service so the scraper survives reboots:

```ini
# /etc/systemd/system/otodom-dzialka.service
[Unit]
Description=Otodom Dzialka weekly scraper
After=network-online.target

[Service]
Type=simple
WorkingDirectory=/path/to/otodom_dzialka
ExecStart=/usr/bin/node src/main.js
Restart=on-failure
EnvironmentFile=/path/to/otodom_dzialka/.env

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now otodom-dzialka
sudo systemctl status otodom-dzialka
```
