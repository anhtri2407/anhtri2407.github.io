import { getCollection } from 'astro:content';
import { SITE_URL } from '../consts';

export async function GET() {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  const staticPages = ['/', '/about/', '/blog/', '/projects/', '/notes/', '/khuyen-nghe/'];
  const postPages = posts.map((post) => `/blog/${post.id}/`);
  const urls = [...staticPages, ...staticPages.map((path) => `/en${path}`), ...postPages];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`).join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
}
