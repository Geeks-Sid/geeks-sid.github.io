---
title: "The whole exam"
date: 2026-12-21
summary: "Back to brain scans, this time with everything a hospital has."
paper:
  title: "Learning neuroimaging models from health system-scale data"
  by: "Yiwei Lyu and colleagues"
  venue: "Nature Biomedical Engineering"
  date: "2026-02"
  url: "https://doi.org/10.1038/s41551-025-01608-0"
image: ./images/whole-exam.webp
alt: "Twenty slices from one brain scan, and an arrow to three boxes: look now, look soon, can wait."
caption: "A radiologist looks through many slices like these for one patient. The model can suggest who should be seen first."
credit: [scan]
question: "It can put urgent scans first. Do patients then get help sooner?"
---

In 2019 this series began with 455 patients and one kind of tumor. Seven years later, the brain scans are back.

## The idea

Don't pick the neat cases. Take the brain scans a big health system has made, more than 220,000 exams, and learn from all of them. The model is called Prima.

An exam is a stack of many pictures. Prima reads it in steps, small pieces first, then the whole exam. That is the same trick we saw for tissue slides.

## What they found

For one year they tested it on 29,431 exams. It covered 52 different diagnoses. Shown one patient with a problem and one without, it picked the right one about 92 times out of 100, on average. It can also suggest which scan a doctor should open first.

## What I think

From one tumor to 52 diagnoses is a huge step, and it came from using the messy everyday scans, not from throwing them away.

The scans came from one health system, so I would like to see it tested in others. Children are another open question for me. I now work with data from children with brain tumors, and models made for adults can't be trusted there without a new test.
