const fs = require("fs");

const API_URL = "https://api.npoint.io/ec4763eb261bad2e0358";
const HTML_FILE = "index.html";

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function run() {
  const res = await fetch(API_URL);
  if (!res.ok) throw new Error(`Chyba API: ${res.status}`);
  const data = await res.json();

  const todayIso = new Date().toISOString().slice(0, 10);
  const upcoming = data
    .filter((ev) => ev.date >= todayIso)
    .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));

  const cardsHtml = upcoming
    .map(
      (ev) => `
      <article class="event-card">
        <div class="event-date">
          <span class="day">${esc(ev.date)}</span>
          <span class="time">od ${esc(ev.time || "20:00")}</span>
        </div>
        <div class="event-info">
          <a class="title" href="${esc(ev.url)}" rel="noopener noreferrer">${esc(ev.title)}</a>
          <div class="event-meta">
            <span class="venue-badge">📍 ${esc(ev.venue)}</span>
            ${ev.genre ? `<span class="genre-badge">${esc(ev.genre)}</span>` : ""}
            ${ev.price ? `<span class="price-badge">🎟️ ${esc(ev.price)}</span>` : ""}
          </div>
        </div>
      </article>`
    )
    .join("\n");

  const jsonLdEvents = upcoming.slice(0, 100).map((ev) => ({
    "@context": "https://schema.org",
    "@type": "MusicEvent",
    name: ev.title,
    startDate: `${ev.date}T${ev.time || "20:00"}:00+01:00`,
    location: {
      "@type": "MusicVenue",
      name: ev.venue,
      address: { "@type": "PostalAddress", addressLocality: "Praha", addressCountry: "CZ" }
    },
    url: ev.url
  }));

  const seoBlock = `<!-- SEO_EVENTS_START -->
    <script type="application/ld+json">${JSON.stringify(jsonLdEvents)}</script>
    <div class="event-list">
      ${cardsHtml}
    </div>
    <!-- SEO_EVENTS_END -->`;

  let html = fs.readFileSync(HTML_FILE, "utf8");
  const regex = /<!-- SEO_EVENTS_START -->[\s\S]*?<!-- SEO_EVENTS_END -->/;

  if (!regex.test(html)) {
    throw new Error("Značky SEO_EVENTS_START / END nebyly v index.html nalezeny.");
  }

  html = html.replace(regex, seoBlock);
  fs.writeFileSync(HTML_FILE, html, "utf8");

  if (fs.existsSync("sitemap.xml")) {
    let sitemap = fs.readFileSync("sitemap.xml", "utf8");
    sitemap = sitemap.replace(/<lastmod>.*?<\/lastmod>/, `<lastmod>${todayIso}</lastmod>`);
    fs.writeFileSync("sitemap.xml", sitemap, "utf8");
  }

  console.log(`Aktualizováno ${upcoming.length} koncertů pro datum ${todayIso}.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
