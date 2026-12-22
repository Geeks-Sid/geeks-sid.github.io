# geeks-sid.github.io

Siddhesh Thakur's website. Built with [Astro](https://astro.build), a small WebGL renderer for the head (`src/scripts/head.ts`) and [OpenSeadragon](https://openseadragon.github.io) for the pathology slide.

## Run it

Needs Node 22.23.4 or later.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # type check, then build into dist/
```

Every push to `main` builds the site and publishes it to GitHub Pages.

## Change it

| To change | Edit |
| --- | --- |
| Papers and citation counts | `src/data/publications.json` |
| Jobs, education, grants, awards, talks, software, links | `src/data/profile.ts` (the home page, `/cv` and the CV file all read it). For a new job, change `role` and `employer` at the top and add the job to `experience` |
| How the timeline opens | `src/components/Timeline.astro` and `src/scripts/timeline.ts` |
| The text beside the head and the slide | `src/components/Stage.astro` |
| "Out of the lab, into the clinic" | `src/pages/index.astro` |

### Papers and citations

Citation numbers are a snapshot of [Google Scholar](https://scholar.google.com/citations?user=N-MzecYAAAAJ), which has no public API. To refresh them, edit `citations`, `hIndex`, `i10Index`, `byYear` and `asOf` at the top of `publications.json`. The date on the page comes from `asOf`.

A paper looks like this:

```json
{
  "id": "short-unique-name",
  "title": "Title of the paper",
  "authors": ["Siddhesh Thakur", "Second Author"],
  "position": 1,
  "count": 12,
  "last": "Last Author",
  "venue": "Neuro-Oncology",
  "year": 2026,
  "type": "journal",
  "url": "https://doi.org/...",
  "doi": "10....",
  "citations": 0
}
```

`authors` holds up to the first six names, `position` is your place in the author list and `count` is how many authors there are. `type` is `journal`, `conference`, `preprint`, `abstract`, `dataset` or `other`. Leave out `url` and `doi` if the work has no public page. The build stops with a message if an entry has an unknown `type`, a misspelled field or the wrong `position`.

### Blog posts

```bash
npm run new:post -- "Post title"
```

This creates a Markdown file in `src/content/blog/`. Posts start as drafts, which only `npm run dev` shows. Delete the `draft: true` line to publish. The Blog link appears once there is a published post.

A post with a `paper` in its header joins the series on `/blog/`, in the order of the papers' dates. Its `question` leads to the next post. Copy the header of an existing post, such as `same-wait.md`, and put the picture in `src/content/blog/images/`. `scripts/assets/blog_figures.py` drew the pictures that are there now.

### The CV file

`src/pages/Siddhesh-Thakur-CV.pdf.ts` makes the PDF on every build, from the same data as the CV page. There is no file to update by hand.

## The scan and the slide

- **Head:** the ICBM 2009a T1 template from the McConnell Brain Imaging Centre, McGill University. Its notice is in `public/volume/LICENSE.txt` and must stay with the data.
- **Tumor:** patient W5 of the Ivy Glioblastoma Atlas Project, a contrast MRI (T1-Gd) with the outlines from the University of Pennsylvania. From [Pati et al., 2020](https://doi.org/10.7937/9j41-7d44), CC BY 3.0, so the credit in the footer must stay. The scan was turned and moved to line up with the head, never stretched, then smoothed.
- **Slide:** a glioblastoma, TCGA-06-1087-01Z-00-DX2, from the [NCI Genomic Data Commons](https://portal.gdc.cancer.gov/files/dd43c813-8113-4adb-8a35-d30ef7530199) (open access). The background was cleaned.

`pack_volume.py`, `pack_tumor.py` and `tile_slide.py` in `scripts/assets/` rebuild them from the original files. What each scroll step shows is set in `STEPS` in `src/scripts/stage.ts`. If you move the cut, check that the label points (`PINS` in `src/scripts/head.ts`) still land in the right part.
