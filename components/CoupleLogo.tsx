"use client";
import Image from "next/image";
import type { CSSProperties } from "react";
import { coupleInitials, monogramTheme, resolveLogoMode, type LogoMode } from "@/lib/monogram";
/** Logo pasangan semua 22 template: Upload menampilkan berkas di slot monogram tema; Otomatis inisial tumpuk tanpa &, tanpa latar, font/warna/ornamen per tema. */
export default function CoupleLogo({logo,mode,groomName,brideName,theme,height=64,color,className,style}:{
  logo?:string; mode?:LogoMode; groomName?:string; brideName?:string; theme:string;
  height?:number|string; color?:string; className?:string; style?:CSSProperties;
}) {
  const t=monogramTheme(theme); const h=typeof height==="number"?`${height}px`:height;
  if (logo && resolveLogoMode(mode, logo) === "upload") {
    return <Image src={logo} alt="Logo" width={0} height={0} sizes="240px" className={className} data-logo-mode="upload" data-monogram-theme={theme} style={{height:h,width:"auto",maxWidth:"100%",objectFit:"contain",...style}} />;
  }
  const [first,second]=coupleInitials(groomName,brideName); if(!first&&!second) return null;
  const ornament:CSSProperties={position:"absolute",left:"50%",bottom:"-0.08em",width:"0.16em",height:"0.16em",transform:"translateX(-50%)",background:t.accent,borderRadius:t.ornament==="ring"?"50%":t.ornament==="leaf"?"0 60% 0 60%":t.ornament==="arch"?"50% 50% 0 0":"1px",...(t.ornament==="diamond"||t.ornament==="star"?{transform:"translateX(-50%) rotate(45deg)"}:{}),...(t.ornament==="wave"?{width:"0.42em",height:"0.07em",borderRadius:"999px"}:{})};
  return (<span role="img" aria-label={`Logo monogram ${first}${second}`} data-logo-mode="auto" data-monogram-theme={theme} className={className} style={{position:"relative",display:"inline-block",width:`calc(${h} * 1.18)`,height:h,color:color||t.color,fontFamily:t.fontFamily,lineHeight:1,fontSize:`calc(${h} * 0.84)`,textShadow:color==="#fff"?"0 1px 10px rgba(0,0,0,0.35)":"none",...style}}>
    <span aria-hidden="true" style={{position:"absolute",left:0,top:"-0.04em"}}>{first}</span>
    <span aria-hidden="true" style={{position:"absolute",right:0,bottom:"-0.2em"}}>{second}</span>
    <span aria-hidden="true" data-monogram-ornament={t.ornament} style={ornament} /></span>);
}
