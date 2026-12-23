"use client";

/**
 * Taman Kaca — Luxury Vintage 06 engraving opening using VintageStage
 * and 3 unique 9:16 plates under /public/templates/taman-kaca/.
 */

import { VintageStage, type VintagePhase, type VintageStageProps, type VintageThemeConfig } from "./VintageStage";

export type TamanKacaPhase = VintagePhase;
export type TamanKacaStageProps = VintageStageProps;

const TAMAN_KACA_THEME: VintageThemeConfig = {
  slug: "taman-kaca",
  panelShape: "quatrefoil",
  wildlife: "bird-butterflies",
  parch: "#f7f2e6",
  ink: "#1c3326",
  ink2: "#6b2230",
  muted: "#5b6a5e",
  accent: "#a8833e",
  accentLight: "#e1c47d",
  btnStart: "#244735",
  btnEnd: "#162d21",
  panelMode: "light",
  petalColors: ["#b45b69", "#dfb4b9", "#d9c28c", "#7d9e86"],
  bflyColor: "#e6c78c",
  bflyEdge: "#6b2230",
  birdBody: "#2d6d5a",
  birdWing: "#b88f4c",
  vignetteRgb: "24, 42, 31",
  scrimRgb: "247, 242, 230",
  sunRgb: "248, 231, 184",
  duration: 8.6,
};

export function TamanKacaStage(props: TamanKacaStageProps) {
  return <VintageStage theme={TAMAN_KACA_THEME} {...props} />;
}
