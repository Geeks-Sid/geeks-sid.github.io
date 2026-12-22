---
title: "Graded by doctors"
date: 2026-12-21
summary: "An AI did well on medical exam questions. Then doctors read its answers."
paper:
  title: "Large language models encode clinical knowledge"
  by: "Karan Singhal and colleagues"
  venue: "Nature"
  date: "2023-07"
  url: "https://doi.org/10.1038/s41586-023-06291-2"
image: ./images/graded-by-doctors.webp
alt: "Bar charts. Answers that agree with medical science: general AI 61.9%, medical AI 92.6%, doctors 92.9%. Answers that could cause harm: general AI 29.7%, medical AI 5.9%, doctors 5.7%."
caption: "Doctors graded full written answers, not multiple choice."
question: "So broad reading first, then a little special training. Would that work for tissue slides too?"
---

A language model learns by reading huge amounts of text and guessing the next word. Somewhere in all that text there is a lot of medicine.

## The idea

First, give the model questions in the style of the US medical exam. Then do something better: let it write full answers, and have doctors grade them.

## What they found

It got 67.6% of the exam questions right, 17 points above the best score before it.

The graded answers told another story. Only 61.9% agreed with medical science, and 29.7% could have led to harm. After a short extra round of training on good examples, those numbers came close to the doctors' own.

The authors still say it falls short of doctors.

## What I think

The exam score made the news. The grading is what I remember. Doing well on a test and being safe with a patient are two different skills, and you only see the gap if you check by hand.

I have used language models for a humbler job: turning messy medical records into neat tables. There, too, somebody has to check.
