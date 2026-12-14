---
title: My reviews
description: Judge the world
sourceCollection: reviews
layout: full
inline: true
groupBy: [rating, status]
filterBy: [type]
fieldDisplay:
  type:
    label: Type
    values:
      - value: game
        label: Games
      - value: movie
        label: Movies
        layout: compact
      - value: tv-show
        label: TV Shows
      - value: anime
        label: Anime
        layout: compact
      - value: manga
        label: Manga
      - value: event
        label: Events
      - value: drink
        label: Drinks
      - value: food
        label: Food
  rating:
    label: Rating
    values:
      - value: true
        label: Good
      - value: false
        label: Bad
      - value: 5
        label: 5 stars
      - value: 4.5
        label: 4.5 stars
      - value: 4
        label: 4 stars
      - value: 3.5
        label: 3.5 stars
      - value: 3
        label: 3 stars
      - value: 2.5
        label: 2.5 stars
      - value: 2
        label: 2 stars
      - value: 1.5
        label: 1.5 stars
      - value: 1
        label: 1 star
      - value: 0.5
        label: 0.5 stars
  status:
    label: Status
    values:
      - value: in-progress
        label: In progress
      - value: backlog
        label: Backlog
      - value: completed
        label: Completed
      - value: abandoned
        label: Abandoned
---

I always wanted to have a space to jot down short thoughts and experiences, mostly to remember I did or tried something before; so I built this! It's a similar idea to https://compend.org, but just for me.
