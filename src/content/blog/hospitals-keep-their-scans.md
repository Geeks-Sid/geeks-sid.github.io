---
title: "The scans stay home"
date: 2026-12-21
summary: "71 hospitals and clinics trained one model without sharing a single scan."
paper:
  title: "Federated learning enables big data for rare cancer boundary detection"
  by: "Sarthak Pati and colleagues"
  venue: "Nature Communications"
  date: "2022-12"
  url: "https://doi.org/10.1038/s41467-022-33407-5"
image: ./images/hospitals-keep-their-scans.webp
alt: "Six brain scans from six patients around a box labeled Shared model, with arrows going both ways between each scan and the box."
caption: "The model travels to each hospital and comes back with what it learned. The scans never leave."
credit: [scan]
question: "All that work was for one job: outlining one kind of tumor. Could a model outline anything you point at?"
---

Glioblastoma is a deadly brain cancer, and a rare one. No single hospital sees enough patients to teach a computer well. Privacy rules make it hard to pool scans in one place.

## The idea

Don't move the scans. Move the model.

Each hospital trains a copy on its own patients and sends back only numbers: how the copy changed. The changes are combined into one better model, and the next round begins. This is called federated learning.

## What they found

71 sites on six continents took part, with 6,314 patients. Compared with a model trained on public scans, the shared one was 33% better at outlining the part surgeons aim for.

## What I think

This one is close to me. Before a computer can study a brain scan, the skull has to be removed. The study did that with [BrainMaGe](https://doi.org/10.1016/j.neuroimage.2020.117081), a method I led, and it used [the FeTS tool](https://doi.org/10.1088/1361-6560/ac9449), which I helped build.

What stays with me is the trust. The math was hard. Getting 71 places to work as one team was harder.
