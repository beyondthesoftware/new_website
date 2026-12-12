#!/usr/bin/env node
// build.js — Beyond the Software content pipeline
// Usage: node build.js
// Reads content/{articles,videos,case-studies}/*.md → generates HTML pages + rebuilds insights.html

import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { join, basename, extname, dirname } from 'path';
import { fileURLToPath } from 'url';
import matter from 'gray-matter';
import { marked } from 'marked';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const CONTENT_DIR = join(ROOT, 'content');

const TYPE_MAP = {
  articles: 'article',
  videos: 'video',
  'case-studies': 'case-study',
};

// ─── Shared HTML fragments ───────────────────────────────────────────────────

const GA = `  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-09VH0XM5FC"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-09VH0XM5FC');
  </script>`;

const NAV = `<header class="site-header">
  <div class="container site-header__inner">
    <a href="index.html" class="site-logo" style="text-decoration:none;color:inherit;cursor:pointer;display:flex;align-items:center;">
      <img src="assets/img/logo-beyond-the-software.png" alt="Beyond the Software logo" style="height:32px;width:auto;" />
    </a>
    <div class="site-nav-wrapper">
      <button class="site-nav-toggle" type="button" aria-expanded="false">Menu</button>
      <nav class="site-nav" aria-label="Main navigation">
        <ul class="site-nav__list">
          <li><a href="index.html">Home</a></li>
          <li><a href="consulting.html">Consulting</a></li>
          <li><a href="momentum-lab.html">Momentum Lab</a></li>
          <li><a href="https://capsaintelligence.com" target="_blank" rel="noopener">Capsa Intelligence</a></li>
          <li><a href="insights.html">Insights from the Field</a></li>
          <li><a href="about.html">About</a></li>
          <li><a href="contact.html">Contact</a></li>
        </ul>
      </nav>
    </div>
  </div>
</header>`;

const FOOTER = `<footer class="site-footer">
  <div class="container">
    <div class="site-footer__top">
      <div>
        <h4>Beyond the Software</h4>
        <p>Operations, software, and the human side of building a business that works.</p>
      </div>
      <div>
        <h4>Quick Links</h4>
        <ul class="footer-links">
          <li><a href="index.html">Home</a></li>
          <li><a href="momentum-lab.html">Momentum Lab</a></li>
          <li><a href="insights.html">Insights from the Field</a></li>
          <li><a href="https://capsaintelligence.com" target="_blank" rel="noopener">Capsa Intelligence</a></li>
          <li><a href="contact.html">Contact</a></li>
        </ul>
      </div>
      <div>
        <h4>Contact &amp; Support</h4>
        <ul class="footer-links">
          <li><a href="mailto:contact@beyondthesoftware.com">contact@beyondthesoftware.com</a></li>
        </ul>
      </div>
    </div>
    <div>&copy; <span id="year"></span> Beyond the Software. All rights reserved.</div>
  </div>
  <script>document.getElementById("year").textContent = new Date().getFullYear();</script>
</footer>`;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function escHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escAttr(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;');
}

function isoDate(d) {
  if (d instanceof Date) return d.toISOString().slice(0, 10);
  return String(d);
}

function formatDate(d) {
  const date = new Date(isoDate(d) + 'T12:00:00Z');
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

const TYPE_LABELS = { video: 'Video', 'case-study': 'Case Study', article: 'Article' };

function typeBadge(type) {
  return `<span class="type-badge type-badge--${type}">${TYPE_LABELS[type] || type}</span>`;
}

function tagsHtml(tags) {
  if (!tags || !tags.length) return '';
  return `<div class="tags-row">${tags.map(t => `<span class="tag-chip">${escHtml(t)}</span>`).join('')}</div>`;
}

// ─── Page templates ───────────────────────────────────────────────────────────

function head({ title, summary, type, cover, youtube_id, slug }) {
  const ogType = type === 'video' ? 'video.other' : 'article';
  const ogImage = cover
    ? `  <meta property="og:image" content="${escAttr(cover)}" />`
    : youtube_id
    ? `  <meta property="og:image" content="https://img.youtube.com/vi/${escAttr(youtube_id)}/maxresdefault.jpg" />`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
${GA}
  <meta charset="UTF-8" />
  <title>${escHtml(title)} | Beyond the Software</title>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="description" content="${escAttr(summary)}" />
  <meta property="og:title" content="${escAttr(title)}" />
  <meta property="og:description" content="${escAttr(summary)}" />
  <meta property="og:type" content="${ogType}" />
  <meta property="og:site_name" content="Beyond the Software" />
${ogImage}
  <link rel="icon" type="image/png" href="assets/img/favicon.png" />
  <link rel="stylesheet" href="assets/css/styles.css" />
  <script src="assets/js/main.js" defer></script>
</head>`;
}

function ctaSection() {
  return `  <section class="section section--dark">
    <div class="container text-center">
      <h2 class="h2">Want More Like This?</h2>
      <p class="lead" style="max-width:44rem;margin:0.5rem auto 1.75rem;color:white;">
        I don't publish on a schedule — I publish when something is worth saying. Sign up and you'll hear about it when it happens.
      </p>
      <a href="newsletter.html" class="btn btn-primary">Stay in Touch</a>
    </div>
  </section>`;
}

function articlePage(item) {
  const { title, date, summary, tags = [], cover, body, slug, type } = item;
  return `${head({ title, summary, type, cover, slug })}
<body>
${NAV}
  <section class="section hero hero-band">
    <div class="container text-center">
      <p class="hero__eyebrow">Article</p>
      <h1 class="hero__title">${escHtml(title)}</h1>
      <p style="color:rgba(255,255,255,0.75);font-size:0.95rem;margin-top:0.75rem;">
        <time datetime="${isoDate(date)}">${formatDate(date)}</time>
      </p>
    </div>
  </section>

  <section class="section section--white">
    <div class="container content-body">
      ${tagsHtml(tags)}
      ${body}
      <p class="content-back-link"><a href="insights.html">&larr; Back to Insights from the Field</a></p>
    </div>
  </section>

${ctaSection()}
${FOOTER}
</body>
</html>`;
}

function videoPage(item) {
  const { title, date, summary, tags = [], youtube_id, cover, body, slug, type } = item;
  const embed = youtube_id
    ? `<div class="video-embed">
        <iframe
          src="https://www.youtube.com/embed/${escAttr(youtube_id)}"
          title="${escAttr(title)}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
        ></iframe>
      </div>`
    : `<p style="padding:2rem;background:#f5f5f5;border-radius:0.5rem;text-align:center;color:#666;">
        Video embed coming soon. Set <code>youtube_id</code> in the frontmatter to add the embed.
      </p>`;
  return `${head({ title, summary, type, cover, youtube_id, slug })}
<body>
${NAV}
  <section class="section hero hero-band">
    <div class="container text-center">
      <p class="hero__eyebrow">Video</p>
      <h1 class="hero__title">${escHtml(title)}</h1>
      <p style="color:rgba(255,255,255,0.75);font-size:0.95rem;margin-top:0.75rem;">
        <time datetime="${isoDate(date)}">${formatDate(date)}</time>
      </p>
    </div>
  </section>

  <section class="section section--white">
    <div class="container content-body">
      ${embed}
      ${tagsHtml(tags)}
      ${body}
      <p class="content-back-link"><a href="insights.html">&larr; Back to Insights from the Field</a></p>
    </div>
  </section>

${ctaSection()}
${FOOTER}
</body>
</html>`;
}

function caseStudyPage(item) {
  const { title, date, summary, tags = [], label, cover, body, slug, type } = item;
  const eyebrow = label ? escHtml(label) : 'Case Study';
  return `${head({ title, summary, type, cover, slug })}
<body>
${NAV}
  <section class="section hero hero-band">
    <div class="container text-center">
      <p class="hero__eyebrow">${eyebrow}</p>
      <h1 class="hero__title">${escHtml(title)}</h1>
      <p style="color:rgba(255,255,255,0.75);font-size:0.95rem;margin-top:0.75rem;">
        <time datetime="${isoDate(date)}">${formatDate(date)}</time>
      </p>
    </div>
  </section>

  <section class="section section--white">
    <div class="container content-body content-body--case-study">
      ${tagsHtml(tags)}
      ${body}
      <p class="content-back-link"><a href="insights.html">&larr; Back to Insights from the Field</a></p>
    </div>
  </section>

${ctaSection()}
${FOOTER}
</body>
</html>`;
}

// ─── Hub card for insights.html ───────────────────────────────────────────────

function hubCard(item) {
  const { title, date, type, summary, tags = [], slug } = item;
  return `          <article class="card card--muted insight-card" data-type="${type}">
            ${typeBadge(type)}
            <h3 class="h3"><a href="${slug}.html" style="color:inherit;text-decoration:none;">${escHtml(title)}</a></h3>
            <p class="insight-card__meta"><time datetime="${isoDate(date)}">${formatDate(date)}</time></p>
            <p>${escHtml(summary)}</p>
            ${tagsHtml(tags)}
            <a href="${slug}.html" class="btn btn-outline" style="margin-top:auto;">Read More &rarr;</a>
          </article>`;
}

// ─── Collect all content ──────────────────────────────────────────────────────

function collectContent() {
  const items = [];
  for (const [folder, type] of Object.entries(TYPE_MAP)) {
    const dir = join(CONTENT_DIR, folder);
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir)) {
      if (extname(file) !== '.md') continue;
      const slug = basename(file, '.md');
      const raw = readFileSync(join(dir, file), 'utf8');
      const { data, content } = matter(raw);
      items.push({ type, slug, body: marked(content), ...data });
    }
  }
  return items.sort((a, b) => new Date(isoDate(b.date)) - new Date(isoDate(a.date)));
}

// ─── Generate individual pages ────────────────────────────────────────────────

function generatePages(items) {
  for (const item of items) {
    let html;
    if (item.type === 'video') html = videoPage(item);
    else if (item.type === 'case-study') html = caseStudyPage(item);
    else html = articlePage(item);
    writeFileSync(join(ROOT, `${item.slug}.html`), html, 'utf8');
    console.log(`  ✓  ${item.slug}.html  [${item.type}]`);
  }
}

// ─── Rebuild insights.html ────────────────────────────────────────────────────

const MARKER_START = '<!-- INSIGHTS-LIST:START -->';
const MARKER_END = '<!-- INSIGHTS-LIST:END -->';

function rebuildInsights(items) {
  const insightsPath = join(ROOT, 'insights.html');
  let page = readFileSync(insightsPath, 'utf8');

  const cards = items.length
    ? items.map(hubCard).join('\n')
    : `          <article class="card card--muted" style="grid-column:1/-1;opacity:0.6;">
            <p>No content yet. Add a Markdown file to <code>content/</code> and run <code>node build.js</code>.</p>
          </article>`;

  const block = `${MARKER_START}
        <div class="filter-bar">
          <button class="filter-btn active" data-filter="all">All</button>
          <button class="filter-btn" data-filter="video">Videos</button>
          <button class="filter-btn" data-filter="case-study">Case Studies</button>
          <button class="filter-btn" data-filter="article">Articles</button>
        </div>
        <div class="grid-3 grid-3--cards" id="insights-grid">
${cards}
        </div>
        ${MARKER_END}`;

  if (page.includes(MARKER_START)) {
    page = page.replace(
      new RegExp(`${MARKER_START}[\\s\\S]*?${MARKER_END}`),
      block
    );
  } else {
    console.error('ERROR: insights.html is missing <!-- INSIGHTS-LIST:START --> marker.');
    console.error('Add these two comment markers to insights.html and re-run.');
    process.exit(1);
  }

  writeFileSync(insightsPath, page, 'utf8');
  console.log('  ✓  insights.html');
}

// ─── Main ─────────────────────────────────────────────────────────────────────

const items = collectContent();
console.log(`\nBuilding ${items.length} content file(s)...\n`);
generatePages(items);
rebuildInsights(items);
console.log('\nDone.\n');
