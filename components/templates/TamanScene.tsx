import styles from "./pilots.module.css";

/**
 * Adegan Taman Kaca & Taman Sage — porting aset SVG prototipe yang
 * disetujui user (prototipe-animasi-taman-kaca.html), bukan gambar ulang
 * versi sederhana. Defs, fasad, pintu berpetak, gazebo berkubah, pot
 * gantung, panel oval, dan kupu-kupu berurat diambil dari prototipe;
 * engine (InvitationEngine) hanya menggerakkan lapisannya. Taman Sage
 * digambar setara bahasanya: gerbang sulur berbingkai kayu + engsel,
 * bangku taman berdetail, daun kecil berurat, panel leaf-arch lebar.
 * Detail acak (batu, pagar, petak bunga, embun, rivet) memakai generator
 * deterministik ber-seed sama seperti prototipe.
 */

function rng(seed: number) {
  let s = seed;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BLOOM_COLORS = ["#dfa0a8", "#e8b4b8", "#f3e3c2", "#f0c9cd", "#d98f9c", "#f7ead0", "#c9a0c8"];
const LEAF_COLORS = ["#416f50", "#5f8a6d", "#33583f", "#6f9a7a"];
const SAGE_BLOOMS = ["#e8c8c4", "#f4ead2", "#d9a7a0", "#f0d9c8", "#e3b7b0"];
const SAGE_LEAVES = ["#5c7a52", "#6d8a5e", "#4c6a44", "#7d9a6a"];

type Detail = {
  balusters: React.ReactNode;
  hedge: React.ReactNode;
  stones: React.ReactNode;
  topiaryL: React.ReactNode;
  topiaryR: React.ReactNode;
  beds: React.ReactNode;
  sprigs: React.ReactNode;
};

function symUse(uid: string, name: string, x: number, y: number, rot: number, scale: number, color: string, key: string, cls?: string) {
  return (
    <use
      key={key}
      href={`#${uid}-${name}`}
      transform={`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale.toFixed(3)})`}
      color={color}
      className={cls}
    />
  );
}

function gardenDetail(uid: string, sage: boolean): Detail {
  const r = rng(20261212);
  const blooms = sage ? SAGE_BLOOMS : BLOOM_COLORS;
  const leaves = sage ? SAGE_LEAVES : LEAF_COLORS;
  const pick = (arr: string[]) => arr[Math.floor(r() * arr.length)];

  const balusters = (
    <g fill="#41654e">
      {[106, 118, 130, 142, 154, 202, 214, 226, 238, 250].map((x) => (
        <g key={x}>
          <path d={`M${x},448 c-3,6 -3,12 0,18 c3,-6 3,-12 0,-18 Z`} transform="translate(0,2)" />
          <rect x={x - 1.6} y={446} width={3.2} height={26} rx={1.6} />
        </g>
      ))}
    </g>
  );

  const rows = [
    { y: 516, h: 13, w: 34 }, { y: 534, h: 16, w: 40 }, { y: 556, h: 19, w: 47 },
    { y: 582, h: 23, w: 55 }, { y: 614, h: 28, w: 64 }, { y: 652, h: 34, w: 74 },
    { y: 698, h: 42, w: 86 }, { y: 752, h: 52, w: 100 },
  ];
  const stoneEls: React.ReactNode[] = [];
  rows.forEach((row, ri) => {
    const cols = ri % 2 === 0 ? [-0.52, 0, 0.52] : [-0.27, 0.27];
    cols.forEach((off, ci) => {
      const cx = 180 + off * row.w * 1.55 + (r() - 0.5) * 4;
      const w = row.w * (0.86 + r() * 0.22);
      const h = row.h;
      const j = () => (r() - 0.5) * 5;
      const pts =
        `${cx - w / 2 + j()},${row.y - h / 2 + j()} ${cx - w * 0.18 + j()},${row.y - h / 2 - 2 + j()} ` +
        `${cx + w / 2 + j()},${row.y - h / 2 + j()} ${cx + w / 2 - 3 + j()},${row.y + h / 2 + j()} ` +
        `${cx + j()},${row.y + h / 2 + 2 + j()} ${cx - w / 2 + 3 + j()},${row.y + h / 2 + j()}`;
      stoneEls.push(
        <g key={`${ri}-${ci}`}>
          <polygon points={pts} fill={["#f2e8cd", "#ecdfc0", "#f6efdb", "#e9dcba"][Math.floor(r() * 4)]} stroke="#c3ab7c" strokeWidth={1.8} strokeLinejoin="round" />
          <path d={`M${cx - w * 0.3},${row.y + (r() - 0.5) * h * 0.4} l${w * 0.22},${2 + r() * 4} l${w * 0.16},-${1 + r() * 3}`} fill="none" stroke="rgba(150,124,80,.55)" strokeWidth={1.2} />
          {[0, 1, 2].map((m) => (
            <circle key={m} cx={cx + (r() - 0.5) * w * 0.8} cy={row.y + (r() - 0.5) * h * 0.7} r={1 + r() * 2.2} fill="#7fae94" opacity={0.5} />
          ))}
        </g>
      );
    });
  });

  const hedgeEls: React.ReactNode[] = [];
  ([[8, 140], [220, 352]] as const).forEach(([x0, x1], side) => {
    for (let i = 0; i < 130; i++) {
      const x = x0 + r() * (x1 - x0);
      const y = 500 + r() * 128 - Math.abs(x - (x0 + x1) / 2) * 0.32;
      hedgeEls.push(<circle key={`${side}-${i}`} cx={x.toFixed(1)} cy={y.toFixed(1)} r={(2.2 + r() * 4.6).toFixed(1)} fill={pick(leaves)} opacity={(0.35 + r() * 0.5).toFixed(2)} />);
    }
    for (let f = 0; f < 9; f++) {
      hedgeEls.push(symUse(uid, "blossom", x0 + 14 + r() * (x1 - x0 - 28), 522 + r() * 86, r() * 40 - 20, 0.34 + r() * 0.3, pick(blooms), `hb-${side}-${f}`));
    }
  });

  const topiary = (cx0: number) => (
    <g>
      {Array.from({ length: 64 }, (_, i) => {
        const t = r();
        const ang = t * Math.PI * 5.2 + r() * 0.8;
        const rad = 6 + t * 20;
        return <circle key={i} cx={(cx0 + Math.cos(ang) * rad).toFixed(1)} cy={(478 + t * 84).toFixed(1)} r={(1.8 + r() * 3).toFixed(1)} fill={pick(leaves)} opacity={(0.4 + r() * 0.55).toFixed(2)} />;
      })}
    </g>
  );
  const topiaryL = topiary(62);
  const topiaryR = topiary(298);

  const bedEls: React.ReactNode[] = [];
  ([[4, 142], [218, 356]] as const).forEach(([x0, x1], side) => {
    for (let i = 0; i < 30; i++) {
      const x = x0 + r() * (x1 - x0);
      const y = 636 + r() * 122;
      bedEls.push(symUse(uid, r() < 0.4 ? "fern" : "leaf", x, y + 16, r() * 56 - 28, 0.5 + r() * 0.85, pick(leaves), `bl-${side}-${i}`));
    }
    for (let i = 0; i < 42; i++) {
      const x = x0 + 6 + r() * (x1 - x0 - 12);
      const y = 622 + r() * 132;
      const sway = r() < 0.55 ? `${styles.taSwayB} ${styles[`taSway${1 + Math.floor(r() * 4)}` as keyof typeof styles]}` : undefined;
      bedEls.push(
        <g key={`bf-${side}-${i}`} className={sway}>
          {r() < 0.5 ? <path d={`M${x},${y + 16} C${x - 3},${y + 8} ${x + 3},${y + 4} ${x},${y}`} fill="none" stroke="#416f50" strokeWidth={2} /> : null}
          {symUse(uid, r() < 0.72 ? "bloomLayered" : "blossom", x, y, r() * 50 - 25, 0.3 + r() * 0.52, pick(blooms), `bfu-${side}-${i}`)}
        </g>
      );
    }
    for (let i = 0; i < 16; i++) {
      const x = x0 + r() * (x1 - x0);
      const y = 660 + r() * 100;
      bedEls.push(<path key={`bg-${side}-${i}`} d={`M${x},${y} C${x - 4},${y - 16} ${x - 7},${y - 26} ${x - 11},${y - 34} M${x},${y} C${x + 2},${y - 18} ${x + 5},${y - 28} ${x + 10},${y - 36}`} fill="none" stroke="#5f8a6d" strokeWidth={2} strokeLinecap="round" opacity={0.8} />);
    }
  });

  const sprigEls: React.ReactNode[] = [];
  for (let s = 0; s < 14; s++) {
    const sx = 130 + r() * 100;
    const leafSide = r() < 0.5;
    sprigEls.push(symUse(uid, leafSide ? "leaf" : "blossom", sx, 766, r() * 60 - 30, 0.55 + r() * 0.6, r() < 0.5 ? pick(leaves) : pick(blooms), `sp-${s}`));
  }

  return {
    balusters,
    hedge: <g>{hedgeEls}</g>,
    stones: <g>{stoneEls}</g>,
    topiaryL,
    topiaryR,
    beds: <g>{bedEls}</g>,
    sprigs: <g>{sprigEls}</g>,
  };
}

function gateDetail(uid: string) {
  const r = rng(112233);
  const rivetPts: Array<[number, number]> = [];
  for (let y = 18; y <= 314; y += 26.5) { rivetPts.push([6.5, y]); rivetPts.push([115.5, y]); }
  for (let x = 22; x <= 104; x += 20.5) { rivetPts.push([x, 6.5]); rivetPts.push([x, 323.5]); }
  const rivets = (
    <g fill={`url(#${uid}-brass)`}>
      {rivetPts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={2.7} />
          <circle cx={x - 0.9} cy={y - 0.9} r={1} fill="#fff3cf" />
        </g>
      ))}
    </g>
  );
  const dewEls: React.ReactNode[] = [];
  for (let i = 0; i < 46; i++) {
    const x = 14 + r() * 94;
    const y = 14 + r() * 168;
    const rad = 0.9 + r() * 2.1;
    dewEls.push(
      <g key={i}>
        <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={rad.toFixed(1)} fill="#ffffff" opacity={(0.35 + r() * 0.45).toFixed(2)} />
        <circle cx={(x - rad * 0.35).toFixed(1)} cy={(y - rad * 0.35).toFixed(1)} r={(rad * 0.42).toFixed(1)} fill="#ffffff" opacity={0.95} />
        {r() < 0.22 ? <path d={`M${x},${y + rad} l0,${6 + r() * 14}`} stroke="rgba(255,255,255,.5)" strokeWidth={1.3} strokeLinecap="round" /> : null}
      </g>
    );
  }
  const dewFanEls: React.ReactNode[] = [];
  for (let i = 0; i < 40; i++) {
    const a = Math.PI * (0.08 + r() * 0.84);
    const x = 180 + Math.cos(a) * (96 + r() * 20);
    const y = 312 - Math.sin(a) * (118 + r() * 30);
    dewFanEls.push(<circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={(1 + r() * 2).toFixed(1)} fill="#ffffff" opacity={(0.3 + r() * 0.45).toFixed(2)} />);
  }
  const beadEls: React.ReactNode[] = [];
  for (let t = 0; t <= 28; t++) {
    const ang = Math.PI - (t / 28) * Math.PI;
    beadEls.push(<circle key={`a${t}`} cx={(180 + Math.cos(ang) * 129).toFixed(1)} cy={(310 - Math.sin(ang) * 161).toFixed(1)} r={2.5} />);
  }
  for (let y = 336; y <= 748; y += 29) {
    beadEls.push(<circle key={`l${y}`} cx={51} cy={y} r={2.5} />);
    beadEls.push(<circle key={`r${y}`} cx={309} cy={y} r={2.5} />);
  }
  return {
    rivets,
    dew: <g>{dewEls}</g>,
    dewFan: <g>{dewFanEls}</g>,
    archBeads: <g fill={`url(#${uid}-brass)`}>{beadEls}</g>,
  };
}

export function TaDefs({ uid }: { uid: string }) {
  return (
    <svg className={styles.taDefs} aria-hidden="true">
      <defs>
<linearGradient id={`${uid}-wingA`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#c4ecd2"/><stop offset=".45" stopColor="#7fae94"/><stop offset=".8" stopColor="#4d7d5f"/><stop offset="1" stopColor="#d9b878"/>
            </linearGradient>
            <linearGradient id={`${uid}-wingB`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fbe3e6"/><stop offset=".5" stopColor="#dfa0a8"/><stop offset="1" stopColor="#f3e3c2"/>
            </linearGradient>
            <linearGradient id={`${uid}-glassA`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#eef7e6" stopOpacity=".85"/><stop offset=".55" stopColor="#cfe6d2" stopOpacity=".45"/><stop offset="1" stopColor="#a9cbb2" stopOpacity=".6"/>
            </linearGradient>
            <linearGradient id={`${uid}-glassB`} x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fdf6dc" stopOpacity=".9"/><stop offset=".5" stopColor="#dcefd8" stopOpacity=".4"/><stop offset="1" stopColor="#9fc4a8" stopOpacity=".55"/>
            </linearGradient>
            <linearGradient id={`${uid}-glassC`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#bcd8c2" stopOpacity=".65"/><stop offset=".6" stopColor="#e8f3da" stopOpacity=".5"/><stop offset="1" stopColor="#fff6d8" stopOpacity=".85"/>
            </linearGradient>
            <linearGradient id={`${uid}-glassD`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e4f0dc" stopOpacity=".55"/><stop offset="1" stopColor="#8fb59b" stopOpacity=".7"/>
            </linearGradient>
            <linearGradient id={`${uid}-brass`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f0d69a"/><stop offset=".45" stopColor="#b98a3e"/><stop offset=".75" stopColor="#8a6224"/><stop offset="1" stopColor="#e3c07c"/>
            </linearGradient>
            <linearGradient id={`${uid}-domeGlass`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#eef7e2" stopOpacity=".95"/><stop offset=".6" stopColor="#cfe3d2" stopOpacity=".8"/><stop offset="1" stopColor="#a9cbb2" stopOpacity=".85"/>
            </linearGradient>
            <radialGradient id={`${uid}-condense`} cx=".5" cy=".5" r=".5">
              <stop offset="0" stopColor="#ffffff" stopOpacity=".55"/><stop offset=".7" stopColor="#ffffff" stopOpacity=".22"/><stop offset="1" stopColor="#ffffff" stopOpacity="0"/>
            </radialGradient>
            <linearGradient id={`${uid}-depthGround`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#16301f" stopOpacity="0"/>
              <stop offset=".55" stopColor="#16301f" stopOpacity=".10"/>
              <stop offset="1" stopColor="#10261a" stopOpacity=".34"/>
            </linearGradient>
            <radialGradient id={`${uid}-lampGlow`} cx=".5" cy=".5" r=".5">
              <stop offset="0" stopColor="#fff3cf" stopOpacity=".95"/><stop offset=".45" stopColor="#f3d894" stopOpacity=".5"/><stop offset="1" stopColor="#f3d894" stopOpacity="0"/>
            </radialGradient>

            
            <g id={`${uid}-petalP`}>
              <path d="M0,0 C-8,-8 -9,-20 -3,-28 C-1,-31 1,-31 3,-28 C9,-20 8,-8 0,0 Z" fill="currentColor"/>
              <path d="M0,-3 C-1,-12 -1,-20 0,-27" fill="none" stroke="rgba(251,247,236,.55)" strokeWidth="1.3"/>
              <path d="M0,-8 C-3,-13 -4,-18 -4,-23 M0,-8 C3,-13 4,-18 4,-23" fill="none" stroke="rgba(251,247,236,.35)" strokeWidth="1"/>
            </g>
            
            <g id={`${uid}-bloomLayered`}>
              <g opacity=".92">
                <use href={`#${uid}-petalP`}/><use href={`#${uid}-petalP`} transform="rotate(45)"/><use href={`#${uid}-petalP`} transform="rotate(90)"/>
                <use href={`#${uid}-petalP`} transform="rotate(135)"/><use href={`#${uid}-petalP`} transform="rotate(180)"/>
                <use href={`#${uid}-petalP`} transform="rotate(225)"/><use href={`#${uid}-petalP`} transform="rotate(270)"/><use href={`#${uid}-petalP`} transform="rotate(315)"/>
              </g>
              <g opacity=".55" transform="rotate(22.5) scale(.64)">
                <use href={`#${uid}-petalP`}/><use href={`#${uid}-petalP`} transform="rotate(60)"/><use href={`#${uid}-petalP`} transform="rotate(120)"/>
                <use href={`#${uid}-petalP`} transform="rotate(180)"/><use href={`#${uid}-petalP`} transform="rotate(240)"/><use href={`#${uid}-petalP`} transform="rotate(300)"/>
              </g>
              <g stroke="#b98a3e" strokeWidth="1.2" strokeLinecap="round">
                <path d="M0,0 L-6,-7 M0,0 L0,-9 M0,0 L6,-7 M0,0 L-8,2 M0,0 L8,2 M0,0 L-4,7 M0,0 L4,7"/>
              </g>
              <g fill="#f0d69a">
                <circle cx="-6" cy="-7" r="1.9"/><circle cx="0" cy="-9" r="2.1"/><circle cx="6" cy="-7" r="1.9"/>
                <circle cx="-8" cy="2" r="1.8"/><circle cx="8" cy="2" r="1.8"/><circle cx="-4" cy="7" r="1.8"/><circle cx="4" cy="7" r="1.8"/>
              </g>
              <circle cx="0" cy="0" r="4.4" fill="#d9a441" stroke="#b98a3e" strokeWidth="1.2"/>
              <circle cx="-1.4" cy="-1.4" r="1.5" fill="#f7e3ae"/>
            </g>
            <g id={`${uid}-blossom`}><use href={`#${uid}-bloomLayered`} transform="scale(.62)"/></g>
            
            <g id={`${uid}-leaf`}>
              <path d="M0,0 C-7,-3 -12,-10 -11,-18 C-14,-20 -13,-27 -8,-29 C-10,-35 -4,-40 0,-44 C4,-40 10,-35 8,-29 C13,-27 14,-20 11,-18 C12,-10 7,-3 0,0 Z" fill="currentColor"/>
              <path d="M0,-3 L0,-40" stroke="rgba(251,247,236,.5)" strokeWidth="1.5" fill="none"/>
              <path d="M0,-12 C-4,-15 -7,-19 -8,-24 M0,-12 C4,-15 7,-19 8,-24 M0,-22 C-3,-25 -5,-28 -6,-32 M0,-22 C3,-25 5,-28 6,-32" stroke="rgba(251,247,236,.35)" strokeWidth="1.1" fill="none"/>
            </g>
            
            <g id={`${uid}-acanthus`}>
              <path d="M0,0 C-15,-3 -24,-14 -20,-26 C-27,-28 -27,-40 -18,-44 C-24,-52 -17,-63 -7,-62 C-9,-73 -2,-82 4,-88 C5,-79 12,-76 16,-68 C24,-66 27,-55 20,-49 C28,-44 27,-32 18,-29 C23,-18 14,-5 0,0 Z" fill="currentColor"/>
              <path d="M0,-4 C-10,-8 -15,-16 -12,-25 C-18,-28 -17,-37 -10,-40 C-14,-47 -9,-55 -2,-54 C-3,-63 2,-70 6,-74 C7,-66 12,-63 14,-57 C19,-54 19,-46 14,-42 C19,-37 17,-28 11,-26 C14,-16 8,-7 0,-4 Z" fill="rgba(251,247,236,.30)"/>
              <path d="M1,-5 C2,-28 3,-55 5,-82" fill="none" stroke="rgba(251,247,236,.6)" strokeWidth="2"/>
              <path d="M2,-20 C-5,-24 -10,-30 -13,-37 M2,-20 C8,-23 12,-28 15,-34 M3,-38 C-3,-42 -7,-47 -9,-53 M3,-38 C9,-41 12,-46 14,-51 M4,-56 C0,-60 -2,-64 -3,-68 M4,-56 C8,-59 10,-63 11,-67" fill="none" stroke="rgba(251,247,236,.42)" strokeWidth="1.4"/>
              <path d="M4,-88 C12,-92 20,-86 18,-78 C16,-71 8,-70 6,-76 C4,-81 9,-84 12,-81" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round"/>
            </g>
            
            <g id={`${uid}-vineScroll`}>
              <path d="M0,0 C26,-4 44,-16 46,-34 C48,-50 34,-60 22,-54 C12,-49 13,-36 22,-35 C29,-34 31,-43 25,-46" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round"/>
              <path d="M8,-2 C20,4 34,2 44,-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" opacity=".75"/>
              <use href={`#${uid}-acanthus`} transform="translate(14,-6) rotate(-38) scale(.52)"/>
              <use href={`#${uid}-acanthus`} transform="translate(34,-20) rotate(24) scale(.4)"/>
              <use href={`#${uid}-leaf`} transform="translate(44,-8) rotate(58) scale(.62)"/>
              <g fill="#b98a3e"><circle cx="24" cy="2" r="3"/><circle cx="32" cy="6" r="2.4"/><circle cx="17" cy="6" r="2.2"/></g>
              <path d="M46,-34 C52,-40 60,-40 64,-34 C58,-30 50,-30 46,-34 Z" fill="currentColor" opacity=".8"/>
            </g>
            
            <g id={`${uid}-cornerFlourish`}>
              <path d="M2,34 C2,14 14,2 34,2 L74,2 C88,2 94,12 88,19 C83,25 74,22 75,14 C76,8 83,7 85,12" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/>
              <path d="M2,34 L2,74 C2,88 12,94 19,88 C25,83 22,74 14,75 C8,76 7,83 12,85" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/>
              <use href={`#${uid}-acanthus`} transform="translate(10,10) rotate(45) scale(.62)"/>
              <use href={`#${uid}-leaf`} transform="translate(40,4) rotate(96) scale(.55)"/>
              <use href={`#${uid}-leaf`} transform="translate(4,40) rotate(-6) scale(.55)"/>
              <g fill="#b98a3e"><circle cx="58" cy="2" r="2.8"/><circle cx="2" cy="58" r="2.8"/><circle cx="26" cy="26" r="2.4"/></g>
            </g>
            
            <g id={`${uid}-medallion`}>
              <use href={`#${uid}-vineScroll`} transform="translate(-52,18) scale(-.72,.72)" color="#5f8a6d"/>
              <use href={`#${uid}-vineScroll`} transform="translate(52,18) scale(.72)" color="#5f8a6d"/>
              <circle cx="0" cy="0" r="47" fill="rgba(251,247,236,.72)" stroke={`url(#${uid}-brass)`} strokeWidth="3.4"/>
              <circle cx="0" cy="0" r="41" fill="none" stroke="#b98a3e" strokeWidth="3" strokeDasharray="0.1 7.4" strokeLinecap="round"/>
              <g color="#7fae94" opacity=".85">
                <use href={`#${uid}-petalP`} transform="translate(0,-27) scale(.42)"/><use href={`#${uid}-petalP`} transform="rotate(30) translate(0,-27) scale(.42)"/>
                <use href={`#${uid}-petalP`} transform="rotate(60) translate(0,-27) scale(.42)"/><use href={`#${uid}-petalP`} transform="rotate(90) translate(0,-27) scale(.42)"/>
                <use href={`#${uid}-petalP`} transform="rotate(120) translate(0,-27) scale(.42)"/><use href={`#${uid}-petalP`} transform="rotate(150) translate(0,-27) scale(.42)"/>
                <use href={`#${uid}-petalP`} transform="rotate(180) translate(0,-27) scale(.42)"/><use href={`#${uid}-petalP`} transform="rotate(210) translate(0,-27) scale(.42)"/>
                <use href={`#${uid}-petalP`} transform="rotate(240) translate(0,-27) scale(.42)"/><use href={`#${uid}-petalP`} transform="rotate(270) translate(0,-27) scale(.42)"/>
                <use href={`#${uid}-petalP`} transform="rotate(300) translate(0,-27) scale(.42)"/><use href={`#${uid}-petalP`} transform="rotate(330) translate(0,-27) scale(.42)"/>
              </g>
              <circle cx="0" cy="0" r="25" fill="none" stroke="#7fae94" strokeWidth="1.6"/>
              <rect x="-5" y="-52" width="10" height="10" transform="rotate(45 0 -47)" fill="#d9b878" stroke="#b98a3e" strokeWidth="1.6"/>
              <rect x="-5" y="42" width="10" height="10" transform="rotate(45 0 47)" fill="#d9b878" stroke="#b98a3e" strokeWidth="1.6"/>
            </g>
            
            <g id={`${uid}-fern`}>
              <path d="M0,0 C-2,-34 2,-68 12,-98" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
              <g fill="currentColor">
                <path d="M-1,-14 C-18,-20 -30,-32 -34,-46 C-20,-42 -7,-30 -1,-14 Z"/>
                <path d="M0,-14 C15,-22 24,-34 26,-48 C13,-42 3,-30 0,-14 Z"/>
                <path d="M0,-32 C-15,-38 -25,-49 -28,-61 C-16,-57 -5,-46 0,-32 Z"/>
                <path d="M1,-32 C14,-40 21,-50 22,-62 C11,-57 3,-46 1,-32 Z"/>
                <path d="M2,-50 C-10,-55 -18,-64 -20,-74 C-10,-70 -1,-61 2,-50 Z"/>
                <path d="M3,-50 C13,-57 18,-65 18,-75 C9,-70 4,-61 3,-50 Z"/>
                <path d="M5,-66 C-4,-70 -10,-77 -11,-85 C-3,-81 3,-74 5,-66 Z"/>
                <path d="M6,-66 C13,-72 16,-78 15,-86 C9,-81 6,-74 6,-66 Z"/>
                <path d="M12,-98 C8,-88 8,-80 11,-72 C15,-80 15,-90 12,-98 Z"/>
              </g>
              <g stroke="rgba(251,247,236,.4)" strokeWidth="1.1" fill="none">
                <path d="M-1,-16 C-12,-24 -22,-34 -29,-43 M0,-34 C-9,-41 -17,-49 -23,-58 M2,-52 C-5,-57 -11,-63 -16,-70"/>
                <path d="M0,-16 C9,-25 16,-35 21,-45 M1,-34 C8,-42 13,-50 17,-59 M3,-52 C8,-58 12,-64 15,-72"/>
              </g>
            </g>
            
            <g id={`${uid}-broadLeaf`}>
              <path d="M0,0 C-34,-6 -52,-34 -44,-64 C-54,-70 -50,-88 -34,-90 C-36,-106 -18,-118 0,-112 C18,-118 36,-106 34,-90 C50,-88 54,-70 44,-64 C52,-34 34,-6 0,0 Z" fill="currentColor"/>
              <path d="M0,-4 C-22,-12 -34,-30 -32,-52 C-40,-58 -36,-72 -24,-74 C-24,-88 -12,-98 0,-94 C12,-98 24,-88 24,-74 C36,-72 40,-58 32,-52 C34,-30 22,-12 0,-4 Z" fill="rgba(251,247,236,.22)"/>
              <path d="M0,-6 L0,-106" stroke="rgba(251,247,236,.55)" strokeWidth="2.4" fill="none"/>
              <g stroke="rgba(251,247,236,.4)" strokeWidth="1.6" fill="none">
                <path d="M0,-26 C-14,-32 -26,-44 -32,-58 M0,-26 C14,-32 26,-44 32,-58"/>
                <path d="M0,-48 C-12,-54 -22,-64 -27,-76 M0,-48 C12,-54 22,-64 27,-76"/>
                <path d="M0,-70 C-9,-75 -16,-83 -19,-92 M0,-70 C9,-75 16,-83 19,-92"/>
              </g>
              <g fill="rgba(20,44,30,.35)">
                <ellipse cx="-30" cy="-66" rx="4" ry="11" transform="rotate(38 -30 -66)"/>
                <ellipse cx="30" cy="-66" rx="4" ry="11" transform="rotate(-38 30 -66)"/>
                <ellipse cx="-22" cy="-88" rx="3.4" ry="9" transform="rotate(30 -22 -88)"/>
                <ellipse cx="22" cy="-88" rx="3.4" ry="9" transform="rotate(-30 22 -88)"/>
              </g>
            </g>
            
            <g id={`${uid}-hangBloom`}>
              <path d="M0,-46 C2,-32 2,-20 0,-10" fill="none" stroke="#416f50" strokeWidth="2.4"/>
              <use href={`#${uid}-leaf`} transform="translate(0,-30) rotate(-52) scale(.6)" color="#5f8a6d"/>
              <use href={`#${uid}-leaf`} transform="translate(1,-22) rotate(48) scale(.55)" color="#416f50"/>
              <use href={`#${uid}-bloomLayered`} transform="scale(.78)"/>
              <path d="M10,-38 C16,-30 17,-22 13,-15 C8,-20 7,-30 10,-38 Z" fill="#e8b4b8"/>
              <path d="M-12,-34 C-17,-27 -17,-20 -13,-14 C-9,-19 -9,-28 -12,-34 Z" fill="#f0c9cd"/>
            </g>
            
            <g id={`${uid}-spark`}>
              <path d="M0,-14 C2,-4 4,-2 14,0 C4,2 2,4 0,14 C-2,4 -4,2 -14,0 C-4,-2 -2,-4 0,-14 Z" fill="#fff6d8"/>
              <circle cx="0" cy="0" r="2.6" fill="#ffffff"/>
            </g>
      </defs>
    </svg>
  );
}

export function TaSky({ uid, sage }: { uid: string; sage: boolean }) {
  if (sage) {
    return (
      <svg viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={`${uid}-sageSky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f7f3df" />
            <stop offset="0.5" stopColor="#e4ecd4" />
            <stop offset="1" stopColor="#bfd2ae" />
          </linearGradient>
        </defs>
        <rect width="360" height="768" fill={`url(#${uid}-sageSky)`} />
        <circle cx="74" cy="150" r="66" fill="#fff3cf" opacity="0.8" />
        <circle cx="74" cy="150" r="34" fill="#ffe9ad" opacity="0.95" />
        <g fill="#ffffff" opacity="0.55">
          <ellipse cx="238" cy="126" rx="62" ry="17" />
          <ellipse cx="272" cy="112" rx="40" ry="14" />
          <ellipse cx="118" cy="206" rx="52" ry="13" opacity="0.7" />
        </g>
        <g fill="#9db98f" opacity="0.5">
          <ellipse cx="30" cy="520" rx="72" ry="110" />
          <ellipse cx="334" cy="512" rx="76" ry="118" />
          <ellipse cx="110" cy="556" rx="74" ry="70" />
          <ellipse cx="256" cy="556" rx="74" ry="70" />
        </g>
        <g stroke="#7d9a72" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.85">
          <path d="M196 168 q7 -7 14 0 q7 -7 14 0 M252 210 q5 -5 10 0 q5 -5 10 0 M150 118 q5 -5 10 0 q5 -5 10 0" />
        </g>
        <ellipse cx="180" cy="580" rx="230" ry="44" fill="#c3d4ae" opacity="0.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
            
            <g fill="#a8c8b4" opacity=".34">
              <ellipse cx="36" cy="430" rx="72" ry="96"/><ellipse cx="112" cy="452" rx="58" ry="72"/>
              <ellipse cx="248" cy="452" rx="58" ry="72"/><ellipse cx="326" cy="426" rx="74" ry="100"/>
              <ellipse cx="180" cy="468" rx="86" ry="52"/>
            </g>
            <g fill="#9dbfa6" opacity=".4">
              <path d="M-34,486 L-34,396 A56,72 0 0 1 78,396 L78,486 Z"/>
              <path d="M282,486 L282,384 A56,78 0 0 1 394,384 L394,486 Z"/>
            </g>
            <g stroke="#7fae94" strokeWidth="2" opacity=".38" fill="none">
              <path d="M22,486 L22,338 M-8,486 L-8,366 M52,486 L52,366 M22,338 L22,318"/>
              <path d="M338,486 L338,322 M308,486 L308,356 M368,486 L368,356 M338,322 L338,300"/>
              <path d="M-34,430 L78,430 M282,428 L394,428"/>
            </g>
            <circle cx="22" cy="312" r="5" fill="#b98a3e" opacity=".7"/><circle cx="338" cy="294" r="5" fill="#b98a3e" opacity=".7"/>
            <g stroke="#41654e" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity=".55">
              <path d="M86,150 C92,143 99,143 104,149 C109,143 116,143 122,150"/>
              <path d="M238,118 C243,112 249,112 253,117 C257,112 263,112 268,118"/>
              <path d="M196,86 C200,81 205,81 208,85 C211,81 216,81 220,86"/>
            </g>
            <ellipse cx="180" cy="500" rx="238" ry="46" fill="#b7d2ba" opacity=".55"/>
            <ellipse cx="180" cy="520" rx="200" ry="34" fill="#a9cbb2" opacity=".4"/>
    </svg>
  );
}

export function TaMid({ uid, sage }: { uid: string; sage: boolean }) {
  const { balusters, hedge, stones, topiaryL, topiaryR, beds } = gardenDetail(uid, sage);
  if (sage) {
    return (
      <svg viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
        <ellipse cx="180" cy="590" rx="120" ry="22" fill="#2c4630" opacity="0.2" />
        {/* trellis arch jauh + medali daun di atas bangku */}
        <g fill="none" stroke="#5c7a52" strokeWidth="5" strokeLinecap="round">
          <path d="M96 540 V360 C96 262 132 206 180 196 C228 206 264 262 264 360 V540" />
          <path d="M116 540 V368 C116 282 144 236 180 228 C216 236 244 282 244 368 V540" strokeWidth="3" opacity="0.75" />
          <path d="M96 330 C136 310 224 310 264 330 M96 424 C136 404 224 404 264 424" strokeWidth="2.6" opacity="0.65" />
        </g>
        <use href={`#${uid}-acanthus`} transform="translate(100,318) rotate(-30) scale(.8)" color="#5c7a52" />
        <use href={`#${uid}-acanthus`} transform="translate(260,318) rotate(30) scale(-.8,.8)" color="#4c6a44" />
        <use href={`#${uid}-bloomLayered`} transform="translate(122,252) scale(.6)" color="#d9a7a0" />
        <use href={`#${uid}-bloomLayered`} transform="translate(238,252) scale(.6)" color="#e8c8c4" />
        <use href={`#${uid}-medallion`} transform="translate(180,196) scale(.42)" />
        {/* bangku taman berdetail: bilah kayu berurat, sandaran lengkung, kaki besi */}
        <g>
          <ellipse cx="180" cy="548" rx="96" ry="15" fill="#22391f" opacity="0.3" />
          <path d="M104 452 C104 410 138 388 180 388 C222 388 256 410 256 452" fill="none" stroke="#5d452c" strokeWidth="9" strokeLinecap="round" />
          {[416, 438, 460].map((y) => (
            <g key={y}>
              <rect x="110" y={y} width="140" height="13" rx="6" fill="#7a5c3e" stroke="#5d452c" strokeWidth="1.6" />
              <path d={`M118 ${y + 6} C150 ${y + 3} 210 ${y + 9} 242 ${y + 6}`} stroke="#a98a5e" strokeWidth="1.6" fill="none" />
            </g>
          ))}
          {[122, 180, 238].map((x) => (
            <rect key={x} x={x - 5} y="404" width="10" height="86" rx="4" fill="#5d452c" />
          ))}
          <use href={`#${uid}-bloomLayered`} transform="translate(180,438) scale(.55)" color="#e8c8c4" />
          <rect x="100" y="492" width="160" height="15" rx="7" fill="#8a6a48" stroke="#5d452c" strokeWidth="1.8" />
          <path d="M110 499 H250" stroke="#c9a86a" strokeWidth="2" strokeDasharray="7 6" />
          {[116, 244].map((x) => (
            <g key={x} stroke="#3f3428" strokeWidth="7" strokeLinecap="round" fill="none">
              <path d={`M${x} 507 V542 M${x} 522 C${x + (x < 180 ? -13 : 13)} 528 ${x + (x < 180 ? -15 : 15)} 534 ${x + (x < 180 ? -17 : 17)} 542`} />
            </g>
          ))}
          <path d="M100 482 C86 474 82 460 90 450 M260 482 C274 474 278 460 270 450" stroke="#3f3428" strokeWidth="7" fill="none" strokeLinecap="round" />
        </g>
        <path d="M-12 650 C24 560 94 540 140 574 C154 586 156 628 148 672 L-12 712 Z" fill="#405c3a" />
        <path d="M372 650 C336 560 266 540 220 574 C206 586 204 628 212 672 L372 712 Z" fill="#405c3a" />
        {hedge}
        <polygon points="132,768 228,768 198,556 162,556" fill="#e6d9b8" />
        {stones}
        <path d="M-16 768 C2 690 64 640 140 634 C156 634 160 672 150 768 Z" fill="#334f36" />
        <path d="M376 768 C358 690 296 640 220 634 C204 634 200 672 210 768 Z" fill="#334f36" />
        {beds}
        <rect x="0" y="600" width="360" height="168" fill={`url(#${uid}-depthGround)`} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
<ellipse cx="180" cy="506" rx="112" ry="20" fill="#2c4f3a" opacity=".20"/>
            <ellipse cx="62" cy="604" rx="46" ry="13" fill="#2c4f3a" opacity=".22"/>
            <ellipse cx="298" cy="604" rx="46" ry="13" fill="#2c4f3a" opacity=".22"/>
            
            <g>
              
              <g opacity=".55">
                <use href={`#${uid}-fern`} transform="translate(132,462) scale(.95)" color="#416f50"/>
                <use href={`#${uid}-fern`} transform="translate(228,462) scale(-.95,.95)" color="#33583f"/>
                <use href={`#${uid}-broadLeaf`} transform="translate(158,466) rotate(-14) scale(.62)" color="#416f50"/>
                <use href={`#${uid}-broadLeaf`} transform="translate(204,466) rotate(14) scale(-.62,.62)" color="#2f5c40"/>
                <ellipse cx="180" cy="424" rx="34" ry="40" fill="#f6ecd4" opacity=".65"/>
              </g>
              
              <path d="M100,366 A80,156 0 0 1 260,366 Z" fill={`url(#${uid}-domeGlass)`}/>
              <path d="M100,366 A80,156 0 0 1 260,366" fill="none" stroke="#41654e" strokeWidth="3.6"/>
              <g fill="none" stroke="#5f8a6d" strokeWidth="2.1" opacity=".9">
                <path d="M180,210 L180,366"/>
                <path d="M146,222 C134,272 130,322 132,366"/>
                <path d="M214,222 C226,272 230,322 228,366"/>
                <path d="M118,256 C108,300 106,336 108,366"/>
                <path d="M242,256 C252,300 254,336 252,366"/>
                <path d="M108,308 A76,104 0 0 1 252,308"/>
                <path d="M124,258 A64,78 0 0 1 236,258"/>
              </g>
              <g fill="#41654e"><circle cx="180" cy="308" r="3.4"/><circle cx="132" cy="308" r="2.8"/><circle cx="228" cy="308" r="2.8"/><circle cx="180" cy="258" r="2.8"/></g>
              
              <line x1="180" y1="212" x2="180" y2="190" stroke={`url(#${uid}-brass)`} strokeWidth="3.4"/>
              <use href={`#${uid}-medallion`} transform="translate(180,176) scale(.3)"/>
              
              <rect x="98" y="360" width="164" height="13" rx="5" fill="#2c4f3a"/>
              <rect x="98" y="364" width="164" height="2.4" fill="#b98a3e" opacity=".85"/>
              <g fill="#d9b878"><circle cx="116" cy="366.5" r="2"/><circle cx="140" cy="366.5" r="2"/><circle cx="164" cy="366.5" r="2"/><circle cx="188" cy="366.5" r="2"/><circle cx="212" cy="366.5" r="2"/><circle cx="236" cy="366.5" r="2"/></g>
              
              <g>
                <g id={`${uid}-colDef`}>
                  <rect x="-6" y="0" width="12" height="96" rx="3" fill="#41654e"/>
                  <path d="M-2.6,4 L-2.6,92 M2.6,4 L2.6,92" stroke="rgba(251,247,236,.4)" strokeWidth="1.7"/>
                  <rect x="-9" y="-7" width="18" height="9" rx="3" fill="#2c4f3a"/>
                  <rect x="-9" y="94" width="18" height="9" rx="3" fill="#2c4f3a"/>
                  <circle cx="0" cy="-2.5" r="2.4" fill="#d9b878"/>
                </g>
                <use href={`#${uid}-colDef`} transform="translate(112,380)"/><use href={`#${uid}-colDef`} transform="translate(144,380)"/>
                <use href={`#${uid}-colDef`} transform="translate(216,380)"/><use href={`#${uid}-colDef`} transform="translate(248,380)"/>
              </g>
              
              <g className={`${styles.taSway} ${styles.taSway3}`}>
                <line x1="180" y1="373" x2="180" y2="398" stroke="#8a6224" strokeWidth="2.2" strokeDasharray="3 3"/>
                <circle className={styles.taLanternGlow} cx="180" cy="416" r="30" fill={`url(#${uid}-lampGlow)`}/>
                <path d="M166,400 L194,400 L188,390 L172,390 Z" fill="#2c4f3a"/>
                <path d="M168,400 L192,400 L188,434 L172,434 Z" fill="#fdf0c4" stroke="#8a6224" strokeWidth="2.2"/>
                <path d="M176,400 L175,434 M184,400 L185,434 M168,416 L191,416" stroke="#8a6224" strokeWidth="1.5"/>
                <circle cx="180" cy="417" r="6.5" fill="#f7d98a"/>
                <circle cx="180" cy="417" r="3" fill="#fff8dc"/>
                <path d="M172,434 L188,434 L180,444 Z" fill="#2c4f3a"/>
                <circle cx="180" cy="447" r="2.6" fill={`url(#${uid}-brass)`}/>
              </g>
              
              <rect x="102" y="442" width="60" height="6" rx="3" fill="#2c4f3a"/>
              <rect x="198" y="442" width="60" height="6" rx="3" fill="#2c4f3a"/>
              {balusters}
              <rect x="102" y="470" width="156" height="7" rx="3" fill="#2c4f3a"/>
              
              <rect x="96" y="477" width="168" height="11" rx="4" fill="#9a7c50"/>
              <rect x="88" y="488" width="184" height="11" rx="4" fill="#8a6f45"/>
              <rect x="80" y="499" width="200" height="12" rx="4" fill="#7a5f39"/>
              <path d="M96,482 L264,482 M88,493 L272,493 M80,505 L280,505" stroke="rgba(251,247,236,.35)" strokeWidth="1.6"/>
            </g>
            
            <path d="M-12,574 C24,498 94,480 140,514 C154,525 156,566 148,608 L-12,648 Z" fill="#33583f"/>
            <path d="M372,574 C336,498 266,480 220,514 C206,525 204,566 212,608 L372,648 Z" fill="#33583f"/>
            {hedge}
            <path d="M4,556 C38,506 92,496 128,522" fill="none" stroke="#5f8a6d" strokeWidth="7" strokeLinecap="round" opacity=".75"/>
            <path d="M356,556 C322,506 268,496 232,522" fill="none" stroke="#5f8a6d" strokeWidth="7" strokeLinecap="round" opacity=".75"/>
            
            <polygon points="132,768 228,768 198,508 162,508" fill="#e6d9b8"/>
            {stones}
            <path d="M132,768 L162,508 M228,768 L198,508" stroke="#b39b68" strokeWidth="3" fill="none"/>
            
            <g>
              <ellipse cx="62" cy="600" rx="34" ry="9" fill="#2c4f3a" opacity=".25"/>
              <path d="M62,470 C84,500 88,536 76,566 L48,566 C36,536 40,500 62,470 Z" fill="#2f5c40"/>
              <path d="M48,500 C62,490 76,492 84,502 M44,528 C60,516 78,518 86,530 M48,554 C62,544 76,546 82,554" fill="none" stroke="#7fae94" strokeWidth="3.4" strokeLinecap="round" opacity=".85"/>
              {topiaryL}
              <rect x="58" y="564" width="8" height="16" fill="#5a4632"/>
              <path d="M38,580 L86,580 L80,606 L44,606 Z" fill="#8a6224"/>
              <rect x="34" y="574" width="56" height="10" rx="4" fill={`url(#${uid}-brass)`}/>
              <use href={`#${uid}-vineScroll`} transform="translate(44,596) scale(.34)" color="#f3e3c2"/>
            </g>
            <g>
              <ellipse cx="298" cy="600" rx="34" ry="9" fill="#2c4f3a" opacity=".25"/>
              <path d="M298,470 C320,500 324,536 312,566 L284,566 C272,536 276,500 298,470 Z" fill="#2f5c40"/>
              <path d="M284,500 C298,490 312,492 320,502 M280,528 C296,516 314,518 322,530 M284,554 C298,544 312,546 318,554" fill="none" stroke="#7fae94" strokeWidth="3.4" strokeLinecap="round" opacity=".85"/>
              {topiaryR}
              <rect x="294" y="564" width="8" height="16" fill="#5a4632"/>
              <path d="M274,580 L322,580 L316,606 L280,606 Z" fill="#8a6224"/>
              <rect x="270" y="574" width="56" height="10" rx="4" fill={`url(#${uid}-brass)`}/>
              <use href={`#${uid}-vineScroll`} transform="translate(316,596) scale(-.34,.34)" color="#f3e3c2"/>
            </g>
            
            <path d="M-16,768 C2,664 64,606 140,600 C156,600 160,640 150,768 Z" fill="#2c4f3a"/>
            <path d="M376,768 C358,664 296,606 220,600 C204,600 200,640 210,768 Z" fill="#2c4f3a"/>
            {beds}
            
            <rect x="0" y="560" width="360" height="208" fill={`url(#${uid}-depthGround)`}/>
    </svg>
  );
}

function TaGlassDoor({ uid, side }: { uid: string; side: "l" | "r" }) {
  const { rivets, dew } = gateDetail(uid);
  return (
    <div className={`${styles.taDoor} ${side === "l" ? styles.taDoorL : styles.taDoorR}`} aria-hidden="true">
      <svg viewBox="0 0 122 330" preserveAspectRatio="none">
<rect x="1" y="1" width="120" height="328" fill="rgba(220,238,220,.28)"/>
              <g stroke="#2c4f3a" strokeWidth="2.4">
                <rect x="13" y="13" width="43" height="56" fill={`url(#${uid}-glassA)`}/>
                <rect x="66" y="13" width="43" height="56" fill={`url(#${uid}-glassB)`}/>
                <rect x="13" y="79" width="43" height="54" fill={`url(#${uid}-glassC)`}/>
                <rect x="66" y="79" width="43" height="54" fill={`url(#${uid}-glassA)`}/>
                <rect x="13" y="143" width="43" height="52" fill={`url(#${uid}-glassB)`}/>
                <rect x="66" y="143" width="43" height="52" fill={`url(#${uid}-glassD)`}/>
              </g>
              <g stroke="#41654e" strokeWidth="1.3" opacity=".75">
                <path d="M34,13 L34,69 M13,41 L56,41 M87,13 L87,69 M66,41 L109,41"/>
                <path d="M34,79 L34,133 M13,106 L56,106 M87,79 L87,133 M66,106 L109,106"/>
                <path d="M34,143 L34,195 M13,169 L56,169 M87,143 L87,195 M66,169 L109,169"/>
              </g>
              
              <g color="#2c4f3a" opacity=".9">
                <use href={`#${uid}-vineScroll`} transform="translate(16,128) scale(.52)"/>
                <use href={`#${uid}-vineScroll`} transform="translate(106,128) scale(-.52,.52)"/>
              </g>
              
              <rect x="4" y="202" width="114" height="16" rx="4" fill="#2c4f3a"/>
              <rect x="4" y="208" width="114" height="2.2" fill="#b98a3e"/>
              <rect x="10" y="226" width="102" height="92" rx="8" fill="#33583f" stroke="#2c4f3a" strokeWidth="3"/>
              <rect x="17" y="233" width="88" height="78" rx="6" fill="none" stroke="#b98a3e" strokeWidth="1.6" opacity=".85"/>
              <g color="#7fae94">
                <use href={`#${uid}-cornerFlourish`} transform="translate(19,235) scale(.34)"/>
                <use href={`#${uid}-cornerFlourish`} transform="translate(103,235) scale(-.34,.34)"/>
                <use href={`#${uid}-cornerFlourish`} transform="translate(19,309) scale(.34,-.34)"/>
                <use href={`#${uid}-cornerFlourish`} transform="translate(103,309) scale(-.34,-.34)"/>
              </g>
              <use href={`#${uid}-medallion`} transform="translate(61,272) scale(.58)"/>
              
              <rect x="3" y="3" width="116" height="324" fill="none" stroke="#24452f" strokeWidth="7"/>
              <rect x="9" y="9" width="104" height="312" fill="none" stroke="#b98a3e" strokeWidth="1.5" opacity=".8"/>
              {rivets}
              
              <g>
                <rect x="0" y="34" width="13" height="34" rx="4" fill={`url(#${uid}-brass)`} stroke="#8a6224" strokeWidth="1.6"/>
                <rect x="0" y="148" width="13" height="34" rx="4" fill={`url(#${uid}-brass)`} stroke="#8a6224" strokeWidth="1.6"/>
                <rect x="0" y="262" width="13" height="34" rx="4" fill={`url(#${uid}-brass)`} stroke="#8a6224" strokeWidth="1.6"/>
                <circle cx="6.5" cy="42" r="2.6" fill="#5a4632"/><circle cx="6.5" cy="60" r="2.6" fill="#5a4632"/>
                <circle cx="6.5" cy="156" r="2.6" fill="#5a4632"/><circle cx="6.5" cy="174" r="2.6" fill="#5a4632"/>
                <circle cx="6.5" cy="270" r="2.6" fill="#5a4632"/><circle cx="6.5" cy="288" r="2.6" fill="#5a4632"/>
              </g>
              
              <g>
                <circle cx="103" cy="210" r="10" fill={`url(#${uid}-brass)`} stroke="#8a6224" strokeWidth="2"/>
                <use href={`#${uid}-vineScroll`} transform="translate(88,222) scale(.3)" color="#8a6224"/>
                <circle cx="103" cy="210" r="4" fill="#5a4632"/>
                <circle className={styles.taRing} cx="103" cy="234" r="16" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="5"/>
                <circle cx="97" cy="222" r="2.6" fill="#fff3cf" opacity=".9"/>
              </g>
              
              <ellipse cx="24" cy="188" rx="26" ry="20" fill={`url(#${uid}-condense)`}/>
              <ellipse cx="100" cy="24" rx="22" ry="16" fill={`url(#${uid}-condense)`}/>
              <ellipse cx="96" cy="190" rx="24" ry="18" fill={`url(#${uid}-condense)`}/>
              {dew}
              
              <polygon className={styles.taDoorSheen} points="-30,330 60,-10 104,-10 14,330" fill="#ffffff" opacity=".34"/>
              <polygon className={styles.taDoorSheen} points="26,330 96,30 112,30 46,330" fill="#fff6d8" opacity=".22"/>
      </svg>
    </div>
  );
}

function TaVineDoor({ uid, side }: { uid: string; side: "l" | "r" }) {
  const leafAt: Array<[number, number, number, number, string]> = [
    [26, 52, -30, 0.62, "#5c7a52"], [62, 40, 18, 0.55, "#6d8a5e"], [94, 66, 34, 0.6, "#4c6a44"],
    [22, 126, -42, 0.68, "#4c6a44"], [56, 112, -8, 0.55, "#7d9a6a"], [94, 136, 40, 0.64, "#5c7a52"],
    [28, 202, -26, 0.64, "#6d8a5e"], [64, 190, 14, 0.58, "#4c6a44"], [96, 216, 44, 0.6, "#7d9a6a"],
    [24, 278, -38, 0.68, "#5c7a52"], [58, 268, 6, 0.56, "#93ad7e"], [92, 292, 36, 0.64, "#4c6a44"],
  ];
  return (
    <div className={`${styles.taDoor} ${styles.taVineDoor} ${side === "l" ? styles.taDoorL : styles.taDoorR}`} aria-hidden="true">
      <svg viewBox="0 0 122 330" preserveAspectRatio="none">
        <rect x="1" y="1" width="120" height="328" fill="rgba(247,243,223,.18)" />
        {/* sulur saling menjalin di dalam bingkai kayu: taman terlihat tembus */}
        <g fill="none" strokeLinecap="round">
          <path d="M16 330 C10 240 24 150 14 60 C10 30 16 10 24 0" stroke="#4a3a28" strokeWidth="7" />
          <path d="M106 330 C112 240 98 150 108 60 C112 30 106 10 98 0" stroke="#4a3a28" strokeWidth="7" />
          <path d="M16 330 C44 260 78 200 106 130 M106 330 C78 260 44 200 16 130 M16 200 C48 150 74 100 106 40 M106 200 C74 150 48 100 16 40" stroke="#6b543a" strokeWidth="4.4" />
          <path d="M61 330 C54 240 68 140 58 40 C56 18 60 6 64 0" stroke="#5c7a52" strokeWidth="4" />
          <path d="M8 100 C40 86 82 86 114 100 M8 242 C40 228 82 228 114 242" stroke="#5c7a52" strokeWidth="3.6" />
        </g>
        {leafAt.map(([x, y, rot, s, c], i) => (
          <use key={i} href={`#${uid}-leaf`} transform={`translate(${x},${y}) rotate(${rot}) scale(${s})`} color={c} />
        ))}
        <use href={`#${uid}-bloomLayered`} transform="translate(40,82) scale(.5)" color="#d9a7a0" />
        <use href={`#${uid}-bloomLayered`} transform="translate(84,168) scale(.58)" color="#e8c8c4" />
        <use href={`#${uid}-bloomLayered`} transform="translate(38,238) scale(.54)" color="#e3b7b0" />
        <use href={`#${uid}-bloomLayered`} transform="translate(78,308) scale(.48)" color="#f0d9c8" />
        <use href={`#${uid}-fern`} transform="translate(61,332) scale(.72)" color="#405c3a" />
        {/* bingkai kayu daun pintu + engsel + cincin kuningan kecil */}
        <rect x="3" y="3" width="116" height="324" fill="none" stroke="#5d452c" strokeWidth="8" />
        <rect x="10" y="10" width="102" height="310" fill="none" stroke="#a98a4b" strokeWidth="1.6" opacity="0.85" />
        {[44, 158, 272].map((y) => (
          <g key={y}>
            <rect x="0" y={y} width="13" height="32" rx="4" fill={`url(#${uid}-brass)`} stroke="#8a6224" strokeWidth="1.6" />
            <circle cx="6.5" cy={y + 9} r="2.5" fill="#5a4632" />
            <circle cx="6.5" cy={y + 23} r="2.5" fill="#5a4632" />
          </g>
        ))}
        <g>
          <circle cx="103" cy="166" r="9" fill={`url(#${uid}-brass)`} stroke="#8a6224" strokeWidth="2" />
          <circle cx="103" cy="166" r="3.6" fill="#5a4632" />
          <circle className={styles.taRing} cx="103" cy="188" r="14" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="4.6" />
        </g>
      </svg>
    </div>
  );
}

export function TaGate({ uid, sage }: { uid: string; sage: boolean }) {
  const { dewFan, archBeads } = gateDetail(uid);
  if (sage) {
    const archLeaves: Array<[number, number, number, number, string]> = [
      [66, 330, -48, 0.8, "#4c6a44"], [86, 246, -36, 0.85, "#5c7a52"], [122, 186, -20, 0.8, "#6d8a5e"],
      [180, 162, 0, 0.9, "#5c7a52"], [238, 186, 20, 0.8, "#6d8a5e"], [274, 246, 36, 0.85, "#5c7a52"],
      [294, 330, 48, 0.8, "#4c6a44"],
    ];
    return (
      <>
        <svg className={styles.taFacade} viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
          {[52, 294].map((x) => (
            <g key={x}>
              <rect x={x} y="300" width="14" height="468" rx="5" fill="#5d452c" />
              <path d={`M${x + 4} 312 V758 M${x + 10} 312 V758`} stroke="#7a5c3e" strokeWidth="2" />
              <path d={`M${x - 12} 768 L${x - 6} 706 H${x + 20} L${x + 26} 768 Z`} fill="#cfc4a8" stroke="#a08c62" strokeWidth="1.8" />
              <path d={`M${x - 6} 728 H${x + 20} M${x - 9} 748 H${x + 23}`} stroke="#a08c62" strokeWidth="1.6" />
            </g>
          ))}
          <g className={styles.taFanlight}>
            <g fill="none" strokeLinecap="round">
              <path d="M58 438 C58 300 110 196 180 184 C250 196 302 300 302 438" stroke="#4a3a28" strokeWidth="10" />
              <path d="M74 438 C74 312 118 220 180 210 C242 220 286 312 286 438" stroke="#5c7a52" strokeWidth="5" />
              <path d="M58 438 C92 330 136 262 180 252 C224 262 268 330 302 438" stroke="#7d9a6a" strokeWidth="3.4" />
            </g>
            {archLeaves.map(([x, y, rot, s, c], i) => (
              <use key={i} href={`#${uid}-leaf`} transform={`translate(${x},${y}) rotate(${rot}) scale(${s})`} color={c} />
            ))}
            <use href={`#${uid}-bloomLayered`} transform="translate(112,224) scale(.62)" color="#d9a7a0" />
            <use href={`#${uid}-bloomLayered`} transform="translate(248,224) scale(.62)" color="#e8c8c4" />
            <use href={`#${uid}-bloomLayered`} transform="translate(180,196) scale(.7)" color="#f0d9c8" />
            {[92, 268].map((x, i) => (
              <g key={x} className={`${styles.taSway} ${i ? styles.taSway2 : ""}`}>
                <path d={`M${x} 268 C${x - 6} 322 ${x + 6} 366 ${x} 408`} stroke="#7d9a6a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
                {[0, 1, 2, 3].map((j) => (
                  <circle key={j} cx={x + (j % 2 ? 7 : -7)} cy={294 + j * 34} r={6.5 - j} fill={j % 2 ? "#e8c8c4" : "#d9a7a0"} opacity="0.92" />
                ))}
              </g>
            ))}
            <use href={`#${uid}-medallion`} transform="translate(180,272) scale(.46)" />
            <rect x="50" y="430" width="260" height="14" rx="5" fill="#4a3a28" />
            <rect x="50" y="435" width="260" height="2.4" fill="#a98a4b" opacity="0.9" />
          </g>
          <rect x="44" y="756" width="272" height="12" fill="#4a3a28" />
        </svg>
        <TaVineDoor uid={uid} side="l" />
        <TaVineDoor uid={uid} side="r" />
      </>
    );
  }
  return (
    <>
      <svg className={styles.taFacade} viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
<defs>
              <clipPath id={`${uid}-fanClip`}><path d="M58,438 L58,312 A122,154 0 0 1 302,312 L302,438 Z"/></clipPath>
            </defs>
            
            <rect x="0" y="0" width="44" height="768" fill={`url(#${uid}-glassD)`}/>
            <rect x="316" y="0" width="44" height="768" fill={`url(#${uid}-glassD)`}/>
            <rect x="0" y="0" width="360" height="118" fill={`url(#${uid}-glassA)`} opacity=".55"/>
            <g stroke="#41654e" strokeWidth="3" opacity=".55">
              <line x1="22" y1="0" x2="22" y2="768"/><line x1="338" y1="0" x2="338" y2="768"/>
              <line x1="0" y1="150" x2="44" y2="150"/><line x1="316" y1="150" x2="360" y2="150"/>
              <line x1="0" y1="360" x2="44" y2="360"/><line x1="316" y1="360" x2="360" y2="360"/>
              <line x1="0" y1="580" x2="44" y2="580"/><line x1="316" y1="580" x2="360" y2="580"/>
              <line x1="90" y1="0" x2="90" y2="118"/><line x1="180" y1="0" x2="180" y2="118"/>
              <line x1="270" y1="0" x2="270" y2="118"/><line x1="0" y1="118" x2="360" y2="118"/>
            </g>
            
            <g id={`${uid}-fanlight`} clipPath={`url(#${uid}-fanClip)`}>
              <rect x="58" y="150" width="244" height="288" fill={`url(#${uid}-glassB)`}/>
              <path d="M180,438 L58,312 A122,154 0 0 1 112,190 Z" fill={`url(#${uid}-glassA)`}/>
              <path d="M180,438 L248,190 A122,154 0 0 1 302,312 Z" fill={`url(#${uid}-glassC)`}/>
              <path d="M180,438 L138,168 A122,154 0 0 1 222,168 Z" fill={`url(#${uid}-glassB)`}/>
              <g className={styles.taSheenDrift}>
                <polygon points="92,438 178,158 216,158 136,438" fill="#ffffff" opacity=".16"/>
                <polygon points="232,438 292,240 312,240 262,438" fill="#ffffff" opacity=".11"/>
              </g>
              <g stroke="#2c4f3a" strokeWidth="3.4" opacity=".9">
                <line x1="180" y1="438" x2="62" y2="300"/><line x1="180" y1="438" x2="104" y2="196"/>
                <line x1="180" y1="438" x2="180" y2="158"/><line x1="180" y1="438" x2="256" y2="196"/>
                <line x1="180" y1="438" x2="298" y2="300"/>
                <path d="M84,366 A104,128 0 0 1 276,366" fill="none"/>
                <path d="M116,300 A72,92 0 0 1 244,300" fill="none" strokeWidth="2.6"/>
              </g>
              <use href={`#${uid}-medallion`} transform="translate(180,300) scale(.52)"/>
              {dewFan}
            </g>
            
            <g id={`${uid}-transom`}>
              <rect x="50" y="430" width="260" height="14" rx="5" fill="#2c4f3a"/>
              <rect x="50" y="435" width="260" height="2.4" fill="#b98a3e" opacity=".9"/>
            </g>
            <rect x="44" y="756" width="272" height="12" fill="#2c4f3a"/>
      </svg>
      <TaGlassDoor uid={uid} side="l" />
      <TaGlassDoor uid={uid} side="r" />
      <svg className={styles.taFrame} viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
<path d="M44,768 L44,308 A136,168 0 0 1 316,308 L316,768" fill="none" stroke="#24452f" strokeWidth="8"/>
            <path d="M58,768 L58,312 A122,154 0 0 1 302,312 L302,768" fill="none" stroke="#b98a3e" strokeWidth="1.7" opacity=".9"/>
            {archBeads}
            <line x1="180" y1="142" x2="180" y2="122" stroke={`url(#${uid}-brass)`} strokeWidth="3.4"/>
            <use href={`#${uid}-medallion`} transform="translate(180,104) scale(.42)"/>
            <g color="#416f50">
              <use href={`#${uid}-cornerFlourish`} transform="translate(40,300) rotate(-90) scale(.62)"/>
              <use href={`#${uid}-cornerFlourish`} transform="translate(320,300) rotate(180) scale(.62)"/>
            </g>
            <path d="M46,764 C36,640 54,540 42,440 C34,368 48,316 68,268" fill="none" stroke="#416f50" strokeWidth="3.6" strokeLinecap="round"/>
            <path d="M314,764 C324,650 306,548 318,452 C326,382 312,324 292,276" fill="none" stroke="#416f50" strokeWidth="3.6" strokeLinecap="round"/>
            <g>
              <use href={`#${uid}-acanthus`} transform="translate(44,706) rotate(-34) scale(.78)" color="#416f50"/>
              <use href={`#${uid}-acanthus`} transform="translate(50,606) rotate(30) scale(.66)" color="#5f8a6d"/>
              <use href={`#${uid}-acanthus`} transform="translate(42,500) rotate(-28) scale(.8)" color="#416f50"/>
              <use href={`#${uid}-acanthus`} transform="translate(54,404) rotate(34) scale(.62)" color="#5f8a6d"/>
              <use href={`#${uid}-bloomLayered`} transform="translate(50,552) scale(.62)" color="#e8b4b8"/>
              <use href={`#${uid}-bloomLayered`} transform="translate(62,332) scale(.52)" color="#f3e3c2"/>
              <use href={`#${uid}-acanthus`} transform="translate(316,706) rotate(34) scale(-.78,.78)" color="#416f50"/>
              <use href={`#${uid}-acanthus`} transform="translate(310,606) rotate(-30) scale(-.66,.66)" color="#5f8a6d"/>
              <use href={`#${uid}-acanthus`} transform="translate(318,500) rotate(28) scale(-.8,.8)" color="#416f50"/>
              <use href={`#${uid}-acanthus`} transform="translate(306,404) rotate(-34) scale(-.62,.62)" color="#5f8a6d"/>
              <use href={`#${uid}-bloomLayered`} transform="translate(310,552) scale(.62)" color="#e8b4b8"/>
              <use href={`#${uid}-bloomLayered`} transform="translate(298,332) scale(.52)" color="#f3e3c2"/>
            </g>
      </svg>
    </>
  );
}

export function TaFore({ uid, sage }: { uid: string; sage: boolean }) {
  const { sprigs } = gardenDetail(uid, sage);
  return (
    <svg viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
<g className={styles.taSway}>
              <g stroke="#8a6224" strokeWidth="2.4" strokeDasharray="5 4" fill="none">
                <path d="M54,-4 L34,104 M54,-4 L74,104 M54,-4 L54,98"/>
              </g>
              <circle cx="54" cy="2" r="5" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="3"/>
              <use href={`#${uid}-fern`} transform="translate(38,116) rotate(-24) scale(.72)" color="#416f50"/>
              <use href={`#${uid}-fern`} transform="translate(70,116) rotate(22) scale(-.72,.72)" color="#33583f"/>
              <use href={`#${uid}-broadLeaf`} transform="translate(54,118) scale(.58)" color="#5f8a6d"/>
              <path d="M24,112 A30,26 0 0 0 84,112 Z" fill="#8a6224"/>
              <path d="M24,112 A30,26 0 0 0 84,112" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="3"/>
              <rect x="20" y="104" width="68" height="11" rx="5" fill={`url(#${uid}-brass)`}/>
              <use href={`#${uid}-vineScroll`} transform="translate(34,132) rotate(90) scale(.4)" color="#f3e3c2"/>
              <path d="M34,128 C26,172 38,214 28,258" fill="none" stroke="#416f50" strokeWidth="2.8" strokeLinecap="round"/>
              <path d="M74,128 C82,168 68,206 80,246" fill="none" stroke="#416f50" strokeWidth="2.8" strokeLinecap="round"/>
              <use href={`#${uid}-acanthus`} transform="translate(31,178) rotate(-36) scale(.52)" color="#5f8a6d"/>
              <use href={`#${uid}-acanthus`} transform="translate(34,226) rotate(28) scale(.46)" color="#416f50"/>
              <use href={`#${uid}-acanthus`} transform="translate(76,176) rotate(36) scale(-.52,.52)" color="#5f8a6d"/>
              <use href={`#${uid}-acanthus`} transform="translate(74,220) rotate(-28) scale(-.46,.46)" color="#416f50"/>
              <use href={`#${uid}-hangBloom`} transform="translate(44,104) scale(.8)" color="#e8b4b8"/>
              <use href={`#${uid}-hangBloom`} transform="translate(66,92) scale(.66)" color="#f3e3c2"/>
            </g>
            
            <g className={`${styles.taSway} ${styles.taSway2}`}>
              <g stroke="#8a6224" strokeWidth="2.4" strokeDasharray="5 4" fill="none">
                <path d="M306,-4 L286,82 M306,-4 L326,82 M306,-4 L306,76"/>
              </g>
              <circle cx="306" cy="2" r="5" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="3"/>
              <use href={`#${uid}-fern`} transform="translate(290,94) rotate(-22) scale(.68)" color="#33583f"/>
              <use href={`#${uid}-fern`} transform="translate(322,94) rotate(24) scale(-.68,.68)" color="#416f50"/>
              <use href={`#${uid}-broadLeaf`} transform="translate(306,96) scale(.54)" color="#5f8a6d"/>
              <path d="M277,90 A29,25 0 0 0 335,90 Z" fill="#8a6224"/>
              <path d="M277,90 A29,25 0 0 0 335,90" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="3"/>
              <rect x="273" y="82" width="66" height="11" rx="5" fill={`url(#${uid}-brass)`}/>
              <use href={`#${uid}-vineScroll`} transform="translate(326,110) rotate(90) scale(-.4,.4)" color="#f3e3c2"/>
              <path d="M286,106 C278,146 290,184 280,224" fill="none" stroke="#416f50" strokeWidth="2.8" strokeLinecap="round"/>
              <path d="M326,106 C334,142 322,176 332,212" fill="none" stroke="#416f50" strokeWidth="2.8" strokeLinecap="round"/>
              <use href={`#${uid}-acanthus`} transform="translate(283,152) rotate(-36) scale(.5)" color="#5f8a6d"/>
              <use href={`#${uid}-acanthus`} transform="translate(286,196) rotate(28) scale(.44)" color="#416f50"/>
              <use href={`#${uid}-acanthus`} transform="translate(328,150) rotate(36) scale(-.5,.5)" color="#5f8a6d"/>
              <use href={`#${uid}-hangBloom`} transform="translate(296,82) scale(.76)" color="#e8b4b8"/>
              <use href={`#${uid}-hangBloom`} transform="translate(318,70) scale(.62)" color="#f3e3c2"/>
            </g>
            
            <g>
              <g className={styles.taSwayB}><use href={`#${uid}-fern`} transform="translate(16,776) rotate(-30) scale(1.9)" color="#24452f"/></g>
              <g className={`${styles.taSwayB} ${styles.taSway2}`}><use href={`#${uid}-broadLeaf`} transform="translate(58,780) rotate(-14) scale(1.5)" color="#2f5c40"/></g>
              <g className={`${styles.taSwayB} ${styles.taSway3}`}><use href={`#${uid}-acanthus`} transform="translate(104,782) rotate(6) scale(1.35)" color="#416f50"/></g>
              <g className={`${styles.taSwayB} ${styles.taSway4}`}><use href={`#${uid}-fern`} transform="translate(-6,716) rotate(-56) scale(1.35)" color="#33583f"/></g>
              <g className={`${styles.taSwayB} ${styles.taSway2}`}><use href={`#${uid}-broadLeaf`} transform="translate(128,784) rotate(20) scale(1.05)" color="#33583f"/></g>
              <use href={`#${uid}-hangBloom`} transform="translate(56,706) scale(1.05)" color="#dfa0a8"/>
              <use href={`#${uid}-hangBloom`} transform="translate(102,736) scale(.85)" color="#f3e3c2"/>
              <use href={`#${uid}-bloomLayered`} transform="translate(20,748) scale(.9)" color="#e8b4b8"/>
              <use href={`#${uid}-bloomLayered`} transform="translate(140,756) scale(.7)" color="#f0c9cd"/>
            </g>
            
            <g>
              <g className={`${styles.taSwayB} ${styles.taSway3}`}><use href={`#${uid}-fern`} transform="translate(344,776) rotate(30) scale(-1.9,1.9)" color="#24452f"/></g>
              <g className={`${styles.taSwayB} ${styles.taSway4}`}><use href={`#${uid}-broadLeaf`} transform="translate(302,780) rotate(14) scale(-1.5,1.5)" color="#2f5c40"/></g>
              <g className={styles.taSwayB}><use href={`#${uid}-acanthus`} transform="translate(256,782) rotate(-6) scale(-1.35,1.35)" color="#416f50"/></g>
              <g className={`${styles.taSwayB} ${styles.taSway2}`}><use href={`#${uid}-fern`} transform="translate(366,716) rotate(56) scale(-1.35,1.35)" color="#33583f"/></g>
              <g className={`${styles.taSwayB} ${styles.taSway3}`}><use href={`#${uid}-broadLeaf`} transform="translate(232,784) rotate(-20) scale(-1.05,1.05)" color="#33583f"/></g>
              <use href={`#${uid}-hangBloom`} transform="translate(304,706) scale(1.05)" color="#dfa0a8"/>
              <use href={`#${uid}-hangBloom`} transform="translate(258,736) scale(.85)" color="#f3e3c2"/>
              <use href={`#${uid}-bloomLayered`} transform="translate(340,748) scale(.9)" color="#e8b4b8"/>
              <use href={`#${uid}-bloomLayered`} transform="translate(220,756) scale(.7)" color="#f0c9cd"/>
            </g>
            {sprigs}
    </svg>
  );
}

export function TaForeNear({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 360 768" preserveAspectRatio="xMidYMid slice">
<g className={styles.taSwayB}><use href={`#${uid}-broadLeaf`} transform="translate(-38,800) rotate(-34) scale(3.1)" color="#173524"/></g>
            <g className={`${styles.taSwayB} ${styles.taSway3}`}><use href={`#${uid}-fern`} transform="translate(6,806) rotate(-18) scale(3.4)" color="#1d3a2a"/></g>
            <g className={`${styles.taSwayB} ${styles.taSway2}`}><use href={`#${uid}-broadLeaf`} transform="translate(398,800) rotate(34) scale(-3.1,3.1)" color="#173524"/></g>
            <g className={`${styles.taSwayB} ${styles.taSway4}`}><use href={`#${uid}-fern`} transform="translate(354,806) rotate(18) scale(-3.4,3.4)" color="#1d3a2a"/></g>
            <g className={styles.taSway}><use href={`#${uid}-broadLeaf`} transform="translate(-74,-44) rotate(158) scale(2.05)" color="#1d3a2a"/></g>
            <g className={`${styles.taSway} ${styles.taSway2}`}><use href={`#${uid}-broadLeaf`} transform="translate(434,-44) rotate(-158) scale(-2.05,2.05)" color="#1d3a2a"/></g>
            <use href={`#${uid}-bloomLayered`} transform="translate(18,724) scale(1.7)" color="#c98a94"/>
            <use href={`#${uid}-bloomLayered`} transform="translate(342,724) scale(1.7)" color="#c98a94"/>
            <use href={`#${uid}-hangBloom`} transform="translate(-6,300) scale(1.9)" color="#d98f9c"/>
            <use href={`#${uid}-hangBloom`} transform="translate(366,300) scale(1.9)" color="#d98f9c"/>
    </svg>
  );
}

export function TaButterflyProto({ uid, far }: { uid: string; far?: boolean }) {
  return (
    <div className={`${styles.taBfly} ${far ? styles.taBflyFar : styles.taBflyMain}`} aria-hidden="true">
{far ? (<><div className={styles.taBob}>
            <svg viewBox="0 0 72 56">
              <g className={styles.taWingL}>
                <path d="M35,24 C20,4 4,4 5,17 C6,29 22,31 35,29 Z" fill={`url(#${uid}-wingB)`} stroke="#a86a74" strokeWidth="1.6"/>
                <path d="M35,31 C20,30 9,37 13,47 C17,56 31,47 35,38 Z" fill={`url(#${uid}-wingB)`} stroke="#a86a74" strokeWidth="1.6"/>
                <g stroke="rgba(120,70,80,.5)" strokeWidth="1.1" fill="none">
                  <path d="M34,25 C24,16 14,11 6,12 M34,27 C23,24 13,23 6,20 M34,33 C25,35 17,40 14,46 M34,36 C27,42 21,47 16,49"/>
                </g>
                <circle cx="16" cy="17" r="4.6" fill="#fbf7ec" opacity=".9"/><circle cx="16" cy="17" r="2.7" fill="#c98a94"/><circle cx="16" cy="17" r="1.2" fill="#5a4632"/>
                <circle cx="20" cy="42" r="3.2" fill="#fbf7ec" opacity=".85"/><circle cx="20" cy="42" r="1.7" fill="#c98a94"/>
                <g fill="#fbf7ec" opacity=".8"><circle cx="8" cy="10" r="1.6"/><circle cx="15" cy="7" r="1.6"/><circle cx="23" cy="8" r="1.5"/></g>
              </g>
              <g className={styles.taWingR}>
                <path d="M37,24 C52,4 68,4 67,17 C66,29 50,31 37,29 Z" fill={`url(#${uid}-wingB)`} stroke="#a86a74" strokeWidth="1.6"/>
                <path d="M37,31 C52,30 63,37 59,47 C55,56 41,47 37,38 Z" fill={`url(#${uid}-wingB)`} stroke="#a86a74" strokeWidth="1.6"/>
                <g stroke="rgba(120,70,80,.5)" strokeWidth="1.1" fill="none">
                  <path d="M38,25 C48,16 58,11 66,12 M38,27 C49,24 59,23 66,20 M38,33 C47,35 55,40 58,46 M38,36 C45,42 51,47 56,49"/>
                </g>
                <circle cx="56" cy="17" r="4.6" fill="#fbf7ec" opacity=".9"/><circle cx="56" cy="17" r="2.7" fill="#c98a94"/><circle cx="56" cy="17" r="1.2" fill="#5a4632"/>
                <circle cx="52" cy="42" r="3.2" fill="#fbf7ec" opacity=".85"/><circle cx="52" cy="42" r="1.7" fill="#c98a94"/>
                <g fill="#fbf7ec" opacity=".8"><circle cx="64" cy="10" r="1.6"/><circle cx="57" cy="7" r="1.6"/><circle cx="49" cy="8" r="1.5"/></g>
              </g>
              <g stroke="#5a4632" strokeWidth="1.4" strokeLinecap="round" fill="none">
                <path d="M33,38 L27,46 M39,38 L45,46 M33,32 L26,36 M39,32 L46,36"/>
              </g>
              <ellipse cx="36" cy="31" rx="3.6" ry="13" fill="#5a4632"/>
              <path d="M32.8,26 L39.2,26 M32.6,32 L39.4,32 M33,38 L39,38" stroke="rgba(251,247,236,.45)" strokeWidth="1.3"/>
              <circle cx="36" cy="15" r="4" fill="#5a4632"/>
              <circle cx="34.4" cy="14" r="1.1" fill="#fbf7ec"/><circle cx="37.6" cy="14" r="1.1" fill="#fbf7ec"/>
              <path d="M34.6,12 C29,5 24,3 19,4 M37.4,12 C43,5 48,3 53,4" fill="none" stroke="#5a4632" strokeWidth="1.7" strokeLinecap="round"/>
              <circle cx="19" cy="4" r="2.2" fill="#c98a94"/><circle cx="53" cy="4" r="2.2" fill="#c98a94"/>
            </svg>
          </div></>) : (<><div className={styles.taBob}>
            <svg viewBox="0 0 72 56">
              <g className={styles.taWingL}>
                <path d="M35,24 C20,4 4,4 5,17 C6,29 22,31 35,29 Z" fill={`url(#${uid}-wingA)`} stroke="#33583f" strokeWidth="1.7"/>
                <path d="M35,31 C20,30 9,37 13,47 C17,56 31,47 35,38 Z" fill={`url(#${uid}-wingA)`} stroke="#33583f" strokeWidth="1.7"/>
                <g stroke="rgba(36,69,47,.55)" strokeWidth="1.15" fill="none">
                  <path d="M34,25 C24,16 14,11 6,12 M34,26 C24,21 14,18 6,18 M34,28 C23,27 13,25 7,23"/>
                  <path d="M34,33 C25,35 17,40 14,46 M34,36 C27,42 21,47 16,49 M34,34 C26,38 20,43 17,48"/>
                </g>
                <circle cx="16" cy="17" r="5.2" fill="#fbf7ec" opacity=".92"/><circle cx="16" cy="17" r="3.4" fill="#d9b878"/><circle cx="16" cy="17" r="1.7" fill="#33583f"/><circle cx="14.8" cy="15.8" r=".8" fill="#ffffff"/>
                <circle cx="20" cy="42" r="3.6" fill="#fbf7ec" opacity=".88"/><circle cx="20" cy="42" r="2" fill="#7fae94"/><circle cx="20" cy="42" r=".9" fill="#33583f"/>
                <g fill="#fbf7ec" opacity=".85"><circle cx="8" cy="10" r="1.7"/><circle cx="15" cy="7" r="1.7"/><circle cx="23" cy="8" r="1.6"/><circle cx="29" cy="12" r="1.4"/></g>
              </g>
              <g className={styles.taWingR}>
                <path d="M37,24 C52,4 68,4 67,17 C66,29 50,31 37,29 Z" fill={`url(#${uid}-wingA)`} stroke="#33583f" strokeWidth="1.7"/>
                <path d="M37,31 C52,30 63,37 59,47 C55,56 41,47 37,38 Z" fill={`url(#${uid}-wingA)`} stroke="#33583f" strokeWidth="1.7"/>
                <g stroke="rgba(36,69,47,.55)" strokeWidth="1.15" fill="none">
                  <path d="M38,25 C48,16 58,11 66,12 M38,26 C48,21 58,18 66,18 M38,28 C49,27 59,25 65,23"/>
                  <path d="M38,33 C47,35 55,40 58,46 M38,36 C45,42 51,47 56,49 M38,34 C46,38 52,43 55,48"/>
                </g>
                <circle cx="56" cy="17" r="5.2" fill="#fbf7ec" opacity=".92"/><circle cx="56" cy="17" r="3.4" fill="#d9b878"/><circle cx="56" cy="17" r="1.7" fill="#33583f"/><circle cx="54.8" cy="15.8" r=".8" fill="#ffffff"/>
                <circle cx="52" cy="42" r="3.6" fill="#fbf7ec" opacity=".88"/><circle cx="52" cy="42" r="2" fill="#7fae94"/><circle cx="52" cy="42" r=".9" fill="#33583f"/>
                <g fill="#fbf7ec" opacity=".85"><circle cx="64" cy="10" r="1.7"/><circle cx="57" cy="7" r="1.7"/><circle cx="49" cy="8" r="1.6"/><circle cx="43" cy="12" r="1.4"/></g>
              </g>
              <g stroke="#2c4f3a" strokeWidth="1.4" strokeLinecap="round" fill="none">
                <path d="M33,38 L27,46 M39,38 L45,46 M33,32 L26,36 M39,32 L46,36"/>
              </g>
              <ellipse cx="36" cy="31" rx="3.6" ry="13" fill="#2c4f3a"/>
              <path d="M32.8,26 L39.2,26 M32.6,32 L39.4,32 M33,38 L39,38" stroke="rgba(217,184,120,.65)" strokeWidth="1.3"/>
              <circle cx="36" cy="15" r="4" fill="#2c4f3a"/>
              <circle cx="34.4" cy="14" r="1.1" fill="#fbf7ec"/><circle cx="37.6" cy="14" r="1.1" fill="#fbf7ec"/>
              <path d="M34.6,12 C29,5 24,3 19,4 M37.4,12 C43,5 48,3 53,4" fill="none" stroke="#2c4f3a" strokeWidth="1.7" strokeLinecap="round"/>
              <circle cx="19" cy="4" r="2.3" fill={`url(#${uid}-brass)`}/><circle cx="53" cy="4" r="2.3" fill={`url(#${uid}-brass)`}/>
            </svg>
          </div></>)}
    </div>
  );
}

export function TaPanelRings({ uid, sage }: { uid: string; sage: boolean }) {
  if (sage) {
    return (
      <svg className={styles.taPanelRings} viewBox="0 0 300 389" preserveAspectRatio="none" aria-hidden="true">
        <path className={styles.taRingDraw} pathLength={100} strokeDasharray={100} strokeDashoffset={100} d="M150 8 C198 38 262 96 275 180 C287 256 246 344 184 380 C164 392 136 392 116 380 C54 344 13 256 25 180 C38 96 102 38 150 8 Z" fill="none" stroke="#5c7a52" strokeWidth="2.8" />
        <path className={styles.taBeads} d="M150 22 C192 50 248 102 260 180 C271 248 235 330 179 363 C161 374 139 374 121 363 C65 330 29 248 40 180 C52 102 108 50 150 22 Z" fill="none" stroke="#a98a4b" strokeWidth="3.2" strokeDasharray="0.1 6.2" strokeLinecap="round" />
        <path d="M150 36 C184 62 234 110 245 180 C255 240 224 314 174 345 C159 355 141 355 126 345 C76 314 45 240 55 180 C66 110 116 62 150 36 Z" fill="none" stroke="#93ad7e" strokeWidth="1.8" strokeDasharray="5 4" opacity="0.9" />
        <g transform="translate(150 8)">
          <path d="M0 16 C-15 3 -17 -17 -6 -32 C-2 -21 2 -21 6 -32 C17 -17 15 3 0 16 Z" fill="#5c7a52" stroke="#a98a4b" strokeWidth="1.6" />
          <path d="M0 14 V-26" stroke="#334f36" strokeWidth="1.8" strokeLinecap="round" />
        </g>
        <g color="#7d9a6a">
          <use className={styles.taFlourishIn} href={`#${uid}-cornerFlourish`} transform="translate(36,58) rotate(-34) scale(.6)" />
          <use className={styles.taFlourishIn} href={`#${uid}-cornerFlourish`} transform="translate(264,58) rotate(34) scale(-.6,.6)" />
          <use className={styles.taFlourishIn} href={`#${uid}-cornerFlourish`} transform="translate(40,338) rotate(30) scale(.6,-.6)" />
          <use className={styles.taFlourishIn} href={`#${uid}-cornerFlourish`} transform="translate(260,338) rotate(-30) scale(-.6,-.6)" />
        </g>
        <use href={`#${uid}-bloomLayered`} transform="translate(150,384) scale(.5)" color="#d9a7a0" />
      </svg>
    );
  }
  return (
    <div className={styles.taPanelRings} aria-hidden="true">
<svg viewBox="0 0 300 389">
              <ellipse className={styles.taRingDraw} id={`${uid}-ringOuter`} cx="150" cy="194.5" rx="146" ry="190" fill="none" stroke={`url(#${uid}-brass)`} strokeWidth="2.8" pathLength="100" strokeDasharray="100" strokeDashoffset="100" transform="rotate(-90 150 194.5)"/>
              <ellipse className={styles.taBeads} cx="150" cy="194.5" rx="140.5" ry="184.5" fill="none" stroke="#b98a3e" strokeWidth="3.2" strokeDasharray="0.1 6.2" strokeLinecap="round"/>
              <ellipse className={styles.taRingDraw} id={`${uid}-ringInner`} cx="150" cy="194.5" rx="134" ry="178" fill="none" stroke="#7fae94" strokeWidth="1.5" opacity=".65" pathLength="100" strokeDasharray="100" strokeDashoffset="100" transform="rotate(-90 150 194.5)"/>
              <ellipse className={styles.taBeads} cx="150" cy="194.5" rx="129" ry="173" fill="none" stroke="#d9b878" strokeWidth="2" strokeDasharray="5 4" opacity=".8"/>
              <g className={styles.taCardinal} fill="#d9b878" stroke="#b98a3e" strokeWidth="1.7">
                <rect x="143" y="-3" width="14" height="14" transform="rotate(45 150 4)"/>
                <rect x="143" y="378" width="14" height="14" transform="rotate(45 150 385)"/>
                <rect x="-3" y="187.5" width="14" height="14" transform="rotate(45 4 194.5)"/>
                <rect x="289" y="187.5" width="14" height="14" transform="rotate(45 296 194.5)"/>
              </g>
              <g className={styles.taCardinal} fill="#fbf7ec"><circle cx="150" cy="4" r="2.2"/><circle cx="150" cy="385" r="2.2"/><circle cx="4" cy="194.5" r="2.2"/><circle cx="296" cy="194.5" r="2.2"/></g>
              <g color="#5f8a6d">
                <use className={styles.taFlourishIn} href={`#${uid}-cornerFlourish`} transform="translate(34,26) rotate(-32) scale(.66)"/>
                <use className={styles.taFlourishIn} href={`#${uid}-cornerFlourish`} transform="translate(266,26) rotate(32) scale(-.66,.66)"/>
                <use className={styles.taFlourishIn} href={`#${uid}-cornerFlourish`} transform="translate(34,363) rotate(32) scale(.66,-.66)"/>
                <use className={styles.taFlourishIn} href={`#${uid}-cornerFlourish`} transform="translate(266,363) rotate(-32) scale(-.66,-.66)"/>
              </g>
            </svg>
    </div>
  );
}

export function TaMedallion({ uid, className }: { uid: string; className?: string }) {
  return (
    <svg className={className} viewBox="-72 -72 144 144" aria-hidden="true">
      <use href={`#${uid}-medallion`} />
    </svg>
  );
}

export function TaVineDivider({ uid, className }: { uid: string; className?: string }) {
  return (
    <svg className={className} viewBox="-70 -30 140 42" aria-hidden="true">
      <use href={`#${uid}-vineScroll`} transform="translate(-64,8) scale(.85)" color="#b98a3e" />
      <use href={`#${uid}-vineScroll`} transform="translate(64,8) scale(-.85,.85)" color="#b98a3e" />
      <rect x="-5" y="-13" width="10" height="10" transform="rotate(45 0 -8)" fill="#d9b878" stroke="#b98a3e" strokeWidth="1.6" />
    </svg>
  );
}

export function TaCorner({ uid, className }: { uid: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <use href={`#${uid}-cornerFlourish`} color="#b98a3e" />
    </svg>
  );
}
