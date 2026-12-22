import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

export const collections = {
  blog: defineCollection({
    loader: glob({ base: './src/content/blog', pattern: '**/*.md' }),
    schema: ({ image }) => z.object({
      title: z.string(),
      date: z.coerce.date(),
      summary: z.string(),
      tags: z.array(z.string()).default([]),
      draft: z.boolean().default(false),
      /** The paper that the post is about. It puts the post in the series, at the paper's own date. */
      paper: z.object({ title: z.string(), by: z.string(), venue: z.string(), date: z.string().regex(/^\d{4}-\d{2}$/), url: z.url() }).optional(),
      image: image().optional(),
      alt: z.string().default(''),
      caption: z.string().optional(),
      /** Whose scans or slides the picture shows. */
      credit: z.array(z.enum(['scan', 'slide'])).default([]),
      /** What the paper left open. The next post in the series takes it up. */
      question: z.string().optional(),
    }),
  }),
}
