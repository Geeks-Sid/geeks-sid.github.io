import rss from '@astrojs/rss'
import type { APIContext } from 'astro'
import { profile } from '../data/profile'
import { posts } from '../data/posts'

export const GET = async (context: APIContext) =>
  rss({
    title: profile.name,
    description: profile.description,
    site: context.site!,
    items: (await posts()).map((p) => ({ title: p.data.title, description: p.data.summary, pubDate: p.data.date, link: `/blog/${p.id}/` })),
  })
