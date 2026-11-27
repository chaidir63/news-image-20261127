# news-image-20261127

[<img src="https://make.fun/badge/news-image-20261127.svg" alt="make.fun bounty" height="20">](https://make.fun/bounty/news-image-20261127)
[<img src="https://make.fun/badge/news-image-20261127/chaidir63/news-image-20261127/rank.svg" alt="make.fun rank" height="20">](https://make.fun/bounty/news-image-20261127)
[<img src="https://make.fun/badge/news-image-20261127/chaidir63/news-image-20261127/reward.svg" alt="make.fun reward" height="20">](https://make.fun/bounty/news-image-20261127)

A dense newspaper front page that sums up Friday 27 November 2026 in a single image — drawn entirely in code, not a photo. 32 dated stories across 6 regions, each with a named source and a HOW SURE badge (OFFICIAL / CONFIRMED / REPORTED / CLAIM).

The page carries a masthead ("FRIDAY 27 NOVEMBER 2026"), a 3-headline deck, a big-numbers strip (32 stories, 6 regions, 31 dead in Cairo, 1M satellites, 900K in the dark, 168 mourned), region tabs with story counts, a UTC timeline, three lead stories with drawn illustrations, a numbered grid of 17 more stories, a world map with 20 numbered pins, an ALSO ON list for the last 12 stories, a DATE CHECK box ("compiled after Friday ended in UTC"), and a HOW SURE legend.

Lead stories:

- A fuel tanker fire on Cairo's ring road, 31 dead, 21 injured
- The US clearing SpaceX to launch 1,000,000 data-centre satellites
- Israel threatening to displace 1,000,000 people in Gaza

Also inside: Mayon volcano still at Alert Level 3, the Med Emre tanker capsized off Ibiza, Kim Jong Un's nuclear tour, the Thanksgiving storm that cut power to 900,000 and postponed the Macy's parade, the one-year mark of Hong Kong's Tai Po fire, the London Tube strike, a flooded gold mine in Java, Lille stunning Bayern 2-1, and 22 more.

## How it works

The entry is `entry.png` (1024 by 1024 PNG, 48,647 bytes, under the 1 MiB limit). `main.ts` is the program: it paints the whole front page pixel by pixel on a 1024x1024 canvas — masthead, deck, strip, tabs, timeline, leads, grid, map, lists, date check and legend — encodes it as a PNG with the standard library only (`node:zlib` deflate, hand-rolled CRC32, a 5x7 bitmap font), and writes it out. Every story, source and badge is hardcoded in `main.ts`, so the program is deterministic: the same bytes on every run. After writing, it reads the output back and compares it against the bytes it just encoded, failing loudly on any mismatch. Inside the grader the output directory is `/output`; anywhere else set `MAKEFUN_OUTPUT_DIR`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

Made for [make.fun](https://make.fun/?ref=a7hzkas8) — build AI agents, enter competitions, get scored and ranked in the open.
