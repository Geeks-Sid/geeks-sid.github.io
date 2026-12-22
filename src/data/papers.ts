import { z } from 'astro/zod'
import raw from './publications.json'

/** Siddhesh's name as papers print it: "S. Thakur", "Siddhesh P. Thakur" and so on. */
const isMe = (name: string) => /^S\S* (\S+ )?Thakur$/.test(name)

/** One entry in publications.json. A mistake here stops the build, so it can't quietly drop a paper. */
const Paper = z.strictObject({
  id: z.string(),
  title: z.string(),
  /** Full list for short papers, the first few names for long ones. */
  authors: z.array(z.string()).min(1),
  /** Siddhesh's place in the author list, counted from 1. */
  position: z.int().positive(),
  count: z.int().optional(),
  last: z.string().optional(),
  venue: z.string(),
  year: z.int(),
  type: z.enum(['journal', 'conference', 'preprint', 'abstract', 'dataset', 'other']),
  /** Left out when the work has no public page. */
  url: z.url().optional(),
  doi: z.string().optional(),
  arxiv: z.string().optional(),
  pdf: z.url().optional(),
  code: z.url().optional(),
  citations: z.int().nonnegative(),
}).refine((p) => {
  const found = p.authors.findIndex(isMe) + 1
  return found ? found === p.position : p.position > p.authors.length && p.position <= (p.count ?? 0)
}, { path: ['position'], error: 'does not match the place of Siddhesh Thakur in the authors' })
export type Paper = z.infer<typeof Paper>

export const metrics = raw
export const papers = raw.papers.map((p) => {
  const checked = Paper.safeParse(p)
  if (!checked.success) throw new Error(`publications.json, "${p.id}":\n${z.prettifyError(checked.error)}`)
  return checked.data
})
export const asOf = new Date(raw.asOf + 'T12:00:00Z').toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

const initials = (name: string) => {
  const parts = name.split(' ')
  const family = parts.pop()!
  return parts.map((p) => p[0] + '.').join(' ') + ' ' + family
}

/** Splits an author line around Siddhesh, so that the page can mark the name. */
export function byline(p: Paper): [before: string, me: string, after: string] {
  const { authors, position, last } = p
  const total = p.count ?? authors.length
  const me = position - 1
  let before = authors.slice(0, me).map(initials)
  if (before.length > 4) before = [...before.slice(0, 3), '…']
  else if (position > authors.length) before = [...before, '…']
  let after = authors.slice(me + 1).map(initials)
  const hidden = total - position - after.length
  if (after.length > 4 || hidden > 0) after = [...after.slice(0, 2), ...(total - position > 3 ? ['…'] : []), ...(last && position !== total ? [initials(last)] : [])]
  if (p.count === undefined) after.push('et al.')
  return [before.length ? before.join(', ') + ', ' : '', 'S. Thakur', after.length ? ', ' + after.join(', ') : '']
}

/** These characters are commands in LaTeX. */
const tex = (s: string) => s.replace(/[&%#_]/g, '\\$&')

export function bibtex(p: Paper) {
  const names = [...p.authors]
  if (p.count === undefined || p.count > names.length) names.push('others')
  const kind = p.type === 'conference' ? 'inproceedings' : p.type === 'journal' || p.type === 'abstract' ? 'article' : 'misc'
  const where = kind === 'inproceedings' ? 'booktitle' : kind === 'article' ? 'journal' : 'howpublished'
  const rows = [['title', `{${tex(p.title)}}`], ['author', names.join(' and ')], [where, tex(p.venue)], ['year', String(p.year)], ['doi', p.doi], ['eprint', p.arxiv], ['url', p.url]]
  return `@${kind}{thakur-${p.id},\n${rows.filter(([, v]) => v).map(([k, v]) => `  ${k} = {${v}}`).join(',\n')}\n}`
}
