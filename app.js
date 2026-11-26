// Tearsheet — 2-in-1 Client-Side Forensic SEO & Competitor Growth Teardown
// Inspired by MIT-licensed open-source projects: AgriciDaniel/jev-seo & dansugc/reverse-engineer-marketing

(function () {
  const SAMPLES = {
    stripe: {
      url: 'https://stripe.com',
      html: `<!doctype html><html lang="en"><head>
        <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Stripe | Financial Infrastructure to Grow Your Revenue</title>
        <meta name="description" content="Join the millions of companies that use Stripe to accept payments online and in person, embed financial services, and build a more profitable business.">
        <link rel="canonical" href="https://stripe.com/">
        <meta property="og:title" content="Stripe | Financial Infrastructure">
        <meta property="og:description" content="Financial infrastructure for the internet.">
        <meta property="og:image" content="https://stripe.com/og.png">
        <meta name="twitter:card" content="summary_large_image">
        <script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Stripe"}</script>
        <script src="https://www.googletagmanager.com/gtag/js?id=G-DEMO"></script>
      </head><body>
        <header><nav><a href="/pricing">Pricing</a><a href="/docs">Docs</a><a href="/start">Start now</a></nav></header>
        <main>
          <h1>Financial infrastructure to grow your revenue</h1>
          <p>Accept payments, offer financial services and implement custom revenue models from your first transaction to your billionth. Trusted by Amazon, Google, and Shopify.</p>
          <a href="/register" class="btn">Start now</a><a href="/contact">Contact sales</a>
          <h2>Unified platform for global payments</h2>
          <p>Transparent pay-as-you-go pricing starting at 1.5% + 20p per card charge. 99.999% uptime SLA and PCI Level 1 security certification.</p>
          <img src="hero.png" alt="Stripe checkout dashboard"><img src="cards.png" alt="Global payment methods">
          <h3>Customer stories</h3>
          <p>"Stripe helped us expand to 35 countries in two weeks with zero engineering headaches." — Verified Enterprise Customer Review</p>
          <form><input type="email" placeholder="Work email"><button type="submit">Get started</button></form>
        </main>
        <footer><a href="https://x.com/stripe">X</a><a href="https://linkedin.com/company/stripe">LinkedIn</a><a href="https://github.com/stripe">GitHub</a><a href="/privacy">Privacy</a></footer>
      </body></html>`
    },
    linear: {
      url: 'https://linear.app',
      html: `<!doctype html><html lang="en"><head>
        <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Linear – Plan and build products</title>
        <meta name="description" content="Linear streamlines issues, projects, and product roadmaps. Purpose-built for modern product development teams.">
        <link rel="canonical" href="https://linear.app/">
        <meta property="og:title" content="Linear – Plan and build products">
        <meta property="og:image" content="https://linear.app/og.png">
        <meta name="twitter:card" content="summary_large_image">
        <script defer data-domain="linear.app" src="https://plausible.io/js/script.js"></script>
      </head><body>
        <header><nav><a href="/features">Features</a><a href="/pricing">Pricing</a><a href="/signup">Start building</a></nav></header>
        <main>
          <h1>Linear is a purpose-built tool for planning and building products</h1>
          <p>Meet the system for modern software development. Streamline issues, projects, and product roadmaps. Free for small teams, Standard from $8/user/month.</p>
          <a href="/signup">Start building</a><a href="/demo">Book a demo</a>
          <h2>Built for speed and keyboard-first workflows</h2>
          <p>Powering the world's best product teams from next-gen startups to established enterprises. SOC 2 Type II certified.</p>
          <img src="board.png" alt="Linear issue board"><img src="roadmap.png" alt="">
        </main>
        <footer><a href="https://x.com/linear">X</a><a href="https://github.com/linear">GitHub</a><a href="/privacy">Privacy</a></footer>
      </body></html>`
    },
    trades: {
      url: 'https://uk-plumber.example',
      html: `<!doctype html><html><head>
        <title>Home</title>
      </head><body>
        <div><h1>Welcome to Dave's Plumbing</h1><h1>Call us today</h1>
        <p>We do boilers and leaks and bathrooms and emergency callouts across the area with many years of experience and great service for all your domestic and commercial plumbing requirements whenever you need a reliable tradesperson at short notice.</p>
        <img src="van.jpg"><img src="pipe.jpg">
        <a href="tel:0123456789">Call now</a>
        </div>
      </body></html>`
    }
  };

  let lastResult = null;
  const PIN_KEY = 'tearsheet.pinned.v1';

  const $ = (id) => document.getElementById(id);
  const statusBar = $('statusBar');

  function setStatus(msg, type = 'info') {
    if (!msg) { statusBar.className = 'status-bar'; statusBar.textContent = ''; return; }
    statusBar.className = 'status-bar ' + type;
    statusBar.textContent = msg;
  }

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.mode;
      $('urlForm').style.display = mode === 'url' ? 'block' : 'none';
      $('htmlForm').style.display = mode === 'html' ? 'block' : 'none';
      setStatus('');
    });
  });

  function switchToHtmlMode(url, reason) {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === 'html'));
    $('urlForm').style.display = 'none';
    $('htmlForm').style.display = 'block';
    $('htmlLabelInput').value = url;
    setStatus(`${reason} Switched to Paste HTML mode — press Ctrl+U (Cmd+Option+U) on that page, copy source, and paste below for a 100% exact audit.`, 'error');
  }

  async function fetchWithTimeout(url, ms = 6000) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.text();
    } finally {
      clearTimeout(t);
    }
  }

  async function fetchSiteHtml(rawUrl) {
    let url = rawUrl.trim();
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    const proxies = [
      (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
      (u) => `https://corsproxy.io/?${encodeURIComponent(u)}`
    ];
    for (const make of proxies) {
      try {
        const html = await fetchWithTimeout(make(url), 6500);
        if (html && html.length > 200 && /<(html|head|body|title|div|h1)/i.test(html)) {
          return { url, html };
        }
      } catch (_) {}
    }
    throw new Error('This site blocks automated browser proxies (CORS/WAF).');
  }

  function gradeOf(score) {
    if (score >= 90) return { label: 'A', cls: 'grade-good' };
    if (score >= 80) return { label: 'B+', cls: 'grade-good' };
    if (score >= 70) return { label: 'B-', cls: 'grade-mid' };
    if (score >= 55) return { label: 'C', cls: 'grade-mid' };
    if (score >= 40) return { label: 'D', cls: 'grade-bad' };
    return { label: 'F', cls: 'grade-bad' };
  }

  function analyzeHtml(url, html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const rawLower = html.toLowerCase();
    const bodyText = (doc.body ? doc.body.textContent : '').replace(/\s+/g, ' ').trim();
    const words = bodyText ? bodyText.split(/\s+/).filter(Boolean) : [];
    const sentences = bodyText ? bodyText.split(/[.!?]+/).filter((s) => s.trim().length > 4) : [];
    const avgWordsPerSentence = sentences.length ? Math.round((words.length / sentences.length) * 10) / 10 : words.length;

    // 1. TECHNICAL SEO (14 checks)
    const seo = [];
    const addSeo = (name, status, detail, pts, maxPts) => seo.push({ name, status, detail, pts, maxPts });

    const title = (doc.querySelector('title')?.textContent || '').trim();
    if (title.length >= 25 && title.length <= 65) addSeo('Title Tag', 'pass', `"${title}" (${title.length} chars — ideal 25–65).`, 10, 10);
    else if (title.length > 0) addSeo('Title Tag', 'warn', `"${title}" (${title.length} chars). Aim for 25–65 chars with primary keyword.`, 5, 10);
    else addSeo('Title Tag', 'fail', 'Missing <title> tag. Search engines have no headline to rank.', 0, 10);

    const metaDesc = (doc.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim();
    if (metaDesc.length >= 90 && metaDesc.length <= 165) addSeo('Meta Description', 'pass', `${metaDesc.length} chars — strong search snippet length.`, 9, 9);
    else if (metaDesc.length > 0) addSeo('Meta Description', 'warn', `${metaDesc.length} chars. Ideal SERP snippet is 110–160 chars.`, 4, 9);
    else addSeo('Meta Description', 'fail', 'Missing meta description. Google will auto-scrape random page copy.', 0, 9);

    const h1s = Array.from(doc.querySelectorAll('h1')).map((el) => el.textContent.trim()).filter(Boolean);
    if (h1s.length === 1) addSeo('Single H1 Heading', 'pass', `1 clear H1 found: "${h1s[0].slice(0, 70)}".`, 9, 9);
    else if (h1s.length > 1) addSeo('Single H1 Heading', 'warn', `Found ${h1s.length} H1 tags. Consolidate to 1 primary H1 for hierarchy.`, 4, 9);
    else addSeo('Single H1 Heading', 'fail', 'No H1 heading detected on page.', 0, 9);

    const h2Count = doc.querySelectorAll('h2, h3').length;
    if (h2Count >= 2) addSeo('Subheading Structure', 'pass', `${h2Count} H2/H3 sections organize scannable content.`, 7, 7);
    else addSeo('Subheading Structure', 'warn', `Only ${h2Count} H2/H3 subheadings. Add section headings for topical depth.`, 3, 7);

    const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href');
    if (canonical) addSeo('Canonical Tag', 'pass', `Canonical set to ${canonical}.`, 7, 7);
    else addSeo('Canonical Tag', 'warn', 'No <link rel="canonical"> found. Risk of duplicate URL indexing.', 2, 7);

    const viewport = doc.querySelector('meta[name="viewport"]');
    if (viewport) addSeo('Mobile Viewport', 'pass', 'Responsive viewport meta tag present.', 8, 8);
    else addSeo('Mobile Viewport', 'fail', 'Missing viewport meta tag — breaks mobile usability & rankings.', 0, 8);

    const htmlLang = doc.documentElement.getAttribute('lang');
    if (htmlLang) addSeo('HTML Language', 'pass', `lang="${htmlLang}" declared for search & screen readers.`, 5, 5);
    else addSeo('HTML Language', 'warn', 'Missing lang attribute on <html>.', 1, 5);

    const ogTitle = doc.querySelector('meta[property="og:title"]');
    const ogImg = doc.querySelector('meta[property="og:image"]');
    if (ogTitle && ogImg) addSeo('Open Graph Social Tags', 'pass', 'og:title and og:image present for rich social link previews.', 7, 7);
    else if (ogTitle || ogImg) addSeo('Open Graph Social Tags', 'warn', 'Partial Open Graph tags — add both og:title and og:image.', 3, 7);
    else addSeo('Open Graph Social Tags', 'fail', 'No Open Graph tags. Shared links look bare on X/LinkedIn/Slack.', 0, 7);

    const twCard = doc.querySelector('meta[name="twitter:card"]');
    if (twCard) addSeo('Twitter / X Card', 'pass', `Card type: ${twCard.getAttribute('content')}.`, 5, 5);
    else addSeo('Twitter / X Card', 'warn', 'Missing twitter:card meta tag.', 1, 5);

    const imgs = Array.from(doc.querySelectorAll('img'));
    const imgsWithAlt = imgs.filter((i) => (i.getAttribute('alt') || '').trim().length > 0);
    if (imgs.length === 0) addSeo('Image Alt Coverage', 'pass', 'No raster <img> tags missing alt attributes.', 7, 7);
    else {
      const pct = Math.round((imgsWithAlt.length / imgs.length) * 100);
      if (pct >= 90) addSeo('Image Alt Coverage', 'pass', `${imgsWithAlt.length}/${imgs.length} images (${pct}%) have descriptive alt text.`, 7, 7);
      else if (pct >= 50) addSeo('Image Alt Coverage', 'warn', `${imgsWithAlt.length}/${imgs.length} images (${pct}%) have alt text.`, 4, 7);
      else addSeo('Image Alt Coverage', 'fail', `Only ${imgsWithAlt.length}/${imgs.length} images (${pct}%) have alt text.`, 0, 7);
    }

    const jsonLd = doc.querySelectorAll('script[type="application/ld+json"]').length;
    if (jsonLd > 0) addSeo('Structured Data (JSON-LD)', 'pass', `${jsonLd} JSON-LD schema block(s) found for rich snippets.`, 7, 7);
    else addSeo('Structured Data (JSON-LD)', 'warn', 'No JSON-LD schema detected. Add Organization/Product/FAQ schema.', 2, 7);

    const links = Array.from(doc.querySelectorAll('a[href]'));
    if (links.length >= 4) addSeo('Internal & External Links', 'pass', `${links.length} links found for crawl discovery.`, 6, 6);
    else addSeo('Internal & External Links', 'warn', `Only ${links.length} links found — thin navigation structure.`, 2, 6);

    const isHttps = url.startsWith('https://');
    if (isHttps) addSeo('HTTPS Protocol', 'pass', 'Served over HTTPS.', 7, 7);
    else addSeo('HTTPS Protocol', 'fail', 'Non-HTTPS URL detected — browsers flag as Not Secure.', 0, 7);

    const scriptCount = doc.querySelectorAll('script').length;
    if (scriptCount <= 18) addSeo('Script Weight Hygiene', 'pass', `${scriptCount} script tags — lean initial payload.`, 6, 6);
    else addSeo('Script Weight Hygiene', 'warn', `${scriptCount} script tags detected — audit third-party JS bloat.`, 3, 6);

    const seoScore = Math.round((seo.reduce((a, c) => a + c.pts, 0) / seo.reduce((a, c) => a + c.maxPts, 0)) * 100);

    // 2. MARKETING & FUNNEL TEARDOWN (12 checks)
    const mkt = [];
    const addMkt = (name, status, detail, pts, maxPts) => mkt.push({ name, status, detail, pts, maxPts });

    const heroH1 = h1s[0] || '';
    if (heroH1.length >= 15 && heroH1.length <= 85 && !/^welcome to/i.test(heroH1)) {
      addMkt('Hero Value Proposition', 'pass', `Sharp, benefit-led H1 (${heroH1.length} chars): "${heroH1.slice(0, 68)}".`, 12, 12);
    } else if (heroH1) {
      addMkt('Hero Value Proposition', 'warn', `Generic or unfocused H1 ("${heroH1.slice(0, 50)}"). Lead with concrete customer outcome.`, 5, 12);
    } else {
      addMkt('Hero Value Proposition', 'fail', 'No clear hero headline to hook visitors in the first 5 seconds.', 0, 12);
    }

    const ctaRegex = /\b(start|get started|try|book|buy|sign up|signup|demo|free|download|audit|subscribe|request|join|order)\b/i;
    const ctaEls = Array.from(doc.querySelectorAll('a, button')).filter((el) => ctaRegex.test(el.textContent || ''));
    if (ctaEls.length >= 2) addMkt('Action-Oriented CTAs', 'pass', `${ctaEls.length} clear conversion CTAs found (e.g. "${ctaEls[0].textContent.trim().slice(0, 28)}").`, 11, 11);
    else if (ctaEls.length === 1) addMkt('Action-Oriented CTAs', 'warn', 'Only 1 action CTA found. Repeat primary CTA after proof sections.', 6, 11);
    else addMkt('Action-Oriented CTAs', 'fail', 'No clear conversion CTA buttons detected.', 0, 11);

    if (avgWordsPerSentence > 0 && avgWordsPerSentence <= 22) addMkt('Copy Readability', 'pass', `Avg ${avgWordsPerSentence} words/sentence — crisp, scannable web copy.`, 9, 9);
    else addMkt('Copy Readability', 'warn', `Avg ${avgWordsPerSentence} words/sentence — dense wall-of-text hurts conversion.`, 4, 9);

    const hasPricing = /(£\d|\$\d|€\d|\/mo|\/month|pricing|free tier|pay-as-you-go)/i.test(bodyText + ' ' + rawLower);
    if (hasPricing) addMkt('Pricing Transparency', 'pass', 'Pricing cues or pricing page link detected — lowers buyer friction.', 10, 10);
    else addMkt('Pricing Transparency', 'fail', 'No visible pricing or pricing link. Hidden pricing leaks high-intent buyers.', 0, 10);

    const hasProof = /(trusted by|testimonial|review|rated|customers|case stud|soc 2|pci|guarantee|uptime|certified)/i.test(bodyText);
    if (hasProof) addMkt('Trust & Social Proof', 'pass', 'Proof/credibility signals detected in page copy.', 11, 11);
    else addMkt('Trust & Social Proof', 'fail', 'No testimonials, logos, metrics, or guarantees found above or below fold.', 0, 11);

    const hasForm = doc.querySelectorAll('form, input[type="email"]').length > 0;
    if (hasForm) addMkt('Lead Capture Mechanism', 'pass', 'On-page form / email capture detected.', 8, 8);
    else addMkt('Lead Capture Mechanism', 'warn', 'No inline form detected — visitors who aren\'t ready to buy leave empty-handed.', 3, 8);

    const hasLegal = /(privacy|terms|cookie)/i.test(rawLower);
    if (hasLegal) addMkt('Privacy & Legal Footer', 'pass', 'Privacy/Terms references found — boosts buyer trust.', 6, 6);
    else addMkt('Privacy & Legal Footer', 'fail', 'Missing Privacy/Terms links — red flag for commercial buyers & ad networks.', 0, 6);

    // Tech & Pixel detection
    const stackDetectors = [
      ['Google Analytics / GTM', /googletagmanager|gtag\(|google-analytics/i],
      ['Plausible Analytics', /plausible\.io/i],
      ['Meta / Facebook Pixel', /fbevents\.js|fbq\(/i],
      ['Stripe Checkout', /js\.stripe\.com|buy\.stripe\.com/i],
      ['HubSpot', /js\.hs-scripts\.com|hubspot/i],
      ['Intercom / Live Chat', /intercom|crisp\.chat|tawk\.to/i],
      ['PostHog / Hotjar', /posthog|hotjar/i],
      ['Cloudflare', /cloudflareinsights|pages\.dev/i]
    ];
    const detectedStack = stackDetectors.filter(([, rx]) => rx.test(html)).map(([name]) => name);
    if (detectedStack.length >= 1) addMkt('Analytics & Funnel Tracking', 'pass', `Detected: ${detectedStack.join(', ')}.`, 8, 8);
    else addMkt('Analytics & Funnel Tracking', 'warn', 'No analytics or conversion pixels detected — flying blind on ad ROI.', 2, 8);

    const socials = [
      ['X / Twitter', /twitter\.com|x\.com/i],
      ['LinkedIn', /linkedin\.com/i],
      ['GitHub', /github\.com/i],
      ['YouTube', /youtube\.com/i],
      ['Instagram', /instagram\.com/i]
    ].filter(([, rx]) => rx.test(html)).map(([n]) => n);
    if (socials.length >= 2) addMkt('Owned Social Channels', 'pass', `Linked channels: ${socials.join(', ')}.`, 7, 7);
    else if (socials.length === 1) addMkt('Owned Social Channels', 'warn', `Only 1 social link (${socials[0]}). Expand distribution footprint.`, 4, 7);
    else addMkt('Owned Social Channels', 'warn', 'No outbound social profiles linked.', 1, 7);

    const hasContact = /(mailto:|tel:|contact|support)/i.test(rawLower);
    if (hasContact) addMkt('Direct Contact Path', 'pass', 'Contact / support path visible.', 6, 6);
    else addMkt('Direct Contact Path', 'warn', 'No visible contact/support link.', 2, 6);

    if (words.length >= 45) addMkt('Page Copy Depth', 'pass', `${words.length} visible words — enough context for buyers & Google.`, 6, 6);
    else addMkt('Page Copy Depth', 'warn', `Thin copy (${words.length} words) — hard to rank or persuade.`, 2, 6);

    const funnelReady = hasPricing && ctaEls.length >= 1;
    if (funnelReady) addMkt('Self-Serve Conversion Path', 'pass', 'Clear path from value prop → pricing → CTA.', 6, 6);
    else addMkt('Self-Serve Conversion Path', 'warn', 'Incomplete self-serve path (missing visible pricing or action CTA).', 2, 6);

    const mktScore = Math.round((mkt.reduce((a, c) => a + c.pts, 0) / mkt.reduce((a, c) => a + c.maxPts, 0)) * 100);
    const overallScore = Math.round((seoScore + mktScore) / 2);

    // Biggest Leak & #1 Stealable Tactic
    const allFails = [...mkt.filter((c) => c.status === 'fail'), ...seo.filter((c) => c.status === 'fail'), ...mkt.filter((c) => c.status === 'warn'), ...seo.filter((c) => c.status === 'warn')];
    const biggestLeak = allFails.length
      ? `${allFails[0].name}: ${allFails[0].detail}`
      : 'No critical leaks — focus on scaling paid acquisition and programmatic comparison pages.';

    const allPasses = [...mkt.filter((c) => c.status === 'pass'), ...seo.filter((c) => c.status === 'pass')];
    const stealable = allPasses.length
      ? `${allPasses[0].name}: ${allPasses[0].detail}`
      : 'Minimal baseline — easy to outrank with a structured landing page and transparent pricing.';

    return {
      url,
      title: title || url,
      seoScore,
      mktScore,
      overallScore,
      seo,
      mkt,
      detectedStack: [...detectedStack, ...socials.map((s) => 'Social: ' + s)],
      biggestLeak,
      stealable,
      wordCount: words.length,
      auditedAt: new Date().toISOString().slice(0, 10)
    };
  }

  function renderResult(r) {
    lastResult = r;
    $('results').style.display = 'block';
    $('resUrl').textContent = `${r.url} · Audited ${r.auditedAt} · ${r.wordCount} words`;
    $('resTitle').textContent = r.title.slice(0, 80);

    const gAll = gradeOf(r.overallScore);
    const gSeo = gradeOf(r.seoScore);
    const gMkt = gradeOf(r.mktScore);

    $('scoresGrid').innerHTML = `
      <div class="score-card highlight">
        <div class="score-label">Overall Tearsheet Score</div>
        <div class="score-value-row"><span class="score-num">${r.overallScore}</span><span class="score-grade ${gAll.cls}">${gAll.label}</span></div>
        <div class="score-meta">Combined 26-point SEO &amp; Growth index</div>
      </div>
      <div class="score-card">
        <div class="score-label">Technical SEO Score</div>
        <div class="score-value-row"><span class="score-num">${r.seoScore}</span><span class="score-grade ${gSeo.cls}">${gSeo.label}</span></div>
        <div class="score-meta">${r.seo.filter((c) => c.status === 'pass').length}/${r.seo.length} checks passing</div>
      </div>
      <div class="score-card">
        <div class="score-label">Marketing &amp; Funnel Score</div>
        <div class="score-value-row"><span class="score-num">${r.mktScore}</span><span class="score-grade ${gMkt.cls}">${gMkt.label}</span></div>
        <div class="score-meta">${r.mkt.filter((c) => c.status === 'pass').length}/${r.mkt.length} checks passing</div>
      </div>
      <div class="score-card">
        <div class="score-label">Detected Stack &amp; Channels</div>
        <div class="score-value-row"><span class="score-num">${r.detectedStack.length}</span><span class="score-grade grade-good">LIVE</span></div>
        <div class="score-meta">Analytics, pixels &amp; owned channels</div>
      </div>
    `;

    $('calloutsGrid').innerHTML = `
      <div class="callout">
        <div class="callout-kicker">#1 Biggest Conversion / SEO Leak</div>
        <p class="callout-text">${escapeHtml(r.biggestLeak)}</p>
      </div>
      <div class="callout steal">
        <div class="callout-kicker">#1 Stealable Tactic</div>
        <p class="callout-text">${escapeHtml(r.stealable)}</p>
      </div>
    `;

    const renderChecks = (list, targetId, countId) => {
      const passCount = list.filter((c) => c.status === 'pass').length;
      $(countId).textContent = `${passCount}/${list.length} PASS`;
      $(targetId).innerHTML = list.map((c) => `
        <li class="check-item">
          <span class="pill pill-${c.status}">${c.status}</span>
          <div>
            <div class="check-name">${escapeHtml(c.name)}</div>
            <div class="check-detail">${escapeHtml(c.detail)}</div>
          </div>
        </li>
      `).join('');
    };
    renderChecks(r.seo, 'seoList', 'seoCount');
    renderChecks(r.mkt, 'mktList', 'mktCount');

    $('stackCount').textContent = `${r.detectedStack.length} detected`;
    $('stackChips').innerHTML = r.detectedStack.length
      ? r.detectedStack.map((s) => `<span class="chip detected">✓ ${escapeHtml(s)}</span>`).join('')
      : '<span class="chip">No tracking pixels or social links detected in HTML source.</span>';

    renderCompare();
    $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderCompare() {
    const pinnedRaw = localStorage.getItem(PIN_KEY);
    const box = $('compareBox');
    if (!pinnedRaw || !lastResult) { box.style.display = 'none'; return; }
    try {
      const p = JSON.parse(pinnedRaw);
      if (p.url === lastResult.url) { box.style.display = 'none'; return; }
      box.style.display = 'block';
      const diff = (a, b) => {
        const d = a - b;
        return d > 0 ? `<strong style="color:var(--pass)">+${d}</strong>` : d < 0 ? `<strong style="color:var(--fail)">${d}</strong>` : '0';
      };
      $('compareTable').innerHTML = `
        <thead><tr><th>Metric</th><th>Pinned: ${escapeHtml(p.url)}</th><th>Current: ${escapeHtml(lastResult.url)}</th><th>Delta</th></tr></thead>
        <tbody>
          <tr><td>Overall Score</td><td>${p.overallScore}/100</td><td>${lastResult.overallScore}/100</td><td>${diff(lastResult.overallScore, p.overallScore)}</td></tr>
          <tr><td>Technical SEO</td><td>${p.seoScore}/100</td><td>${lastResult.seoScore}/100</td><td>${diff(lastResult.seoScore, p.seoScore)}</td></tr>
          <tr><td>Marketing &amp; Funnel</td><td>${p.mktScore}/100</td><td>${lastResult.mktScore}/100</td><td>${diff(lastResult.mktScore, p.mktScore)}</td></tr>
          <tr><td>Detected Stack</td><td>${p.detectedStack.length}</td><td>${lastResult.detectedStack.length}</td><td>${diff(lastResult.detectedStack.length, p.detectedStack.length)}</td></tr>
        </tbody>
      `;
    } catch { box.style.display = 'none'; }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function toMarkdown(r) {
    const lines = [
      `# Tearsheet Audit: ${r.url}`,
      `Date: ${r.auditedAt} | Overall: **${r.overallScore}/100** | SEO: **${r.seoScore}/100** | Marketing: **${r.mktScore}/100**`,
      '',
      `> **#1 Biggest Leak:** ${r.biggestLeak}`,
      `> **#1 Stealable Tactic:** ${r.stealable}`,
      '',
      '## Technical SEO',
      ...r.seo.map((c) => `- [${c.status.toUpperCase()}] **${c.name}**: ${c.detail}`),
      '',
      '## Marketing & Funnel Teardown',
      ...r.mkt.map((c) => `- [${c.status.toUpperCase()}] **${c.name}**: ${c.detail}`),
      '',
      `## Detected Stack`,
      r.detectedStack.length ? r.detectedStack.join(', ') : 'None detected',
      '',
      '---',
      'Generated free with Tearsheet (https://evanturner557-del.github.io/tearsheet/)'
    ];
    return lines.join('\n');
  }

  function downloadRoastCard(r) {
    const canvas = $('roastCanvas');
    const ctx = canvas.getContext('2d');
    // Background warm paper
    ctx.fillStyle = '#F6F4EF';
    ctx.fillRect(0, 0, 1200, 630);
    // Border frame
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, 1144, 574);
    // Redline accent bar
    ctx.fillStyle = '#D9381E';
    ctx.fillRect(64, 68, 110, 8);
    // Brand
    ctx.fillStyle = '#141413';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('TEARSHEET · FORENSIC ROAST CARD', 64, 118);
    ctx.fillStyle = '#57534E';
    ctx.font = '22px monospace';
    ctx.fillText(r.url.slice(0, 64), 64, 156);

    // Big scores
    const drawScoreBox = (x, label, score, grade) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, 190, 330, 150);
      ctx.strokeStyle = '#DDD7CB';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 190, 330, 150);
      ctx.fillStyle = '#57534E';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(label, x + 24, 228);
      ctx.fillStyle = '#141413';
      ctx.font = 'bold 68px Georgia, serif';
      ctx.fillText(`${score}`, x + 24, 308);
      ctx.fillStyle = score >= 75 ? '#157347' : score >= 55 ? '#B45309' : '#D9381E';
      ctx.font = 'bold 34px monospace';
      ctx.fillText(grade, x + 220, 302);
    };
    drawScoreBox(64, 'OVERALL SCORE', r.overallScore, gradeOf(r.overallScore).label);
    drawScoreBox(434, 'TECHNICAL SEO', r.seoScore, gradeOf(r.seoScore).label);
    drawScoreBox(804, 'GROWTH & FUNNEL', r.mktScore, gradeOf(r.mktScore).label);

    // Callouts
    ctx.fillStyle = '#D9381E';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('#1 BIGGEST LEAK', 64, 392);
    ctx.fillStyle = '#141413';
    ctx.font = '23px sans-serif';
    ctx.fillText(r.biggestLeak.slice(0, 88), 64, 428);

    ctx.fillStyle = '#157347';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('#1 STEALABLE TACTIC', 64, 488);
    ctx.fillStyle = '#141413';
    ctx.font = '23px sans-serif';
    ctx.fillText(r.stealable.slice(0, 88), 64, 524);

    ctx.fillStyle = '#57534E';
    ctx.font = '16px monospace';
    ctx.fillText('Run your free teardown at evanturner557-del.github.io/tearsheet/', 64, 574);

    const a = document.createElement('a');
    a.download = `tearsheet-roast-${r.url.replace(/[^a-z0-9]/gi, '-').slice(0, 32)}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  }

  // Event listeners
  $('urlForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = $('urlInput').value.trim();
    if (!raw) { setStatus('Enter a website URL (e.g. stripe.com) or click a live sample below.', 'error'); return; }
    setStatus('Fetching live page HTML and running 26 forensic checks...', 'info');
    $('runUrlBtn').disabled = true;
    try {
      const { url, html } = await fetchSiteHtml(raw);
      setStatus('');
      renderResult(analyzeHtml(url, html));
    } catch (err) {
      switchToHtmlMode(raw, err.message);
    } finally {
      $('runUrlBtn').disabled = false;
    }
  });

  $('htmlForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const html = $('htmlInput').value.trim();
    const label = $('htmlLabelInput').value.trim() || 'https://pasted-page.local';
    if (html.length < 30) { setStatus('Paste at least a small HTML document to analyze.', 'error'); return; }
    setStatus('');
    renderResult(analyzeHtml(label, html));
  });

  document.querySelectorAll('.sample-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = SAMPLES[btn.dataset.sample];
      if (!s) return;
      $('urlInput').value = s.url;
      setStatus('');
      renderResult(analyzeHtml(s.url, s.html));
    });
  });

  $('saveCompareBtn').addEventListener('click', () => {
    if (!lastResult) return;
    localStorage.setItem(PIN_KEY, JSON.stringify(lastResult));
    $('saveCompareBtn').textContent = 'Pinned ✓ (Audit a 2nd site)';
    setTimeout(() => { $('saveCompareBtn').textContent = 'Pin for Competitor Diff'; }, 2500);
    renderCompare();
  });

  $('clearCompareBtn').addEventListener('click', () => {
    localStorage.removeItem(PIN_KEY);
    renderCompare();
  });

  $('copyMdBtn').addEventListener('click', async () => {
    if (!lastResult) return;
    await navigator.clipboard.writeText(toMarkdown(lastResult));
    $('copyMdBtn').textContent = 'Copied Markdown ✓';
    setTimeout(() => { $('copyMdBtn').textContent = 'Copy Markdown'; }, 2000);
  });

  $('printPdfBtn').addEventListener('click', () => window.print());
  $('downloadCardBtn').addEventListener('click', () => lastResult && downloadRoastCard(lastResult));

  $('copyEmbedBtn').addEventListener('click', async () => {
    await navigator.clipboard.writeText($('embedCode').textContent);
    $('copyEmbedBtn').textContent = 'Copied Embed Snippet ✓';
    setTimeout(() => { $('copyEmbedBtn').textContent = 'Copy Embed Snippet'; }, 2000);
  });

  // Modals
  const bindModal = (openIds, closeId, modalId) => {
    openIds.forEach((id) => $(id).addEventListener('click', () => $(modalId).classList.add('open')));
    $(closeId).addEventListener('click', () => $(modalId).classList.remove('open'));
    $(modalId).addEventListener('click', (e) => { if (e.target === $(modalId)) $(modalId).classList.remove('open'); });
  };
  bindModal(['openProBtn', 'openProBtn2'], 'closeProBtn', 'proModal');
  bindModal(['openRubricBtn'], 'closeRubricBtn', 'rubricModal');
})();
