---
title: "One word per slide"
date: 2026-12-21
summary: "A computer found cancer after being told only “cancer” or “no cancer”."
paper:
  title: "Clinical-grade computational pathology using weakly supervised deep learning on whole slide images"
  by: "Gabriele Campanella and colleagues"
  venue: "Nature Medicine"
  date: "2019-07"
  url: "https://doi.org/10.1038/s41591-019-0508-1"
image: ./images/one-word-per-slide.webp
alt: "A stained tissue slide labeled with the single word Tumor. An arrow leads to the same slide cut into squares, with a few squares highlighted."
caption: "The computer gets one word for the whole slide and has to work out which squares earned it. This drawing shows the idea on a brain tumor slide. The squares were picked by how dark they are, not by the paper’s model."
credit: [slide]
question: "It still needed a doctor’s word for every slide. Could a computer learn with no words at all?"
---

A pathologist looks at thin slices of tissue under a microscope and decides if there is cancer. One slide can hold tens of thousands of cells. Outlining the bad ones by hand takes forever.

## The idea

Skip the outlines. Give the computer the slide and the final answer from the medical record. If the answer is “cancer”, at least one small square must show it. If the answer is “no cancer”, none of them do. With enough slides, the computer works out what the guilty squares have in common.

## What they found

They used 44,732 slides from 15,187 patients. Shown one slide with cancer and one without, the computer ranked them correctly more than 98 times out of 100.

In their tests, pathologists could have skipped at least 65% of the slides without missing a cancer.

## What I think

The clever part is what they left out. Hospitals already have millions of slides with a diagnosis attached. This paper turned that pile into a teacher.

It also moves this story from scans to slides, from the whole brain down to single cells.
