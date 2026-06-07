'use strict';

function buildHtml(listings, config) {
  const dateStr = new Date().toLocaleDateString('pl-PL', { dateStyle: 'long' });
  const priceMax = process.env.SEARCH_PRICE_MAX;
  const areaMin  = process.env.SEARCH_AREA_MIN;

  const filters = [
    priceMax ? `Cena maks.: ${Number(priceMax).toLocaleString('pl-PL')} zł` : null,
    areaMin  ? `Powierzchnia min.: ${areaMin} m²` : null,
  ].filter(Boolean);

  const cards = listings.map(l => `
  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px; border:1px solid #e5e7eb; border-radius:8px; overflow:hidden; border-collapse:collapse;">
    <tr>
      ${l.thumbnail ? `
      <td width="180" style="vertical-align:top; padding:0;">
        <a href="${escapeHtml(l.url || '')}" target="_blank">
          <img src="${escapeHtml(l.thumbnail)}" width="180" height="135" alt=""
               style="display:block; object-fit:cover; border-right:1px solid #e5e7eb;">
        </a>
      </td>` : ''}
      <td style="padding:12px 14px; vertical-align:top;">
        <a href="${escapeHtml(l.url || '')}" target="_blank"
           style="color:#1d4ed8; font-weight:600; font-size:1em; text-decoration:none; line-height:1.4;">
          ${escapeHtml(l.title || 'Brak tytułu')}
        </a>
        <p style="margin:6px 0 0; color:#111; font-size:1em; font-weight:700;">
          ${escapeHtml(l.price || '–')}
          ${l.pricePerSqm ? `<span style="color:#6b7280; font-weight:400; font-size:0.85em; margin-left:6px;">${escapeHtml(l.pricePerSqm)}</span>` : ''}
        </p>
        <p style="margin:4px 0 0; color:#374151; font-size:0.9em;">
          Powierzchnia: <strong>${escapeHtml(l.area || '–')}</strong>
        </p>
        <p style="margin:4px 0 0; color:#6b7280; font-size:0.85em;">
          ${escapeHtml(l.location || '–')}
        </p>
      </td>
    </tr>
  </table>`).join('');

  return `<!DOCTYPE html>
<html lang="pl">
<head><meta charset="utf-8"><title>Oferty działek</title></head>
<body style="font-family:Arial,sans-serif; color:#111; max-width:680px; margin:0 auto; padding:24px;">
  <h2 style="color:#1d4ed8; margin-bottom:4px;">Oferty działek – ${dateStr}</h2>
  <p style="color:#374151; margin-top:0;">Znaleziono <strong>${listings.length}</strong> ofert.</p>
  ${filters.length ? `<p style="color:#6b7280; font-size:0.88em; margin-top:-8px;">Filtry: ${filters.join(' | ')}</p>` : ''}
  <hr style="border:none; border-top:1px solid #e5e7eb; margin:16px 0;">
  ${cards || '<p style="color:#6b7280;">Brak ofert.</p>'}
  <p style="margin-top:24px; color:#9ca3af; font-size:0.78em;">
    Wygenerowano automatycznie przez otodom-dzialka scraper.
  </p>
</body>
</html>`;
}

function buildText(listings) {
  if (listings.length === 0) return 'Brak ofert działek.';
  return listings.map((l, i) =>
    `${i + 1}. ${l.title || 'Brak tytułu'}\n` +
    `   Cena: ${l.price || '–'}${l.pricePerSqm ? ` (${l.pricePerSqm})` : ''}\n` +
    `   Powierzchnia: ${l.area || '–'}\n` +
    `   Lokalizacja: ${l.location || '–'}\n` +
    `   Link: ${l.url || '–'}`
  ).join('\n\n');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = { buildHtml, buildText };
