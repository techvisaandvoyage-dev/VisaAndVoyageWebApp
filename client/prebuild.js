import fs from 'fs';
import path from 'path';
import process from 'node:process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function optimizeUnsplashUrl(url, { width, height, quality = 58 } = {}) {
  if (!url || !url.includes('images.unsplash.com')) return url || '';
  try {
    const u = new URL(url);
    if (width) u.searchParams.set('w', String(width));
    if (height) u.searchParams.set('h', String(height));
    u.searchParams.set('q', String(quality));
    u.searchParams.set('auto', 'format');
    u.searchParams.set('fit', 'crop');
    u.searchParams.set('fm', 'webp');
    return u.toString();
  } catch {
    return url;
  }
}

async function updateIndexHtml() {
  const apiUrl = (process.env.VITE_API_URL || 'https://api.visavo.in').replace(/\/+$/, '');
  const indexPath = path.join(__dirname, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf-8');

  try {
    console.log('Fetching SEO settings from backend...');
    const response = await fetch(`${apiUrl}/api/config/seo`, { signal: AbortSignal.timeout(5000) });
    const data = await response.json();

    if (data && data.success && data.config) {
      const config = data.config;
      const replaceOrInjectMeta = (htmlStr, nameAttr, nameValue, contentValue) => {
        const regex = new RegExp(`<meta\\s+${nameAttr}="${nameValue}"\\s+content="[^"]*"\\s*\\/?>`, 'is');
        if (regex.test(htmlStr)) {
          return htmlStr.replace(regex, `<meta ${nameAttr}="${nameValue}" content="${contentValue}" />`);
        }
        return htmlStr.replace('</head>', `  <meta ${nameAttr}="${nameValue}" content="${contentValue}" />\n  </head>`);
      };

      if (config.seoWebsiteTitle) {
        html = html.replace(/<title>.*<\/title>/i, `<title>${config.seoWebsiteTitle}</title>`);
        html = replaceOrInjectMeta(html, 'property', 'og:title', config.seoWebsiteTitle);
      }
      if (config.seoMetaDescription) {
        html = replaceOrInjectMeta(html, 'name', 'description', config.seoMetaDescription);
        html = replaceOrInjectMeta(html, 'property', 'og:description', config.seoMetaDescription);
      }
      if (config.seoMetaKeywords) {
        html = replaceOrInjectMeta(html, 'name', 'keywords', config.seoMetaKeywords);
      }
      console.log('Successfully injected dynamic SEO settings into index.html!');
    }
  } catch (error) {
    console.error('Error during prebuild SEO fetch:', error.message);
  }

  try {
    console.log('Fetching popular countries snapshot...');
    const popRes = await fetch(`${apiUrl}/api/countries/popular?limit=12`, { signal: AbortSignal.timeout(6000) });
    const popData = await popRes.json();
    if (popData?.success && Array.isArray(popData.countries) && popData.countries.length > 0) {
      const snapshot = popData.countries.slice(0, 10).map((c) => ({
        _id: c._id,
        slug: c.slug,
        name: c.name,
        flagEmoji: c.flagEmoji,
        basePrice: c.basePrice,
        governmentFee: c.governmentFee,
        gstEnabled: c.gstEnabled,
        gstRate: c.gstRate,
        visaType: c.visaType,
        validity: c.validity,
        lengthOfStay: c.lengthOfStay,
        entryType: c.entryType,
        processingDays: c.processingDays,
        imageUrl: c.imageUrl,
        continent: c.continent,
        isActive: c.isActive !== false,
      }));

      const snapshotPath = path.join(__dirname, 'src', 'data', 'popularCountriesSnapshot.json');
      fs.writeFileSync(snapshotPath, JSON.stringify(snapshot), 'utf-8');
      console.log(`Saved ${snapshot.length} countries to popularCountriesSnapshot.json`);

      const firstImg = snapshot[0]?.imageUrl || '';
      const lcpHref = optimizeUnsplashUrl(firstImg, { width: 420, height: 320, quality: 58 });
      if (lcpHref && lcpHref.startsWith('https://')) {
        const src360 = optimizeUnsplashUrl(firstImg, { width: 360, height: 274, quality: 58 });
        const src480 = optimizeUnsplashUrl(firstImg, { width: 480, height: 366, quality: 58 });
        const escapedHref = lcpHref.replace(/&/g, '&amp;');
        const escapedSrcSet = `${src360.replace(/&/g, '&amp;')} 360w, ${src480.replace(/&/g, '&amp;')} 480w`;
        const preloadTag = `  <link rel="preload" as="image" data-lcp-preload="1" fetchpriority="high" href="${escapedHref}" imagesrcset="${escapedSrcSet}" imagesizes="(max-width: 540px) calc(100vw - 28px), 50vw" />`;

        const existingPreloadRe = /\s*<link[^>]*data-lcp-preload="1"[^>]*\/?>/i;
        if (existingPreloadRe.test(html)) {
          html = html.replace(existingPreloadRe, `\n${preloadTag}`);
        } else {
          html = html.replace('  <link rel="dns-prefetch" href="https://flagcdn.com" />', `  <link rel="dns-prefetch" href="https://flagcdn.com" />\n${preloadTag}`);
        }
        console.log('Injected LCP image preload into index.html!');
      }
    }
  } catch (error) {
    console.error('Error during prebuild popular snapshot fetch:', error.message);
  }

  fs.writeFileSync(indexPath, html, 'utf-8');
}

updateIndexHtml();
