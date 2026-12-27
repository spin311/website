// Writes the sitemap. `npm run build` runs it with build/sitemap.xml; without an argument it
// refreshes the committed public/sitemap.xml. Only the free games pages get a <lastmod>: every build
// updates their list, and search engines stop trusting dates that change on unchanged pages.
// Pages with noindex (see NOINDEX_PATHS in src/seo/routes.ts) stay out of it.
const { SitemapStream, streamToPromise } = require('sitemap');
const { writeFileSync, mkdirSync, existsSync } = require('fs');
const { dirname, resolve } = require('path');
const localizedPages = require('../src/seo/localizedPages.json');

const HOSTNAME = 'https://svitspindler.com';

const today = new Date().toISOString().slice(0, 10);
const UPDATED_BY_BUILD = ['/free-games', '/free-games/epic'];

// Define links for your routes
const links = [
    { url: '/' },
    { url: '/contact' },
    { url: '/privacy' },
    { url: '/donate' },
    { url: '/sponsors' },
    { url: '/microsoft-automatic-rewards' },
    { url: '/microsoft-automatic-rewards/mobile/privacy' },
    { url: '/microsoft-automatic-rewards/mobile/website' },
    { url: '/microsoft-automatic-rewards/mobile/test-app' },
    { url: '/prolific-studies-notifier' },
    { url: '/free-game-claimer' },
    { url: '/free-games' },
    { url: '/free-games/epic' },
].flatMap(({ url }) => {
    const languages = localizedPages.paths.includes(url) ? localizedPages.languages : [];
    const dates = UPDATED_BY_BUILD.includes(url) ? { lastmod: today } : {};
    if (languages.length === 0) return [{ url, ...dates }];
    // Google wants every version listed, each naming all versions including itself
    const localizedUrl = (language) => `/${language.toLowerCase()}${url === '/' ? '' : url}`;
    const links = [
        { lang: 'x-default', url: `${HOSTNAME}${url}` },
        { lang: 'en', url: `${HOSTNAME}${url}` },
        ...languages.map((lang) => ({ lang, url: `${HOSTNAME}${localizedUrl(lang)}` })),
    ];
    return [url, ...languages.map(localizedUrl)].map((version) => ({ url: version, ...dates, links }));
});

// Create the stream and define your site hostname
const sitemap = new SitemapStream({ hostname: HOSTNAME });

const sitemapPath = process.argv[2]
    ? resolve(process.argv[2])
    : resolve(__dirname, '..', 'public', 'sitemap.xml');

const outputDir = dirname(sitemapPath);
if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });

// Write sitemap
streamToPromise(sitemap)
    .then((data) => {
        writeFileSync(sitemapPath, data.toString());
        console.log(`✅ Sitemap successfully created at ${sitemapPath}`);
    })
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });

// Push URLs into the stream
links.forEach(link => sitemap.write(link));
sitemap.end();
