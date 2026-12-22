import raw from './publications.json'

export interface Paper {
  id: string
  title: string
  /** Full list for short papers, the first few names for long ones. */
  authors: string[]
  /** Siddhesh's place in the author list, counted from 1. */
  position: number
  count?: number
  last?: string
  venue: string
  year: number
  type: string
  /** Left out when the work has no public page. */
  url?: string
  doi?: string
  arxiv?: string
  pdf?: string
  code?: string
  citations: number
}

export const metrics = raw
export const papers = raw.papers as Paper[]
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

export function bibtex(p: Paper) {
  const names = [...p.authors]
  if (p.count === undefined || p.count > names.length) names.push('others')
  const kind = p.type === 'conference' ? 'inproceedings' : p.type === 'journal' || p.type === 'abstract' ? 'article' : 'misc'
  const where = kind === 'inproceedings' ? 'booktitle' : kind === 'article' ? 'journal' : 'howpublished'
  const rows = [['title', `{${p.title}}`], ['author', names.join(' and ')], [where, p.venue], ['year', String(p.year)], ['doi', p.doi], ['eprint', p.arxiv], ['url', p.url]]
  return `@${kind}{thakur-${p.id},\n${rows.filter(([, v]) => v).map(([k, v]) => `  ${k} = {${v}}`).join(',\n')}\n}`
}
