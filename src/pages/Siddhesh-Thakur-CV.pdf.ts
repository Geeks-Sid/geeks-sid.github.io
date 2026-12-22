import PDFDocument from 'pdfkit'
import { asOf, byline, metrics, papers } from '../data/papers'
import { awards, chapter, education, experience, grants, groups, interests, profile, reviewing, software, span, talks, tools } from '../data/profile'

/** The CV page as a PDF, made from the same data on every build. */
export const GET = async () => {
  const doc = new PDFDocument({ size: 'LETTER', margins: { top: 50, bottom: 54, left: 54, right: 54 }, bufferPages: true, lang: 'en-US', info: { Title: `${profile.name}, CV`, Author: profile.name } })
  const chunks: Buffer[] = []
  doc.on('data', (c) => chunks.push(c))
  const done = new Promise((r) => doc.on('end', r))

  const files = 'node_modules/@fontsource/mona-sans/files/mona-sans-latin'
  for (const weight of [400, 600]) {
    doc.registerFont(String(weight), `${files}-${weight}-normal.woff`)
    doc.registerFont(`${weight}ext`, `${files}-ext-${weight}-normal.woff`)
  }

  const INK = '#1b1626', SOFT = '#5c5568', LINK = '#4a2f86', RULE = '#d3d1db'
  const LEFT = 54, SIDE = 92, X = LEFT + SIDE, W = doc.page.width - X - LEFT
  const FLOOR = doc.page.height - 54

  interface Run { text: string; bold?: boolean; soft?: boolean; link?: string }
  /** Writes runs of text as one paragraph. The few letters that the main font lacks come from its second file. */
  function write(runs: Run[], { x = X, width = W, size = 9, gap = 3, indent = 0 } = {}) {
    const parts = runs.filter((r) => r.text).flatMap((r) => r.text.split(/([\u0100-\u0130\u0132-\u0151\u0154-\u02ba]+)/).filter(Boolean).map((text) => ({ ...r, text })))
    doc.fontSize(size)
    parts.forEach((p, i) => {
      doc.font((p.bold ? '600' : '400') + (/^[\u0100-\u0130\u0132-\u0151\u0154-\u02ba]/.test(p.text) ? 'ext' : '')).fillColor(p.link ? LINK : p.soft ? SOFT : INK)
      const options = { width: width - indent, lineGap: 1.6, continued: i < parts.length - 1, link: p.link ?? null, underline: false } as PDFKit.Mixins.TextOptions
      i ? doc.text(p.text, options) : doc.text(p.text, x + indent, doc.y, options)
    })
    doc.y += gap
  }
  /** Starts a new page if less than `room` points are left. */
  const need = (room: number) => { if (doc.y + room > FLOOR) doc.addPage() }

  function section(title: string, body: () => void) {
    need(60)
    doc.y += 7
    doc.moveTo(LEFT, doc.y).lineTo(doc.page.width - LEFT, doc.y).lineWidth(0.5).stroke(RULE)
    const top = (doc.y += 8)
    doc.font('600').fontSize(9.5).fillColor(INK).text(title, LEFT, top, { width: SIDE - 12 })
    doc.y = top
    body()
  }

  doc.font('600').fontSize(25).fillColor(INK).text(profile.name, LEFT, 50, { characterSpacing: -0.7 })
  doc.y += 3
  const head = { x: LEFT, width: doc.page.width - LEFT * 2, size: 9.5, gap: 2 }
  write([{ text: `${profile.role}, ${profile.org}. ${profile.place}.` }], head)
  write([{ text: profile.email, link: `mailto:${profile.email}` }, { text: ', ' }, { text: 'geeks-sid.github.io', link: 'https://geeks-sid.github.io' }, ...profile.links.flatMap((l) => [{ text: ', ' }, { text: l.label, link: l.url }])], head)

  section('Interests', () => write([{ text: interests }]))
  section('Experience', () => experience.forEach((e) => {
    need(44)
    write([{ text: e.role, bold: true }], { gap: 0 })
    write([{ text: `${[e.org, e.place].filter(Boolean).join(', ')}. ${span(e, 'long')}`, soft: true }], { gap: 2 })
    for (const point of e.points) {
      need(24)
      doc.circle(X + 3, doc.y + 6, 1).fill(SOFT)
      write([{ text: point }], { indent: 11, gap: 1.5 })
    }
    doc.y += 5
  }))
  section('Education', () => education.forEach((e) => write([{ text: `${e.what}, ${e.where}, ${e.place}. ` }, { text: span(e, 'long'), soft: true }])))
  section('Skills', () => write([{ text: tools }]))
  section('Software and data', () => software.forEach((s) => { need(24); write([{ text: s.name, link: s.url }, { text: `. ${s.text} ` }, { text: `${s.part}.`, soft: true }]) }))
  section('Grants', () => grants.forEach((g) => write([{ text: `${g.text}. ` }, { text: g.note, soft: true }])))
  section('Awards', () => awards.forEach((a) => write([{ text: `${a.text}. ` }, { text: `${a.note}.`, soft: true }])))
  section('Talks', () => talks.forEach((t) => write([{ text: `${t.text}. ` }, { text: `${t.note}.`, soft: true }])))
  section('Reviewer for', () => write([{ text: `${reviewing.join(', ')}.` }]))
  section('Publications', () => {
    write([{ text: `${metrics.citations.toLocaleString('en-US')} citations, h-index ${metrics.hIndex}, i10-index ${metrics.i10Index} (Google Scholar, ${asOf}).` }])
    for (const { title, type } of groups) {
      need(50)
      doc.y += 5
      write([{ text: title, bold: true }])
      for (const p of papers.filter((p) => p.type === type)) {
        const [before, me, after] = byline(p)
        need(38)
        write([{ text: before }, { text: me, bold: true }, { text: `${after.replace(/\.$/, '')}. ` }, { text: p.title, link: p.url }, { text: `. ${p.venue}, ${p.year}.`, soft: true }], { gap: 4 })
      }
    }
    need(50)
    doc.y += 5
    write([{ text: 'Book chapter', bold: true }])
    write([{ text: chapter }])
  })

  const { count } = doc.bufferedPageRange()
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i)
    doc.page.margins.bottom = 0 // or the footer would start a new page
    doc.font('400').fontSize(8).fillColor(SOFT).text(`${profile.name}, page ${i + 1} of ${count}`, LEFT, doc.page.height - 36, { width: doc.page.width - LEFT * 2, align: 'right' })
  }
  doc.end()
  await done
  return new Response(new Uint8Array(Buffer.concat(chunks)), { headers: { 'Content-Type': 'application/pdf' } })
}
