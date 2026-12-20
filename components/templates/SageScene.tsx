"use client";

/**
 * Taman Sage — porting prototipe final yang disetujui user
 * (Space prototipe-animasi-taman-sage v3 + tali pas, center terukur,
 * capung beranatomi benar). Adegan, aset SVG, generator deterministik
 * ber-seed 20270308, CSS, dan timeline animasi ±6,4 detik di bawah
 * adalah prototipe apa adanya; komponen ini hanya mengikatnya ke data
 * undangan (nama/tanggal/tamu) dan fase engine (cover/playing/settled).
 * Bukan gambar ulang: gerbang bulan batu lumut, pintu kayu berkarangan,
 * kebun sage bertingkat outdoor, ayunan, panel gantung bertali pas,
 * dan capung hinggap di tepi atas panel persis prototipe.
 * Taman Kaca dan V1–V4 tidak disentuh.
 */

import { useEffect, useId, useRef, type RefObject } from "react";
import styles from "./sage.module.css";

export type SagePhase = "cover" | "playing" | "settled";

export interface SageStageProps {
  phase: SagePhase;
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

const DUR = 6.4;

/** Generator adegan prototipe (seed & urutan acak persis prototipe). */
function buildSageScene(root: HTMLElement, uid: string) {
  const SVGNS = "http://www.w3.org/2000/svg";
  const gen = (name: string) => root.querySelector(`[data-gen="${name}"]`) as Element;
  // Bersihkan hasil generate sebelumnya (StrictMode / remount).
  root.querySelectorAll("[data-gen]").forEach((g) => { g.innerHTML = ""; });
  root.querySelectorAll("[data-side]").forEach((g) => { g.innerHTML = ""; g.removeAttribute("transform"); });
  const particles = root.querySelector('[data-sage="particles"]');
  if (particles) particles.innerHTML = "";
  let seed = 20270308;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const rr = (a: number, b: number) => a + rnd() * (b - a);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  function el(name: string, attrs: Record<string, string | number>, parent?: Element | null) {
    const n = document.createElementNS(SVGNS, name);
    for (const k in attrs) {
      let v = String(attrs[k]);
      if (k === "class") v = v.split(" ").map((c) => styles[c as keyof typeof styles] || c).join(" ");
      if (k === "href" && v.startsWith("#")) v = `#${uid}-${v.slice(1)}`;
      if (v.includes("url(#")) v = v.replace("url(#", `url(#${uid}-`);
      n.setAttribute(k, v);
    }
    if (parent) parent.appendChild(n);
    return n;
  }
  /* ---------- kanopi berlapis: bayangan dalam -> tengah -> rim cahaya kanan-atas ---------- */
  const leafDark  = ["#22392b","#2c4a36","#33523f"];
  const leafMid   = ["#46684f","#5c7f63","#688a6d"];
  const leafLight = ["#93b18a","#a9c2a2","#c2d4ae","#d9e2b8"];
  function leafCluster(parent: Element, cx: number, cy: number, rx: number, ry: number, n: number, sMin: number, sMax: number, cols: string[], op: number) {
    for (let i=0;i<n;i++){
      const a = rnd()*Math.PI*2, d = Math.sqrt(rnd());
      const x = cx + Math.cos(a)*rx*d, y = cy + Math.sin(a)*ry*d;
      const s = rr(sMin,sMax), rot = rr(-75,75);
      const g = el("g",{transform:`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot.toFixed(0)})`,opacity:(op*rr(.82,1)).toFixed(2)},parent);
      for (let k=-1;k<=1;k++){
        el("path",{d:`M0,0 Q${(s*.6).toFixed(1)},${(-s*.58).toFixed(1)} ${(s*1.75).toFixed(1)},${(-s*.16).toFixed(1)} Q${(s*.82).toFixed(1)},${(s*.44).toFixed(1)} 0,0Z`,
          fill:pick(cols),transform:`rotate(${k*36})`},g);
      }
      el("path",{d:`M2,-1 Q${(s*.85).toFixed(1)},${(-s*.24).toFixed(1)} ${(s*1.6).toFixed(1)},${(-s*.16).toFixed(1)}`,stroke:"#eef3da","stroke-width":1,fill:"none",opacity:.5},g);
    }
  }
  function canopy(parent: Element, cx: number, cy: number, rx: number, ry: number, n: number, sMin: number, sMax: number) {
    leafCluster(parent, cx-rx*.14, cy+ry*.2, rx, ry, Math.round(n*.5), sMin, sMax, leafDark, .96);
    leafCluster(parent, cx, cy, rx*.94, ry*.92, Math.round(n*.62), sMin, sMax, leafMid, .97);
    leafCluster(parent, cx+rx*.34, cy-ry*.42, rx*.62, ry*.58, Math.round(n*.42), sMin*.8, sMax*.85, leafLight, .95);
  }
  canopy(gen("canopyBack"), 4, 22, 112, 55, 135, 10, 22);
  canopy(gen("canopyBack"), 356, 22, 112, 55, 135, 10, 22);
  canopy(gen("canopyMid"), 84, 226, 122, 56, 190, 8, 19);
  canopy(gen("canopyMid"), 206, 210, 90, 42, 120, 7, 17);
  canopy(gen("canopyMid"), 16, 300, 54, 76, 92, 7, 17);
  canopy(gen("canopyMid"), 330, 262, 58, 46, 70, 7, 16);
  /* wisteria gantung dari kanopi */
  const wh = gen("wisteriaHang");
  [[58,268,.62],[118,248,.72],[176,238,.58],[232,240,.66],[292,252,.55],[24,330,.52],[322,300,.5],[86,256,.5],[206,234,.52],[262,246,.48]].forEach(([x,y,s])=>{
    const g = el("g",{class:"sway"+(rnd()>.5?" sway2":"")},wh);
    el("use",{href:"#wisteria",transform:`translate(${x},${y}) scale(${s})`},g);
  });
  /* pohon jauh + cemara */
  const far = gen("farTrees");
  for (let i=0;i<20;i++){
    const x = rr(-12,372), y = rr(372,438), s = rr(.6,1.3);
    el("path",{d:`M${x},${y} l${8*s},${-40*s} l${8*s},${40*s}Z`,fill:pick(["#5c7f63","#688a6d","#52755a"]),opacity:rr(.4,.72).toFixed(2)},far);
    el("path",{d:`M${x+2*s},${y-8*s} l${6*s},${-26*s} l${6*s},${26*s}Z`,fill:"#46684f",opacity:.5},far);
    el("rect",{x:x+6*s,y:y,width:4.4*s,height:15*s,fill:"#4a5c46",opacity:.6},far);
  }
  /* dinding batu teras */
  function stoneWall(parent: Element, x1: number, y1: number, x2: number, y2: number, rows: number) {
    for (let r=0;r<rows;r++){
      let x = x1 + (r%2)*11;
      while (x < x2-10){
        const w = rr(16,27), t=(x-x1)/(x2-x1), y = y1+(y2-y1)*t + r*12;
        el("rect",{x:x.toFixed(1),y:(y-5).toFixed(1),width:w.toFixed(1),height:rr(10,13).toFixed(1),rx:4.5,
          fill:pick(["#8b9a8c","#77887a","#9aa894","#687a6c","#93a48f"]),stroke:"#3d5042","stroke-width":.9},parent);
        el("rect",{x:(x+2).toFixed(1),y:(y-4).toFixed(1),width:(w-5).toFixed(1),height:3,rx:1.6,fill:"#c8d4bc",opacity:.65},parent);
        if (rnd()>.55) el("ellipse",{cx:(x+w*rr(.2,.8)).toFixed(1),cy:(y+rr(-2,5)).toFixed(1),rx:rr(3.5,7).toFixed(1),ry:rr(2,3.6).toFixed(1),fill:pick(["#5c7f63","#74936f"]),opacity:.9},parent);
        x += w + rr(1.5,4);
      }
    }
  }
  stoneWall(gen("farWalls"), 188,548,360,528, 2);
  stoneWall(gen("farWalls"), 206,630,360,610, 2);
  stoneWall(gen("bedWalls"), 0,664,156,648, 2);
  /* barisan lavender jauh + dekat */
  function lavRow(parent: Element, x0: number, y0: number, dx: number, dy: number, n: number, s0: number, s1: number) {
    for (let i=0;i<n;i++){
      el("use",{href:"#lavender",transform:`translate(${(x0+dx*i+rr(-3,3)).toFixed(1)},${(y0+dy*i+rr(-2,2)).toFixed(1)}) rotate(${rr(-8,8).toFixed(0)}) scale(${rr(s0,s1).toFixed(2)})`},parent);
    }
  }
  lavRow(gen("farLavRows"), 224,508, 16,-2.4, 8, .4,.54);
  lavRow(gen("farLavRows"), 238,544, 15,-2.2, 8, .44,.58);
  const lav = gen("lavRows");
  lavRow(lav, 226,584, 15.5,-2.2, 8, .5,.66);
  lavRow(lav, 240,620, 15,-2, 7, .54,.7);
  for (let i=0;i<7;i++){
    el("use",{href:"#sageSprig",transform:`translate(${(16+i*20+rr(-3,3)).toFixed(1)},${(616+rr(-4,4)).toFixed(1)}) rotate(${rr(-9,9).toFixed(0)}) scale(${rr(.54,.72).toFixed(2)})`},lav);
  }
  /* gundukan herba */
  const hm = gen("herbMounds");
  [[66,614,78,27],[152,650,70,25],[256,626,76,26],[100,694,90,29],[316,640,56,22]].forEach(([cx,cy,rx,ry])=>{
    leafCluster(hm,cx,cy+4,rx,ry,30,6,13,leafDark,.95);
    leafCluster(hm,cx+rx*.18,cy-ry*.3,rx*.8,ry*.8,34,6,14,leafMid,.97);
    leafCluster(hm,cx+rx*.36,cy-ry*.55,rx*.5,ry*.55,18,5,11,leafLight,.95);
  });
  /* rumput */
  function grass(parent: Element, n: number, x0: number, x1: number, y0: number, y1: number, cols: string[], hMin: number, hMax: number) {
    for (let i=0;i<n;i++){
      const x=rr(x0,x1), y=rr(y0,y1), h=rr(hMin,hMax), bend=rr(-9,9);
      el("path",{d:`M${x.toFixed(1)},${y.toFixed(1)} Q${(x+bend*.4).toFixed(1)},${(y-h*.6).toFixed(1)} ${(x+bend).toFixed(1)},${(y-h).toFixed(1)}`,
        stroke:pick(cols),"stroke-width":rr(1.8,3).toFixed(1),fill:"none","stroke-linecap":"round",opacity:rr(.7,1).toFixed(2)},parent);
    }
  }
  const dap = gen("dapple");
  for (let i=0;i<26;i++){
    el("ellipse",{cx:rr(20,350).toFixed(1),cy:rr(470,720).toFixed(1),rx:rr(16,44).toFixed(1),ry:rr(5,11).toFixed(1),
      fill:"#ffe9b0",opacity:rr(.05,.13).toFixed(2),transform:`rotate(${rr(-14,2).toFixed(0)} 180 600)`},dap);
  }
  for (let i=0;i<18;i++){
    el("ellipse",{cx:rr(10,355).toFixed(1),cy:rr(480,730).toFixed(1),rx:rr(20,52).toFixed(1),ry:rr(6,13).toFixed(1),
      fill:"#14291c",opacity:rr(.06,.15).toFixed(2)},dap);
  }
  grass(gen("grassTufts"), 190, 0,360, 560,740, ["#46684f","#5c7f63","#74936f","#93b18a"], 14, 34);
  grass(gen("foreGrass"), 70, 0,360, 726,772, ["#2c4a36","#3d5c46","#52755a"], 26, 58);
  /* bunga tanah + foreground */
  function flowerField(parent: Element, n: number, x0: number, x1: number, y0: number, y1: number, sMin: number, sMax: number) {
    for (let i=0;i<n;i++){
      const x=rr(x0,x1), y=rr(y0,y1);
      el("use",{href:"#tinyFlower",transform:`translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${rr(sMin,sMax).toFixed(2)})`,opacity:rr(.8,1).toFixed(2)},parent);
    }
  }
  flowerField(gen("groundFlowers"), 34, 4,356, 700,762, .55,1);
  flowerField(gen("foreFlowers"), 13, 2,96, 716,766, .6,1);
  flowerField(gen("foreFlowers"), 13, 264,358, 716,766, .6,1);
  /* lengkung herba */
  const af = gen("archFlora");
  for (let i=0;i<44;i++){
    const a = Math.PI*(0.04+0.92*(i/43)), x = 180+Math.cos(a)*98, y = 470-Math.sin(a)*190;
    el("use",{href:i%3?"#sageSprig":"#lavender",transform:`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rr(-55,55).toFixed(0)}) scale(${rr(.27,.4).toFixed(2)})`},af);
  }
  /* untaian lampu catenary */
  const sl = gen("stringLights");
  function stringLight(x1: number, y1: number, x2: number, y2: number, sag: number, n: number) {
    const mx=(x1+x2)/2, my=Math.max(y1,y2)+sag;
    el("path",{d:`M${x1},${y1} Q${mx},${my} ${x2},${y2}`,stroke:"#3c2c1e","stroke-width":2.2,fill:"none"},sl);
    for (let i=1;i<n;i++){
      const t=i/n, x=(1-t)*(1-t)*x1+2*(1-t)*t*mx+t*t*x2, y=(1-t)*(1-t)*y1+2*(1-t)*t*my+t*t*y2;
      el("path",{d:`M${x.toFixed(1)},${y.toFixed(1)} l0,7`,stroke:"#3c2c1e","stroke-width":1.8},sl);
      const c=el("circle",{cx:x.toFixed(1),cy:(y+13).toFixed(1),r:13,fill:"url(#bulbGlow)",class:"twinkle"},sl);
      (c as SVGElement).style.animationDelay = (-rnd()*2.2).toFixed(2)+"s";
      el("circle",{cx:x.toFixed(1),cy:(y+13).toFixed(1),r:3.6,fill:"#ffedb8",stroke:"#d8a458","stroke-width":1},sl);
    }
  }
  stringLight(68,318, 292,292, 44, 9);
  stringLight(82,392, 278,378, 34, 8);
  /* alang-alang kolam + batu tepi */
  const reeds = gen("reeds");
  for (let i=0;i<16;i++){
    const x = rr(196,232), h = rr(38,66);
    el("path",{d:`M${x.toFixed(1)},700 Q${(x+rr(-8,8)).toFixed(1)},${(700-h*.6).toFixed(1)} ${(x+rr(-13,13)).toFixed(1)},${(700-h).toFixed(1)}`,
      stroke:pick(["#46684f","#5c7f63","#74936f"]),"stroke-width":2.6,fill:"none","stroke-linecap":"round"},reeds);
    if (rnd()>.5) el("ellipse",{cx:x.toFixed(1),cy:(700-h).toFixed(1),rx:3,ry:8,fill:"#7a5638"},reeds);
  }
  const ps = gen("pondStones");
  for (let i=0;i<12;i++){
    const a = Math.PI*rr(.95,1.95), x=286+Math.cos(a)*96, y=684+Math.sin(a)*42;
    el("ellipse",{cx:x.toFixed(1),cy:y.toFixed(1),rx:rr(9,16).toFixed(1),ry:rr(5,8).toFixed(1),
      fill:pick(["#8b9a8c","#77887a","#9aa894"]),stroke:"#3d5042","stroke-width":1.2},ps);
  }
  /* batu pijakan ber bayangan */
  const ss = gen("stepStones");
  [[166,606,36],[192,634,42],[224,660,48],[148,668,44],[176,702,54],[128,724,48]].forEach(([x,y,w])=>{
    el("ellipse",{cx:x+3,cy:y+w/4.4,rx:w/2,ry:w/6.4,fill:"rgba(14,28,17,.4)"},ss);
    el("path",{d:`M${x-w/2},${y} L${x-w/3},${y-w/5} L${x+w/4},${y-w/4.4} L${x+w/2},${y-w/12} L${x+w/3},${y+w/5} L${x-w/4},${y+w/4.6}Z`,
      fill:pick(["#93a48f","#82937f","#a3b29a"]),stroke:"#3d5042","stroke-width":1.7},ss);
    el("path",{d:`M${x-w/3},${y-w/5} L${x+w/4},${y-w/4.4} L${x+w/3},${y-w/14} L${x-w/5},${y-w/12}Z`,fill:"#c8d4bc",opacity:.7},ss);
    el("ellipse",{cx:x-w/6,cy:y-2,rx:w/6,ry:w/14,fill:"#5c7f63",opacity:.85},ss);
  });
  /* ---------- cincin gerbang: batu berbevel + lumut + sulur ----------
     Audit center: separuh kanan cincin digambar sekali lalu dicerminkan
     persis ke kiri (translate(360,0) scale(-1,1)), jadi batu, lumut, sulur,
     dan flora kiri-kanan berbobot sama dan lingkaran terbaca segaris sumbu
     tengah (x=180). Sebelumnya semua acak mengelilingi cincin sehingga
     satu sisi terasa lebih berat dan gerbang terbaca bergeser. */
  const mirrorHalf = (parent: Element, half: Element) => {
    const mir = half.cloneNode(true) as Element;
    mir.setAttribute("transform","translate(360,0) scale(-1,1)");
    parent.appendChild(mir);
  };
  const ring = gen("ringStones");
  const ringHalf = el("g",{},ring);
  const stoneCols = ["#7d8f80","#687a6c","#8b9a8c","#5c6f60","#93a48f","#74866f"];
  const STONES = 28, stoneStep = Math.PI*2/STONES;
  for (let i=0;i<STONES/2;i++){
    const a = -Math.PI/2 + (i+.5)*stoneStep;
    const rad = 160 + rr(-3,3), x = 180+Math.cos(a)*rad, y = 180+Math.sin(a)*rad;
    const w = stoneStep*rad*rr(.94,1.0), h = rr(33,42);
    const g = el("g",{transform:`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(a*180/Math.PI+90+rr(-2,2)).toFixed(1)})`},ringHalf);
    el("rect",{x:(-w/2).toFixed(1),y:(-h/2).toFixed(1),width:w.toFixed(1),height:h.toFixed(1),rx:rr(7,12).toFixed(1),
      fill:pick(stoneCols),stroke:"#33473a","stroke-width":2},g);
    el("rect",{x:(-w/2+3).toFixed(1),y:(-h/2+2.6).toFixed(1),width:(w-6).toFixed(1),height:5.4,rx:2.7,fill:"#d3dec2",opacity:.62},g);
    el("rect",{x:(-w/2+3).toFixed(1),y:(h/2-7.4).toFixed(1),width:(w-6).toFixed(1),height:4.6,rx:2.3,fill:"#2c4232",opacity:.5},g);
    if (rnd()>.34) el("ellipse",{cx:rr(-w/3,w/3).toFixed(1),cy:rr(-h/3,h/3).toFixed(1),rx:rr(5,12).toFixed(1),ry:rr(3,6.4).toFixed(1),
      fill:pick(["#5c7f63","#74936f","#46684f","#93b18a"]),opacity:.92},g);
    if (rnd()>.62) el("path",{d:`M${rr(-w/3,0).toFixed(1)},${(-h/2+4).toFixed(1)} q${rr(2,7).toFixed(1)},${(h/2).toFixed(1)} ${rr(-4,4).toFixed(1)},${(h-8).toFixed(1)}`,
      stroke:"#3d5042","stroke-width":1.3,fill:"none",opacity:.65},g);
    if (rnd()>.7) el("circle",{cx:rr(-w/3,w/3).toFixed(1),cy:rr(-h/3,h/3).toFixed(1),r:rr(1.6,2.8).toFixed(1),fill:"#e8dfc4",opacity:.8},g);
  }
  mirrorHalf(ring, ringHalf);
  /* sulur melilit cincin: busur separuh kanan, ujung bertemu di sumbu
     atas/bawah, lalu dicerminkan ke kiri */
  const rv = gen("ringVines");
  const vineHalf = el("g",{},rv);
  for (let i=0;i<3;i++){
    const r0 = 176 - i*7, phase = i*1.7;
    let d = "";
    for (let s=0;s<=40;s++){
      const a = -Math.PI/2 + (s/40)*Math.PI, rad = r0 + Math.sin(2*a+phase)*4.2;
      d += (s? " L":"M") + (180+Math.cos(a)*rad).toFixed(1) + "," + (180+Math.sin(a)*rad).toFixed(1);
    }
    el("path",{d,stroke:pick(["#425f47","#52755a","#688a6d"]),"stroke-width":rr(2.6,3.8).toFixed(1),fill:"none","stroke-linecap":"round",opacity:.92},vineHalf);
  }
  mirrorHalf(rv, vineHalf);
  /* flora cincin: 13 tangkai separuh kanan + aksen sudut, dicerminkan */
  const rf = gen("ringFlora");
  const floraHalf = el("g",{},rf);
  for (let i=0;i<13;i++){
    const a = -Math.PI/2 + rnd()*Math.PI, rad = rr(168,184);
    const x = 180+Math.cos(a)*rad, y = 180+Math.sin(a)*rad;
    el("use",{href:i%3?"#sageSprig":"#lavender",
      transform:`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(a*180/Math.PI+90+rr(-42,42)).toFixed(0)}) scale(${rr(.4,.62).toFixed(2)})`},floraHalf);
  }
  [[314,74,38,"#sageSprig",.9],[264,26,18,"#lavender",.78]].forEach(([x,y,rot,href,s])=>{
    el("use",{href,transform:`translate(${x},${y}) rotate(${rot}) scale(${s})`},floraHalf);
  });
  mirrorHalf(rf, floraHalf);
  /* ---------- pintu kayu: papan + serat + besi + karangan ----------
     Audit center: kedua daun digambar dari seed acak yang sama persis,
     lalu daun kanan dicerminkan (translate(150,0) scale(-1,1)). Serat,
     mata kayu, palang, engsel, gagang cincin, separuh karangan bunga,
     dan pita jadi cermin persis terhadap celah tengah pintu — sebelumnya
     acak sendiri-sendiri sehingga karangan/gagang terbaca tidak segaris. */
  root.querySelectorAll("[data-side]").forEach(g=>{
    seed = 777001;
    const left = true;
    if ((g as HTMLElement).dataset.side === "r") g.setAttribute("transform","translate(150,0) scale(-1,1)");
    el("rect",{x:0,y:0,width:150,height:300,fill:"url(#woodGrad)"},g);
    for (let i=0;i<5;i++){
      const x = i*30;
      el("rect",{x:x,y:0,width:30,height:300,fill:pick(["rgba(255,226,190,.10)","rgba(20,12,6,.12)","rgba(255,226,190,.04)","rgba(20,12,6,.05)"])},g);
      el("path",{d:`M${x+1},0 L${x+1},300`,stroke:"rgba(24,14,7,.75)","stroke-width":2.6},g);
      el("path",{d:`M${x+3.4},0 L${x+3.4},300`,stroke:"rgba(255,232,196,.28)","stroke-width":1.4},g);
      for (let k=0;k<4;k++){
        const gx = x + rr(6,25);
        el("path",{d:`M${gx.toFixed(1)},${rr(-10,40).toFixed(1)} C${(gx+rr(-4,4)).toFixed(1)},${rr(80,120).toFixed(1)} ${(gx+rr(-4,4)).toFixed(1)},${rr(180,220).toFixed(1)} ${(gx+rr(-3,3)).toFixed(1)},${rr(270,312).toFixed(1)}`,
          stroke:pick(["rgba(46,29,16,.5)","rgba(214,178,130,.42)","rgba(46,29,16,.34)"]),"stroke-width":rr(1.3,2.4).toFixed(1),fill:"none"},g);
      }
      if (rnd()>.4){
        const kx=x+rr(9,22), ky=rr(50,250);
        el("ellipse",{cx:kx.toFixed(1),cy:ky.toFixed(1),rx:4.6,ry:6.4,fill:"none",stroke:"rgba(46,29,16,.6)","stroke-width":2},g);
        el("ellipse",{cx:kx.toFixed(1),cy:ky.toFixed(1),rx:2,ry:3,fill:"rgba(46,29,16,.65)"},g);
      }
    }
    /* palang + diagonal */
    const brace = (d: string, w: number, c: string) =>el("path",{d,stroke:c,"stroke-width":w,"stroke-linecap":"round"},g);
    brace("M-4,42 L154,42",17,"#54391f"); brace("M-4,258 L154,258",17,"#54391f");
    brace(left?"M6,52 L144,120":"M144,52 L6,120",13,"#54391f");
    brace(left?"M6,248 L144,180":"M144,248 L6,180",13,"#54391f");
    brace("M-4,38 L154,38",4,"#a97c50"); brace("M-4,254 L154,254",4,"#a97c50");
    brace(left?"M6,48 L144,116":"M144,48 L6,116",3.6,"#a97c50");
    brace(left?"M6,244 L144,176":"M144,244 L6,176",3.6,"#a97c50");
    /* engsel besi + paku: warna hangat menyatu kayu dan paku lebih
       kecil/redup, agar engsel kiri tidak menonjol sendirian dan
       terbaca geser (daun kanan cermin persis, jadi tetap simetris) */
    const hx = left? 0 : 124;
    [58,142,226].forEach(y=>{
      el("rect",{x:hx,y:y,width:26,height:14,rx:4.2,fill:"#4d4436",opacity:.92},g);
      el("rect",{x:hx,y:y,width:26,height:4.2,rx:2.1,fill:"#77694f",opacity:.8},g);
      [7,19].forEach(dx=>{ el("circle",{cx:hx+dx,cy:y+7,r:2.6,fill:"#c9a86a"},g); el("circle",{cx:hx+dx-.8,cy:y+6.1,r:.9,fill:"#fff3cf",opacity:.7},g); });
    });
    for (let i=0;i<14;i++){
      const x=rr(8,142), y=pick([42,258])+rr(-4,4);
      el("circle",{cx:x.toFixed(1),cy:y.toFixed(1),r:2.7,fill:"#2e3831"},g);
      el("circle",{cx:(x-1).toFixed(1),cy:(y-1).toFixed(1),r:1,fill:"#c9d4bc"},g);
    }
    /* gagang cincin */
    const rx = left? 130 : 20;
    el("circle",{cx:rx,cy:128,r:8,fill:"#c06b4a",stroke:"#8f4630","stroke-width":2.4},g);
    el("circle",{cx:rx,cy:152,r:16,fill:"none",stroke:"#2e3831","stroke-width":6.4},g);
    el("path",{d:`M${rx-11},141 A16,16 0 0,1 ${rx+9},139`,stroke:"#7d8f80","stroke-width":2.6,fill:"none","stroke-linecap":"round"},g);
    /* separuh karangan bunga di sisi tengah */
    const wx = left? 146 : 4, dir = left? -1 : 1;
    for (let i=0;i<13;i++){
      const a = (i/12-.5)*Math.PI*1.02, x = wx + dir*Math.cos(a)*34, y = 106 + Math.sin(a)*58;
      el("use",{href:i%3?"#sageSprig":"#lavender",
        transform:`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(dir*52+rr(-18,18)).toFixed(0)}) scale(${rr(.34,.46).toFixed(2)})`},g);
    }
    el("use",{href:"#tinyFlower",transform:`translate(${wx-dir*16},86) scale(1.25)`},g);
    el("use",{href:"#tinyFlower",transform:`translate(${wx-dir*20},132) scale(1.05)`},g);
    /* pita */
    el("path",{d:`M${wx},160 q${dir*16},12 ${dir*12},34 l${dir*-9},-6 l${dir*-3},12 q${dir*-8},-22 ${dir*0},-40Z`,fill:"#6f5aa8",opacity:.92},g);
  });
  /* ---------- anyaman tikar: radial + cincin konsentris putus-putus ---------- */
  const rug = gen("rugWeave");
  for (let i=0;i<44;i++){
    const a = (i/44)*Math.PI*2;
    el("path",{d:`M180,458 L${(180+Math.cos(a)*92).toFixed(1)},${(458+Math.sin(a)*19).toFixed(1)}`,
      stroke:i%2?"#a87f45":"#e0c084","stroke-width":2,opacity:.42},rug);
  }
  [[76,15.2,"#8f6a38"],[62,12.2,"#a85a3c"],[47,9.2,"#8f6a38"],[32,6.2,"#6f5aa8"],[17,3.4,"#a85a3c"]].forEach(([rx,ry,c],i)=>{
    el("ellipse",{cx:180,cy:458,rx,ry,fill:"none",stroke:c,"stroke-width":2,
      "stroke-dasharray":i%2?"6 4.4":"4.4 5.2",opacity:.62},rug);
  });
  el("ellipse",{cx:180,cy:458,rx:7.5,ry:2.2,fill:"#7e5a33"},rug);
  /* ---------- partikel: kelopak + debu cahaya ---------- */
  const pc = particles as Element;
  const petalCols = ["linear-gradient(135deg,#e3d8f5,#a98fd0)","linear-gradient(135deg,#f3dbe6,#d9a7c7)","linear-gradient(135deg,#fdf3d8,#e8cfa0)"];
  for (let i=0;i<18;i++){
    const p = document.createElement("i");
    p.className = styles.petal;
    const s = rr(7,15);
    p.style.cssText = `left:${rr(2,96)}%;width:${s}px;height:${s*1.35}px;background:${pick(petalCols)};animation-duration:${rr(7,13)}s;animation-delay:${-rr(0,12)}s;opacity:${rr(.4,.85)}`;
    pc.appendChild(p);
  }
  for (let i=0;i<22;i++){
    const m = document.createElement("i");
    m.className = styles.mote;
    const s = rr(5,13);
    m.style.cssText = `left:${rr(4,94)}%;top:${rr(16,86)}%;width:${s}px;height:${s}px;opacity:${rr(.3,.8)};animation-duration:${rr(3.4,7)}s;animation-delay:${-rr(0,6)}s`;
    pc.appendChild(m);
  }
  /* ---------- kanopi puncak gerbang: digambar paling akhir agar
     urutan acak elemen lain tidak berubah. Pita daun gelap berpusat
     di sumbu x=180 memeluk lengkung atas cincin (puncak cincin
     y≈253, bahu cincin turun ke y≈306 di x=60/300), jadi siluet
     gelap terlihat di atas bahu gerbang melawan langit pucat,
     tanpa naik menimpa tanggal cover (y≈211). Rim cahaya kecil
     kanan-atas mengikuti arah matahari fajar. ---------- */
  const peak = gen("peakCanopy");
  leafCluster(peak, 180, 278, 160, 34, 120, 9, 17, leafDark, .96);
  leafCluster(peak, 180, 268, 142, 30, 84, 8, 15, leafMid, .96);
  leafCluster(peak, 242, 248, 78, 20, 34, 7, 12, leafLight, .9);
  leafCluster(peak, 118, 250, 64, 18, 24, 7, 11, leafLight, .82);
}

/** Timeline animasi prototipe apa adanya (apply(t), DUR 6,4 detik). */
function applySage(root: HTMLElement, t: number, playing: boolean) {
  const $ = (name: string) => root.querySelector(`[data-sage="${name}"]`) as HTMLElement;
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
  const easeIO = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const easeO = (x: number) => 1 - Math.pow(1 - x, 3);
  const easeBack = (x: number) => { const c = 1.25; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const current = Math.min(DUR, Math.max(0, t));
  const skyL = $("sky"), farL = $("far"), midL = $("mid"), gate = $("gateLayer"),
    doorL = $("doorL"), doorR = $("doorR"), crack = $("crack"),
    cover = $("coverUI"), panel = $("panel"), fore = $("fore"), foreNear = $("foreNear"),
    fog = $("fog"), rays = $("rays"), hint = $("scrollHint"), skip = $("skip"),
    dragon = $("dragonfly");
  const coverOut = easeIO(seg(current, 0.3, 1.15));
  cover.style.opacity = String(1 - coverOut);
  cover.style.transform = `translateY(${(-52 * coverOut).toFixed(1)}px) scale(${(1 - 0.04 * coverOut).toFixed(3)})`;
  cover.style.pointerEvents = current < 0.35 ? "auto" : "none";
  const antic = seg(current, 0.35, 0.85) * (1 - seg(current, 0.85, 1.5));
  const tremble = Math.sin(current * 46) * 1.1 * antic;
  crack.style.opacity = String(0.95 * seg(current, 0.4, 1.0) * (1 - seg(current, 1.15, 1.9)));
  crack.style.width = (3 + 9 * seg(current, 0.4, 1.15)).toFixed(1) + "px";
  const doorRaw = seg(current, 0.85, 2.55);
  const door = easeIO(doorRaw);
  const doorDeg = 112 * door + tremble + (doorRaw > 0 && doorRaw < 1 ? Math.sin(doorRaw * Math.PI * 2) * 1.4 * (1 - doorRaw) : 0);
  doorL.style.transform = `rotateY(${(-doorDeg).toFixed(1)}deg)`;
  doorR.style.transform = `rotateY(${(doorDeg).toFixed(1)}deg)`;
  const cam = easeIO(seg(current, 2.45, 4.75));
  gate.style.transform = `scale(${(1 + 2.35 * cam).toFixed(3)})`;
  gate.style.transformOrigin = "50% 54%";
  gate.style.opacity = String(1 - seg(current, 3.9, 4.65));
  skyL.style.transform = `scale(${(1 + 0.13 * cam).toFixed(3)}) translateY(${(-8 * cam).toFixed(1)}px)`;
  skyL.style.transformOrigin = "50% 44%";
  farL.style.transform = `scale(${(1 + 0.3 * cam).toFixed(3)}) translateY(${(10 * cam).toFixed(1)}px)`;
  farL.style.transformOrigin = "50% 56%";
  midL.style.transform = `scale(${(1 + 0.52 * cam).toFixed(3)}) translateY(${(30 * cam).toFixed(1)}px)`;
  midL.style.transformOrigin = "50% 55%";
  fog.style.opacity = String(0.92 - 0.8 * cam);
  fog.style.transform = `scaleX(${(1 + 0.55 * cam).toFixed(3)})`;
  rays.style.opacity = String(0.5 + 0.5 * cam);
  const foreOut = easeIO(seg(current, 2.45, 3.95)), foreBack = easeIO(seg(current, 4.8, 5.9));
  foreNear.style.transform = `scale(${(1 + 0.95 * foreOut - 0.62 * foreBack).toFixed(3)})`;
  foreNear.style.opacity = String(1 - 0.96 * foreOut + 0.72 * foreBack);
  foreNear.style.filter = `blur(${(4.5 + 5 * foreOut - 4 * foreBack).toFixed(1)}px) saturate(.92)`;
  fore.style.transform = `scale(${(1 + 0.3 * foreOut - 0.16 * foreBack).toFixed(3)}) translateY(${(16 * foreBack).toFixed(1)}px)`;
  fore.style.opacity = String(1 - 0.5 * foreOut + 0.5 * foreBack);
  const panIn = seg(current, 4.15, 5.35);
  const pan = easeBack(panIn);
  const pendulum = Math.sin(panIn * Math.PI * 3.1) * 4.6 * (1 - panIn) * seg(current, 4.15, 4.5);
  panel.style.opacity = String(clamp01(seg(current, 4.15, 4.7)));
  panel.style.transform = `translateY(${((1 - pan) * 88).toFixed(1)}px) rotate(${pendulum.toFixed(2)}deg) scale(${(0.86 + 0.14 * pan).toFixed(3)})`;
  root.querySelectorAll<HTMLElement>("[data-letter]").forEach((n, i) => {
    const k = easeO(seg(current, 4.55 + i * 0.085, 5.2 + i * 0.085));
    n.style.opacity = String(k);
    n.style.transform = `translateY(${((1 - k) * 26).toFixed(1)}px) rotate(${((1 - k) * -5).toFixed(1)}deg)`;
  });
  root.querySelectorAll<HTMLElement>("[data-kinetic]").forEach((n, i) => {
    const k = easeO(seg(current, 4.7 + i * 0.17, 5.35 + i * 0.17));
    n.style.opacity = String(k);
    n.style.transform = `translateY(${((1 - k) * 18).toFixed(1)}px)`;
  });
  const dr = easeIO(seg(current, 4.7, 6.0));
  dragon.style.opacity = String(seg(current, 4.7, 5.0));
  const dx = 90 - 19.5 * dr, dy = 33 - 20.6 * dr - Math.sin(dr * Math.PI) * 7 + Math.sin(dr * Math.PI * 4) * 0.9 * (1 - dr);
  dragon.style.left = dx.toFixed(1) + "%";
  dragon.style.top = dy.toFixed(1) + "%";
  dragon.style.transform = `rotate(${(-26 + 10 * dr).toFixed(1)}deg) scale(${(0.78 + 0.2 * dr).toFixed(2)})`;
  dragon.classList.toggle(styles.perched, dr > 0.985);
  hint.style.opacity = String(seg(current, 5.85, 6.4));
  const showSkip = playing && current > 0.2 && current < 5.85;
  skip.style.opacity = showSkip ? "1" : "0";
  skip.style.visibility = showSkip ? "visible" : "hidden";
  skip.style.display = showSkip ? "block" : "none";
  skip.style.pointerEvents = showSkip ? "auto" : "none";
  skip.tabIndex = showSkip ? 0 : -1;
}

export function SageStage(props: SageStageProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rootRef = useRef<HTMLElement>(null);
  const { phase, headingRef } = props;
  const mono = props.monogram.replace(/\s*&\s*/, "·");
  const letters = (name: string) =>
    Array.from(name.trim()).map((ch, i) => (
      <span key={i} data-letter="true">{ch === " " ? "\u00a0" : ch}</span>
    ));

  useEffect(() => {
    if (rootRef.current) buildSageScene(rootRef.current, uid);
  }, [uid]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (phase === "cover") { applySage(root, 0, false); return; }
    if (phase === "settled") { applySage(root, DUR, false); return; }
    let raf = 0;
    const startAt = performance.now();
    const tick = (now: number) => {
      const t = (now - startAt) / 1000;
      applySage(root, t, true);
      if (t < DUR) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  return (
    <section
      ref={rootRef}
      className={styles.stage}
      aria-label={phase === "cover" ? "Sampul undangan" : "Pembuka undangan"}
      onClick={phase === "playing" ? props.onSkip : undefined}
      onWheel={phase === "playing" ? props.onSkip : undefined}
      onTouchMove={phase === "playing" ? props.onSkip : undefined}
    >
<svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs>
        <linearGradient id={`${uid}-sageLeaf`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d3e2c6"/><stop offset=".45" stopColor="#9dbb9c"/><stop offset="1" stopColor="#5c7f63"/>
        </linearGradient>
        <linearGradient id={`${uid}-sageLeafD`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7d9c82"/><stop offset="1" stopColor="#2c4a36"/>
        </linearGradient>
        <linearGradient id={`${uid}-leafLit`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef0cd"/><stop offset=".5" stopColor="#b3c99b"/><stop offset="1" stopColor="#74936f"/>
        </linearGradient>
        <linearGradient id={`${uid}-terraGrad`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#da8a63"/><stop offset=".55" stopColor="#c06b4a"/><stop offset="1" stopColor="#8f4630"/>
        </linearGradient>
        <linearGradient id={`${uid}-woodGrad`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6e4e32"/><stop offset=".35" stopColor="#966f47"/><stop offset=".7" stopColor="#7a5638"/><stop offset="1" stopColor="#5d4128"/>
        </linearGradient>
        <radialGradient id={`${uid}-lampGlow`} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#ffeec0" stopOpacity=".98"/><stop offset=".42" stopColor="#f7c873" stopOpacity=".5"/><stop offset="1" stopColor="#f7c873" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id={`${uid}-bulbGlow`} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fff3cf"/><stop offset=".4" stopColor="#ffd98f" stopOpacity=".75"/><stop offset="1" stopColor="#ffd98f" stopOpacity="0"/>
        </radialGradient>
        
        <g id={`${uid}-sageSprig`}>
          <path d="M0,0 C2,-28 -2,-58 0,-90" fill="none" stroke="#425f47" strokeWidth="3.2" strokeLinecap="round"/>
          <g stroke="#425f47" strokeWidth="1.1">
            <path d="M0,-14 C-22,-20 -33,-36 -34,-55 C-17,-53 -4,-40 0,-22Z" fill={`url(#${uid}-sageLeaf)`}/>
            <path d="M1,-16 C22,-23 32,-39 32,-58 C16,-55 4,-42 1,-24Z" fill={`url(#${uid}-leafLit)`}/>
            <path d="M0,-38 C-18,-44 -27,-58 -27,-74 C-13,-72 -3,-61 0,-48Z" fill={`url(#${uid}-sageLeaf)`}/>
            <path d="M1,-40 C18,-46 26,-60 25,-76 C12,-73 3,-62 1,-50Z" fill={`url(#${uid}-leafLit)`}/>
            <path d="M0,-60 C-11,-66 -17,-78 -16,-90 C-7,-87 -1,-77 0,-68Z" fill={`url(#${uid}-sageLeaf)`}/>
            <path d="M1,-61 C11,-67 16,-79 15,-91 C7,-88 2,-78 1,-69Z" fill={`url(#${uid}-leafLit)`}/>
          </g>
          <g stroke="#f2f6e2" strokeWidth="1" opacity=".8" fill="none">
            <path d="M-2,-18 C-13,-29 -22,-41 -30,-52"/><path d="M3,-20 C13,-31 22,-43 29,-55"/>
            <path d="M-1,-42 C-10,-51 -18,-61 -24,-71"/><path d="M3,-44 C11,-53 18,-63 23,-73"/>
            <path d="M-1,-64 C-7,-71 -12,-79 -14,-87"/><path d="M3,-65 C8,-72 12,-80 14,-88"/>
          </g>
          <g fill="#a98fd0"><circle cx="0" cy="-94" r="4.4"/><circle cx="-6" cy="-87" r="3.2"/><circle cx="6" cy="-87" r="3.2"/></g>
          <circle cx="-1.4" cy="-95.6" r="1.5" fill="#e3d8f5"/>
        </g>
        
        <g id={`${uid}-lavender`}>
          <path d="M0,0 C-2,-32 2,-66 0,-96" fill="none" stroke="#52684c" strokeWidth="2.7" strokeLinecap="round"/>
          <path d="M0,-8 C-13,-14 -20,-26 -21,-39 C-10,-36 -2,-26 0,-15Z" fill={`url(#${uid}-sageLeaf)`}/>
          <path d="M1,-13 C13,-19 19,-30 19,-42 C9,-39 2,-29 1,-19Z" fill={`url(#${uid}-leafLit)`}/>
          <g fill="#6f5aa8">
            <ellipse cx="0" cy="-102" rx="5.4" ry="10"/><ellipse cx="-6.5" cy="-91" rx="5.4" ry="8.6" transform="rotate(-24 -6.5 -91)"/>
            <ellipse cx="6.5" cy="-90" rx="5.4" ry="8.6" transform="rotate(24 6.5 -90)"/><ellipse cx="-6.5" cy="-79" rx="5" ry="8" transform="rotate(-28 -6.5 -79)"/>
            <ellipse cx="6.5" cy="-78" rx="5" ry="8" transform="rotate(28 6.5 -78)"/><ellipse cx="0" cy="-70" rx="4.8" ry="7.6"/>
            <ellipse cx="-5" cy="-63" rx="4.2" ry="6.6" transform="rotate(-26 -5 -63)"/><ellipse cx="5" cy="-62" rx="4.2" ry="6.6" transform="rotate(26 5 -62)"/>
          </g>
          <g fill="#c3b2e6"><circle cx="-2" cy="-105" r="2.4"/><circle cx="-8.5" cy="-93" r="2.1"/><circle cx="4.5" cy="-93" r="2.1"/><circle cx="-3" cy="-81" r="2"/><circle cx="5.5" cy="-80" r="2"/><circle cx="-1" cy="-72" r="1.9"/></g>
        </g>
        
        <g id={`${uid}-broadLeafS`}>
          <path d="M0,0 C-38,-8 -58,-42 -54,-86 C-27,-77 -7,-49 0,-15 C7,-49 27,-77 54,-86 C58,-42 38,-8 0,0Z" fill={`url(#${uid}-sageLeafD)`}/>
          <path d="M0,-4 C0,-34 0,-60 0,-82" stroke="#d8e8cc" strokeWidth="2.2" fill="none" opacity=".75"/>
          <g stroke="#d8e8cc" strokeWidth="1.3" opacity=".55" fill="none">
            <path d="M0,-22 C-16,-33 -31,-48 -44,-70"/><path d="M0,-22 C16,-33 31,-48 44,-70"/>
            <path d="M0,-42 C-11,-51 -22,-62 -31,-75"/><path d="M0,-42 C11,-51 22,-62 31,-75"/>
            <path d="M0,-60 C-7,-67 -14,-74 -19,-80"/><path d="M0,-60 C7,-67 14,-74 19,-80"/>
          </g>
        </g>
        
        <g id={`${uid}-wisteria`}>
          <path d="M0,0 C1,16 -1,34 0,54" stroke="#52684c" strokeWidth="2" fill="none"/>
          <g fill="#9783c4">
            <ellipse cx="0" cy="14" rx="8" ry="11"/><ellipse cx="-7" cy="24" rx="6.6" ry="9.4"/><ellipse cx="7" cy="24" rx="6.6" ry="9.4"/>
            <ellipse cx="0" cy="34" rx="6" ry="9"/><ellipse cx="-5" cy="44" rx="4.8" ry="7.6"/><ellipse cx="5" cy="44" rx="4.8" ry="7.6"/>
            <ellipse cx="0" cy="54" rx="3.8" ry="6.4"/>
          </g>
          <g fill="#cdbcf0"><circle cx="-3" cy="10" r="2.6"/><circle cx="4" cy="20" r="2.3"/><circle cx="-2" cy="30" r="2.1"/><circle cx="2" cy="42" r="1.9"/></g>
        </g>
        
        <g id={`${uid}-terraPot`}>
          <use href={`#${uid}-sageSprig`} transform="translate(-14,-36) rotate(-16) scale(.78)"/>
          <use href={`#${uid}-lavender`} transform="translate(14,-36) rotate(11) scale(.72)"/>
          <use href={`#${uid}-sageSprig`} transform="translate(1,-38) scale(.88)"/>
          <ellipse cx="0" cy="12" rx="30" ry="6" fill="rgba(16,31,21,.35)"/>
          <path d="M-31,-38 L31,-38 L23,10 L-23,10Z" fill={`url(#${uid}-terraGrad)`}/>
          <path d="M-31,-38 L-8,-38 L-12,10 L-23,10Z" fill="rgba(255,226,190,.28)"/>
          <rect x="-35" y="-47" width="70" height="12" rx="4.5" fill="#a85a3c"/>
          <rect x="-35" y="-47" width="70" height="4.5" rx="2" fill="#cf8660"/>
          <path d="M-26,-24 L26,-24 M-24,-10 L24,-10" stroke="#7e3f27" strokeWidth="2.2" opacity=".55"/>
          <g fill="none" stroke="#f0d9b8" strokeWidth="1.7" opacity=".9">
            <circle cx="0" cy="-17" r="5.4"/><path d="M-16,-17 q4,-5 8,0 q4,5 8,0 M0,-17 q4,-5 8,0 q4,5 8,0" transform="translate(-8,0)"/>
          </g>
        </g>
        
        <g id={`${uid}-clayLamp`}>
          <circle className={styles.glow} cx="0" cy="0" r="38" fill={`url(#${uid}-lampGlow)`}/>
          <path d="M0,-56 L0,-26" stroke="#4a3826" strokeWidth="2.6"/>
          <circle cx="0" cy="-28" r="4" fill="none" stroke="#4a3826" strokeWidth="2.4"/>
          <path d="M-14,-25 L14,-25 L19,11 Q0,24 -19,11Z" fill={`url(#${uid}-terraGrad)`}/>
          <path d="M-14,-25 L-4,-25 L-6,16 Q-13,14 -19,11Z" fill="rgba(255,226,190,.3)"/>
          <ellipse cx="0" cy="-4" rx="7.6" ry="12" fill="#ffe6ab"/>
          <ellipse cx="0" cy="-6" rx="3.6" ry="7" fill="#fff6d8"/>
          <g fill="#8f4630"><circle cx="-11" cy="-14" r="1.9"/><circle cx="11" cy="-14" r="1.9"/><circle cx="-13" cy="2" r="1.9"/><circle cx="13" cy="2" r="1.9"/></g>
          <path d="M-19,11 Q0,24 19,11 L15,19 Q0,28 -15,19Z" fill="#7e3f27"/>
          <path d="M0,24 l0,7" stroke="#4a3826" strokeWidth="2"/><circle cx="0" cy="35" r="3.8" fill="#6f5aa8"/>
        </g>
        
        <g id={`${uid}-sealSage`}>
          <circle cx="0" cy="0" r="43" fill="rgba(253,248,234,.94)" stroke="#c06b4a" strokeWidth="2.6"/>
          <circle cx="0" cy="0" r="36" fill="none" stroke="#6f5aa8" strokeWidth="2.8" strokeDasharray="0.1 6.6" strokeLinecap="round"/>
          <use href={`#${uid}-sageSprig`} transform="translate(-31,27) rotate(-40) scale(.54)"/>
          <use href={`#${uid}-sageSprig`} transform="translate(31,27) scale(-.54,.54) rotate(-40)"/>
          <circle cx="0" cy="-43" r="4.8" fill="#c06b4a"/><circle cx="0" cy="43" r="4.8" fill="#6f5aa8"/>
          <circle cx="-43" cy="0" r="3.2" fill="#d8b978"/><circle cx="43" cy="0" r="3.2" fill="#d8b978"/>
        </g>
        
        <g id={`${uid}-tinyFlower`}>
          <g fill="#e2bcd2"><circle cx="0" cy="-5" r="4"/><circle cx="4.8" cy="-1.6" r="4"/><circle cx="3" cy="4.2" r="4"/><circle cx="-3" cy="4.2" r="4"/><circle cx="-4.8" cy="-1.6" r="4"/></g>
          <circle cx="0" cy="0" r="2.6" fill="#e0a458"/>
        </g>
      </defs></svg>

      
      <div className={`${styles.layer} ${styles.sky}`} data-sage="sky" aria-hidden="true">
        <svg viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
          <defs>
            
            <linearGradient id={`${uid}-dawn`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#b7c8ab"/><stop offset=".22" stopColor="#e7dfba"/>
              <stop offset=".44" stopColor="#f6cf9c"/><stop offset=".64" stopColor="#ece4bf"/>
              <stop offset="1" stopColor="#b9cda9"/>
            </linearGradient>
            <radialGradient id={`${uid}-sunGlow`} cx=".5" cy=".5" r=".5">
              <stop offset="0" stopColor="#fff6d8" stopOpacity=".98"/><stop offset=".34" stopColor="#ffdf9e" stopOpacity=".62"/>
              <stop offset="1" stopColor="#ffdf9e" stopOpacity="0"/>
            </radialGradient>
          </defs>
          <rect width="360" height="768" fill={`url(#${uid}-dawn)`}/>
          <circle cx="306" cy="330" r="175" fill={`url(#${uid}-sunGlow)`}/>
          <circle cx="306" cy="330" r="34" fill="#fff3cf" opacity=".92"/>
          <g fill="#fffaf0" opacity=".55">
            <ellipse cx="72" cy="104" rx="92" ry="12" opacity=".38"/><ellipse cx="96" cy="92" rx="54" ry="9" opacity=".3"/>
            <ellipse cx="252" cy="72" rx="108" ry="10" opacity=".32"/><ellipse cx="318" cy="150" rx="78" ry="9" opacity=".34"/>
            <ellipse cx="54" cy="188" rx="66" ry="8" opacity=".3"/><ellipse cx="200" cy="128" rx="70" ry="8" opacity=".24"/>
          </g>
          <g stroke="#33523f" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity=".7">
            <path d="M232,116 q7,-7 14,0 q7,-7 14,0"/><path d="M280,142 q6,-6 12,0 q6,-6 12,0"/>
            <path d="M198,148 q5,-5 10,0 q5,-5 10,0"/><path d="M258,96 q5,-5 10,0 q5,-5 10,0"/>
          </g>
          
          <path d="M0,338 C56,296 104,318 156,292 C216,262 268,288 318,266 C338,258 352,262 360,258 L360,768 L0,768Z" fill="#a7b8b4" opacity=".66"/>
          <path d="M0,376 C64,336 124,362 188,330 C248,300 312,328 360,308 L360,768 L0,768Z" fill="#8aa78f" opacity=".78"/>
          <ellipse cx="180" cy="384" rx="230" ry="17" fill="#fdf6e0" opacity=".38"/>
          <path d="M0,420 C70,382 140,406 212,374 C276,346 326,370 360,356 L360,768 L0,768Z" fill="#6f9274" opacity=".9"/>
          <ellipse cx="150" cy="430" rx="220" ry="15" fill="#fdf6e0" opacity=".3"/>
          <g data-gen="farTrees"></g>
          <g data-gen="canopyBack"></g>
        </svg>
      </div>

      
      <div className={`${styles.layer} ${styles.far}`} data-sage="far" aria-hidden="true">
        <svg viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
          <path d="M188,470 C252,446 316,450 360,436 L360,530 C304,546 240,538 188,550Z" fill="#7d9c74"/>
          <path d="M206,548 C266,528 322,532 360,520 L360,612 C310,628 254,620 206,632Z" fill="#688a63"/>
          <g data-gen="farLavRows"></g>
          <g data-gen="farWalls"></g>
        </svg>
      </div>

      
      <div className={`${styles.layer} ${styles.mid}`} data-sage="mid" aria-hidden="true">
        <svg viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`${uid}-ground`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7fa376"/><stop offset=".45" stopColor="#4c7050"/><stop offset="1" stopColor="#1e3a28"/>
            </linearGradient>
            <linearGradient id={`${uid}-pond`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f2dfae"/><stop offset=".34" stopColor="#b9cdb4"/>
              <stop offset=".68" stopColor="#7fa393"/><stop offset="1" stopColor="#476b5e"/>
            </linearGradient>
            <linearGradient id={`${uid}-bark`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#463626"/><stop offset=".42" stopColor="#71573c"/>
              <stop offset=".74" stopColor="#52402c"/><stop offset="1" stopColor="#3a2c1e"/>
            </linearGradient>
            <linearGradient id={`${uid}-cushionLav`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#cbbde8"/><stop offset=".55" stopColor="#a98fd0"/><stop offset="1" stopColor="#8668b8"/>
            </linearGradient>
            <linearGradient id={`${uid}-cushionCream`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fdf6e0"/><stop offset=".55" stopColor="#f0e0ba"/><stop offset="1" stopColor="#d9bc8a"/>
            </linearGradient>
            <linearGradient id={`${uid}-seatPad`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#93b18a"/><stop offset=".6" stopColor="#688a6d"/><stop offset="1" stopColor="#46684f"/>
            </linearGradient>
            <clipPath id={`${uid}-rugClip`}><ellipse cx="180" cy="458" rx="88" ry="18"/></clipPath>
          </defs>
          <path d="M0,462 C92,430 214,448 360,410 L360,768 L0,768Z" fill={`url(#${uid}-ground)`}/>
          
          <path d="M0,566 C56,548 112,554 156,542 L156,652 C100,666 46,658 0,668Z" fill="#5f8563"/>
          <g data-gen="bedWalls"></g>
          <g data-gen="lavRows" style={{ filter: "saturate(.72) brightness(1.04)" }}></g>
          <g data-gen="herbMounds"></g>
          <g data-gen="dapple" style={{ filter: "blur(3.5px)" }}></g>
          <g data-gen="grassTufts"></g>

          
          <g>
            <ellipse cx="72" cy="652" rx="72" ry="15" fill="rgba(14,28,17,.4)"/>
            <path d="M30,650 C38,522 26,424 50,322 C58,284 50,244 30,206 L58,196 C78,248 84,290 78,342 C94,298 130,262 178,246 L188,266 C140,290 108,326 94,376 C88,478 94,568 108,650Z" fill={`url(#${uid}-bark)`}/>
            <g stroke="#2e2115" strokeWidth="3.4" fill="none" opacity=".48" strokeLinecap="round">
              <path d="M50,630 C54,510 44,416 62,326"/><path d="M76,580 C72,482 80,402 100,340"/>
              <path d="M44,470 C52,452 62,440 74,434"/><path d="M58,392 C68,376 82,364 96,358"/>
            </g>
            <g stroke="#8a6a48" strokeWidth="2.2" fill="none" opacity=".8" strokeLinecap="round">
              <path d="M58,624 C62,512 54,424 70,336"/><path d="M84,540 C82,462 90,398 106,350"/>
            </g>
            
            <g fill={`url(#${uid}-bark)`}>
              <path d="M34,650 C14,642 2,652 -6,668 L34,668Z"/><path d="M104,650 C126,640 142,648 150,664 L106,668Z"/>
              <path d="M62,652 C54,664 56,674 66,680 L84,668Z"/>
            </g>
            
            <path d="M66,302 C104,258 172,240 250,250" stroke={`url(#${uid}-bark)`} strokeWidth="15" fill="none" strokeLinecap="round"/>
            <path d="M66,298 C104,254 172,236 250,246" stroke="#8a6a48" strokeWidth="4.4" fill="none" strokeLinecap="round" opacity=".85"/>
            <path d="M120,272 C150,240 196,224 238,228" stroke={`url(#${uid}-bark)`} strokeWidth="9" fill="none" strokeLinecap="round"/>
            <g data-gen="canopyMid"></g>
            <g data-gen="wisteriaHang"></g>
            <use href={`#${uid}-clayLamp`} transform="translate(96,330) scale(.86)"/>
            <use href={`#${uid}-clayLamp`} transform="translate(264,300) scale(.7)"/>
          </g>

          
          <g data-gen="peakCanopy"></g>

          
          <path d="M82,470 C82,344 122,280 180,280 C238,280 278,344 278,470" fill="none" stroke="#3d5c46" strokeWidth="10"/>
          <path d="M82,470 C82,344 122,280 180,280 C238,280 278,344 278,470" fill="none" stroke="#93b18a" strokeWidth="3.6" strokeDasharray="3 9" strokeLinecap="round"/>
          <g data-gen="archFlora"></g>

          
          <g data-gen="stringLights"></g>

          
          <g className={styles.swing}><g transform="translate(-32,0)">
            <ellipse cx="212" cy="452" rx="72" ry="12" fill="rgba(14,28,17,.38)"/>
            <path d="M158,262 L166,398 M266,248 L258,398" stroke="#6b5138" strokeWidth="4.6"/>
            <path d="M158,262 L166,398 M266,248 L258,398" stroke="#c9a86a" strokeWidth="1.8" strokeDasharray="5 5"/>
            <g stroke="#5d4128" strokeWidth="8" strokeLinecap="round" fill="none">
              <path d="M154,358 C188,372 236,372 270,358"/><path d="M152,378 C187,393 237,393 272,378"/>
            </g>
            <g stroke="#a97c50" strokeWidth="3.2" strokeLinecap="round" fill="none">
              <path d="M154,356 C188,370 236,370 270,356"/><path d="M152,376 C187,391 237,391 272,376"/>
            </g>
            <g stroke="#7a5638" strokeWidth="5" strokeLinecap="round">
              <path d="M176,366 L176,388 M212,370 L212,392 M248,366 L248,388"/>
            </g>
            <path d="M148,402 L276,402 L266,432 C232,446 192,446 158,432Z" fill={`url(#${uid}-woodGrad)`}/>
            <path d="M152,412 L272,412 M156,422 L268,422" stroke="#c49a68" strokeWidth="3.4"/>
            <path d="M148,402 C143,386 148,374 160,370 M276,402 C281,386 276,374 264,370" stroke="#4a3826" strokeWidth="8" fill="none" strokeLinecap="round"/>
            
            <ellipse cx="188" cy="404" rx="27" ry="5.5" fill="rgba(14,28,17,.42)"/>
            <ellipse cx="236" cy="404" rx="27" ry="5.5" fill="rgba(14,28,17,.42)"/>
            <g transform="rotate(-7 188 386)">
              <path d="M165,402 L167,376 Q168,365 179,364 L199,363 Q210,364 211,375 L210,402 C196,407 178,407 165,402Z"
                    fill={`url(#${uid}-cushionLav)`} stroke="#6f5aa8" strokeWidth="2.4" strokeLinejoin="round"/>
              <path d="M171,398 L172,378 Q173,370 180,369 L198,368 Q205,369 206,377 L205,398 C195,401 181,401 171,398Z"
                    fill="none" stroke="#e3d8f5" strokeWidth="1.6" strokeDasharray="4 3.4" opacity=".9"/>
              <g stroke="#7d63ad" strokeWidth="1.4" fill="none" opacity=".45" strokeLinecap="round">
                <path d="M182,381 q-6,-4 -10,-9"/><path d="M194,381 q6,-4 10,-8"/>
                <path d="M182,390 q-6,3 -10,7"/><path d="M194,390 q6,3 10,6"/>
              </g>
              <circle cx="188" cy="385" r="2.9" fill="#5b4a8a"/><circle cx="187" cy="384" r="1" fill="#cdbcf0"/>
              <path d="M170,371 C180,366 198,366 207,371" stroke="#efe8fb" strokeWidth="2.6" fill="none" opacity=".55" strokeLinecap="round"/>
            </g>
            <g transform="rotate(7 236 386)">
              <path d="M214,402 L213,375 Q214,364 225,363 L245,364 Q256,365 257,376 L259,402 C246,407 228,407 214,402Z"
                    fill={`url(#${uid}-cushionCream)`} stroke="#c06b4a" strokeWidth="2.4" strokeLinejoin="round"/>
              <path d="M220,398 L219,377 Q220,369 227,368 L245,369 Q252,370 253,378 L254,398 C245,401 231,401 220,398Z"
                    fill="none" stroke="#c06b4a" strokeWidth="1.6" strokeDasharray="4 3.4" opacity=".65"/>
              <g stroke="#c99a68" strokeWidth="1.4" fill="none" opacity=".5" strokeLinecap="round">
                <path d="M230,381 q-6,-4 -10,-8"/><path d="M242,381 q6,-4 10,-9"/>
                <path d="M230,390 q-6,3 -10,6"/><path d="M242,390 q6,3 10,7"/>
              </g>
              <circle cx="236" cy="385" r="2.9" fill="#a85a3c"/><circle cx="235" cy="384" r="1" fill="#f6e3c2"/>
              <path d="M217,371 C226,366 244,366 254,371" stroke="#fffaf0" strokeWidth="2.6" fill="none" opacity=".7" strokeLinecap="round"/>
            </g>
            
            <path d="M152,398 C186,390 238,390 272,398 C274,406 270,413 260,415 C228,420 196,420 164,415 C154,413 150,406 152,398Z"
                  fill={`url(#${uid}-seatPad)`} stroke="#33523f" strokeWidth="2.2" strokeLinejoin="round"/>
            <path d="M156,403 C190,396 234,396 268,403" stroke="#d9e2b8" strokeWidth="1.7" strokeDasharray="5 4" fill="none" opacity=".85"/>
            <g stroke="#33523f" strokeWidth="1.8" opacity=".7">
              <path d="M182,395 C181,402 181,408 183,414"/><path d="M212,393 C212,400 212,407 212,416"/><path d="M242,395 C243,402 243,408 241,414"/>
            </g>
            <path d="M198,410 L226,410 L221,444 L202,440Z" fill="#c06b4a"/>
            <path d="M199,420 L224,420 M200,431 L223,431" stroke="#f0d9b8" strokeWidth="2.8"/>
            <path d="M202,440 l2,9 M210,442 l1,9 M218,443 l0,9" stroke="#8f4630" strokeWidth="2.6" strokeLinecap="round"/>
            
            <g fill="none" stroke="#2e3831" strokeWidth="3.4">
              <circle cx="164" cy="396" r="6.5"/><circle cx="260" cy="396" r="6.5"/>
            </g>
            <g stroke="#c9a86a" strokeWidth="2.6" strokeLinecap="round">
              <path d="M158,388 l12,5 M158,393 l12,5 M254,393 l12,-5 M254,388 l12,-5"/>
            </g>
            <use href={`#${uid}-sageSprig`} transform="translate(152,402) rotate(-26) scale(.54)"/>
            <use href={`#${uid}-lavender`} transform="translate(274,402) rotate(20) scale(.52)"/>
          </g></g>
          
          <ellipse cx="183" cy="463" rx="92" ry="18" fill="rgba(14,28,17,.42)"/>
          <ellipse cx="180" cy="458" rx="88" ry="18" fill="#bfa06e"/>
          <g data-gen="rugWeave" clipPath={`url(#${uid}-rugClip)`}></g>
          <ellipse cx="180" cy="458" rx="88" ry="18" fill="none" stroke="#7e5a33" strokeWidth="4.6" strokeDasharray="7 4.6"/>
          <ellipse cx="180" cy="458" rx="83" ry="15.6" fill="none" stroke="#a85a3c" strokeWidth="2.2" opacity=".85"/>
          <g stroke="#46684f" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity=".85">
            <path d="M108,471 q-4,-6 -9,-9 M132,475 q-2,-7 -7,-10 M168,477 q0,-7 -3,-11 M204,477 q2,-7 0,-11 M238,474 q3,-7 2,-11 M256,470 q4,-6 3,-10"/>
          </g>

          
          <g>
            <ellipse cx="286" cy="684" rx="96" ry="42" fill={`url(#${uid}-pond)`}/>
            <ellipse cx="286" cy="684" rx="96" ry="42" fill="none" stroke="#e6efdc" strokeWidth="3" opacity=".75"/>
            <path d="M216,664 C252,650 322,650 354,666" stroke="#fff3cf" strokeWidth="5" fill="none" opacity=".65" strokeLinecap="round"/>
            <g stroke="#fff6dc" strokeLinecap="round" opacity=".85">
              <path d="M236,668 h46 M264,686 h60 M230,698 h36" strokeWidth="3.2"/>
            </g>
            <ellipse className={styles.ripple} cx="266" cy="680" rx="27" ry="9.5" fill="none" stroke="#f4f9e8" strokeWidth="2.2"/>
            <ellipse className={styles.ripple} cx="314" cy="694" rx="19" ry="6.5" fill="none" stroke="#f4f9e8" strokeWidth="2" style={{ animationDelay: "-1.8s" }}/>
            <g fill="#527a5c">
              <path d="M222,674 a18,7.5 0 1,1 10,-6.4 L231,674Z"/><path d="M338,666 a15,6.4 0 1,1 8,-5.4 L345,666Z"/>
              <path d="M292,704 a13,5.6 0 1,1 7,-4.8 L298,704Z"/>
            </g>
            <use href={`#${uid}-tinyFlower`} transform="translate(224,666) scale(1.15)"/>
            <use href={`#${uid}-tinyFlower`} transform="translate(338,659)"/>
            <g data-gen="reeds"></g>
            <g data-gen="pondStones"></g>
          </g>

          
          <use href={`#${uid}-sageSprig`} transform="translate(34,664) rotate(-15) scale(1.18)"/>
          <use href={`#${uid}-sageSprig`} transform="translate(82,672) rotate(11) scale(1.02)"/>
          <use href={`#${uid}-sageSprig`} transform="translate(58,684) rotate(-3) scale(1.3)"/>
          <use className={styles.lavSoft} href={`#${uid}-lavender`} transform="translate(104,678) rotate(14) scale(.8)"/>
          <g data-gen="stepStones"></g>
          
          <use href={`#${uid}-terraPot`} transform="translate(24,592) scale(.66)"/>
          <use href={`#${uid}-terraPot`} transform="translate(336,592) scale(-.66,.66)"/>
          <path d="M0,724 C112,694 252,706 360,682 L360,768 L0,768Z" fill="#1a3322" opacity=".92"/>
          <g data-gen="groundFlowers"></g>
        </svg>
      </div>
      <div className={`${styles.layer} ${styles.rays}`} data-sage="rays" aria-hidden="true"></div>
      <div className={`${styles.layer} ${styles.fog}`} data-sage="fog" aria-hidden="true"><i></i><i></i><i></i></div>

      
      <div className={`${styles.layer} ${styles.gateLayer}`} data-sage="gateLayer" aria-hidden="true">
        <div className={styles.moon} data-sage="moon">
          <div className={styles.crack} data-sage="crack"></div>
          <div className={`${styles.door} ${styles.doorL}`} data-sage="doorL">
            <svg viewBox="0 0 150 300" preserveAspectRatio="none"><g className={styles.doorArt} data-side="l"></g></svg>
            <div className={styles.shade}></div>
          </div>
          <div className={`${styles.door} ${styles.doorR}`} data-sage="doorR">
            <svg viewBox="0 0 150 300" preserveAspectRatio="none"><g className={styles.doorArt} data-side="r"></g></svg>
            <div className={styles.shade}></div>
          </div>
          <svg className={styles.ringSvg} viewBox="0 0 360 360">
            <circle cx="180" cy="180" r="160" fill="none" stroke="#33473a" strokeWidth="40"/>
            <g data-gen="ringStones"></g>
            <circle cx="180" cy="180" r="139" fill="none" stroke="rgba(14,28,17,.55)" strokeWidth="7"/>
            <circle cx="180" cy="180" r="142.5" fill="none" stroke="#e8dfc4" strokeWidth="2" opacity=".7"/>
            <circle cx="180" cy="180" r="179" fill="none" stroke="#2c4232" strokeWidth="3.4"/>
            <g data-gen="ringVines"></g>
            <g data-gen="ringFlora"></g>
            
            <g transform="translate(180,16)">
              <path d="M-17,-8 L17,-8 L13,22 L-13,22Z" fill="#8b9a8c" stroke="#3d5042" strokeWidth="2"/>
              <path d="M-17,-8 L17,-8 L15,2 L-15,2Z" fill="#aebba6"/>
              <use href={`#${uid}-sageSprig`} transform="translate(0,19) scale(.3)"/>
            </g>
            <use href={`#${uid}-clayLamp`} transform="translate(18,204) scale(.82)"/>
            <use href={`#${uid}-clayLamp`} transform="translate(342,204) scale(.82)"/>
          </svg>
        </div>
      </div>

      
      <section className={styles.panel} data-sage="panel" aria-label="Panel nama mempelai" aria-hidden={phase === "cover"}>
        <svg className={styles.ropes} viewBox="0 0 388 144" preserveAspectRatio="none" aria-hidden="true">
          
          <path d="M-12,19 C96,-9 292,-9 400,19" stroke="#3c2c1e" strokeWidth="16.9" fill="none" strokeLinecap="round"/>
          <path d="M-12,15.6 C96,-12.4 292,-12.4 400,15.6" stroke="#8a6a48" strokeWidth="5.6" fill="none" strokeLinecap="round"/>
          
          <g fill="#8f4630" stroke="#6e3520" strokeWidth="1.2">
            <rect x="71.5" y="125" width="13" height="18" rx="6.5"/>
            <rect x="303.5" y="125" width="13" height="18" rx="6.5"/>
          </g>
          <g fill="#e8b98a" stroke="#6e3520" strokeWidth=".8">
            <circle cx="78" cy="137" r="2.3"/><circle cx="310" cy="137" r="2.3"/>
          </g>
          
          <path d="M98,2 L78,129 M290,2 L310,129" stroke="#6b5138" strokeWidth="4.8"/>
          <path d="M98,2 L78,129 M290,2 L310,129" stroke="#d8b978" strokeWidth="1.9" strokeDasharray="6 5"/>
          
          <g strokeLinecap="round" fill="none">
            <path d="M92.6,-7.5 L89.4,12.3 M99.6,-7.5 L96.4,12.3 M106.6,-7.5 L103.4,12.3 M295.4,-7.5 L298.6,12.3 M288.4,-7.5 L291.6,12.3 M281.4,-7.5 L284.6,12.3" stroke="#6b5138" strokeWidth="4.4"/>
            <path d="M92.6,-7.5 L89.4,12.3 M99.6,-7.5 L96.4,12.3 M106.6,-7.5 L103.4,12.3 M295.4,-7.5 L298.6,12.3 M288.4,-7.5 L291.6,12.3 M281.4,-7.5 L284.6,12.3" stroke="#dcbd82" strokeWidth="2.4"/>
          </g>
          
          <g>
            <circle cx="78" cy="129" r="8.5" fill="none" stroke="#8f4630" strokeWidth="3.4"/>
            <circle cx="78" cy="129" r="8.5" fill="none" stroke="#e0aa7e" strokeWidth="1.2" strokeDasharray="16 37.4" strokeLinecap="round" transform="rotate(-50 78 129)"/>
            <circle cx="310" cy="129" r="8.5" fill="none" stroke="#8f4630" strokeWidth="3.4"/>
            <circle cx="310" cy="129" r="8.5" fill="none" stroke="#e0aa7e" strokeWidth="1.2" strokeDasharray="16 37.4" strokeLinecap="round" transform="rotate(-50 310 129)"/>
            <circle cx="78.8" cy="123.9" r="3.9" fill="#8f4630"/><circle cx="309.2" cy="123.9" r="3.9" fill="#8f4630"/>
            <circle cx="77.5" cy="122.6" r="1.3" fill="#e8b98a"/><circle cx="307.9" cy="122.6" r="1.3" fill="#e8b98a"/>
          </g>
          <use href={`#${uid}-sageSprig`} transform="translate(38,34) rotate(-66) scale(.68)"/>
          <use href={`#${uid}-lavender`} transform="translate(352,36) rotate(60) scale(.64)"/>
          <use href={`#${uid}-wisteria`} transform="translate(140,7) scale(.8)"/>
          <use href={`#${uid}-wisteria`} transform="translate(248,5) scale(.66)"/>
          <use href={`#${uid}-clayLamp`} transform="translate(194,43) scale(.66)"/>
        </svg>
        <div className={styles.face}></div>
        <div className={styles.stitch} aria-hidden="true"></div>
        <svg style={{ position: "absolute", left: "50%", top: "54%", width: "80cqw", height: "80cqw", transform: "translate(-50%,-50%)", opacity: 0.11, pointerEvents: "none" }} viewBox="-62 -114 124 124" aria-hidden="true"><use href={`#${uid}-sageSprig`}/></svg>
        <svg className={`${styles.corner} ${styles.cTl}`} viewBox="-62 -114 124 124" aria-hidden="true"><use href={`#${uid}-sageSprig`}/></svg>
        <svg className={`${styles.corner} ${styles.cTr}`} viewBox="-62 -114 124 124" aria-hidden="true"><use href={`#${uid}-lavender`}/></svg>
        <svg className={`${styles.corner} ${styles.cBl}`} viewBox="-62 -114 124 124" aria-hidden="true"><use href={`#${uid}-lavender`}/></svg>
        <svg className={`${styles.corner} ${styles.cBr}`} viewBox="-62 -114 124 124" aria-hidden="true"><use href={`#${uid}-sageSprig`}/></svg>
        <div className={styles.content}>
          <div className={styles.mono} aria-hidden="true"><svg viewBox="-60 -60 120 120"><use href={`#${uid}-sealSage`}/></svg><b>{mono}</b></div>
          <p className={styles.save} data-kinetic="true">Save the Date</p>
          <div className={styles.orn} aria-hidden="true"><i></i><em></em><i></i></div>
          <h2 ref={headingRef} tabIndex={-1} aria-label={`${props.brideName} dan ${props.groomName}`}>
            <p className={styles.name} aria-hidden="true">{letters(props.brideName)}</p>
          <p className={styles.amp} data-kinetic="true">&amp;</p>
          <p className={styles.name} aria-hidden="true">{letters(props.groomName)}</p>
          </h2>
          <div className={styles.divider} aria-hidden="true">
            <i></i>
            <svg viewBox="-42 -104 84 104"><use href={`#${uid}-sageSprig`} transform="rotate(-38)"/></svg>
            <em></em>
            <svg viewBox="-42 -104 84 104"><use href={`#${uid}-lavender`} transform="scale(-1,1) rotate(-38)"/></svg>
            <i></i>
          </div>
          <p className={styles.date} data-kinetic="true">{props.day} · {props.displayDate}</p>
          {props.city ? <p className={styles.place} data-kinetic="true">{props.city}</p> : null}
        </div>
      </section>

      
      <svg className={styles.dragonfly} data-sage="dragonfly" viewBox="0 0 180 132" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-dfWing`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity=".55"/>
            <stop offset=".45" stopColor="#cfc2ec" stopOpacity=".34"/>
            <stop offset="1" stopColor="#a8c8e8" stopOpacity=".22"/>
          </linearGradient>
          <linearGradient id={`${uid}-dfBody`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#173527"/><stop offset=".38" stopColor="#3d7a5c"/>
            <stop offset=".55" stopColor="#5d9a78"/><stop offset="1" stopColor="#142c20"/>
          </linearGradient>
          <radialGradient id={`${uid}-dfEye`} cx=".38" cy=".3" r=".85">
            <stop offset="0" stopColor="#7d9455"/><stop offset=".45" stopColor="#33513a"/>
            <stop offset="1" stopColor="#0e1e14"/>
          </radialGradient>
          <pattern id={`${uid}-dfFacet`} width="3.4" height="3.4" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r=".85" fill="#cfe3bd" opacity=".5"/>
            <circle cx="2.7" cy="2.7" r=".85" fill="#0e1e14" opacity=".45"/>
          </pattern>
        </defs>

        
        <g className={`${styles.wing} ${styles.wingL}`}>
          <path d="M84 52 C60 46 32 48 12 56 C30 66 56 72 74 68 C81 66 85 60 84 52 Z"
                fill={`url(#${uid}-dfWing)`} stroke="rgba(88,74,128,.65)" strokeWidth="1"/>
          <g fill="none" stroke="rgba(88,74,128,.55)" strokeWidth=".75">
            <path d="M83 53 C58 47 32 49 14 56" strokeWidth="1.5"/>
            <path d="M83 56 C58 53 34 55 20 60"/>
            <path d="M83 59 C62 60 42 63 30 66"/>
            <path d="M82 62 C68 64.5 56 66 47 66.5"/>
            <path d="M62 50 L61 58 M42 51 L43 61 M26 54 L30 63"/>
          </g>
          <path d="M30 51.5 L18 54.5 L21 58 L32 55 Z" fill="#5b4a8a" opacity=".8"/>
        </g>
        <g className={`${styles.wing} ${styles.wingR}`}>
          <path d="M96 52 C120 46 148 48 168 56 C150 66 124 72 106 68 C99 66 95 60 96 52 Z"
                fill={`url(#${uid}-dfWing)`} stroke="rgba(88,74,128,.65)" strokeWidth="1"/>
          <g fill="none" stroke="rgba(88,74,128,.55)" strokeWidth=".75">
            <path d="M97 53 C122 47 148 49 166 56" strokeWidth="1.5"/>
            <path d="M97 56 C122 53 146 55 160 60"/>
            <path d="M97 59 C118 60 138 63 150 66"/>
            <path d="M98 62 C112 64.5 124 66 133 66.5"/>
            <path d="M118 50 L119 58 M138 51 L137 61 M154 54 L150 63"/>
          </g>
          <path d="M150 51.5 L162 54.5 L159 58 L148 55 Z" fill="#5b4a8a" opacity=".8"/>
        </g>

        
        <g className={`${styles.wing} ${styles.wingL}`}>
          <path d="M84 42 C62 30 34 20 6 16 C4 15.8 3 17 4.5 19 C20 30 48 42 72 48 C79 49.5 85 48 84 42 Z"
                fill={`url(#${uid}-dfWing)`} stroke="rgba(88,74,128,.7)" strokeWidth="1"/>
          <g fill="none" stroke="rgba(88,74,128,.55)" strokeWidth=".75">
            <path d="M83 43 C60 31 32 21 7 17" strokeWidth="1.6"/>
            <path d="M83 45 C58 36 32 28 12 22"/>
            <path d="M83 47 C60 42 36 36 20 29"/>
            <path d="M82 48.5 C64 46 48 43 38 38"/>
            <path d="M60 33 L59 39 M40 26 L40 33 M24 21 L26 28"/>
          </g>
          <path d="M24 21 L11 18 L13 22 L25 25 Z" fill="#5b4a8a" opacity=".85"/>
        </g>
        <g className={`${styles.wing} ${styles.wingR}`}>
          <path d="M96 42 C118 30 146 20 174 16 C176 15.8 177 17 175.5 19 C160 30 132 42 108 48 C101 49.5 95 48 96 42 Z"
                fill={`url(#${uid}-dfWing)`} stroke="rgba(88,74,128,.7)" strokeWidth="1"/>
          <g fill="none" stroke="rgba(88,74,128,.55)" strokeWidth=".75">
            <path d="M97 43 C120 31 148 21 173 17" strokeWidth="1.6"/>
            <path d="M97 45 C122 36 148 28 168 22"/>
            <path d="M97 47 C120 42 144 36 160 29"/>
            <path d="M98 48.5 C116 46 132 43 142 38"/>
            <path d="M120 33 L121 39 M140 26 L140 33 M156 21 L154 28"/>
          </g>
          <path d="M156 21 L169 18 L167 22 L155 25 Z" fill="#5b4a8a" opacity=".85"/>
        </g>

        
        <g fill="none" stroke="#1d3325" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M84 47 L73 42 L67 50 L62 49"/>
          <path d="M83 55 L69 54 L63 63 L57 62"/>
          <path d="M84 62 L72 69 L69 80 L63 82"/>
          <path d="M96 47 L107 42 L113 50 L118 49"/>
          <path d="M97 55 L111 54 L117 63 L123 62"/>
          <path d="M96 62 L108 69 L111 80 L117 82"/>
        </g>
        <g fill="#1d3325">
          <circle cx="73" cy="42" r="1.15"/><circle cx="69" cy="54" r="1.15"/><circle cx="72" cy="69" r="1.15"/>
          <circle cx="107" cy="42" r="1.15"/><circle cx="111" cy="54" r="1.15"/><circle cx="108" cy="69" r="1.15"/>
        </g>

        
        <path d="M85.5 62 C84.8 82 85.8 104 88 120 C88.6 124.5 91.4 124.5 92 120 C94.2 104 95.2 82 94.5 62 C92 59 88 59 85.5 62 Z"
              fill={`url(#${uid}-dfBody)`}/>
        <g fill="none" stroke="rgba(10,24,16,.55)" strokeWidth="1.1">
          <path d="M85.1 70 Q90 72.2 94.9 70"/><path d="M85.2 77 Q90 79.2 94.8 77"/>
          <path d="M85.5 84 Q90 86.2 94.5 84"/><path d="M85.9 91 Q90 93.2 94.1 91"/>
          <path d="M86.4 98 Q90 100.2 93.6 98"/><path d="M86.9 105 Q90 107.2 93.1 105"/>
          <path d="M87.5 112 Q90 114 92.5 112"/><path d="M88.1 118 Q90 119.8 91.9 118"/>
        </g>
        <g fill="#b9cdea" opacity=".55">
          <ellipse cx="90" cy="73.6" rx="1.05" ry="1.9"/><ellipse cx="90" cy="80.6" rx="1.05" ry="1.9"/>
          <ellipse cx="90" cy="87.6" rx="1.05" ry="1.9"/><ellipse cx="90" cy="94.6" rx="1.05" ry="1.9"/>
          <ellipse cx="90" cy="101.6" rx="1.05" ry="1.9"/><ellipse cx="90" cy="108.6" rx="1.05" ry="1.9"/>
          <ellipse cx="90" cy="115.2" rx="1" ry="1.9"/>
        </g>
        <path d="M88.7 123.5 L87.2 128.5 M91.3 123.5 L92.8 128.5" stroke="#173527" strokeWidth="1.5" strokeLinecap="round"/>

        
        <path d="M90 38 C99 38 103 46 102 56 C101 66 96 71 90 71 C84 71 79 66 78 56 C77 46 81 38 90 38 Z"
              fill={`url(#${uid}-dfBody)`}/>
        <path d="M84.5 42 C82.5 50 82.5 58 84.5 66 M95.5 42 C97.5 50 97.5 58 95.5 66"
              fill="none" stroke="#cfe3bd" strokeWidth="2.3" strokeLinecap="round" opacity=".8"/>
        <path d="M90 40 L90 69" stroke="rgba(10,24,16,.5)" strokeWidth="1.2"/>
        <g fill="#142c20">
          <ellipse cx="83" cy="44" rx="3" ry="2.2" transform="rotate(-24 83 44)"/>
          <ellipse cx="97" cy="44" rx="3" ry="2.2" transform="rotate(24 97 44)"/>
          <ellipse cx="83" cy="54" rx="3" ry="2.2" transform="rotate(14 83 54)"/>
          <ellipse cx="97" cy="54" rx="3" ry="2.2" transform="rotate(-14 97 54)"/>
        </g>

        
        <ellipse cx="82.5" cy="31" rx="8.2" ry="9.4" transform="rotate(-18 82.5 31)" fill={`url(#${uid}-dfEye)`}/>
        <ellipse cx="97.5" cy="31" rx="8.2" ry="9.4" transform="rotate(18 97.5 31)" fill={`url(#${uid}-dfEye)`}/>
        <ellipse cx="82.5" cy="31" rx="8.2" ry="9.4" transform="rotate(-18 82.5 31)" fill={`url(#${uid}-dfFacet)`} opacity=".27"/>
        <ellipse cx="97.5" cy="31" rx="8.2" ry="9.4" transform="rotate(18 97.5 31)" fill={`url(#${uid}-dfFacet)`} opacity=".27"/>
        <path d="M85 36.5 Q90 33.5 95 36.5 Q94 42.5 90 43.5 Q86 42.5 85 36.5 Z" fill="#8fae7d"/>
        <ellipse cx="78.6" cy="25.6" rx="2.1" ry="3.1" transform="rotate(-22 78.6 25.6)" fill="#ffffff" opacity=".5"/>
        <ellipse cx="101.4" cy="25.6" rx="2.1" ry="3.1" transform="rotate(22 101.4 25.6)" fill="#ffffff" opacity=".5"/>
        <g fill="#d9c98a"><circle cx="90" cy="23.2" r="1"/><circle cx="86.4" cy="25.2" r=".9"/><circle cx="93.6" cy="25.2" r=".9"/></g>
        <path d="M86.5 34.5 C84 31.5 82 29.8 79.8 28.6 M93.5 34.5 C96 31.5 98 29.8 100.2 28.6"
              fill="none" stroke="#1d3325" strokeWidth="1.1" strokeLinecap="round"/>
      </svg>

      
      <div className={`${styles.layer} ${styles.fore}`} data-sage="fore" aria-hidden="true">
        <svg viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
          
          <g className={styles.sway}><use href={`#${uid}-sageSprig`} transform="translate(16,796) rotate(-17) scale(1.85)"/></g>
          <g className={`${styles.sway} ${styles.sway2}`}><use className={styles.lavSoft} href={`#${uid}-lavender`} transform="translate(60,814) rotate(-8) scale(1.28)"/></g>
          <g className={`${styles.sway} ${styles.sway2}`}><use href={`#${uid}-sageSprig`} transform="translate(344,796) scale(-1.85,1.85) rotate(-17)"/></g>
          <g className={styles.sway}><use className={styles.lavSoft} href={`#${uid}-lavender`} transform="translate(300,814) scale(-1.28,1.28) rotate(-8)"/></g>
          <use href={`#${uid}-terraPot`} transform="translate(16,742) scale(.72)"/>
          <use href={`#${uid}-terraPot`} transform="translate(344,742) scale(-.72,.72)"/>
          <g data-gen="foreFlowers"></g>
          <g data-gen="foreGrass"></g>
        </svg>
      </div>
      <div className={`${styles.layer} ${styles.foreNear}`} data-sage="foreNear" aria-hidden="true">
        <svg viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
          
          <g className={styles.sway} opacity=".8"><use href={`#${uid}-broadLeafS`} transform="translate(-52,50) rotate(140) scale(1.38)"/></g>
          <g className={`${styles.sway} ${styles.sway2}`} opacity=".8"><use href={`#${uid}-broadLeafS`} transform="translate(412,50) scale(-1.38,1.38) rotate(140)"/></g>
          <use href={`#${uid}-sageSprig`} transform="translate(-4,828) rotate(-24) scale(2.15)"/>
          <use className={styles.lavSofter} href={`#${uid}-lavender`} transform="translate(366,834) scale(-1.8,1.8) rotate(-20)"/>
        </svg>
      </div>
      <div className={`${styles.layer} ${styles.vignette}`} data-sage="vignette" aria-hidden="true"></div>
      <div className={`${styles.layer} ${styles.particles}`} data-sage="particles" aria-hidden="true"></div>

      <div className={styles.coverUI} data-sage="coverUI" inert={phase !== "cover"} aria-hidden={phase !== "cover"}>
        <div className={styles.seal} aria-hidden="true"><svg viewBox="-60 -60 120 120"><use href={`#${uid}-sealSage`}/></svg><b>{mono}</b></div>
        <p className={styles.coverEyebrow}>{props.eyebrow}</p>
        <h1 className={styles.coverNames}>{props.brideName} <span className={styles.amp}>&amp;</span> {props.groomName}</h1>
        <div className={styles.coverOrn} aria-hidden="true"><i></i><em></em><i></i></div>
        <p className={styles.coverDate}>{props.displayDate}</p>
        <div className={styles.coverSpacer}></div>
        <div className={styles.guest}>
          <small>Kepada Yth. Bapak/Ibu/Saudara/i</small>
          <strong>{props.guestName}</strong>
          <span>*Mohon maaf jika ada kesalahan dalam penulisan nama / gelar.</span>
        </div>
        <button className={styles.openBtn} data-sage="openBtn" type="button" onClick={props.onOpen}>Buka Undangan</button>
        {props.showQrButton ? (
          <button type="button" className={styles.qrBtn} onClick={props.onShowQr}>Tampilkan QR Check-in</button>
        ) : null}
      </div>


      <button
        type="button"
        className={styles.skip}
        data-sage="skip"
        onClick={(e) => { e.stopPropagation(); props.onSkip(); }}
      >
        Lewati
      </button>
      <p className={styles.scrollHint} data-sage="scrollHint" aria-hidden="true">Gulir ke bawah</p>
    </section>
  );
}
