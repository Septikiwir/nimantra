"use client";

/**
 * Ulos — porting prototipe final yang disetujui user
 * (ulos-danau.html): aset SVG/CSS dan timeline 9,5 detik
 * prototipe apa adanya; komponen ini hanya mengikatnya ke data undangan
 * (nama/tanggal/kota/tamu) dan fase engine (cover/playing/settled).
 * Timeline-nya JS apply(t) 9,5 detik prototipe apa adanya (kain
 * disampirkan, rumbai mengikuti lengkung, beras bertaburan, burung
 * danau melintas, panel mendarat terakhir), diikat ke fase engine.
 */

import { useEffect, useId, useRef, useSyncExternalStore, type RefObject } from "react";
import styles from "./ulos.module.css";

export type UlosPhase = "cover" | "playing" | "settled";

export interface UlosStageProps {
  phase: UlosPhase;
  eyebrow: string;
  brideName: string;
  groomName: string;
  monogram: string;
  day: string;
  displayDate: string;
  city: string;
  guestName: string;
  showQrButton: boolean;
  onOpen: () => void;
  onSkip: () => void;
  onShowQr: () => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

export function UlosStage(props: UlosStageProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { phase, headingRef } = props;
  const reducedMotion = useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  const instantSettled = phase === "playing" && reducedMotion;
  const settled = phase === "settled" || instantSettled;
  const [monoFirst = "", monoSecond = ""] = props.monogram.split("&").map((s) => s.trim());

  const rootRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const byId = (id: string) => root.querySelector<SVGElement>(`[id="${uid}-${id}"]`);
    const sampul = root.querySelector<HTMLElement>(`.${styles.sampul}`);
    const panel = root.querySelector<HTMLElement>(`.${styles.panel}`);
    const simpul = root.querySelector<HTMLElement>(`.${styles.simpulRumbai}`);
    const latar = byId("lapisanLatar"), bolon = byId("lapisanBolon"), kain = byId("lapisanKain"), depan = byId("lapisanDepan");
    const bingkai = byId("bingkaiTepi"), burungWrap = byId("burungWrap"), burung = byId("burung");
    const sayapKiri = byId("sayapKiri"), sayapKanan = byId("sayapKanan");
    const kainClipPath = byId("kainClipPath"), kainTepi = byId("kainTepi");
    const kabut = Array.from(root.querySelectorAll<SVGElement>(`.${styles.kabut}`));
    if (!sampul || !panel || !simpul || !latar || !bolon || !kain || !depan || !bingkai || !burungWrap || !burung || !sayapKiri || !sayapKanan || !kainClipPath || !kainTepi) return;
    const NS = "http://www.w3.org/2000/svg";
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
    const easeIO = (x: number) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
    const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
    const tr = (el: SVGElement, dx: number, dy: number, sc: number, cx: number, cy: number, op?: number) => {
      el.setAttribute("transform", `translate(${dx.toFixed(2)} ${dy.toFixed(2)}) translate(${cx} ${cy}) scale(${sc.toFixed(4)}) translate(${-cx} ${-cy})`);
      if (op !== undefined) el.setAttribute("opacity", op.toFixed(3));
    };
    // Rumbai + beras dibuat script prototipe; dibuat sekali di sini.
    const RUMBAI_N = 46;
    const rumbaiBawah = byId("rumbaiBawah");
    const rumbaiEls = rumbaiBawah ? Array.from(rumbaiBawah.querySelectorAll<SVGPathElement>("path")) : [];
    if (rumbaiBawah && rumbaiEls.length === 0) {
      for (let i = 0; i < RUMBAI_N; i++) {
        const el = document.createElementNS(NS, "path");
        el.setAttribute("fill", "none"); el.setAttribute("stroke-linecap", "round");
        el.setAttribute("stroke-width", "3.6");
        el.setAttribute("stroke", i % 3 === 0 ? "#241d1a" : i % 3 === 1 ? "#8e2321" : "#671714");
        rumbaiBawah.appendChild(el); rumbaiEls.push(el);
      }
    }
    const buatRumbaiUjung = (id: string) => {
      const g = byId(id); if (!g) return [] as SVGPathElement[];
      const els = Array.from(g.querySelectorAll<SVGPathElement>("path"));
      if (els.length === 0) {
        for (let j = 0; j < 12; j++) {
          const el = document.createElementNS(NS, "path");
          el.setAttribute("fill", "none"); el.setAttribute("stroke-linecap", "round");
          el.setAttribute("stroke-width", "3.8");
          el.setAttribute("stroke", j % 3 === 0 ? "#241d1a" : "#8e2321");
          g.appendChild(el); els.push(el);
        }
      }
      return els;
    };
    const rumbaiKiriEls = buatRumbaiUjung("rumbaiKiri");
    const rumbaiKananEls = buatRumbaiUjung("rumbaiKanan");
    const BERAS = Array.from({ length: 52 }, (_, b) => ({
      mulai: 5.8 + ((b * 37) % 100) / 100 * 1.5, durasi: 1.7 + ((b * 53) % 100) / 100 * 0.9,
      x: 26 + ((b * 89) % 100) / 100 * 338, darat: 648 + ((b * 67) % 100) / 100 * 158,
      r: 2.7 + ((b * 29) % 100) / 100 * 1.7, rot: (b * 47) % 70 - 35,
      goyang: 1.1 + ((b * 31) % 100) / 100, fase: b * 1.37,
    }));
    const berasWrap = byId("berasWrap");
    let berasEls = berasWrap ? Array.from(berasWrap.querySelectorAll<SVGEllipseElement>("ellipse")) : [];
    if (berasWrap && berasEls.length === 0) {
      berasEls = BERAS.map((g) => {
        const el = document.createElementNS(NS, "ellipse");
        el.setAttribute("rx", g.r.toFixed(1)); el.setAttribute("ry", (g.r * 0.55).toFixed(1));
        el.setAttribute("fill", "#fbf5e6"); el.setAttribute("stroke", "#b89b62"); el.setAttribute("stroke-width", "0.9");
        berasWrap.appendChild(el); return el;
      });
    }
    const apply = (t: number) => {
      const c = easeIO(seg(t, 0.12, 1.15));
      sampul.style.opacity = (1 - c).toFixed(3);
      sampul.style.transform = `translateY(${(-54 * c).toFixed(1)}px)`;
      sampul.style.pointerEvents = c > 0.5 ? "none" : "auto";
      sampul.style.visibility = c >= 1 ? "hidden" : "visible";
      const d = easeIO(seg(t, 2.2, 4.3));
      const sway = Math.sin(t * 1.15) * 3.2 * (1 - d * 0.55);
      const topY = lerp(212, 150, d) + sway * 0.4;
      const topCtrlY = lerp(192, 128, d) + sway * 0.4;
      const endYL = lerp(596, 452, d) + sway;
      const endYR = lerp(596, 486, d) - sway;
      const botCtrlY = lerp(646, 296, d) + sway * 0.6;
      const dPath = `M-14 ${topY.toFixed(1)} Q195 ${topCtrlY.toFixed(1)} 404 ${topY.toFixed(1)} L404 ${endYR.toFixed(1)} Q195 ${botCtrlY.toFixed(1)} -14 ${endYL.toFixed(1)} Z`;
      kainClipPath.setAttribute("d", dPath);
      kainTepi.setAttribute("d", dPath);
      for (let i = 0; i < RUMBAI_N; i++) {
        const el = rumbaiEls[i]; if (!el) continue;
        const u = i / (RUMBAI_N - 1);
        const x = (1 - u) * (1 - u) * 404 + 2 * (1 - u) * u * 195 + u * u * (-14);
        const y = (1 - u) * (1 - u) * endYR + 2 * (1 - u) * u * botCtrlY + u * u * endYL;
        const len = 30 + 10 * Math.sin(u * Math.PI) + 4 * Math.sin(i * 2.3);
        const goyang = Math.sin(t * 1.6 + i * 0.55) * 4.5 * (1 - d * 0.4);
        el.setAttribute("d", `M${x.toFixed(1)} ${y.toFixed(1)} q${goyang.toFixed(1)} ${(len * 0.55).toFixed(1)} ${(goyang * 1.7).toFixed(1)} ${len.toFixed(1)}`);
      }
      const ujung = [
        { els: rumbaiKiriEls, x: -6, y: endYL, arah: -1 },
        { els: rumbaiKananEls, x: 396, y: endYR, arah: 1 },
      ];
      ujung.forEach((U) => {
        U.els.forEach((el, j) => {
          const sx = U.x + U.arah * (j % 4) * 5, sy = U.y - 64 + Math.floor(j / 4) * 30;
          const len2 = 58 + ((j * 37) % 26);
          const g2 = Math.sin(t * 1.4 + j * 0.8) * 5;
          el.setAttribute("d", `M${sx.toFixed(1)} ${sy.toFixed(1)} q${g2.toFixed(1)} ${(len2 * 0.55).toFixed(1)} ${(g2 * 1.6).toFixed(1)} ${len2.toFixed(1)}`);
        });
      });
      const p = easeIO(seg(t, 3.6, 5.9));
      const pLambat = easeIO(seg(t, 3.6, 6.2));
      tr(latar, 0, -10 * pLambat, 1 + 0.06 * pLambat, 195, 520);
      tr(bolon, 0, 12 * p, 1 + 0.16 * p, 170, 640);
      kain.setAttribute("transform", `translate(0 ${(-190 * p).toFixed(1)}) translate(195 320) scale(${(1 + 0.6 * p).toFixed(4)}) translate(-195 -320) rotate(${(-2.2 * d).toFixed(2)} 195 320)`);
      kain.setAttribute("opacity", (1 - seg(p, 0.52, 1)).toFixed(3));
      tr(depan, 0, -130 * p, 1 + 0.85 * p, 195, 120, 1 - seg(p, 0.45, 0.95));
      kabut.forEach((g) => {
        const fase = parseFloat(g.getAttribute("data-fase") || "0") || 0;
        g.setAttribute("transform", `translate(${(Math.sin(t * 0.3 + fase) * 9).toFixed(1)} 0)`);
      });
      const q = easeOut(seg(t, 5.9, 7.0));
      tr(bingkai, 0, 0, 0.965 + 0.035 * q, 195, 422, q);
      const u2 = seg(t, 5.9, 7.7);
      if (u2 > 0 && u2 < 1) {
        const bx = -70 + 530 * u2;
        const by = 300 - 84 * u2 + Math.sin(u2 * 7.2) * 13;
        const kepak = Math.sin(t * 7.5) * 0.55;
        burungWrap.setAttribute("opacity", (Math.min(1, Math.min(u2, 1 - u2) * 6) * 0.92).toFixed(3));
        burung.setAttribute("transform", `translate(${bx.toFixed(1)} ${by.toFixed(1)}) scale(0.82)`);
        sayapKiri.setAttribute("transform", `rotate(${(kepak * 38).toFixed(1)} 0 0)`);
        sayapKanan.setAttribute("transform", `rotate(${(-kepak * 38).toFixed(1)} 4 0)`);
      } else { burungWrap.setAttribute("opacity", "0"); }
      BERAS.forEach((g, i) => {
        const el = berasEls[i]; if (!el) return;
        const v = seg(t, g.mulai, g.mulai + g.durasi);
        if (v <= 0) { el.setAttribute("opacity", "0"); return; }
        const y = 180 + (g.darat - 180) * (v * v * 0.35 + v * 0.65);
        const x = g.x + Math.sin(t * g.goyang + g.fase) * 9 * (1 - v * 0.7);
        el.setAttribute("opacity", (0.95 * seg(v, 0, 0.07) * (1 - seg(v, 0.94, 1) * 0.55)).toFixed(3));
        el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(g.rot + v * 50).toFixed(1)})`);
      });
      const r = easeOut(seg(t, 7.1, 8.6));
      panel.style.opacity = r.toFixed(3);
      panel.style.transform = `translate(-50%,-50%) translateY(${(30 * (1 - r)).toFixed(1)}px) scale(${(0.8 + 0.2 * r).toFixed(4)})`;
      const s2 = easeOut(seg(t, 8.2, 8.9));
      simpul.style.opacity = s2.toFixed(3);
      simpul.style.transform = `translateX(-50%) translateY(${(-34 * (1 - s2)).toFixed(1)}px) rotate(${(-10 * (1 - s2)).toFixed(1)}deg)`;
    };
    if (phase === "cover") { apply(0); return; }
    if (settled) { apply(9.5); return; }
    let raf = 0;
    const startAt = performance.now();
    const step = (now: number) => {
      const t = (now - startAt) / 1000;
      if (t >= 9.5) { apply(9.5); return; }
      apply(t);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, settled, uid]);

  return (
    <section
      ref={rootRef}
      className={`${styles.stage}${phase === "playing" && !instantSettled ? ` ${styles.playing}` : ""}${settled ? ` ${styles.sSettled}` : ""}`}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >


<svg className={`${styles.panggung}`} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id={`${uid}-langitGrad`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#f8eed3" /><stop offset=".55" stopColor="#e7ead6" /><stop offset="1" stopColor="#c3d8dc" />
</linearGradient>
<linearGradient id={`${uid}-danauGrad`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#a8c8d2" /><stop offset=".5" stopColor="#7fa9bc" /><stop offset="1" stopColor="#5f8ea6" />
</linearGradient>
<linearGradient id={`${uid}-tanahGrad`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#93a562" /><stop offset=".45" stopColor="#7c8f52" /><stop offset="1" stopColor="#5f7340" />
</linearGradient>
<linearGradient id={`${uid}-kainGrad`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#fff" stopOpacity=".14" /><stop offset=".5" stopColor="#fff" stopOpacity="0" />
<stop offset="1" stopColor="#000" stopOpacity=".22" />
</linearGradient>
<filter id={`${uid}-kaburDepan`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.1" /></filter>
<symbol id={`${uid}-boraspati`} viewBox="0 0 60 90">
<path d="M30 6 C36 14 37 22 34 30 C40 34 44 42 43 52 C42 64 37 76 30 86 C23 76 18 64 17 52 C16 42 20 34 26 30 C23 22 24 14 30 6 Z" fill="#8e2321" />
<path d="M30 14 C33 20 33 26 31 31 C36 36 38 43 37 52 C36 61 33 70 30 77 C27 70 24 61 23 52 C22 43 24 36 29 31 C27 26 27 20 30 14 Z" fill="#fbf5e6" />
<circle cx="30" cy="40" r="4.5" fill="#241d1a" />
<path d="M20 34 L6 24 M19 48 L4 46 M21 62 L8 72 M40 34 L54 24 M41 48 L56 46 M39 62 L52 72" stroke="#8e2321" strokeWidth="4" strokeLinecap="round" fill="none" />
</symbol><symbol id={`${uid}-sulurGorga`} viewBox="0 0 80 80">
<path d="M8 72 C8 40 24 14 46 10 C64 7 74 20 71 34 C68 47 54 52 45 45 C37 39 39 27 48 25" fill="none" stroke="#8e2321" strokeWidth="6" strokeLinecap="round" />
<path d="M8 72 C8 40 24 14 46 10" fill="none" stroke="#241d1a" strokeWidth="2.4" strokeLinecap="round" opacity=".55" />
<circle cx="14" cy="60" r="4" fill="#241d1a" /><circle cx="24" cy="34" r="3.4" fill="#fbf5e6" />
<path d="M62 58 l7 9 -9 3 -3 -9 Z" fill="#241d1a" />
</symbol><symbol id={`${uid}-jalinan`} viewBox="0 0 44 44">
<path d="M22 3 L41 22 L22 41 L3 22 Z" fill="none" stroke="#fbf5e6" strokeWidth="3" />
<path d="M22 11 L33 22 L22 33 L11 22 Z" fill="none" stroke="#a8322c" strokeWidth="3" />
<path d="M22 17 L27 22 L22 27 L17 22 Z" fill="#fbf5e6" />
</symbol>
</defs>

<g id={`${uid}-lapisanLatar`}>
<rect x="-40" y="-40" width="470" height="520" fill={`url(#${uid}-langitGrad)`} />
<circle cx="312" cy="112" r="58" fill="#f3d9a4" opacity=".35" />
<circle cx="312" cy="112" r="27" fill="#f7e3b2" opacity=".75" />
<path d="M-40 392 C60 318 130 300 205 332 C285 366 340 330 430 356 L430 500 L-40 500 Z" fill="#8fae9d" opacity=".75" />
<path d="M-40 440 C50 378 120 366 190 392 C270 422 340 392 430 414 L430 520 L-40 520 Z" fill="#6d9377" opacity=".85" />
<path d="M-40 452 L430 452 L430 618 L-40 618 Z" fill={`url(#${uid}-danauGrad)`} />
<line x1="222" y1="452" x2="252" y2="452" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.28" /><line x1="360" y1="489" x2="391" y2="489" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.33" /><line x1="133" y1="526" x2="173" y2="526" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.46" /><line x1="199" y1="563" x2="235" y2="563" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.60" /><line x1="71" y1="460" x2="114" y2="460" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.42" /><line x1="287" y1="497" x2="308" y2="497" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.42" /><line x1="95" y1="534" x2="131" y2="534" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.44" /><line x1="90" y1="571" x2="132" y2="571" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.30" /><line x1="23" y1="468" x2="52" y2="468" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.32" /><line x1="241" y1="505" x2="276" y2="505" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.56" /><line x1="273" y1="542" x2="313" y2="542" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.34" /><line x1="122" y1="579" x2="150" y2="579" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.25" /><line x1="202" y1="476" x2="238" y2="476" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.52" /><line x1="317" y1="513" x2="334" y2="513" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.36" /><line x1="49" y1="550" x2="87" y2="550" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.35" /><line x1="172" y1="587" x2="193" y2="587" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.60" /><line x1="193" y1="484" x2="233" y2="484" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.58" /><line x1="63" y1="521" x2="80" y2="521" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.56" /><line x1="133" y1="558" x2="151" y2="558" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.50" /><line x1="68" y1="455" x2="88" y2="455" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.26" /><line x1="15" y1="492" x2="56" y2="492" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.28" /><line x1="70" y1="529" x2="107" y2="529" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.36" /><line x1="273" y1="566" x2="300" y2="566" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.33" /><line x1="332" y1="463" x2="367" y2="463" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.41" /><line x1="266" y1="500" x2="300" y2="500" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.48" /><line x1="19" y1="537" x2="50" y2="537" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.47" /><line x1="325" y1="574" x2="350" y2="574" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.36" /><line x1="200" y1="471" x2="228" y2="471" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.58" /><line x1="176" y1="508" x2="215" y2="508" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.57" /><line x1="252" y1="545" x2="280" y2="545" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.28" /><line x1="133" y1="582" x2="151" y2="582" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.51" /><line x1="76" y1="479" x2="91" y2="479" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.27" /><line x1="84" y1="516" x2="105" y2="516" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.49" /><line x1="257" y1="553" x2="301" y2="553" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.40" /><line x1="339" y1="590" x2="370" y2="590" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.25" /><line x1="128" y1="487" x2="171" y2="487" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.34" /><line x1="55" y1="524" x2="95" y2="524" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.33" /><line x1="335" y1="561" x2="374" y2="561" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.57" /><line x1="42" y1="458" x2="70" y2="458" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.46" /><line x1="214" y1="495" x2="239" y2="495" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.28" /><line x1="53" y1="532" x2="85" y2="532" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.59" /><line x1="197" y1="569" x2="238" y2="569" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.53" /><line x1="20" y1="466" x2="62" y2="466" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.59" /><line x1="40" y1="503" x2="62" y2="503" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.28" /><line x1="183" y1="540" x2="203" y2="540" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.32" /><line x1="250" y1="577" x2="267" y2="577" stroke="#eaf3f2" strokeWidth="2.2" strokeLinecap="round" opacity="0.53" />
<g opacity=".92">
<path d="M292 540 q26 10 58 0 l-8 12 q-22 6 -42 0 Z" fill="#4c3626" />
<rect x="316" y="522" width="4" height="20" fill="#4c3626" />
<path d="M320 522 l20 16 l-20 2 Z" fill="#fbf5e6" opacity=".9" />
</g>
<ellipse className={`${styles.kabut}`} data-fase="0" cx="120" cy="446" rx="170" ry="17" fill="#fdf6e3" opacity=".5" />
<ellipse className={`${styles.kabut}`} data-fase="2.1" cx="300" cy="486" rx="150" ry="14" fill="#fdf6e3" opacity=".38" />
<path d="M-40 600 C90 578 300 578 430 600 L430 884 L-40 884 Z" fill={`url(#${uid}-tanahGrad)`} />
<path d="M150 716 L196 716 L238 884 L104 884 Z" fill="#c9b48c" opacity="0" />
<path d="M148 712 L198 712 L244 884 L98 884 Z" fill="#c9b48c" opacity="0" />
<path d="M148 712 L198 712 L244 884 L98 884 Z" fill="#c9b48c" />
<ellipse cx="243" cy="791" rx="4" ry="2" fill="#9a8b76" opacity=".7" /><ellipse cx="292" cy="774" rx="5" ry="3" fill="#9a8b76" opacity=".7" /><ellipse cx="56" cy="823" rx="6" ry="3" fill="#9a8b76" opacity=".7" /><ellipse cx="101" cy="782" rx="7" ry="4" fill="#9a8b76" opacity=".7" /><ellipse cx="349" cy="753" rx="7" ry="4" fill="#9a8b76" opacity=".7" /><ellipse cx="243" cy="826" rx="3" ry="2" fill="#9a8b76" opacity=".7" /><ellipse cx="298" cy="666" rx="7" ry="4" fill="#9a8b76" opacity=".7" /><ellipse cx="272" cy="759" rx="8" ry="4" fill="#9a8b76" opacity=".7" /><ellipse cx="65" cy="739" rx="4" ry="2" fill="#9a8b76" opacity=".7" /><ellipse cx="224" cy="768" rx="3" ry="2" fill="#9a8b76" opacity=".7" /><ellipse cx="370" cy="756" rx="6" ry="3" fill="#9a8b76" opacity=".7" /><ellipse cx="322" cy="703" rx="6" ry="3" fill="#9a8b76" opacity=".7" /><ellipse cx="374" cy="812" rx="5" ry="3" fill="#9a8b76" opacity=".7" /><ellipse cx="40" cy="709" rx="6" ry="4" fill="#9a8b76" opacity=".7" /><ellipse cx="79" cy="688" rx="7" ry="4" fill="#9a8b76" opacity=".7" /><ellipse cx="182" cy="689" rx="8" ry="4" fill="#9a8b76" opacity=".7" /><path d="M125 738 q2 -16 6 -19 M129 738 q-1 -13 -5 -16" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M284 701 q2 -20 6 -23 M288 701 q-1 -16 -5 -20" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M327 722 q2 -18 6 -21 M331 722 q-1 -14 -5 -18" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M44 774 q2 -16 6 -19 M48 774 q-1 -13 -5 -16" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M340 657 q2 -11 6 -14 M344 657 q-1 -9 -5 -11" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M234 771 q2 -18 6 -21 M238 771 q-1 -14 -5 -18" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M321 686 q2 -10 6 -13 M325 686 q-1 -8 -5 -10" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M30 683 q2 -13 6 -16 M34 683 q-1 -11 -5 -13" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M47 792 q2 -10 6 -13 M51 792 q-1 -8 -5 -10" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M120 824 q2 -14 6 -17 M124 824 q-1 -12 -5 -14" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M120 736 q2 -10 6 -13 M124 736 q-1 -8 -5 -10" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M104 809 q2 -14 6 -17 M108 809 q-1 -11 -5 -14" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M327 762 q2 -8 6 -11 M331 762 q-1 -6 -5 -8" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M41 786 q2 -9 6 -12 M45 786 q-1 -7 -5 -9" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M92 758 q2 -15 6 -18 M96 758 q-1 -12 -5 -15" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M242 682 q2 -19 6 -22 M246 682 q-1 -15 -5 -19" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M37 809 q2 -13 6 -16 M41 809 q-1 -11 -5 -13" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M62 752 q2 -12 6 -15 M66 752 q-1 -9 -5 -12" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M95 733 q2 -10 6 -13 M99 733 q-1 -8 -5 -10" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M271 692 q2 -12 6 -15 M275 692 q-1 -10 -5 -12" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M300 795 q2 -15 6 -18 M304 795 q-1 -12 -5 -15" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M333 665 q2 -12 6 -15 M337 665 q-1 -9 -5 -12" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M299 684 q2 -12 6 -15 M303 684 q-1 -9 -5 -12" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M230 711 q2 -10 6 -13 M234 711 q-1 -8 -5 -10" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M370 679 q2 -10 6 -13 M374 679 q-1 -8 -5 -10" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M267 773 q2 -16 6 -19 M271 773 q-1 -13 -5 -16" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M207 676 q2 -13 6 -16 M211 676 q-1 -10 -5 -13" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M61 727 q2 -18 6 -21 M65 727 q-1 -14 -5 -18" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M64 760 q2 -18 6 -21 M68 760 q-1 -14 -5 -18" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M304 806 q2 -9 6 -12 M308 806 q-1 -7 -5 -9" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M334 680 q2 -12 6 -15 M338 680 q-1 -10 -5 -12" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M185 719 q2 -12 6 -15 M189 719 q-1 -9 -5 -12" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M26 714 q2 -11 6 -14 M30 714 q-1 -9 -5 -11" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M46 707 q2 -16 6 -19 M50 707 q-1 -12 -5 -16" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M32 814 q2 -10 6 -13 M36 814 q-1 -8 -5 -10" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M320 737 q2 -20 6 -23 M324 737 q-1 -16 -5 -20" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M29 660 q2 -10 6 -13 M33 660 q-1 -8 -5 -10" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M326 725 q2 -15 6 -18 M330 725 q-1 -12 -5 -15" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M12 773 q2 -17 6 -20 M16 773 q-1 -14 -5 -17" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M241 726 q2 -8 6 -11 M245 726 q-1 -7 -5 -8" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M65 811 q2 -10 6 -13 M69 811 q-1 -8 -5 -10" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M201 712 q2 -18 6 -21 M205 712 q-1 -15 -5 -18" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M133 793 q2 -15 6 -18 M137 793 q-1 -12 -5 -15" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M385 796 q2 -14 6 -17 M389 796 q-1 -11 -5 -14" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M103 664 q2 -18 6 -21 M107 664 q-1 -15 -5 -18" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M190 732 q2 -8 6 -11 M194 732 q-1 -7 -5 -8" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M155 776 q2 -19 6 -22 M159 776 q-1 -15 -5 -19" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M141 682 q2 -14 6 -17 M145 682 q-1 -11 -5 -14" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M40 695 q2 -9 6 -12 M44 695 q-1 -7 -5 -9" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M180 701 q2 -12 6 -15 M184 701 q-1 -10 -5 -12" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M329 809 q2 -15 6 -18 M333 809 q-1 -12 -5 -15" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M254 702 q2 -20 6 -23 M258 702 q-1 -16 -5 -20" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M246 743 q2 -10 6 -13 M250 743 q-1 -8 -5 -10" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M379 795 q2 -9 6 -12 M383 795 q-1 -7 -5 -9" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M240 828 q2 -16 6 -19 M244 828 q-1 -13 -5 -16" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M21 747 q2 -15 6 -18 M25 747 q-1 -12 -5 -15" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M35 693 q2 -19 6 -22 M39 693 q-1 -15 -5 -19" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M71 677 q2 -17 6 -20 M75 677 q-1 -14 -5 -17" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M305 671 q2 -14 6 -17 M309 671 q-1 -11 -5 -14" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M242 742 q2 -9 6 -12 M246 742 q-1 -7 -5 -9" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M303 824 q2 -14 6 -17 M307 824 q-1 -11 -5 -14" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M169 741 q2 -13 6 -16 M173 741 q-1 -11 -5 -13" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M58 807 q2 -13 6 -16 M62 807 q-1 -10 -5 -13" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M85 787 q2 -9 6 -12 M89 787 q-1 -7 -5 -9" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M300 770 q2 -15 6 -18 M304 770 q-1 -12 -5 -15" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M126 834 q2 -17 6 -20 M130 834 q-1 -13 -5 -17" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M256 657 q2 -16 6 -19 M260 657 q-1 -13 -5 -16" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M358 659 q2 -10 6 -13 M362 659 q-1 -8 -5 -10" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M23 783 q2 -17 6 -20 M27 783 q-1 -14 -5 -17" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" /><path d="M106 793 q2 -13 6 -16 M110 793 q-1 -11 -5 -13" stroke="#5d7a44" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".65" />
<ellipse className={`${styles.kabut}`} data-fase="4.2" cx="200" cy="612" rx="210" ry="15" fill="#fdf6e3" opacity=".35" />
</g>

<g id={`${uid}-lapisanBolon`}>
<g stroke="#3d2a1c" strokeWidth="9" strokeLinecap="round">
<line x1="86" y1="632" x2="80" y2="700" /><line x1="140" y1="632" x2="138" y2="704" />
<line x1="204" y1="632" x2="206" y2="704" /><line x1="256" y1="632" x2="262" y2="700" />
</g>
<path d="M56 634 L284 634 L292 652 L48 652 Z" fill="#54382a" />
<path d="M45 472 L295 472 L278 634 L62 634 Z" fill="#77543a" />
<line x1="52" y1="472" x2="68" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="71" y1="472" x2="85" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="90" y1="472" x2="102" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="110" y1="472" x2="120" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="129" y1="472" x2="137" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="148" y1="472" x2="154" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="167" y1="472" x2="171" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="186" y1="472" x2="188" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="206" y1="472" x2="206" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="225" y1="472" x2="223" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="244" y1="472" x2="240" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="263" y1="472" x2="257" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" /><line x1="282" y1="472" x2="274" y2="634" stroke="#4e3524" strokeWidth="2.4" opacity=".65" />
<path d="M45 472 L295 472 L278 634 L62 634 Z" fill="none" stroke="#3d2a1c" strokeWidth="4" />
<rect x="47" y="472" width="246" height="46" fill="#241d1a" /><path d="M66 485 L76 495 L66 505 L56 495 Z" fill="#8e2321" /><path d="M93 485 L103 495 L93 505 L83 495 Z" fill="#8e2321" /><path d="M120 485 L130 495 L120 505 L110 495 Z" fill="#8e2321" /><path d="M147 485 L157 495 L147 505 L137 495 Z" fill="#8e2321" /><path d="M174 485 L184 495 L174 505 L164 495 Z" fill="#8e2321" /><path d="M201 485 L211 495 L201 505 L191 495 Z" fill="#8e2321" /><path d="M228 485 L238 495 L228 505 L218 495 Z" fill="#8e2321" /><path d="M255 485 L265 495 L255 505 L245 495 Z" fill="#8e2321" /><path d="M282 485 L292 495 L282 505 L272 495 Z" fill="#8e2321" /><path d="M79 490 L84 495 L79 500 L74 495 Z" fill="#fbf5e6" /><path d="M106 490 L110 495 L106 500 L102 495 Z" fill="#fbf5e6" /><path d="M133 490 L138 495 L133 500 L128 495 Z" fill="#fbf5e6" /><path d="M160 490 L164 495 L160 500 L156 495 Z" fill="#fbf5e6" /><path d="M187 490 L192 495 L187 500 L182 495 Z" fill="#fbf5e6" /><path d="M214 490 L218 495 L214 500 L210 495 Z" fill="#fbf5e6" /><path d="M241 490 L246 495 L241 500 L236 495 Z" fill="#fbf5e6" /><path d="M268 490 L272 495 L268 500 L264 495 Z" fill="#fbf5e6" /><circle cx="58" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="71" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="84" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="97" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="110" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="123" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="136" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="149" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="162" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="175" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="188" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="201" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="214" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="227" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="240" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="253" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="266" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="279" cy="481" r="2.2" fill="#fbf5e6" /><circle cx="58" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="71" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="84" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="97" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="110" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="123" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="136" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="149" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="162" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="175" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="188" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="201" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="214" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="227" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="240" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="253" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="266" cy="509" r="2.2" fill="#fbf5e6" /><circle cx="279" cy="509" r="2.2" fill="#fbf5e6" />
<rect x="86" y="540" width="40" height="52" fill="#2c1e14" />
<rect x="86" y="540" width="40" height="52" fill="none" stroke="#8e2321" strokeWidth="4" />
<path d="M86 566 L126 566 M106 540 L106 592" stroke="#8e2321" strokeWidth="3" />
<rect x="216" y="540" width="40" height="52" fill="#2c1e14" />
<rect x="216" y="540" width="40" height="52" fill="none" stroke="#8e2321" strokeWidth="4" />
<path d="M216 566 L256 566 M236 540 L236 592" stroke="#8e2321" strokeWidth="3" />
<path d="M148 634 L148 524 Q170 508 192 524 L192 634 Z" fill="#1f150e" />
<path d="M148 634 L148 524 Q170 508 192 524 L192 634" fill="none" stroke="#a8322c" strokeWidth="5" />
<path d="M158 528 L162 532 L158 536 L154 532 Z" fill="#fbf5e6" /><path d="M171 528 L175 532 L171 536 L167 532 Z" fill="#fbf5e6" /><path d="M184 528 L188 532 L184 536 L180 532 Z" fill="#fbf5e6" />
<g>
<path d="M146 634 L194 634 L208 716 L132 716 Z" fill="#6a4a33" />
<path d="M143 652 L197 652 M140 670 L200 670 M137 688 L203 688 M134 704 L206 704" stroke="#3d2a1c" strokeWidth="4" />
</g>

<path d="M74 472 L170 392 L266 472 Z" fill="#671714" />
<path d="M92 472 L170 408 L248 472 Z" fill="#241d1a" />
<path d="M122 449 L129 456 L122 463 L115 456 Z" fill="#fbf5e6" /><path d="M147 449 L154 456 L147 463 L140 456 Z" fill="#fbf5e6" /><path d="M172 449 L179 456 L172 463 L165 456 Z" fill="#fbf5e6" /><path d="M197 449 L204 456 L197 463 L190 456 Z" fill="#fbf5e6" /><path d="M222 449 L229 456 L222 463 L215 456 Z" fill="#fbf5e6" />
<use href={`#${uid}-boraspati`} x="150" y="404" width="40" height="60" />
<path d="M2 252 C60 288 118 302 170 304 C222 302 280 288 338 252 C332 330 310 396 286 440 C240 404 100 404 54 440 C30 396 8 330 2 252 Z" fill="#43301f" />
<path d="M18 266 q3 89 6 164" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M28 271 q3 85 6 155" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M39 275 q3 80 6 147" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M49 280 q3 76 6 139" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M60 284 q3 72 6 131" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M70 288 q3 69 6 124" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M81 291 q3 65 6 117" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M91 295 q3 62 6 110" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M102 298 q3 59 6 104" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M112 301 q3 56 6 98" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M123 303 q3 53 6 93" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M133 305 q3 51 6 88" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M144 307 q3 49 6 84" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M154 309 q3 47 6 81" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M165 310 q3 46 6 79" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M175 310 q-3 46 -6 79" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M186 309 q-3 47 -6 81" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M196 307 q-3 49 -6 84" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M207 305 q-3 51 -6 88" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M217 303 q-3 53 -6 93" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M228 301 q-3 56 -6 98" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M238 298 q-3 59 -6 104" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M249 295 q-3 62 -6 110" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M259 291 q-3 65 -6 117" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M270 288 q-3 69 -6 124" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M280 284 q-3 72 -6 131" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M291 280 q-3 76 -6 139" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M301 275 q-3 80 -6 147" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M312 271 q-3 85 -6 155" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" /><path d="M322 266 q-3 89 -6 164" stroke="#241a12" strokeWidth="2.4" fill="none" opacity=".45" />
<path d="M2 252 C60 288 118 302 170 304 C222 302 280 288 338 252" fill="none" stroke="#6b4e33" strokeWidth="8" strokeLinecap="round" />
<path d="M54 440 C100 404 240 404 286 440" fill="none" stroke="#2a1d12" strokeWidth="6" />
<path d="M2 252 q-10 -22 2 -42 q6 24 16 40 Z" fill="#43301f" />
<path d="M338 252 q10 -22 -2 -42 q-6 24 -16 40 Z" fill="#43301f" />
<g opacity=".95">
<path d="M318 640 q6 -70 2 -118" stroke="#4a3826" strokeWidth="0" fill="none" />
<path d="M320 644 q4 -64 0 -112" stroke="#4a3826" strokeWidth="7" fill="none" strokeLinecap="round" />
<path d="M320 470 q-34 26 -30 58 q22 -8 30 -22 q8 14 30 22 q4 -32 -30 -58 Z" fill="#4d6b41" />
<path d="M320 512 q-40 30 -34 66 q24 -10 34 -26 q10 16 34 26 q6 -36 -34 -66 Z" fill="#5d7a44" />
<path d="M320 560 q-44 32 -38 72 q26 -12 38 -28 q12 16 38 28 q6 -40 -38 -72 Z" fill="#4d6b41" />
</g>
<ellipse cx="52" cy="664" rx="46" ry="24" fill="#5d7a44" />
<ellipse cx="306" cy="678" rx="52" ry="26" fill="#68854c" />
<ellipse cx="88" cy="648" rx="30" ry="17" fill="#68854c" />
</g>

<g id={`${uid}-lapisanKain`}>
<clipPath id={`${uid}-kainClip`}><path id={`${uid}-kainClipPath`} d="M-14 212 Q195 192 404 212 L404 596 Q195 646 -14 596 Z" /></clipPath>
<g clipPath={`url(#${uid}-kainClip)`}><rect x="-30" y="120" width="450" height="560" fill="#8e2321" /><rect x="-30" y="196" width="450" height="16" fill="#241d1a" /><circle cx="-14" cy="204" r="3" fill="#fbf5e6" /><circle cx="4" cy="204" r="3" fill="#fbf5e6" /><circle cx="22" cy="204" r="3" fill="#fbf5e6" /><circle cx="40" cy="204" r="3" fill="#fbf5e6" /><circle cx="58" cy="204" r="3" fill="#fbf5e6" /><circle cx="76" cy="204" r="3" fill="#fbf5e6" /><circle cx="94" cy="204" r="3" fill="#fbf5e6" /><circle cx="112" cy="204" r="3" fill="#fbf5e6" /><circle cx="130" cy="204" r="3" fill="#fbf5e6" /><circle cx="148" cy="204" r="3" fill="#fbf5e6" /><circle cx="166" cy="204" r="3" fill="#fbf5e6" /><circle cx="184" cy="204" r="3" fill="#fbf5e6" /><circle cx="202" cy="204" r="3" fill="#fbf5e6" /><circle cx="220" cy="204" r="3" fill="#fbf5e6" /><circle cx="238" cy="204" r="3" fill="#fbf5e6" /><circle cx="256" cy="204" r="3" fill="#fbf5e6" /><circle cx="274" cy="204" r="3" fill="#fbf5e6" /><circle cx="292" cy="204" r="3" fill="#fbf5e6" /><circle cx="310" cy="204" r="3" fill="#fbf5e6" /><circle cx="328" cy="204" r="3" fill="#fbf5e6" /><circle cx="346" cy="204" r="3" fill="#fbf5e6" /><circle cx="364" cy="204" r="3" fill="#fbf5e6" /><circle cx="382" cy="204" r="3" fill="#fbf5e6" /><circle cx="400" cy="204" r="3" fill="#fbf5e6" /><rect x="-30" y="222" width="450" height="6" fill="#fbf5e6" /><rect x="-30" y="238" width="450" height="30" fill="#671714" /><path d="M-6 244 L3 253 L-6 262 L-15 253 Z" fill="#fbf5e6" /><path d="M24 244 L33 253 L24 262 L15 253 Z" fill="#fbf5e6" /><path d="M54 244 L63 253 L54 262 L45 253 Z" fill="#fbf5e6" /><path d="M84 244 L93 253 L84 262 L75 253 Z" fill="#fbf5e6" /><path d="M114 244 L123 253 L114 262 L105 253 Z" fill="#fbf5e6" /><path d="M144 244 L153 253 L144 262 L135 253 Z" fill="#fbf5e6" /><path d="M174 244 L183 253 L174 262 L165 253 Z" fill="#fbf5e6" /><path d="M204 244 L213 253 L204 262 L195 253 Z" fill="#fbf5e6" /><path d="M234 244 L243 253 L234 262 L225 253 Z" fill="#fbf5e6" /><path d="M264 244 L273 253 L264 262 L255 253 Z" fill="#fbf5e6" /><path d="M294 244 L303 253 L294 262 L285 253 Z" fill="#fbf5e6" /><path d="M324 244 L333 253 L324 262 L315 253 Z" fill="#fbf5e6" /><path d="M354 244 L363 253 L354 262 L345 253 Z" fill="#fbf5e6" /><path d="M384 244 L393 253 L384 262 L375 253 Z" fill="#fbf5e6" /><path d="M9 249 L13 253 L9 257 L5 253 Z" fill="#241d1a" /><path d="M39 249 L43 253 L39 257 L35 253 Z" fill="#241d1a" /><path d="M69 249 L73 253 L69 257 L65 253 Z" fill="#241d1a" /><path d="M99 249 L103 253 L99 257 L95 253 Z" fill="#241d1a" /><path d="M129 249 L133 253 L129 257 L125 253 Z" fill="#241d1a" /><path d="M159 249 L163 253 L159 257 L155 253 Z" fill="#241d1a" /><path d="M189 249 L193 253 L189 257 L185 253 Z" fill="#241d1a" /><path d="M219 249 L223 253 L219 257 L215 253 Z" fill="#241d1a" /><path d="M249 249 L253 253 L249 257 L245 253 Z" fill="#241d1a" /><path d="M279 249 L283 253 L279 257 L275 253 Z" fill="#241d1a" /><path d="M309 249 L313 253 L309 257 L305 253 Z" fill="#241d1a" /><path d="M339 249 L343 253 L339 257 L335 253 Z" fill="#241d1a" /><path d="M369 249 L373 253 L369 257 L365 253 Z" fill="#241d1a" /><path d="M399 249 L403 253 L399 257 L395 253 Z" fill="#241d1a" /><rect x="-30" y="282" width="450" height="5" fill="#fbf5e6" opacity=".85" /><rect x="-30" y="296" width="450" height="7" fill="#241d1a" /><rect x="-30" y="330" width="450" height="96" fill="#241d1a" /><use href={`#${uid}-jalinan`} x="-24" y="356" width="44" height="44" /><use href={`#${uid}-jalinan`} x="20" y="356" width="44" height="44" /><use href={`#${uid}-jalinan`} x="64" y="356" width="44" height="44" /><use href={`#${uid}-jalinan`} x="108" y="356" width="44" height="44" /><use href={`#${uid}-jalinan`} x="152" y="356" width="44" height="44" /><use href={`#${uid}-jalinan`} x="196" y="356" width="44" height="44" /><use href={`#${uid}-jalinan`} x="240" y="356" width="44" height="44" /><use href={`#${uid}-jalinan`} x="284" y="356" width="44" height="44" /><use href={`#${uid}-jalinan`} x="328" y="356" width="44" height="44" /><use href={`#${uid}-jalinan`} x="372" y="356" width="44" height="44" /><circle cx="-14" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="4" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="22" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="40" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="58" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="76" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="94" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="112" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="130" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="148" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="166" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="184" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="202" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="220" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="238" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="256" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="274" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="292" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="310" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="328" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="346" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="364" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="382" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="400" cy="342" r="2.6" fill="#fbf5e6" /><circle cx="-14" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="4" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="22" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="40" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="58" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="76" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="94" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="112" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="130" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="148" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="166" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="184" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="202" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="220" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="238" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="256" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="274" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="292" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="310" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="328" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="346" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="364" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="382" cy="414" r="2.6" fill="#fbf5e6" /><circle cx="400" cy="414" r="2.6" fill="#fbf5e6" /><rect x="-30" y="440" width="450" height="7" fill="#fbf5e6" /><rect x="-30" y="458" width="450" height="30" fill="#671714" /><path d="M-6 464 L3 473 L-6 482 L-15 473 Z" fill="#fbf5e6" /><path d="M24 464 L33 473 L24 482 L15 473 Z" fill="#fbf5e6" /><path d="M54 464 L63 473 L54 482 L45 473 Z" fill="#fbf5e6" /><path d="M84 464 L93 473 L84 482 L75 473 Z" fill="#fbf5e6" /><path d="M114 464 L123 473 L114 482 L105 473 Z" fill="#fbf5e6" /><path d="M144 464 L153 473 L144 482 L135 473 Z" fill="#fbf5e6" /><path d="M174 464 L183 473 L174 482 L165 473 Z" fill="#fbf5e6" /><path d="M204 464 L213 473 L204 482 L195 473 Z" fill="#fbf5e6" /><path d="M234 464 L243 473 L234 482 L225 473 Z" fill="#fbf5e6" /><path d="M264 464 L273 473 L264 482 L255 473 Z" fill="#fbf5e6" /><path d="M294 464 L303 473 L294 482 L285 473 Z" fill="#fbf5e6" /><path d="M324 464 L333 473 L324 482 L315 473 Z" fill="#fbf5e6" /><path d="M354 464 L363 473 L354 482 L345 473 Z" fill="#fbf5e6" /><path d="M384 464 L393 473 L384 482 L375 473 Z" fill="#fbf5e6" /><path d="M9 469 L13 473 L9 477 L5 473 Z" fill="#241d1a" /><path d="M39 469 L43 473 L39 477 L35 473 Z" fill="#241d1a" /><path d="M69 469 L73 473 L69 477 L65 473 Z" fill="#241d1a" /><path d="M99 469 L103 473 L99 477 L95 473 Z" fill="#241d1a" /><path d="M129 469 L133 473 L129 477 L125 473 Z" fill="#241d1a" /><path d="M159 469 L163 473 L159 477 L155 473 Z" fill="#241d1a" /><path d="M189 469 L193 473 L189 477 L185 473 Z" fill="#241d1a" /><path d="M219 469 L223 473 L219 477 L215 473 Z" fill="#241d1a" /><path d="M249 469 L253 473 L249 477 L245 473 Z" fill="#241d1a" /><path d="M279 469 L283 473 L279 477 L275 473 Z" fill="#241d1a" /><path d="M309 469 L313 473 L309 477 L305 473 Z" fill="#241d1a" /><path d="M339 469 L343 473 L339 477 L335 473 Z" fill="#241d1a" /><path d="M369 469 L373 473 L369 477 L365 473 Z" fill="#241d1a" /><path d="M399 469 L403 473 L399 477 L395 473 Z" fill="#241d1a" /><rect x="-30" y="498" width="450" height="6" fill="#fbf5e6" /><rect x="-30" y="514" width="450" height="16" fill="#241d1a" /><circle cx="-14" cy="522" r="3" fill="#fbf5e6" /><circle cx="4" cy="522" r="3" fill="#fbf5e6" /><circle cx="22" cy="522" r="3" fill="#fbf5e6" /><circle cx="40" cy="522" r="3" fill="#fbf5e6" /><circle cx="58" cy="522" r="3" fill="#fbf5e6" /><circle cx="76" cy="522" r="3" fill="#fbf5e6" /><circle cx="94" cy="522" r="3" fill="#fbf5e6" /><circle cx="112" cy="522" r="3" fill="#fbf5e6" /><circle cx="130" cy="522" r="3" fill="#fbf5e6" /><circle cx="148" cy="522" r="3" fill="#fbf5e6" /><circle cx="166" cy="522" r="3" fill="#fbf5e6" /><circle cx="184" cy="522" r="3" fill="#fbf5e6" /><circle cx="202" cy="522" r="3" fill="#fbf5e6" /><circle cx="220" cy="522" r="3" fill="#fbf5e6" /><circle cx="238" cy="522" r="3" fill="#fbf5e6" /><circle cx="256" cy="522" r="3" fill="#fbf5e6" /><circle cx="274" cy="522" r="3" fill="#fbf5e6" /><circle cx="292" cy="522" r="3" fill="#fbf5e6" /><circle cx="310" cy="522" r="3" fill="#fbf5e6" /><circle cx="328" cy="522" r="3" fill="#fbf5e6" /><circle cx="346" cy="522" r="3" fill="#fbf5e6" /><circle cx="364" cy="522" r="3" fill="#fbf5e6" /><circle cx="382" cy="522" r="3" fill="#fbf5e6" /><circle cx="400" cy="522" r="3" fill="#fbf5e6" /><line x1="-30" y1="150" x2="420" y2="150" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="163" x2="420" y2="163" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="176" x2="420" y2="176" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="189" x2="420" y2="189" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="202" x2="420" y2="202" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="215" x2="420" y2="215" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="228" x2="420" y2="228" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="241" x2="420" y2="241" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="254" x2="420" y2="254" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="267" x2="420" y2="267" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="280" x2="420" y2="280" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="293" x2="420" y2="293" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="306" x2="420" y2="306" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="319" x2="420" y2="319" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="332" x2="420" y2="332" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="345" x2="420" y2="345" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="358" x2="420" y2="358" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="371" x2="420" y2="371" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="384" x2="420" y2="384" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="397" x2="420" y2="397" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="410" x2="420" y2="410" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="423" x2="420" y2="423" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="436" x2="420" y2="436" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="449" x2="420" y2="449" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="462" x2="420" y2="462" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="475" x2="420" y2="475" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="488" x2="420" y2="488" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="501" x2="420" y2="501" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="514" x2="420" y2="514" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="527" x2="420" y2="527" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="540" x2="420" y2="540" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="553" x2="420" y2="553" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="566" x2="420" y2="566" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="579" x2="420" y2="579" stroke="#000" strokeWidth="1" opacity=".10" /><line x1="-30" y1="592" x2="420" y2="592" stroke="#000" strokeWidth="1" opacity=".10" /><rect x="-10" y="120" width="20" height="560" fill="#000" opacity=".10" /><rect x="12" y="120" width="9" height="560" fill="#fff" opacity=".07" /><rect x="36" y="120" width="20" height="560" fill="#000" opacity=".10" /><rect x="58" y="120" width="9" height="560" fill="#fff" opacity=".07" /><rect x="82" y="120" width="20" height="560" fill="#000" opacity=".10" /><rect x="104" y="120" width="9" height="560" fill="#fff" opacity=".07" /><rect x="128" y="120" width="20" height="560" fill="#000" opacity=".10" /><rect x="150" y="120" width="9" height="560" fill="#fff" opacity=".07" /><rect x="174" y="120" width="20" height="560" fill="#000" opacity=".10" /><rect x="196" y="120" width="9" height="560" fill="#fff" opacity=".07" /><rect x="220" y="120" width="20" height="560" fill="#000" opacity=".10" /><rect x="242" y="120" width="9" height="560" fill="#fff" opacity=".07" /><rect x="266" y="120" width="20" height="560" fill="#000" opacity=".10" /><rect x="288" y="120" width="9" height="560" fill="#fff" opacity=".07" /><rect x="312" y="120" width="20" height="560" fill="#000" opacity=".10" /><rect x="334" y="120" width="9" height="560" fill="#fff" opacity=".07" /><rect x="358" y="120" width="20" height="560" fill="#000" opacity=".10" /><rect x="380" y="120" width="9" height="560" fill="#fff" opacity=".07" /><rect x="404" y="120" width="20" height="560" fill="#000" opacity=".10" /><rect x="426" y="120" width="9" height="560" fill="#fff" opacity=".07" /><rect x="-30" y="120" width="450" height="560" fill={`url(#${uid}-kainGrad)`} /></g>
<path id={`${uid}-kainTepi`} d="M-14 212 Q195 192 404 212 L404 596 Q195 646 -14 596 Z" fill="none" stroke="#671714" strokeWidth="3" />
<g id={`${uid}-rumbaiKiri`}></g><g id={`${uid}-rumbaiKanan`}></g>
<g id={`${uid}-rumbaiBawah`}></g>
</g>
<g id={`${uid}-berasWrap`}></g>

<g id={`${uid}-burungWrap`} opacity="0"><g id={`${uid}-burung`}>
<path id={`${uid}-sayapKiri`} d="M0 0 Q-26 -16 -48 -10 Q-28 2 -4 6 Z" fill="#3c4a52" />
<path id={`${uid}-sayapKanan`} d="M4 0 Q30 -18 52 -12 Q32 2 8 6 Z" fill="#46565f" />
<path d="M-16 4 Q4 -4 26 2 L44 -8 L47 -4 L30 8 Q6 14 -14 10 L-30 16 L-32 11 Z" fill="#54666f" />
<path d="M24 0 Q34 -12 44 -13" stroke="#54666f" strokeWidth="4.4" fill="none" strokeLinecap="round" />
<circle cx="46" cy="-13" r="4" fill="#54666f" />
<path d="M50 -13 L63 -10 L50 -8 Z" fill="#c98a3d" />
</g></g>

<g id={`${uid}-bingkaiTepi`} opacity="0">
<rect x="12" y="12" width="366" height="820" fill="none" stroke="#241d1a" strokeWidth="17" />
<rect x="24" y="24" width="342" height="796" fill="none" stroke="#8e2321" strokeWidth="3.4" />
<rect x="31" y="31" width="328" height="782" fill="none" stroke="#fbf5e6" strokeWidth="1.8" opacity=".85" />
<path d="M44 19 L51 26 L44 33 L37 26 Z" fill="#fbf5e6" /><path d="M70 19 L77 26 L70 33 L63 26 Z" fill="#fbf5e6" /><path d="M96 19 L103 26 L96 33 L89 26 Z" fill="#fbf5e6" /><path d="M122 19 L129 26 L122 33 L115 26 Z" fill="#fbf5e6" /><path d="M148 19 L155 26 L148 33 L141 26 Z" fill="#fbf5e6" /><path d="M174 19 L181 26 L174 33 L167 26 Z" fill="#fbf5e6" /><path d="M200 19 L207 26 L200 33 L193 26 Z" fill="#fbf5e6" /><path d="M226 19 L233 26 L226 33 L219 26 Z" fill="#fbf5e6" /><path d="M252 19 L259 26 L252 33 L245 26 Z" fill="#fbf5e6" /><path d="M278 19 L285 26 L278 33 L271 26 Z" fill="#fbf5e6" /><path d="M304 19 L311 26 L304 33 L297 26 Z" fill="#fbf5e6" /><path d="M330 19 L337 26 L330 33 L323 26 Z" fill="#fbf5e6" /><path d="M44 811 L51 818 L44 825 L37 818 Z" fill="#fbf5e6" /><path d="M70 811 L77 818 L70 825 L63 818 Z" fill="#fbf5e6" /><path d="M96 811 L103 818 L96 825 L89 818 Z" fill="#fbf5e6" /><path d="M122 811 L129 818 L122 825 L115 818 Z" fill="#fbf5e6" /><path d="M148 811 L155 818 L148 825 L141 818 Z" fill="#fbf5e6" /><path d="M174 811 L181 818 L174 825 L167 818 Z" fill="#fbf5e6" /><path d="M200 811 L207 818 L200 825 L193 818 Z" fill="#fbf5e6" /><path d="M226 811 L233 818 L226 825 L219 818 Z" fill="#fbf5e6" /><path d="M252 811 L259 818 L252 825 L245 818 Z" fill="#fbf5e6" /><path d="M278 811 L285 818 L278 825 L271 818 Z" fill="#fbf5e6" /><path d="M304 811 L311 818 L304 825 L297 818 Z" fill="#fbf5e6" /><path d="M330 811 L337 818 L330 825 L323 818 Z" fill="#fbf5e6" /><path d="M26 57 L33 64 L26 71 L19 64 Z" fill="#fbf5e6" /><path d="M364 57 L371 64 L364 71 L357 64 Z" fill="#fbf5e6" /><path d="M26 83 L33 90 L26 97 L19 90 Z" fill="#fbf5e6" /><path d="M364 83 L371 90 L364 97 L357 90 Z" fill="#fbf5e6" /><path d="M26 109 L33 116 L26 123 L19 116 Z" fill="#fbf5e6" /><path d="M364 109 L371 116 L364 123 L357 116 Z" fill="#fbf5e6" /><path d="M26 135 L33 142 L26 149 L19 142 Z" fill="#fbf5e6" /><path d="M364 135 L371 142 L364 149 L357 142 Z" fill="#fbf5e6" /><path d="M26 161 L33 168 L26 175 L19 168 Z" fill="#fbf5e6" /><path d="M364 161 L371 168 L364 175 L357 168 Z" fill="#fbf5e6" /><path d="M26 187 L33 194 L26 201 L19 194 Z" fill="#fbf5e6" /><path d="M364 187 L371 194 L364 201 L357 194 Z" fill="#fbf5e6" /><path d="M26 213 L33 220 L26 227 L19 220 Z" fill="#fbf5e6" /><path d="M364 213 L371 220 L364 227 L357 220 Z" fill="#fbf5e6" /><path d="M26 239 L33 246 L26 253 L19 246 Z" fill="#fbf5e6" /><path d="M364 239 L371 246 L364 253 L357 246 Z" fill="#fbf5e6" /><path d="M26 265 L33 272 L26 279 L19 272 Z" fill="#fbf5e6" /><path d="M364 265 L371 272 L364 279 L357 272 Z" fill="#fbf5e6" /><path d="M26 291 L33 298 L26 305 L19 298 Z" fill="#fbf5e6" /><path d="M364 291 L371 298 L364 305 L357 298 Z" fill="#fbf5e6" /><path d="M26 317 L33 324 L26 331 L19 324 Z" fill="#fbf5e6" /><path d="M364 317 L371 324 L364 331 L357 324 Z" fill="#fbf5e6" /><path d="M26 343 L33 350 L26 357 L19 350 Z" fill="#fbf5e6" /><path d="M364 343 L371 350 L364 357 L357 350 Z" fill="#fbf5e6" /><path d="M26 369 L33 376 L26 383 L19 376 Z" fill="#fbf5e6" /><path d="M364 369 L371 376 L364 383 L357 376 Z" fill="#fbf5e6" /><path d="M26 395 L33 402 L26 409 L19 402 Z" fill="#fbf5e6" /><path d="M364 395 L371 402 L364 409 L357 402 Z" fill="#fbf5e6" /><path d="M26 421 L33 428 L26 435 L19 428 Z" fill="#fbf5e6" /><path d="M364 421 L371 428 L364 435 L357 428 Z" fill="#fbf5e6" /><path d="M26 447 L33 454 L26 461 L19 454 Z" fill="#fbf5e6" /><path d="M364 447 L371 454 L364 461 L357 454 Z" fill="#fbf5e6" /><path d="M26 473 L33 480 L26 487 L19 480 Z" fill="#fbf5e6" /><path d="M364 473 L371 480 L364 487 L357 480 Z" fill="#fbf5e6" /><path d="M26 499 L33 506 L26 513 L19 506 Z" fill="#fbf5e6" /><path d="M364 499 L371 506 L364 513 L357 506 Z" fill="#fbf5e6" /><path d="M26 525 L33 532 L26 539 L19 532 Z" fill="#fbf5e6" /><path d="M364 525 L371 532 L364 539 L357 532 Z" fill="#fbf5e6" /><path d="M26 551 L33 558 L26 565 L19 558 Z" fill="#fbf5e6" /><path d="M364 551 L371 558 L364 565 L357 558 Z" fill="#fbf5e6" /><path d="M26 577 L33 584 L26 591 L19 584 Z" fill="#fbf5e6" /><path d="M364 577 L371 584 L364 591 L357 584 Z" fill="#fbf5e6" /><path d="M26 603 L33 610 L26 617 L19 610 Z" fill="#fbf5e6" /><path d="M364 603 L371 610 L364 617 L357 610 Z" fill="#fbf5e6" /><path d="M26 629 L33 636 L26 643 L19 636 Z" fill="#fbf5e6" /><path d="M364 629 L371 636 L364 643 L357 636 Z" fill="#fbf5e6" /><path d="M26 655 L33 662 L26 669 L19 662 Z" fill="#fbf5e6" /><path d="M364 655 L371 662 L364 669 L357 662 Z" fill="#fbf5e6" /><path d="M26 681 L33 688 L26 695 L19 688 Z" fill="#fbf5e6" /><path d="M364 681 L371 688 L364 695 L357 688 Z" fill="#fbf5e6" /><path d="M26 707 L33 714 L26 721 L19 714 Z" fill="#fbf5e6" /><path d="M364 707 L371 714 L364 721 L357 714 Z" fill="#fbf5e6" /><path d="M26 733 L33 740 L26 747 L19 740 Z" fill="#fbf5e6" /><path d="M364 733 L371 740 L364 747 L357 740 Z" fill="#fbf5e6" /><path d="M26 759 L33 766 L26 773 L19 766 Z" fill="#fbf5e6" /><path d="M364 759 L371 766 L364 773 L357 766 Z" fill="#fbf5e6" /><path d="M26 785 L33 792 L26 799 L19 792 Z" fill="#fbf5e6" /><path d="M364 785 L371 792 L364 799 L357 792 Z" fill="#fbf5e6" />
<use href={`#${uid}-sulurGorga`} x="8" y="8" width="62" height="62" />
<use href={`#${uid}-sulurGorga`} x="320" y="8" width="62" height="62" transform="translate(702 0) scale(-1 1)" />
<use href={`#${uid}-sulurGorga`} x="8" y="774" width="62" height="62" transform="translate(0 1628) scale(1 -1)" />
<use href={`#${uid}-sulurGorga`} x="320" y="774" width="62" height="62" transform="translate(702 1628) scale(-1 -1)" />
<use href={`#${uid}-boraspati`} x="86" y="16" width="26" height="39" /><use href={`#${uid}-boraspati`} x="278" y="16" width="26" height="39" />
</g>

<g id={`${uid}-lapisanDepan`} filter={`url(#${uid}-kaburDepan)`} opacity=".96">
<path d="M-30 -24 L150 -24 L118 34 L-30 58 Z" fill="#671714" />
<g transform="rotate(4 52 40)"><path d="M-13 40 q4 72 7 131" stroke="#241d1a" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M0 40 q-0 56 -0 101" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M13 40 q1 56 1 101" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M26 40 q-6 59 -10 107" stroke="#241d1a" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M39 40 q-5 58 -8 105" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M52 40 q2 69 3 125" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M65 40 q5 72 7 130" stroke="#241d1a" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M78 40 q6 69 10 125" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M91 40 q-7 55 -11 100" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M104 40 q3 68 5 124" stroke="#241d1a" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M117 40 q-7 60 -11 109" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /></g>
<path d="M420 -24 L244 -24 L274 36 L420 60 Z" fill="#671714" />
<g transform="rotate(-4 340 42)"><path d="M275 42 q3 72 5 132" stroke="#241d1a" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M288 42 q7 57 11 103" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M301 42 q-4 60 -6 108" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M314 42 q-0 65 -0 119" stroke="#241d1a" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M327 42 q-2 60 -3 109" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M340 42 q1 58 1 105" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M353 42 q-6 60 -9 109" stroke="#241d1a" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M366 42 q1 57 1 104" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M379 42 q-4 62 -6 113" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M392 42 q-5 61 -8 111" stroke="#241d1a" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M405 42 q-5 64 -8 116" stroke="#8e2321" strokeWidth="5" fill="none" strokeLinecap="round" /></g>
<g transform="rotate(168 16 842)"><path d="M-26 842 q7 51 11 93" stroke="#4d6b41" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M-14 842 q-1 40 -2 72" stroke="#5d7a44" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M-2 842 q-5 40 -8 73" stroke="#5d7a44" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M10 842 q1 50 2 92" stroke="#4d6b41" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M22 842 q6 50 9 91" stroke="#5d7a44" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M34 842 q1 49 2 89" stroke="#5d7a44" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M46 842 q1 44 2 81" stroke="#4d6b41" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M58 842 q-6 48 -9 87" stroke="#5d7a44" strokeWidth="5" fill="none" strokeLinecap="round" /></g>
<g transform="rotate(-168 376 842)"><path d="M334 842 q6 53 10 96" stroke="#4d6b41" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M346 842 q-1 43 -1 78" stroke="#5d7a44" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M358 842 q6 50 10 90" stroke="#5d7a44" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M370 842 q-3 48 -5 87" stroke="#4d6b41" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M382 842 q-2 48 -4 87" stroke="#5d7a44" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M394 842 q-6 43 -9 78" stroke="#5d7a44" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M406 842 q-3 46 -5 84" stroke="#4d6b41" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M418 842 q7 54 11 97" stroke="#5d7a44" strokeWidth="5" fill="none" strokeLinecap="round" /></g>
</g>
</svg>
<div className={`${styles.panel}`} aria-hidden="true">

<svg className={`${styles.panelSvg}`} viewBox="0 0 320 462" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
<ellipse cx="160" cy="231" rx="146" ry="217" fill="#fbf5e6" />
<ellipse cx="160" cy="231" rx="146" ry="217" fill="none" stroke="#241d1a" strokeWidth="13" />
<ellipse cx="160" cy="231" rx="146" ry="217" fill="none" stroke="#8e2321" strokeWidth="13" strokeDasharray="17 13" />
<ellipse cx="160" cy="231" rx="133" ry="204" fill="none" stroke="#fbf5e6" strokeWidth="3" />
<ellipse cx="160" cy="231" rx="127" ry="198" fill="none" stroke="#8e2321" strokeWidth="2.6" />
<ellipse cx="160" cy="231" rx="120" ry="191" fill="none" stroke="#241d1a" strokeWidth="1.6" strokeDasharray="4 6" opacity=".7" />
</svg>
<div className={`${styles.simpulRumbai}`}>
<svg viewBox="0 0 100 92" aria-hidden="true">
<path d="M18 34 q2 20 -4 33" stroke="#241d1a" strokeWidth="3.6" fill="none" strokeLinecap="round" /><path d="M26 34 q2 20 4 33" stroke="#8e2321" strokeWidth="3.6" fill="none" strokeLinecap="round" /><path d="M34 34 q-1 23 -2 38" stroke="#8e2321" strokeWidth="3.6" fill="none" strokeLinecap="round" /><path d="M42 34 q2 22 -1 37" stroke="#241d1a" strokeWidth="3.6" fill="none" strokeLinecap="round" /><path d="M50 34 q0 21 -2 35" stroke="#8e2321" strokeWidth="3.6" fill="none" strokeLinecap="round" /><path d="M58 34 q1 22 4 36" stroke="#8e2321" strokeWidth="3.6" fill="none" strokeLinecap="round" /><path d="M66 34 q-1 18 -0 30" stroke="#241d1a" strokeWidth="3.6" fill="none" strokeLinecap="round" /><path d="M74 34 q2 26 -1 43" stroke="#8e2321" strokeWidth="3.6" fill="none" strokeLinecap="round" /><path d="M82 34 q-0 26 4 44" stroke="#8e2321" strokeWidth="3.6" fill="none" strokeLinecap="round" />
<path d="M22 36 Q50 8 78 36 Q50 50 22 36 Z" fill="#8e2321" />
<path d="M30 33 Q50 16 70 33" fill="none" stroke="#241d1a" strokeWidth="5" />
<path d="M38 36 Q50 24 62 36" fill="none" stroke="#fbf5e6" strokeWidth="3.4" />
<circle cx="50" cy="30" r="7" fill="#671714" />
<circle cx="50" cy="30" r="3" fill="#fbf5e6" />
</svg></div>
<div className={`${styles.panelIsi}`}>
<div className={`${styles.panelMonogram}`}>{monoFirst} &amp; {monoSecond}</div>
<div className={`${styles.panelUndangan}`}>Undangan<br />Pernikahan</div>
<h2 className={`${styles.panelNama}`} ref={headingRef} tabIndex={-1}>{props.brideName} <span className={`${styles.dan}`}>&amp;</span> {props.groomName}</h2>
<div className={`${styles.panelGaris}`}></div>
<div className={`${styles.panelTanggal}`}>{props.day} · {props.displayDate}</div>
<div className={`${styles.panelTempat}`}>{props.city}</div>
</div>
</div>
<div className={`${styles.sampul}`}>

<svg className={`${styles.sampulSvg}`} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id={`${uid}-sampulGrad`} x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stopColor="#faf1dc" /><stop offset=".6" stopColor="#f6ecd7" /><stop offset="1" stopColor="#efe0c2" />
</linearGradient>
<symbol id={`${uid}-boraspati`} viewBox="0 0 60 90">
<path d="M30 6 C36 14 37 22 34 30 C40 34 44 42 43 52 C42 64 37 76 30 86 C23 76 18 64 17 52 C16 42 20 34 26 30 C23 22 24 14 30 6 Z" fill="#8e2321" />
<path d="M30 14 C33 20 33 26 31 31 C36 36 38 43 37 52 C36 61 33 70 30 77 C27 70 24 61 23 52 C22 43 24 36 29 31 C27 26 27 20 30 14 Z" fill="#fbf5e6" />
<circle cx="30" cy="40" r="4.5" fill="#241d1a" />
<path d="M20 34 L6 24 M19 48 L4 46 M21 62 L8 72 M40 34 L54 24 M41 48 L56 46 M39 62 L52 72" stroke="#8e2321" strokeWidth="4" strokeLinecap="round" fill="none" />
</symbol><symbol id={`${uid}-sulurGorga`} viewBox="0 0 80 80">
<path d="M8 72 C8 40 24 14 46 10 C64 7 74 20 71 34 C68 47 54 52 45 45 C37 39 39 27 48 25" fill="none" stroke="#8e2321" strokeWidth="6" strokeLinecap="round" />
<path d="M8 72 C8 40 24 14 46 10" fill="none" stroke="#241d1a" strokeWidth="2.4" strokeLinecap="round" opacity=".55" />
<circle cx="14" cy="60" r="4" fill="#241d1a" /><circle cx="24" cy="34" r="3.4" fill="#fbf5e6" />
<path d="M62 58 l7 9 -9 3 -3 -9 Z" fill="#241d1a" />
</symbol>
</defs>
<rect width="390" height="844" fill={`url(#${uid}-sampulGrad)`} />
<rect x="-10" y="0" width="9" height="844" fill="#8e2321" opacity=".10" /><rect x="16" y="0" width="9" height="844" fill="#241d1a" opacity=".10" /><rect x="42" y="0" width="5" height="844" fill="#c9b48c" opacity=".10" /><rect x="68" y="0" width="9" height="844" fill="#8e2321" opacity=".10" /><rect x="94" y="0" width="9" height="844" fill="#241d1a" opacity=".10" /><rect x="120" y="0" width="5" height="844" fill="#c9b48c" opacity=".10" /><rect x="146" y="0" width="9" height="844" fill="#8e2321" opacity=".10" /><rect x="172" y="0" width="9" height="844" fill="#241d1a" opacity=".10" /><rect x="198" y="0" width="5" height="844" fill="#c9b48c" opacity=".10" /><rect x="224" y="0" width="9" height="844" fill="#8e2321" opacity=".10" /><rect x="250" y="0" width="9" height="844" fill="#241d1a" opacity=".10" /><rect x="276" y="0" width="5" height="844" fill="#c9b48c" opacity=".10" /><rect x="302" y="0" width="9" height="844" fill="#8e2321" opacity=".10" /><rect x="328" y="0" width="9" height="844" fill="#241d1a" opacity=".10" /><rect x="354" y="0" width="5" height="844" fill="#c9b48c" opacity=".10" /><rect x="380" y="0" width="9" height="844" fill="#8e2321" opacity=".10" /><rect x="406" y="0" width="9" height="844" fill="#241d1a" opacity=".10" />
<g opacity=".13">
<path d="M30 316 C92 352 148 364 195 366 C242 364 298 352 360 316 C354 392 330 440 306 472 C256 440 134 440 84 472 C60 440 36 392 30 316 Z" fill="#43301f" />
<path d="M84 472 L306 472 L292 584 L98 584 Z" fill="#77543a" />
<path d="M-10 600 C110 580 280 580 400 600 L400 664 L-10 664 Z" fill="#7fa9bc" />
</g>
<rect x="0" y="0" width="390" height="14" fill="#241d1a" />
<path d="M30 2 L34 7 L30 12 L26 7 Z" fill="#fbf5e6" /><path d="M54 2 L58 7 L54 12 L50 7 Z" fill="#fbf5e6" /><path d="M78 2 L82 7 L78 12 L74 7 Z" fill="#fbf5e6" /><path d="M102 2 L106 7 L102 12 L98 7 Z" fill="#fbf5e6" /><path d="M126 2 L130 7 L126 12 L122 7 Z" fill="#fbf5e6" /><path d="M150 2 L154 7 L150 12 L146 7 Z" fill="#fbf5e6" /><path d="M174 2 L178 7 L174 12 L170 7 Z" fill="#fbf5e6" /><path d="M198 2 L202 7 L198 12 L194 7 Z" fill="#fbf5e6" /><path d="M222 2 L226 7 L222 12 L218 7 Z" fill="#fbf5e6" /><path d="M246 2 L250 7 L246 12 L242 7 Z" fill="#fbf5e6" /><path d="M270 2 L274 7 L270 12 L266 7 Z" fill="#fbf5e6" /><path d="M294 2 L298 7 L294 12 L290 7 Z" fill="#fbf5e6" /><path d="M318 2 L322 7 L318 12 L314 7 Z" fill="#fbf5e6" /><path d="M342 2 L346 7 L342 12 L338 7 Z" fill="#fbf5e6" /><path d="M366 2 L370 7 L366 12 L362 7 Z" fill="#fbf5e6" />
<use href={`#${uid}-sulurGorga`} x="6" y="16" width="74" height="74" />
<use href={`#${uid}-sulurGorga`} x="310" y="16" width="74" height="74" transform="translate(694 0) scale(-1 1)" />
<path d="M0 792 L390 792 L390 806 L0 806 Z" fill="#241d1a" />
<path d="M24 794 L28 799 L24 804 L20 799 Z" fill="#fbf5e6" /><path d="M48 794 L52 799 L48 804 L44 799 Z" fill="#fbf5e6" /><path d="M72 794 L76 799 L72 804 L68 799 Z" fill="#fbf5e6" /><path d="M96 794 L100 799 L96 804 L92 799 Z" fill="#fbf5e6" /><path d="M120 794 L124 799 L120 804 L116 799 Z" fill="#fbf5e6" /><path d="M144 794 L148 799 L144 804 L140 799 Z" fill="#fbf5e6" /><path d="M168 794 L172 799 L168 804 L164 799 Z" fill="#fbf5e6" /><path d="M192 794 L196 799 L192 804 L188 799 Z" fill="#fbf5e6" /><path d="M216 794 L220 799 L216 804 L212 799 Z" fill="#fbf5e6" /><path d="M240 794 L244 799 L240 804 L236 799 Z" fill="#fbf5e6" /><path d="M264 794 L268 799 L264 804 L260 799 Z" fill="#fbf5e6" /><path d="M288 794 L292 799 L288 804 L284 799 Z" fill="#fbf5e6" /><path d="M312 794 L316 799 L312 804 L308 799 Z" fill="#fbf5e6" /><path d="M336 794 L340 799 L336 804 L332 799 Z" fill="#fbf5e6" /><path d="M360 794 L364 799 L360 804 L356 799 Z" fill="#fbf5e6" />
<path d="M8 806 q3 26 -1 44" stroke="#241d1a" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M23 806 q1 25 -3 41" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M38 806 q2 22 4 36" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M53 806 q-3 27 4 46" stroke="#241d1a" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M68 806 q4 23 -2 38" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M83 806 q-0 24 -6 41" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M98 806 q-3 29 5 48" stroke="#241d1a" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M113 806 q-2 30 -4 50" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M128 806 q2 24 2 39" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M143 806 q0 27 4 45" stroke="#241d1a" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M158 806 q-1 30 -3 50" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M173 806 q1 26 2 43" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M188 806 q-1 30 3 51" stroke="#241d1a" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M203 806 q-3 27 5 45" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M218 806 q-1 24 -3 40" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M233 806 q3 24 -0 40" stroke="#241d1a" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M248 806 q-4 31 -1 51" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M263 806 q-4 24 -5 40" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M278 806 q1 22 4 36" stroke="#241d1a" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M293 806 q4 29 4 49" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M308 806 q3 21 4 34" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M323 806 q-2 27 0 45" stroke="#241d1a" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M338 806 q1 29 0 49" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M353 806 q-1 31 2 52" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M368 806 q3 29 -1 48" stroke="#241d1a" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" /><path d="M383 806 q-2 28 5 47" stroke="#8e2321" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".9" />
<use href={`#${uid}-boraspati`} x="14" y="700" width="34" height="51" opacity=".85" />
<use href={`#${uid}-boraspati`} x="342" y="700" width="34" height="51" opacity=".85" />
</svg>
<div className={`${styles.sampulIsi}`}>
<div className={`${styles.monogram}`}>{monoFirst}<i>{monoSecond}</i></div>
<div className={`${styles.monogramRule}`}><span>&#9670;</span></div>
<div className={`${styles.theWedding}`}>The Wedding Of</div>
<div className={`${styles.namaMempelai}`}>{props.brideName} <span className={`${styles.dan}`}>&amp;</span> {props.groomName}</div>
<div className={`${styles.tanggalSampul}`}>{props.day} · {props.displayDate}</div>
<div className={`${styles.sampulBawah}`}>
<div className={`${styles.kepada}`}>Kepada Bapak/Ibu/Saudara/i</div>
<div className={`${styles.namaTamu}`}>{props.guestName}</div>
<button className={`${styles.bukaBtn}`} type="button" onClick={(e) => { e.stopPropagation(); props.onOpen(); }}>Buka Undangan</button>
</div>
</div>
</div>



      {props.showQrButton && settled ? (
        <button type="button" className={styles.qrBtn} onClick={(e) => { e.stopPropagation(); props.onShowQr(); }}>Tampilkan QR Check-in</button>
      ) : null}
      <p className={styles.scrollHint} aria-hidden="true">Gulir ke bawah</p>
      {phase === "playing" && !instantSettled ? (
        <button className={styles.skipBtn} type="button" onClick={(e) => { e.stopPropagation(); props.onSkip(); }}>Lewati</button>
      ) : null}
    </section>
  );
}
