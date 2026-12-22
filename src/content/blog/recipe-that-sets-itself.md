---
title: "The recipe that sets itself"
date: 2026-12-21
summary: "No new invention, just good habits, and it beat most of the experts."
paper:
  title: "nnU-Net: a self-configuring method for deep learning-based biomedical image segmentation"
  by: "Fabian Isensee and colleagues"
  venue: "Nature Methods"
  date: "2021-02"
  url: "https://doi.org/10.1038/s41592-020-01008-z"
image: ./images/recipe-that-sets-itself.webp
alt: "Four steps in a row: measure the scans, set the dials, train, keep the best."
caption: "The computer studies the scans first, then sets its own dials."
question: "Every new job still means new outlines and new training. Could one model do jobs nobody trained it for?"
---

Every scan is a bit different. Some are sharp, some are blurry, some are thick slices, some thin. For years, experts tuned their programs by hand for each kind.

## The idea

Write the experts' habits down as rules. The program, called nnU-Net, measures the scans, sets its own dials, trains, and keeps the version that works best. The design underneath is the U-Net from 2015. An early version was even named “no new net”.

## What they found

They ran it on 23 public datasets from international contests. Without any hand tuning, it beat most of the methods built for each one.

## What I think

This is my favorite kind of result, because it is humbling. Many papers claimed a fancy new design. This one showed that careful cooking beats a fancy pan.

It is also free, and you don't need to be an expert to use it. That is the spirit of [GaNDLF](https://github.com/mlcommons/GaNDLF), a tool I help build, which trains medical AI without any programming.

Three of its authors also worked on the tumor measuring paper that started this series.
