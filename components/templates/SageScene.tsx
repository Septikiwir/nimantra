"use client";

/**
 * Taman Sage — Luxury Vintage 06/07/08 engraving opening using VintageStage
 * and 3 unique 9:16 plates under /public/templates/taman-sage/.
 */

import { VintageStage, type VintagePhase, type VintageStageProps, type VintageThemeConfig } from "./VintageStage";

export type SagePhase = VintagePhase;
export type SageStageProps = VintageStageProps;

const SAGE_THEME: VintageThemeConfig = {
  slug: "taman-sage",
  panelShape: "arch",
  wildlife: "bird-butterflies",
  parch: "#f6f4ec",
  ink: "#263b2d",
  ink2: "#3f5d47",
  muted: "#5f7463",
  accent: "#9e8650",
  accentLight: "#d8c38d",
  btnStart: "#3b5843",
  btnEnd: "#223628",
  panelMode: "light",
  petalColors: ["#e8d5d0", "#c9d4be", "#f5efe1", "#b7c6a9"],
  bflyColor: "#d9e3ce",
  bflyEdge: "#4e6d53",
  birdBody: "#5c806a",
  birdWing: "#8fa88c",
  vignetteRgb: "30, 48, 36",
  scrimRgb: "246, 244, 236",
  sunRgb: "242, 228, 188",
  duration: 8.4,
};

export function SageStage(props: SageStageProps) {
  return <VintageStage theme={SAGE_THEME} {...props} />;
}
