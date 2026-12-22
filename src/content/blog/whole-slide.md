---
title: "The whole slide"
date: 2026-12-21
summary: "The pieces finally came together, using slides from everyday care."
paper:
  title: "A whole-slide foundation model for digital pathology from real-world data"
  by: "Hanwen Xu and colleagues"
  venue: "Nature"
  date: "2024-05"
  url: "https://doi.org/10.1038/s41586-024-07441-w"
image: ./images/whole-slide.webp
alt: "Bar chart of slides in each study: 44,732 in 2019, 10,678 for HIPT in 2022, 100,426 for UNI and 171,189 for GigaPath in 2024."
caption: "How the four slide papers in this series grew. “One word” is the 2019 paper about learning from the diagnosis alone."
question: "These are scores on stored slides. Does AI help when real patients walk in?"
---

One slide can be cut into tens of thousands of squares. Most earlier models looked at a handful of them and hoped for the best. That is like judging a film by ten random frames.

## The idea

Learn the squares first, then learn how they fit together over the whole slide. The model is called Prov-GigaPath. Its slides came from the everyday work of 28 cancer centers.

## What they found

It learned from 1.3 billion squares in 171,189 slides. On 25 of 26 tests it did as well as or better than every other model, and 18 of those wins were clear.

They also shared the model openly, so others can build on it.

## What I think

I like that the slides came from everyday care and not from a tidy collection. That is what a hospital really looks like.

Still, few people can afford to run a model over that many slides. That is why I led [TRACE](https://doi.org/10.59275/j.melba.2026-c671). It shares slides that have already been turned into numbers, so a student with a laptop can start where the big labs stopped.
