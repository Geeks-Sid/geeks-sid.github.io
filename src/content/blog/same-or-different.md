---
title: "Same or different?"
date: 2026-12-21
summary: "A computer taught itself to see by playing a matching game."
paper:
  title: "A Simple Framework for Contrastive Learning of Visual Representations"
  by: "Ting Chen and colleagues"
  venue: "ICML"
  date: "2020-07"
  url: "https://proceedings.mlr.press/v119/chen20j.html"
image: ./images/same-or-different.webp
alt: "One tissue picture is cropped and recolored in two ways, and the two results are marked as equal. A picture from another patient is marked as not equal."
caption: "Crop and recolor one picture in two ways. The computer must say that these two belong together and that the third does not."
credit: [slide]
question: "That was a new way to learn. Could there also be a new way to look?"
---

Think of how a small child learns what a dog is. Nobody labels every dog. The child sees the same dog from the front, from the side, in the sun and in the shade, and works out that it is one dog.

## The idea

This method, called SimCLR, plays the same game. Take a photo. Make two changed copies: crop them, shift the colors, blur them a little. Then ask the computer which copies came from the same photo.

To win, it has to notice shapes and textures. No labels needed.

## What they found

Afterwards the team gave it labels for only 1 in 100 training photos. The right answer was among its top five guesses 85.8% of the time.

## What I think

Medicine has mountains of pictures and very few labels, so this felt made for us.

There is a catch. For a photo of a dog, color hardly matters. On a tissue slide, a change in color can be the disease. You have to choose the game with care.
