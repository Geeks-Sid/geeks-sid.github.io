import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'

export default defineConfig({
  site: 'https://geeks-sid.github.io',
  integrations: [sitemap({ filter: (page) => !page.endsWith('/blog/') })],
  // Addresses from the previous site.
  redirects: {
    '/experience': '/#experience',
    '/publications': '/#papers',
    '/achievements': '/#experience',
    '/dashboard': '/',
  },
})
