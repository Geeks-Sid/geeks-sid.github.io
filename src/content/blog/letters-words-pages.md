---
title: "Letters, words, pages"
date: 2026-12-21
summary: "To read a giant slide, start small and build up."
paper:
  title: "Scaling Vision Transformers to Gigapixel Images via Hierarchical Self-Supervised Learning"
  by: "Richard J. Chen and colleagues"
  venue: "CVPR"
  date: "2022-06"
  url: "https://arxiv.org/abs/2206.02647"
image: ./images/letters-words-pages.webp
alt: "Four steps of zooming in on a tissue slide: the slide, a region, a patch and a single cell."
caption: "From left to right, each picture is a small part of the one before: 4,096, 256 and 16 pixels wide."
credit: [slide]
question: "For a rare cancer, no hospital has enough patients. How do you learn from many without collecting their scans?"
---

You don't read a book one letter at a time, and you don't take it in all at once either. Letters make words, words make sentences, sentences make pages.

## The idea

A tissue slide works the same way. Pixels make cells, cells make patterns, patterns make tissue. This model, called HIPT, reads in those steps. It learns small squares first, then bigger ones made of them, then the whole slide.

And it learns the lower steps without labels, with a matching game like the one from 2020.

## What they found

It studied 10,678 slides from 33 types of cancer. It then beat the earlier methods at telling cancer types apart and at predicting how long patients live.

## What I think

This paper respects how tissue is built. A pathologist zooms in and out all day. One cell can look scary on its own and harmless next to its neighbors.

It also ties the thread together: the matching game, the picture as a sentence, and one word per slide, all in one model.
