import { getCollection } from 'astro:content'

const order = (p: { data: { date: Date; paper?: { date: string } } }) => +(p.data.paper ? new Date(p.data.paper.date) : p.data.date)

/** Published posts, newest first. Drafts show up only in `npm run dev`. */
export const posts = async () =>
  (await getCollection('blog', (p) => import.meta.env.DEV || !p.data.draft)).sort((a, b) => order(b) - order(a))

/** The posts about papers, oldest paper first. */
export const series = async () => (await posts()).filter((p) => p.data.paper).reverse()

/** "2019-04" as "April 2019". */
export const month = (date: string) => new Date(date).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
