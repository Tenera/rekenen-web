// Makes the page and app manifest of every language, and the sitemap. Run after any change: node build.js
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { URL, languages } = require('./src/texts.js');

const read = name => readFileSync(`${__dirname}/${name}`, 'utf8').replaceAll('\r\n', '\n');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

// Keeps sums, and French punctuation, on one line.
const glue = text => text
  .replace(/(\d+|TE|DU|ZE|TU) ([-+x×·:÷/]) (\d+|TE|E|DU|U|ZE|TU)\b/g, '$1\u00a0$2\u00a0$3')
  .replaceAll('\u00a0-', '\u00a0-\u2060') // A browser may break a line after a hyphen.
  .replace(/ ([?!:])(?= |$)/g, '\u00a0$1');

// Only what the page's script needs; "<" is escaped so that a text cannot end the script.
function scriptTexts(t) {
  const { path, locale, language, name, title, description, about, ...rest } = t;
  return JSON.stringify(rest).replaceAll('<', '\\u003c');
}

function page(code, template, version) {
  const t = languages[code];
  const all = Object.entries(languages);
  const root = t.path ? '../' : '';
  const values = {
    code, root, version,
    ...Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, escape(v)])),
    ...Object.fromEntries(Object.entries(t.labels).map(([k, v]) => [`label ${k}`, escape(v)])),
    url: URL + t.path,
    image: `${URL}icon-512.png`,
    texts: scriptTexts(t),
    alternates: [...all.map(([c, x]) => [c, x.path]), ['x-default', languages.en.path]]
      .map(([c, path]) => `<link rel="alternate" hreflang="${c}" href="${URL}${path}">`).join('\n'),
    languageLinks: all.map(([c, x]) =>
      `    <a href="${root}${x.path || (root ? '' : './')}" lang="${c}" hreflang="${c}"${c === code ? ' aria-current="page"' : ''}>${x.language}</a>`).join('\n'),
    structuredData: JSON.stringify({
      '@context': 'https://schema.org', '@type': 'WebApplication', name: t.name, url: URL + t.path, description: t.description,
      inLanguage: code, applicationCategory: 'EducationalApplication', operatingSystem: 'Any', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      audience: { '@type': 'EducationalAudience', educationalRole: 'student' },
    }, null, 2).replaceAll('<', '\\u003c'),
    aboutText: t.about.map(([heading, ...paragraphs], i) => [
      i === 0 ? `  <h2 id="aboutTitle">${escape(glue(heading))}</h2>` : `\n  <h3>${escape(glue(heading))}</h3>`,
      ...paragraphs.map(text => `  <p>${escape(glue(text))}</p>`),
    ].join('\n')).join('\n'),
  };
  return template.replace(/\{\{(.+?)\}\}/g, (_, key) => {
    if (values[key] === undefined) throw Error(`No text for {{${key}}} in ${code}`);
    return values[key];
  });
}

const manifest = (code, t) => JSON.stringify({
  id: `/${t.path}`, name: t.name, short_name: t.name, description: t.description, lang: code,
  start_url: './', scope: t.path ? '../' : './', display: 'standalone', background_color: '#f7fbfe', theme_color: '#12344f',
  categories: ['education', 'kids'],
  icons: [['192x192'], ['512x512'], ['512x512', 'maskable']].map(([sizes, purpose]) =>
    ({ src: `${t.path ? '../' : ''}icon-${sizes.split('x')[0]}.png`, sizes, type: 'image/png', ...(purpose && { purpose }) })),
  screenshots: [['wide', '1366x768'], ['narrow', '720x1440']].map(([form_factor, sizes]) =>
    ({ src: `${t.path ? '../' : ''}screenshots/${code}-${form_factor}.png`, sizes, type: 'image/png', form_factor, label: t.title })),
  shortcuts: Object.entries(t.labels).map(([type, name]) =>
    ({ name, url: `./#${type}`, icons: [{ src: `${t.path ? '../' : ''}icon-192.png`, sizes: '192x192', type: 'image/png' }] })),
}, null, 2) + '\n';

const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.values(languages).map(t => `  <url><loc>${URL}${t.path}</loc></url>`).join('\n')}
</urlset>
`;

function build() {
  const version = createHash('sha256').update(read('exercises.js')).digest('hex').slice(0, 8);
  const template = read('src/template.html');
  const paths = Object.values(languages).map(t => `'${t.path || './'}'`).join(', ');
  const files = {
    'sitemap.xml': sitemap(),
    'sw.js': read('sw.js')
      .replace(/VERSION = '\w+'/, `VERSION = '${version}'`)
      .replace(/PAGES = \[.*?\]/, `PAGES = [${paths}]`),
  };
  for (const [code, t] of Object.entries(languages)) {
    files[`${t.path}index.html`] = page(code, template, version);
    files[`${t.path}manifest.webmanifest`] = manifest(code, t);
  }
  return files;
}

module.exports = { build, read };

if (require.main === module) {
  for (const [name, content] of Object.entries(build())) {
    mkdirSync(require('node:path').dirname(`${__dirname}/${name}`), { recursive: true });
    writeFileSync(`${__dirname}/${name}`, content);
    console.log(name);
  }
}
