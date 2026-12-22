---
title: "Pictures and captions"
date: 2026-12-21
summary: "A computer learned to name things by reading captions on the internet."
paper:
  title: "Learning Transferable Visual Models From Natural Language Supervision"
  by: "Alec Radford and colleagues"
  venue: "ICML"
  date: "2021-07"
  url: "https://proceedings.mlr.press/v139/radford21a.html"
image: ./images/pictures-and-captions.webp
alt: "A grid with three pictures and three captions: a person’s head, a brain scan, cells under a microscope. Each picture is matched with its own caption."
caption: "Match each picture with its caption. Do that 400 million times and you learn what things are called."
credit: [scan, slide]
question: "Internet photos are small. A tissue slide can be 150,000 pixels wide. How do you read something that big?"
---

Until now, a computer could only name things from a fixed list. Teach it cats and dogs, and it has no idea what a horse is.

## The idea

The internet is full of pictures with words next to them. This model, called CLIP, looked at 400 million of them and played a game: which caption goes with which picture?

After that, you can test it with any words you like. Write “a photo of a horse”, and it tells you how well the picture fits.

## What they found

On a famous photo test, it did as well as a classic model that had studied 1.28 million labeled examples. CLIP had used none of them.

## What I think

A caption is a free teacher, and hospitals have captions too. Every scan and every slide comes with a report written by a doctor.

But a model that learns from the internet also learns the internet's mistakes. I would not want that in a clinic without a lot of checking.
