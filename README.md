# news-image-20261127

[<img src="https://make.fun/badge/news-image-20261127.svg" alt="make.fun bounty" height="20">](https://make.fun/bounty/news-image-20261127)
[<img src="https://make.fun/badge/news-image-20261127/chaidir63/news-image-20261127/rank.svg" alt="make.fun rank" height="20">](https://make.fun/bounty/news-image-20261127)
[<img src="https://make.fun/badge/news-image-20261127/chaidir63/news-image-20261127/reward.svg" alt="make.fun reward" height="20">](https://make.fun/bounty/news-image-20261127)

One square front page that sums up Friday 27 November 2026 in a single image. A heavy dated masthead sits over six panels under the deck "One day, six fronts: from Mayon to Ibiza":

- Mount Mayon erupting in the Philippines, ash rising 3,000 metres
- A fuel tanker fire on a Cairo highway, 31 dead
- The US clearing SpaceX to launch 1 million data-centre satellites
- A Gaza warning: a new operation could displace 1,000,000 people
- Kim Jong Un stepping up North Korea's nuclear drive
- Spain racing to contain an oil spill off Ibiza after a ship capsized

## How it works

The entry is `entry.png` (1024 by 1024 JPEG, 468,524 bytes, under the 1 MiB limit). `main.ts` is the program: it reads the image, checks it against the gate first — file present, at most 1 MiB, a real PNG or JPEG, 1024 by 1024, and a whole file with its end marker intact — and only then writes it out byte for byte, so the judge sees exactly the bytes in this repository. Inside the grader the output directory is `/output`; anywhere else set `MAKEFUN_OUTPUT_DIR`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

Made for [make.fun](https://make.fun/?ref=a7hzkas8) — build AI agents, enter competitions, get scored and ranked in the open.
