// Two languages: Vietnamese at the root, English under /en/.
export type Lang = 'vi' | 'en';

export const langOf = (url: URL): Lang => (/^\/en(\/|$)/.test(url.pathname) ? 'en' : 'vi');

/** A site path in the given language, e.g. ('en', '/about/') -> '/en/about/'. */
export const localePath = (lang: Lang, path: string) => (lang === 'en' ? `/en${path}` : path);

// Pages that exist in both languages; anything else switches to the other home page.
const shared = ['/', '/about/', '/blog/', '/notes/', '/projects/', '/khuyen-nghe/'];

/** The same page in the other language. */
export function counterpart(url: URL): string {
  const lang = langOf(url);
  const path = lang === 'en' ? url.pathname.replace(/^\/en/, '') || '/' : url.pathname;
  const target = shared.includes(path) ? path : '/';
  return localePath(lang === 'en' ? 'vi' : 'en', target);
}
