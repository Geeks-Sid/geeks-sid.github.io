---
title: "A picture is a sentence"
date: 2026-12-21
summary: "A tool built for reading text turned out to be good at seeing."
paper:
  title: "An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale"
  by: "Alexey Dosovitskiy and colleagues"
  venue: "arXiv"
  date: "2020-10"
  url: "https://arxiv.org/abs/2010.11929"
image: ./images/picture-as-words.webp
alt: "A brain scan is cut into a grid of squares, and the squares are laid out in rows like words in a sentence."
caption: "Cut the picture into squares, then read the squares like words."
credit: [scan]
question: "It needed millions of pictures. What do you do with a few hundred?"
---

Computers had become good at reading with a design called the transformer. It looks at every word in a sentence at once and learns which words matter to each other.

## The idea

Cut a picture into small squares, 16 by 16 pixels each. Treat every square as a word. Then use the same reading machine.

Older designs mostly look at nearby pixels first. This one, the vision transformer, can connect the top left corner with the bottom right from the start.

## What they found

With 14 to 300 million training pictures, it matched or beat the best older designs and took less computing to train. With fewer pictures, it did worse.

## What I think

I love that one idea can work for both words and pictures.

But cutting has a price. The same year I worked on [a paper about what goes wrong](https://doi.org/10.3389/fnins.2020.00065) when you chop medical scans into tiles. And 300 million pictures is far more than any hospital can offer.
