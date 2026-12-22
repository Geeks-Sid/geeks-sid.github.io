---
title: "One click"
date: 2026-12-21
summary: "Point at anything and get its outline."
paper:
  title: "Segment Anything"
  by: "Alexander Kirillov and colleagues"
  venue: "arXiv"
  date: "2023-04"
  url: "https://arxiv.org/abs/2304.02643"
image: ./images/one-click.webp
alt: "A microscope picture twice. On the left, a dot sits on one cell, which has an outline. On the right, more cells have outlines too."
caption: "Click a cell and get its outline. This drawing shows the idea. Simple software made these outlines, not the paper’s model."
credit: [slide]
question: "It can outline a cell, but it can’t tell you what the cell means. Who can?"
---

In 2019, teaching a computer to outline tumors took experts, patience and hundreds of scans. For every new kind of object you started over.

## The idea

Build one model that outlines anything. You click on a spot, and it answers with the shape around it. The team called it Segment Anything.

To teach it, they went around in a loop. The model drew outlines, people fixed them, and the model learned from the fixes. Later it drew them alone.

## What they found

The loop ended with over 1 billion outlines on 11 million pictures. Often the model did as well as tools built for one job, on pictures it had never seen.

## What I think

I have spent a lot of time around hand-drawn outlines, so this felt a bit like magic.

But it learned from everyday photos. The edge of a coffee cup is sharp. The edge of a tumor is a smear, and even [experts don't always draw it the same way](https://doi.org/10.1002/mp.14556). And the model has no idea what it just outlined.
