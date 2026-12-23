const siteOrigin = 'https://pillagefirst.com';

// The first matching rule wins, so paths have to be listed before this one.
const catchAllRuleRegex = /^\/\*\s/mu;

export const addPathsToRedirects = (
  redirects: string,
  paths: string[],
): string => {
  const match = catchAllRuleRegex.exec(redirects);

  if (!match) {
    throw new Error('Could not find the catch-all rule in _redirects');
  }

  const rules = paths.map((path) => `${path} ${path}/index.html 200\n`);

  return [
    redirects.slice(0, match.index),
    ...rules,
    redirects.slice(match.index),
  ].join('');
};

export const addPathsToSitemap = (sitemap: string, paths: string[]): string => {
  const closingTagIndex = sitemap.lastIndexOf('</urlset>');

  if (closingTagIndex === -1) {
    throw new Error('Could not find the closing tag in sitemap.xml');
  }

  const urls = paths.map(
    (path) => `  <url>
    <loc>${siteOrigin}${path}</loc>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
`,
  );

  return [
    sitemap.slice(0, closingTagIndex),
    ...urls,
    sitemap.slice(closingTagIndex),
  ].join('\n');
};
