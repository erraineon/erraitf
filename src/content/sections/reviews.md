---
title: My reviews
description: Judge the world
sourceCollection: reviews
singleColumn: true
inline: true
defaultGroupBy: type
groupBy: [type, recommended]
fieldDisplay:
  type:
    label: Type
    values:
      - value: game
        label: Games
      - value: movie
        label: Movies
      - value: tv-show
        label: TV Shows
      - value: tea
        label: Tea
  recommended:
    label: Verdict
    values:
      - value: true
        label: Good
      - value: false
        label: Bad
---

I always wanted to have a space to jot down short thoughts and experiences, mostly to remember I did or tried something before; so I built this! It's a similar idea to https://compend.org, but just for me.
