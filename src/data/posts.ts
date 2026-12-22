import { getCollection } from 'astro:content'

/** Published posts, newest first. Drafts show up only in `npm run dev`. */
export const posts = async () =>
  (await getCollection('blog', (p) => import.meta.env.DEV || !p.data.draft)).sort((a, b) => +b.data.date - +a.data.date)
