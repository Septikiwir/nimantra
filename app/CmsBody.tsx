import React from "react";
import Link from "next/link";
import { parseCmsBlocks, parseInlineCms } from "@/lib/blog-seo";
import styles from "./page.module.css";

function InlineCmsText({ text }: { text: string }) {
  return (
    <>
      {parseInlineCms(text).map((token, idx) => {
        if (token.type === "bold") return <strong key={idx}>{token.text}</strong>;
        if (token.type === "italic") return <em key={idx}>{token.text}</em>;
        if (token.type === "link") {
          if (token.external) {
            return (
              <a
                key={idx}
                href={token.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {token.label}
              </a>
            );
          }
          return (
            <Link key={idx} href={token.href}>
              {token.label}
            </Link>
          );
        }
        return <React.Fragment key={idx}>{token.text}</React.Fragment>;
      })}
    </>
  );
}

// Badan teks CMS adalah teks polos: tanpa HTML mentah, sehingga copy
// dari CMS aman dan terstruktur rapi (## subjudul, - daftar, 1. urutan,
// > kutipan, **tebal**, *miring*, [teks](tujuan), ![alt](url "caption")).
export default function CmsBody({ body }: { body: string }) {
  const blocks = parseCmsBlocks(body);

  return (
    <div className={styles.partnerBody}>
      {blocks.map((block, i) => {
        if (block.type === "h2") {
          return (
            <h2 key={i} id={block.id}>
              <InlineCmsText text={block.text} />
            </h2>
          );
        }
        if (block.type === "h3") {
          return (
            <h3 key={i} id={block.id}>
              <InlineCmsText text={block.text} />
            </h3>
          );
        }
        if (block.type === "blockquote") {
          return (
            <blockquote key={i}>
              <p>
                <InlineCmsText text={block.text} />
              </p>
            </blockquote>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={i}>
              {block.items.map((item, j) => (
                <li key={j}>
                  <InlineCmsText text={item} />
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={i}>
              {block.items.map((item, j) => (
                <li key={j}>
                  <InlineCmsText text={item} />
                </li>
              ))}
            </ol>
          );
        }
        if (block.type === "image") {
          return (
            <figure key={i}>
              {/* Foto sudah WebP terkompresi dari jalur upload; img polos
                  menghindari optimizer mengunduh ulang dari storage. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={block.src} alt={block.alt} loading="lazy" decoding="async" />
              {block.caption && <figcaption>{block.caption}</figcaption>}
            </figure>
          );
        }
        return (
          <p key={i}>
            <InlineCmsText text={block.text} />
          </p>
        );
      })}
    </div>
  );
}
