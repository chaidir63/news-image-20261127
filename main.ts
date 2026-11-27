// news-image-20261127 — dense newspaper front page, drawn in code.
//
// "Sum up 27 November's world news in one image" ($100, free).
// This program draws the whole front page itself — no photo, no network,
// no image file in the repo. A 1024x1024 RGB canvas is painted pixel by
// pixel (masthead, deck, big-numbers strip, region tabs, UTC timeline,
// three lead stories, a numbered story grid, a world map with numbered
// pins, an ALSO ON list, a DATE CHECK box and a HOW SURE legend), then
// encoded as a PNG with the standard library only (node:zlib deflate)
// and written to the output directory.
//
// The grader runs this program with its output directory at /output. For a
// local run, point MAKEFUN_OUTPUT_DIR at the directory you want:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Note: the output directory is only ever created, never removed. In the
// grader it is a mounted volume, so deleting it would fail and abort the run.
//
// After writing, the program reads the output back and compares it against
// the bytes it just encoded: if anything differs — a short write, a
// truncated file — the run fails loudly instead of handing the judge a
// corrupted image. That read-back is the last line of defence before the
// entry leaves the repository.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;
const MAX_BYTES = 1024 * 1024;

type RGB = [number, number, number];

// ---------- palette ----------
const PAPER: RGB = [251, 247, 236];
const INK: RGB = [22, 22, 22];
const GRAY: RGB = [104, 104, 104];
const LIGHT: RGB = [233, 227, 211];
const RED: RGB = [163, 22, 33];
const BLUE: RGB = [31, 78, 121];
const GREEN: RGB = [46, 125, 50];
const GOLD: RGB = [176, 141, 60];
const ORANGE: RGB = [198, 93, 26];
const WATER: RGB = [205, 223, 233];
const LAND: RGB = [214, 204, 168];
const LANDLINE: RGB = [150, 138, 96];
const WHITE: RGB = [255, 255, 255];

// ---------- PNG encoder (stdlib only) ----------
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePNG(rgb: Buffer, width: number, height: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type 2 = RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter: none
    rgb.copy(raw, y * stride + 1, y * width * 3, (y + 1) * width * 3);
  }
  const idat = deflateSync(raw, { level: 9 });
  const magic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([magic, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

// ---------- 5x7 bitmap font ----------
// One glyph = 7 rows, each row a 5-bit number (bit 4 = leftmost column).
// Lowercase letters sit on the same 7-row grid; g, j, p, q, y descend.
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  a: [0, 0, 14, 1, 15, 17, 15],
  b: [16, 16, 30, 17, 17, 17, 30],
  c: [0, 0, 14, 17, 16, 17, 14],
  d: [1, 1, 15, 17, 17, 17, 15],
  e: [0, 0, 14, 17, 31, 16, 14],
  f: [6, 9, 8, 30, 8, 8, 8],
  g: [0, 15, 17, 17, 15, 1, 14],
  h: [16, 16, 30, 17, 17, 17, 17],
  i: [4, 0, 12, 4, 4, 4, 14],
  j: [2, 0, 6, 2, 2, 18, 12],
  k: [16, 16, 18, 20, 24, 20, 18],
  l: [12, 4, 4, 4, 4, 4, 14],
  m: [0, 0, 26, 21, 21, 21, 21],
  n: [0, 0, 30, 17, 17, 17, 17],
  o: [0, 0, 14, 17, 17, 17, 14],
  p: [0, 30, 17, 17, 30, 16, 16],
  q: [0, 15, 17, 17, 15, 1, 1],
  r: [0, 0, 22, 25, 16, 16, 16],
  s: [0, 0, 15, 16, 14, 1, 30],
  t: [8, 8, 28, 8, 8, 8, 6],
  u: [0, 0, 17, 17, 17, 18, 13],
  v: [0, 0, 17, 17, 17, 10, 4],
  w: [0, 0, 17, 21, 21, 21, 10],
  x: [0, 0, 17, 10, 4, 10, 17],
  y: [0, 17, 17, 17, 15, 1, 14],
  z: [0, 0, 31, 2, 4, 8, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31],
  '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '.': [0, 0, 0, 0, 0, 12, 12],
  ',': [0, 0, 0, 0, 12, 4, 8],
  ':': [0, 12, 12, 0, 12, 12, 0],
  ';': [0, 12, 12, 0, 12, 4, 8],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 6, 4, 0, 4],
  "'": [4, 4, 8, 0, 0, 0, 0],
  '"': [10, 10, 10, 0, 0, 0, 0],
  '-': [0, 0, 0, 14, 0, 0, 0],
  '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8],
  '/': [1, 2, 2, 4, 8, 8, 16],
  '&': [12, 18, 20, 8, 21, 18, 13],
  '%': [25, 26, 2, 4, 8, 11, 19],
  '+': [0, 4, 4, 31, 4, 4, 0],
  '=': [0, 0, 31, 0, 31, 0, 0],
  '*': [0, 4, 21, 14, 21, 4, 0],
  '#': [10, 10, 31, 10, 31, 10, 10],
  '@': [14, 17, 23, 21, 22, 16, 14],
  _: [0, 0, 0, 0, 0, 0, 31],
  $: [4, 15, 20, 14, 5, 30, 4],
  '[': [14, 8, 8, 8, 8, 8, 14],
  ']': [14, 2, 2, 2, 2, 2, 14],
};

const BLANK_GLYPH = [0, 0, 0, 0, 0, 0, 0];

// ---------- canvas ----------
class Canvas {
  buf: Buffer;
  w: number;
  h: number;
  constructor(w: number, h: number, bg: RGB) {
    this.w = w;
    this.h = h;
    this.buf = Buffer.alloc(w * h * 3);
    this.fill(bg);
  }
  fill(c: RGB): void {
    for (let i = 0; i < this.w * this.h; i++) {
      this.buf[i * 3] = c[0];
      this.buf[i * 3 + 1] = c[1];
      this.buf[i * 3 + 2] = c[2];
    }
  }
  px(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    this.buf[i] = c[0];
    this.buf[i + 1] = c[1];
    this.buf[i + 2] = c[2];
  }
  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.px(xx, yy, c);
  }
  hline(x: number, y: number, w: number, c: RGB, t = 1): void {
    this.rect(x, y, w, t, c);
  }
  vline(x: number, y: number, h: number, c: RGB, t = 1): void {
    this.rect(x, y, t, h, c);
  }
  frame(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
    this.hline(x, y, w, c, t);
    this.hline(x, y + h - t, w, c, t);
    this.vline(x, y, h, c, t);
    this.vline(x + w - t, y, h, c, t);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
    for (let yy = -ry; yy <= ry; yy++) {
      const t = 1 - (yy * yy) / (ry * ry);
      if (t < 0) continue;
      const dx = Math.floor(rx * Math.sqrt(t));
      for (let xx = -dx; xx <= dx; xx++) this.px(cx + xx, cy + yy, c);
    }
  }
  circle(cx: number, cy: number, r: number, c: RGB): void {
    this.ellipse(cx, cy, r, r, c);
  }
  // Draw text left-aligned; returns the pixel width drawn.
  text(str: string, x: number, y: number, scale: number, c: RGB, bold = false): number {
    let cx = x;
    for (const ch of str) {
      const glyph = FONT[ch] ?? BLANK_GLYPH;
      for (let r = 0; r < 7; r++) {
        const row = glyph[r];
        for (let b = 0; b < 5; b++) {
          if (row & (1 << (4 - b))) {
            const px0 = cx + b * scale;
            const py0 = y + r * scale;
            this.rect(px0, py0, scale, scale, c);
            if (bold) this.rect(px0 + 1, py0, scale, scale, c);
          }
        }
      }
      cx += 6 * scale;
    }
    return cx - x - scale;
  }
  textWidth(str: string, scale: number): number {
    return str.length * 6 * scale - scale;
  }
  textCentered(str: string, cx: number, y: number, scale: number, c: RGB, bold = false): void {
    this.text(str, cx - Math.floor(this.textWidth(str, scale) / 2), y, scale, c, bold);
  }
  // Word-wrap to a pixel width; returns lines (no trailing spaces).
  wrap(text: string, maxWidth: number, scale: number): string[] {
    const maxChars = Math.max(1, Math.floor((maxWidth + scale) / (6 * scale)));
    const words = text.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const word of words) {
      const next = cur ? cur + ' ' + word : word;
      if (next.length <= maxChars) {
        cur = next;
      } else {
        if (cur) lines.push(cur);
        // A single over-long word is hard-split.
        let rest = word;
        while (rest.length > maxChars) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        cur = rest;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  // Draw wrapped lines; returns the y just below the last line.
  paragraph(text: string, x: number, y: number, maxWidth: number, scale: number, c: RGB, lineGap = 2): number {
    const lines = this.wrap(text, maxWidth, scale);
    let yy = y;
    for (const line of lines) {
      this.text(line, x, yy, scale, c);
      yy += 7 * scale + lineGap;
    }
    return yy;
  }
}

// ---------- stories ----------
// Every story is from the 27 November 2026 news cycle (reported 26-27 Nov),
// with a region, a named source and a HOW SURE badge:
//   OFFICIAL  = from an official body (FCC, PHIVOLCS, TfL, WHO, a court)
//   CONFIRMED = toll or figure confirmed by authorities and several outlets
//   REPORTED  = reported by named outlets, not yet officially confirmed
//   CLAIM     = a claim by one party
// lat/lon place the numbered pin on the world map (pins 1-20 only).
type Badge = 'OFFICIAL' | 'CONFIRMED' | 'REPORTED' | 'CLAIM';
type Story = {
  n: number;
  headline: string;
  body: string;
  region: string;
  source: string;
  badge: Badge;
  lat: number;
  lon: number;
  dx?: number;
  dy?: number;
};

const BADGE_COLOR: Record<Badge, RGB> = {
  OFFICIAL: GREEN,
  CONFIRMED: BLUE,
  REPORTED: GOLD,
  CLAIM: RED,
};

const STORIES: Story[] = [
  {
    n: 1,
    headline: 'TANKER FIRE KILLS 31 ON CAIRO RING ROAD',
    body: "A fuel tanker overturned on Cairo's ring road on Wednesday evening and burst into flames, killing 31 people and injuring 21. Prosecutors say a car clipped the tanker, which hit a wall and spilled fuel across 27 vehicles. A suspect driver was arrested on Thursday as lawmakers demanded accountability for the latest in a string of transport disasters.",
    region: 'MIDDLE EAST',
    source: 'Reuters',
    badge: 'CONFIRMED',
    lat: 30.0,
    lon: 31.2,
  },
  {
    n: 2,
    headline: 'FCC CLEARS SPACEX TO LAUNCH 1,000,000 SATELLITES',
    body: 'The US Federal Communications Commission has authorised SpaceX to deploy one million satellites for its Starmind orbital data-centre network, the largest constellation ever approved. The first satellite must fly by 2033 and the full fleet by 2040. Scientists warn the scale could transform the night sky and crowd low Earth orbit.',
    region: 'AMERICAS',
    source: 'FCC / WSJ',
    badge: 'OFFICIAL',
    lat: 38.9,
    lon: -77.0,
  },
  {
    n: 3,
    headline: 'ISRAEL THREATENS TO DISPLACE 1,000,000 IN GAZA',
    body: "Israel has threatened to displace another one million Palestinians in Gaza if Hamas refuses to disarm, Defence Minister Israel Katz said on Thursday, warning of a new operation, Gideon's Chariots II. Israeli jets destroyed five residential buildings in Gaza City overnight as Hamas put the death toll from ceasefire violations at about 1,700.",
    region: 'MIDDLE EAST',
    source: 'Reuters',
    badge: 'REPORTED',
    lat: 31.5,
    lon: 34.5,
  },
  {
    n: 4,
    headline: 'Mayon holds at Alert Level 3 as lava dome grows',
    body: 'PHIVOLCS keeps the volcano at Alert Level 3 after a new lava dome appeared; 1,400 people remain evacuated from the danger zone.',
    region: 'ASIA',
    source: 'PHIVOLCS',
    badge: 'OFFICIAL',
    lat: 13.25,
    lon: 123.7,
  },
  {
    n: 5,
    headline: 'Tanker capsizes off Ibiza; 1 dead, 7,000t diesel at risk',
    body: 'The Malta-flagged Med Emre keeled over 30 nautical miles off Ibiza; all 17 crew were rescued, one later died. No major spill so far.',
    region: 'EUROPE',
    source: 'Reuters',
    badge: 'CONFIRMED',
    lat: 38.9,
    lon: 2.3,
  },
  {
    n: 6,
    headline: 'Kim tours nuclear sites, orders more tactical warheads',
    body: "KCNA photos show Kim among centrifuges and warheads at two nuclear plants; he vows the arsenal will 'never seek approval'.",
    region: 'ASIA',
    source: 'KCNA / AP',
    badge: 'REPORTED',
    lat: 39.0,
    lon: 125.8,
  },
  {
    n: 7,
    headline: "Thanksgiving storm cuts power to 900,000; Macy's parade postponed",
    body: "A coastal storm flooded East Coast towns and cut power to 961,000 customers at its peak; the 100th Macy's parade moves to Saturday.",
    region: 'AMERICAS',
    source: 'AP',
    badge: 'CONFIRMED',
    lat: 40.0,
    lon: -75.0,
  },
  {
    n: 8,
    headline: 'Hong Kong marks one year since Tai Po fire killed 168',
    body: 'Survivors mourn 168 victims of the Wang Fuk Court inferno a year on; the government rejects an official memorial and offers HK$630m in grants.',
    region: 'ASIA',
    source: 'Reuters',
    badge: 'REPORTED',
    lat: 22.3,
    lon: 114.2,
  },
  {
    n: 9,
    headline: 'London Tube strike strands commuters for a second day',
    body: 'RMT drivers walk out for 24 hours in a row over a four-day week; most lines suspended or severely delayed until midday Friday.',
    region: 'EUROPE',
    source: 'TfL',
    badge: 'OFFICIAL',
    lat: 51.5,
    lon: -0.1,
  },
  {
    n: 10,
    headline: 'Flooded gold mine in Java kills 13; 13 still missing',
    body: 'Heavy rain flooded an unauthorised gold mine in Bogor, trapping 26 workers 100m down; rescuers pulled 13 bodies out, 13 still missing.',
    region: 'ASIA',
    source: 'Reuters',
    badge: 'CONFIRMED',
    lat: -6.6,
    lon: 106.8,
  },
  {
    n: 11,
    headline: 'Lille stun Bayern 2-1; Liverpool cruise 3-0 in Bruges',
    body: 'Lille came from behind to beat Bayern 2-1 in the Champions League; Isak scored twice as Liverpool won 3-0 at Club Brugge.',
    region: 'EUROPE',
    source: 'UEFA / BBC',
    badge: 'CONFIRMED',
    lat: 50.6,
    lon: 3.06,
  },
  {
    n: 12,
    headline: 'Houthi strike hits Saudi Jazan refinery; 1 killed',
    body: 'A Houthi projectile struck the Jazan refinery in southwestern Saudi Arabia, killing one person and halting operations, the coalition said.',
    region: 'MIDDLE EAST',
    source: 'Reuters',
    badge: 'REPORTED',
    lat: 16.9,
    lon: 42.5,
  },
  {
    n: 13,
    headline: 'Zelensky warns of mass Russian attack on power grid',
    body: 'President Zelensky says Russia is preparing another mass strike on energy infrastructure as drones kill three and hit a Kharkiv university.',
    region: 'EUROPE',
    source: 'AP',
    badge: 'REPORTED',
    lat: 50.4,
    lon: 30.5,
  },
  {
    n: 14,
    headline: 'Iranian drones kill 2 Italians at Kuwait facility',
    body: 'Two Italian technicians died when Iranian drones struck a facility in Kuwait; flights were diverted as Kuwait intercepted the attack.',
    region: 'MIDDLE EAST',
    source: 'AP',
    badge: 'REPORTED',
    lat: 29.4,
    lon: 47.5,
  },
  {
    n: 15,
    headline: 'EU leaders push for budget deal before year-end',
    body: 'EU leaders aim to agree the budget before year-end, Merz says, as Sweden walks out of talks and Le Pen attacks the deal.',
    region: 'EUROPE',
    source: 'AP',
    badge: 'REPORTED',
    lat: 50.8,
    lon: 4.4,
  },
  {
    n: 16,
    headline: "Trump presses Putin to end 'every' hostility",
    body: "The US president urged Vladimir Putin to end 'every' hostility in Europe and doubled down on tariffs despite public opposition.",
    region: 'AMERICAS',
    source: 'AP',
    badge: 'REPORTED',
    lat: 38.9,
    lon: -77.0,
    dx: 14,
    dy: -10,
  },
  {
    n: 17,
    headline: 'Congo Ebola outbreak passes 12,000 cases',
    body: 'The outbreak has passed 12,000 cases as responders evacuate; health officials warn the response is stretched thin.',
    region: 'AFRICA',
    source: 'WHO',
    badge: 'OFFICIAL',
    lat: -4.3,
    lon: 15.3,
  },
  {
    n: 18,
    headline: 'Kenya court halts US-funded Ebola isolation centre',
    body: 'A court ruled Kenya breached the constitution by building the US-backed Ebola isolation centre; construction is suspended.',
    region: 'AFRICA',
    source: 'AP',
    badge: 'OFFICIAL',
    lat: -1.3,
    lon: 36.8,
  },
  {
    n: 19,
    headline: 'South Korea raises rates, lifts growth forecast',
    body: 'The Bank of Korea raised rates and lifted its growth forecast, citing resilient exports and cooling inflation.',
    region: 'ASIA',
    source: 'Reuters',
    badge: 'OFFICIAL',
    lat: 37.5,
    lon: 127.0,
  },
  {
    n: 20,
    headline: 'AFP hit by cyberattack; content platform shut',
    body: 'Agence France-Presse shut its client content platform after a cyberattack; services are being restored, the agency said.',
    region: 'EUROPE',
    source: 'AFP',
    badge: 'OFFICIAL',
    lat: 48.85,
    lon: 2.35,
  },
  {
    n: 21,
    headline: 'Depardieu to face trial on sexual assault charge',
    body: '',
    region: 'EUROPE',
    source: 'AP',
    badge: 'REPORTED',
    lat: 48.85,
    lon: 2.35,
  },
  {
    n: 22,
    headline: 'Iraq seals Pashta crossing with Iran',
    body: '',
    region: 'MIDDLE EAST',
    source: 'AP',
    badge: 'REPORTED',
    lat: 35.5,
    lon: 45.4,
  },
  {
    n: 23,
    headline: 'Guinea orders Conakry clean-up after dump collapse',
    body: '',
    region: 'AFRICA',
    source: 'AP',
    badge: 'REPORTED',
    lat: 9.5,
    lon: -13.7,
  },
  {
    n: 24,
    headline: 'Sweden summons Russian envoy over airspace breach',
    body: '',
    region: 'EUROPE',
    source: 'AP',
    badge: 'REPORTED',
    lat: 59.3,
    lon: 18.1,
  },
  {
    n: 25,
    headline: 'Mexico protests as US refuses TV host extradition',
    body: '',
    region: 'AMERICAS',
    source: 'AP',
    badge: 'REPORTED',
    lat: 19.4,
    lon: -99.1,
  },
  {
    n: 26,
    headline: 'Bradesco chief to become Brazil finance minister',
    body: '',
    region: 'AMERICAS',
    source: 'Reuters',
    badge: 'REPORTED',
    lat: -23.5,
    lon: -46.6,
  },
  {
    n: 27,
    headline: 'NZ coalition one seat short of a majority',
    body: '',
    region: 'OCEANIA',
    source: 'AP',
    badge: 'OFFICIAL',
    lat: -41.3,
    lon: 174.8,
  },
  {
    n: 28,
    headline: 'Argentina bans central bank funding of spending',
    body: '',
    region: 'AMERICAS',
    source: 'AP',
    badge: 'OFFICIAL',
    lat: -34.6,
    lon: -58.4,
  },
  {
    n: 29,
    headline: 'EU backs Hernandez de Cos as next ECB chief',
    body: '',
    region: 'EUROPE',
    source: 'Reuters',
    badge: 'REPORTED',
    lat: 50.8,
    lon: 4.4,
  },
  {
    n: 30,
    headline: 'US approves $622m to keep Ukraine F-16s flying',
    body: '',
    region: 'AMERICAS',
    source: 'AP',
    badge: 'OFFICIAL',
    lat: 38.9,
    lon: -77.0,
  },
  {
    n: 31,
    headline: 'Israel builds settlement road near Bethlehem',
    body: '',
    region: 'MIDDLE EAST',
    source: 'AP',
    badge: 'REPORTED',
    lat: 31.7,
    lon: 35.2,
  },
  {
    n: 32,
    headline: 'Nepal flood zones still stranded after three months',
    body: '',
    region: 'ASIA',
    source: 'AP',
    badge: 'REPORTED',
    lat: 27.7,
    lon: 85.3,
  },
];

const REGIONS = ['ASIA', 'MIDDLE EAST', 'EUROPE', 'AMERICAS', 'AFRICA', 'OCEANIA'];

// UTC timeline pins for Friday 27 November 2026.
const TIMELINE: { time: string; label: string; hour: number }[] = [
  { time: '00:30', label: 'US STORM PEAKS: 961,000 DARK', hour: 0.5 },
  { time: '07:00', label: 'TUBE STRIKE, DAY 2', hour: 7 },
  { time: '12:00', label: 'EU BUDGET PUSH', hour: 12 },
  { time: '16:30', label: 'CAIRO DRIVER ARRESTED', hour: 16.5 },
  { time: '20:40', label: 'LILLE 2-1 BAYERN', hour: 20.67 },
  { time: '21:30', label: 'GAZA: 5 BUILDINGS HIT', hour: 21.5 },
];

// ---------- layout helpers ----------
const MX = 14; // page margin
const CW = W - MX * 2; // 996 content width

// Filled chip with the badge word in white; returns the chip width.
function badgeChip(cv: Canvas, x: number, y: number, badge: Badge): number {
  const w = badge.length * 6 + 8;
  cv.rect(x, y - 2, w, 11, BADGE_COLOR[badge]);
  cv.text(badge, x + 4, y, 1, WHITE);
  return w;
}

// "Source  [BADGE]" on one line.
function sourceLine(cv: Canvas, x: number, y: number, story: Story): void {
  cv.text(story.source, x, y, 1, GRAY);
  badgeChip(cv, x + cv.textWidth(story.source, 1) + 8, y, story.badge);
}

// ---------- world map ----------
// Equirectangular, lon -180..180, lat 75..-60.
function lonToX(mapX: number, mapW: number, lon: number): number {
  return mapX + ((lon + 180) / 360) * mapW;
}
function latToY(mapY: number, mapH: number, lat: number): number {
  return mapY + ((75 - lat) / 135) * mapH;
}

// Continents as ellipses in lon/lat (lon, lat, rxDeg, ryDeg).
const CONTINENTS: [number, number, number, number][] = [
  [-100, 50, 28, 16],
  [-152, 65, 14, 7],
  [-92, 18, 9, 7],
  [-42, 74, 9, 4],
  [-60, -12, 11, 20],
  [-70, -38, 4, 10],
  [15, 52, 11, 7],
  [16, 63, 6, 5],
  [-2, 54, 2.5, 3.5],
  [18, 4, 15, 19],
  [47, -19, 2.5, 5],
  [45, 28, 10, 7],
  [90, 52, 42, 16],
  [78, 21, 7, 9],
  [102, 14, 7, 7],
  [115, -2, 11, 3.5],
  [138, 38, 2.5, 6],
  [134, -25, 11, 6],
  [172, -41, 2.5, 4],
];

// Small nudges so pins in crowded regions (Europe, Middle East, US east
// coast, Korea) do not sit on top of each other. [dx, dy] in pixels.
const PIN_OFF: Record<number, [number, number]> = {
  1: [-12, 8],
  3: [12, -10],
  4: [8, 6],
  5: [-12, 10],
  6: [-10, -8],
  7: [-8, 6],
  8: [-8, -6],
  9: [-14, -10],
  11: [12, -12],
  12: [-10, 10],
  13: [10, -10],
  14: [12, 6],
  15: [14, 10],
  17: [-10, 6],
  18: [10, -6],
  19: [10, 8],
  20: [-16, 8],
};

function drawMap(cv: Canvas, mapX: number, mapY: number, mapW: number, mapH: number): void {
  cv.rect(mapX, mapY, mapW, mapH, WATER);
  cv.frame(mapX, mapY, mapW, mapH, INK, 1);
  for (const [lon, lat, rx, ry] of CONTINENTS) {
    const cx = lonToX(mapX, mapW, lon);
    const cy = latToY(mapY, mapH, lat);
    const rxPx = (rx / 360) * mapW;
    const ryPx = (ry / 135) * mapH;
    cv.ellipse(Math.round(cx), Math.round(cy), Math.round(rxPx), Math.round(ryPx), LAND);
  }
  // Ocean labels.
  cv.text('ATLANTIC', Math.round(lonToX(mapX, mapW, -30)), Math.round(latToY(mapY, mapH, 20)), 1, GRAY);
  cv.text('PACIFIC', Math.round(lonToX(mapX, mapW, -150)), Math.round(latToY(mapY, mapH, 0)), 1, GRAY);
  cv.text('PACIFIC', Math.round(lonToX(mapX, mapW, 150)), Math.round(latToY(mapY, mapH, -30)), 1, GRAY);
  cv.text('INDIAN', Math.round(lonToX(mapX, mapW, 80)), Math.round(latToY(mapY, mapH, -28)), 1, GRAY);
  // Numbered pins for stories 1-20.
  for (const s of STORIES) {
    if (s.n > 20) continue;
    const off = PIN_OFF[s.n] ?? [0, 0];
    const px = lonToX(mapX, mapW, s.lon) + (s.dx ?? 0) + off[0];
    const py = latToY(mapY, mapH, s.lat) + (s.dy ?? 0) + off[1];
    cv.circle(Math.round(px), Math.round(py), 8, RED);
    cv.circle(Math.round(px), Math.round(py), 8, INK); // ring (drawn as outline via second circle is solid; keep red fill)
    cv.circle(Math.round(px), Math.round(py), 7, RED);
    const num = String(s.n);
    cv.text(num, Math.round(px) - Math.floor(cv.textWidth(num, 1) / 2), Math.round(py) - 3, 1, WHITE, true);
  }
}

// ---------- lead illustrations (simple drawn shapes) ----------
function drawLeadArt(cv: Canvas, n: number, x: number, y: number, w: number, h: number): void {
  cv.frame(x, y, w, h, INK, 1);
  if (n === 1) {
    // Cairo tanker fire: night road, tanker, flames, smoke.
    cv.rect(x + 1, y + 1, w - 2, h - 2, [30, 30, 34]);
    cv.rect(x + 1, y + h - 22, w - 2, 21, [58, 58, 58]);
    cv.rect(x + 1, y + h - 12, w - 2, 2, [220, 200, 120]);
    // Tanker body + cab.
    cv.rect(x + 40, y + h - 52, 150, 28, [200, 200, 200]);
    cv.rect(x + 196, y + h - 48, 44, 24, [180, 60, 40]);
    cv.circle(x + 70, y + h - 20, 9, INK);
    cv.circle(x + 120, y + h - 20, 9, INK);
    cv.circle(x + 210, y + h - 20, 9, INK);
    // Flames.
    for (let i = 0; i < 5; i++) {
      const fx = x + 70 + i * 32;
      cv.ellipse(fx, y + h - 58, 12, 18, ORANGE);
      cv.ellipse(fx, y + h - 52, 7, 10, RED);
    }
    // Smoke.
    cv.circle(x + 80, y + 18, 12, GRAY);
    cv.circle(x + 110, y + 12, 15, GRAY);
    cv.circle(x + 150, y + 18, 11, GRAY);
  } else if (n === 2) {
    // SpaceX Starmind: star field, satellite, Earth arc.
    cv.rect(x + 1, y + 1, w - 2, h - 2, [12, 18, 38]);
    const stars: [number, number][] = [
      [20, 12], [60, 22], [110, 10], [160, 26], [210, 12], [260, 20], [300, 10],
      [40, 44], [90, 52], [150, 40], [230, 48], [280, 40], [130, 62], [200, 66],
    ];
    for (const [sx, sy] of stars) cv.rect(x + sx, y + sy, 2, 2, WHITE);
    // Satellite: body + two panels.
    cv.rect(x + 120, y + 22, 70, 22, BLUE);
    cv.rect(x + 60, y + 26, 52, 14, [90, 140, 190]);
    cv.rect(x + 198, y + 26, 52, 14, [90, 140, 190]);
    cv.rect(x + 148, y + 14, 14, 8, GOLD);
    // Earth arc at the bottom.
    cv.ellipse(x + w / 2, y + h + 60, 190, 80, [40, 110, 180]);
    cv.ellipse(x + w / 2, y + h + 60, 150, 62, [70, 150, 210]);
  } else {
    // Gaza: city skyline + warning triangle.
    cv.rect(x + 1, y + 1, w - 2, h - 2, [238, 230, 208]);
    const heights = [34, 52, 44, 62, 38, 56, 48, 30];
    let bx = x + 12;
    for (const bh of heights) {
      cv.rect(bx, y + h - 14 - bh, 30, bh, [120, 118, 110]);
      bx += 38;
    }
    cv.rect(x + 1, y + h - 14, w - 2, 13, [90, 88, 80]);
    // Warning triangle.
    const tx = x + w - 78;
    const ty = y + 10;
    for (let r = 0; r < 26; r++) {
      const half = Math.floor(r * 0.9) + 1;
      cv.hline(tx + 26 - half, ty + r, half * 2, GOLD);
    }
    cv.text('!', tx + 22, ty + 10, 2, INK, true);
  }
}

// ---------- front page ----------
function drawFrontPage(): Canvas {
  const cv = new Canvas(W, H, PAPER);
  let y = 8;

  // Kicker.
  cv.textCentered('ONE DAY - 32 STORIES - 6 REGIONS - ALL DATED, ALL SOURCED', W / 2, y, 1, GRAY, true);
  y += 12;

  // Masthead.
  cv.textCentered('FRIDAY 27 NOVEMBER 2026', W / 2, y, 4, INK, true);
  y += 32;
  cv.hline(MX, y, CW, INK, 3);
  y += 5;
  cv.hline(MX, y, CW, INK, 1);
  y += 8;

  // Deck: the three lead headlines.
  const colW = Math.floor((CW - 20) / 3);
  const colX = [MX, MX + colW + 10, MX + 2 * (colW + 10)];
  const deckY = y;
  for (let i = 0; i < 3; i++) {
    const s = STORIES[i];
    let yy = deckY;
    for (const line of cv.wrap(s.headline, colW, 2)) {
      cv.text(line, colX[i], yy, 2, INK, true);
      yy += 16;
    }
  }
  y = deckY + 34;
  cv.hline(MX, y, CW, INK, 1);
  y += 6;

  // Big-numbers strip.
  const strip = '32 STORIES | 6 REGIONS | 31 DEAD | 1M SATELLITES | 900K DARK | 168 MOURNED';
  cv.rect(MX, y, CW, 26, INK);
  cv.textCentered(strip, W / 2, y + 6, 2, PAPER, true);
  y += 26;
  cv.hline(MX, y + 4, CW, INK, 1);
  y += 10;

  // Region tabs.
  const tabY = y;
  const tabParts: string[] = [];
  for (const r of REGIONS) {
    const count = STORIES.filter((s) => s.region === r).length;
    tabParts.push(`${r} ${count}`);
  }
  let tabW = 0;
  for (const t of tabParts) tabW += cv.textWidth(t, 1) + 16;
  tabW += (tabParts.length - 1) * 8;
  let tx = Math.floor((W - tabW) / 2);
  for (const t of tabParts) {
    const w = cv.textWidth(t, 1) + 16;
    cv.frame(tx, tabY, w, 20, INK, 1);
    cv.text(t, tx + 8, tabY + 7, 1, INK, true);
    tx += w + 8;
  }
  y = tabY + 26;

  // UTC timeline: title, line with hour ticks, pin labels in two rows below.
  cv.text('THE DAY IN UTC', MX, y, 1, INK, true);
  const lineY = y + 20;
  cv.hline(MX, lineY, CW, INK, 1);
  for (let h = 0; h <= 24; h++) {
    const hx = MX + Math.round((h / 24) * CW);
    cv.vline(hx, lineY - 3, 7, INK, 1);
  }
  TIMELINE.forEach((pin, i) => {
    const px = MX + Math.round((pin.hour / 24) * CW);
    cv.circle(px, lineY, 4, RED);
    const label = `${pin.time} ${pin.label}`;
    const lw = cv.textWidth(label, 1);
    let lx = px - Math.floor(lw / 2);
    if (lx < MX) lx = MX;
    if (lx + lw > MX + CW) lx = MX + CW - lw;
    const ly = i % 2 === 0 ? lineY + 8 : lineY + 18;
    cv.text(label, lx, ly, 1, INK);
  });
  y = lineY + 28;

  // Lead stories.
  const leadY = y;
  const leadH = 212;
  for (let i = 0; i < 3; i++) {
    const s = STORIES[i];
    const x = colX[i];
    drawLeadArt(cv, s.n, x, leadY, colW, 72);
    let yy = leadY + 80;
    cv.text(`No. ${s.n} - ${s.region} - ${s.source}`, x, yy, 1, GRAY, true);
    yy += 12;
    for (const line of cv.wrap(s.headline, colW, 2)) {
      cv.text(line, x, yy, 2, INK, true);
      yy += 16;
    }
    yy += 2;
    yy = cv.paragraph(s.body, x, yy, colW, 1, INK, 2);
    badgeChip(cv, x, yy + 4, s.badge);
  }
  y = leadY + leadH + 8;
  cv.hline(MX, y, CW, INK, 1);
  y += 8;

  // Numbered grid: stories 4-20, three columns.
  const grid = STORIES.slice(3, 20);
  const gridCols = 3;
  const gridColW = Math.floor((CW - 20) / 3);
  const gridX = [MX, MX + gridColW + 10, MX + 2 * (gridColW + 10)];
  const rows = Math.ceil(grid.length / gridCols);
  for (let r = 0; r < rows; r++) {
    let rowH = 0;
    const rowItems: { s: Story; lines: string[] }[] = [];
    for (let c = 0; c < gridCols; c++) {
      const idx = r * gridCols + c;
      if (idx >= grid.length) break;
      const s = grid[idx];
      const headLines = cv.wrap(`${s.n}. ${s.headline}`, gridColW, 1);
      const sumLines = cv.wrap(s.body, gridColW, 1).slice(0, 2);
      const lines = [...headLines, ...sumLines];
      rowItems.push({ s, lines });
      rowH = Math.max(rowH, lines.length * 9 + 10);
    }
    for (let c = 0; c < rowItems.length; c++) {
      const { s, lines } = rowItems[c];
      const x = gridX[c];
      let yy = y;
      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        if (li === 0) {
          // Number in red, headline bold.
          const numPart = `${s.n}. `;
          cv.text(numPart, x, yy, 1, RED, true);
          cv.text(line.slice(numPart.length), x + cv.textWidth(numPart, 1), yy, 1, INK, true);
        } else {
          cv.text(line, x, yy, 1, INK);
        }
        yy += 9;
      }
      sourceLine(cv, x, yy + 2, s);
    }
    y += rowH + 2;
  }
  cv.hline(MX, y, CW, INK, 1);
  y += 8;

  // World map + side boxes.
  const mapY = y;
  const mapW = 640;
  const mapH = 160;
  cv.text('WORLD MAP - 20 STORIES PINNED', MX, mapY, 1, INK, true);
  drawMap(cv, MX, mapY + 12, mapW, mapH);
  const sideX = MX + mapW + 12;
  const sideW = CW - mapW - 12;
  // DATE CHECK.
  const dcY = mapY;
  cv.frame(sideX, dcY, sideW, 84, INK, 1);
  cv.text('DATE CHECK', sideX + 8, dcY + 8, 1, RED, true);
  cv.paragraph(
    'Compiled after Friday 27 Nov 2026 ended in UTC. Covers the 24 hours to 23:59 UTC. Left out: anything after 23:59 UTC, unconfirmed casualty counts, and rumours without a named source.',
    sideX + 8,
    dcY + 20,
    sideW - 16,
    1,
    INK,
    2,
  );
  // HOW SURE legend.
  const hsY = dcY + 92;
  cv.frame(sideX, hsY, sideW, 88, INK, 1);
  cv.text('HOW SURE', sideX + 8, hsY + 8, 1, INK, true);
  const legend: [Badge, string][] = [
    ['OFFICIAL', 'from an official body'],
    ['CONFIRMED', 'toll or figure confirmed'],
    ['REPORTED', 'reported, not yet confirmed'],
    ['CLAIM', "one party's claim"],
  ];
  let ly = hsY + 22;
  for (const [badge, note] of legend) {
    badgeChip(cv, sideX + 8, ly, badge);
    cv.text(note, sideX + 8 + badge.length * 6 + 8 + 12, ly, 1, GRAY);
    ly += 15;
  }
  y = mapY + 12 + mapH + 8;
  cv.hline(MX, y, CW, INK, 1);
  y += 8;

  // ALSO ON list: stories 21-32, two columns.
  cv.text('ALSO ON', MX, y, 1, INK, true);
  y += 12;
  const also = STORIES.slice(20);
  const alsoColW = Math.floor((CW - 10) / 2);
  const alsoRows = Math.ceil(also.length / 2);
  for (let r = 0; r < alsoRows; r++) {
    for (let c = 0; c < 2; c++) {
      const idx = r * 2 + c;
      if (idx >= also.length) break;
      const s = also[idx];
      const x = MX + c * (alsoColW + 10);
      const head = `${s.n}. ${s.headline}`;
      cv.text(head, x, y, 1, INK, true);
      const srcX = x + cv.textWidth(head, 1) + 8;
      cv.text(s.source, srcX, y, 1, GRAY);
      badgeChip(cv, srcX + cv.textWidth(s.source, 1) + 8, y, s.badge);
    }
    y += 10;
  }
  y += 2;
  cv.hline(MX, y, CW, INK, 1);
  y += 8;

  // Footer.
  cv.textCentered('Pictures drawn in code, not photos.', W / 2, y, 1, INK, true);
  y += 11;
  cv.textCentered('Sources: Reuters, AP, BBC, AFP, FCC, PHIVOLCS, KCNA, TfL, UEFA, WHO.', W / 2, y, 1, GRAY);
  return cv;
}

// ---------- main ----------
function reject(reason: string): never {
  console.error(`entry rejected: ${reason}`);
  process.exit(1);
}

const canvas = drawFrontPage();
const pngBytes = encodePNG(canvas.buf, W, H);
if (pngBytes.length === 0) reject('generated PNG is empty');
if (pngBytes.length > MAX_BYTES) {
  reject(`generated PNG is ${pngBytes.length} bytes, over the 1 MiB limit`);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, 'entry.png');
writeFileSync(outPath, pngBytes);

// Verify the write: read the output back and confirm it is byte-for-byte the
// same image that was just encoded. A short or corrupted write must fail
// the run here rather than reach the judge.
const writtenBytes = readFileSync(outPath);
if (!writtenBytes.equals(pngBytes)) {
  reject(
    `output ${outPath} does not match the generated image: ` +
      `wrote ${writtenBytes.length} bytes, expected ${pngBytes.length}`,
  );
}
console.log(`wrote ${outPath}: PNG ${W}x${H}, ${pngBytes.length} bytes, ${STORIES.length} stories`);
console.log(`verified ${outPath}: ${writtenBytes.length} bytes read back, identical to the generated image`);
