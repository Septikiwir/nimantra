import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const orbit = readFileSync("app/HeroOrbitStatic.tsx", "utf8");
const css = readFileSync("app/page.module.css", "utf8");
const landing = readFileSync("app/LandingClient.tsx", "utf8");

test("orbit tampil sejak HTML server, tanpa JS template penuh", () => {
  assert.doesNotMatch(orbit, /^"use client";/m);
  assert.ok(!orbit.includes('from "./CatalogPreview"'));
  assert.ok(!orbit.includes("requestAnimationFrame("));
  assert.ok(!orbit.includes(".clientWidth"));
  assert.match(landing, /<HeroOrbitStatic templates=\{catalogTemplates\} \/>/);
  assert.equal(existsSync("app/HeroOrbitShowcase.tsx"), false);
});

test("cover orbit thumbnail seukuran tampil, priority hanya kartu depan", () => {
  assert.match(orbit, /from "next\/image"/);
  assert.match(orbit, /sizes="\(max-width: 767px\) 90px, 140px"/);
  assert.match(orbit, /quality=\{55\}/);
  assert.match(orbit, /priority=\{front\}/);
  assert.match(orbit, /fetchPriority=\{front \? "high" : "low"\}/);
  assert.ok(orbit.includes("landscape-v2.webp"));
  assert.ok(orbit.includes("/fizah-hanif/opening.webp"));
});

test("putaran orbit CSS murni, berhenti hover/reduced-motion, mobile 6 kartu", () => {
  assert.match(css, /@property --orbit-a/);
  assert.match(css, /@keyframes heroOrbitSpin/);
  assert.match(css, /animation: heroOrbitSpin 42s linear infinite/);
  assert.match(css, /\.heroOrbit:hover \.heroOrbitStaticCard/);
  assert.match(css, /animation-play-state: paused/);
  assert.match(css, /\.heroOrbitStaticCard:nth-child\(n \+ 7\) \{\s*display: none;/);
});
