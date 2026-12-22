---
title: "Look-alikes"
date: 2026-12-21
summary: "One model studied 100 million pieces of tissue and became good at 34 jobs."
paper:
  title: "Towards a general-purpose foundation model for computational pathology"
  by: "Richard J. Chen and colleagues"
  venue: "Nature Medicine"
  date: "2024-03"
  url: "https://doi.org/10.1038/s41591-024-02857-3"
image: ./images/look-alikes.webp
alt: "A mosaic of 112 small tissue pictures, sorted so that similar ones sit side by side, from pale pink to dark purple."
caption: "Tissue from 11 brain tumor slides, with look-alikes placed side by side. A few simple color and texture measurements did this sorting. UNI’s sense of “alike” goes much deeper."
credit: [slide]
question: "It sees one small square at a time. What about the whole slide?"
---

Picture someone who has walked through a forest every day for years. They may not know the Latin names, but they know which leaves belong together. Teach them a name once, and they are done.

## The idea

Let a computer take that walk through tissue. This model, called UNI, looked at more than 100 million small pictures from 100,426 slides, covering 20 types of tissue. No labels, only the self-teaching we met in 2020.

Afterwards you teach it a real job with just a few examples.

## What they found

They tried it on 34 jobs, from spotting cancer to sorting it into as many as 108 types. It beat the earlier models.

## What I think

This changed how work in my field starts. We used to train a new model for each question. Now we take one that already knows tissue and ask it the question.

The worry is the same as with any teacher: what did it never see? A model that grew up on slides from a few hospitals may stumble on slides from yours.
