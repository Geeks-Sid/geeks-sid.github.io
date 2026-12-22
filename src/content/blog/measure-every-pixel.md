---
title: "Measure every pixel"
date: 2026-12-21
summary: "A computer learned to measure brain tumors more steadily than a ruler can."
paper:
  title: "Automated quantitative tumour response assessment of MRI in neuro-oncology with artificial neural networks"
  by: "Philipp Kickingereder and colleagues"
  venue: "The Lancet Oncology"
  date: "2019-04"
  url: "https://doi.org/10.1016/S1470-2045(19)30098-1"
image: ./images/measure-every-pixel.webp
alt: "The same brain scan twice. On the left, two crossed lines measure a tumor. On the right, the whole tumor and the swelling around it are colored in."
caption: "Left: the usual way, two lines across the bright part. Right: the whole tumor (pink) and the swelling (orange), outlined by experts."
credit: [scan]
question: "It learned from scans that experts had outlined by hand. What if nobody has time to do that?"
---

Is a tumor growing or shrinking? Doctors often answer by drawing two lines across it on a scan. But tumors are lumpy, and two lines miss a lot.

## The idea

Show a computer brain scans from 455 patients, with every tumor outlined by an expert. Then let it outline new ones by itself, pixel by pixel.

## What they found

The team tested it on 2,034 scans from 34 hospitals and clinics. They asked one question: when did the tumor start growing again?

Two groups of doctors using lines agreed 51% of the time. The computer and a radiologist's full outline agreed 87% of the time.

## What I think

I like this paper because it fixes something boring. Nobody dreams of better measuring. But if the ruler is shaky, every treatment decision after it is shaky too.

This is also where I came in. In 2018 I was a student in India, entering a contest to outline these same tumors and [predict how long patients would live](https://doi.org/10.1007/978-3-030-11726-9_33).
