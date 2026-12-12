import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://anhtri2407.github.io',
  output: 'static',
  markdown: {
    shikiConfig: {
      theme: 'css-variables',
    },
  },
});
