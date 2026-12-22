// npm run new:post -- "Post title"
import { existsSync, writeFileSync } from 'node:fs'

const title = process.argv.slice(2).join(' ').trim()
const slug = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
if (!slug) {
  console.error('Give the post a title: npm run new:post -- "Post title"')
  process.exit(1)
}
const file = `src/content/blog/${slug}.md`
if (existsSync(file)) {
  console.error(`${file} already exists.`)
  process.exit(1)
}
const date = new Date().toLocaleDateString('en-CA')
writeFileSync(file, `---\ntitle: ${JSON.stringify(title)}\ndate: ${date}\nsummary: ""\ntags: []\ndraft: true\n---\n\n`)
console.log(`Created ${file}. Remove "draft: true" to publish it.`)
