import { parseCmsBlocks } from "@/lib/blog-seo";
import styles from "./page.module.css";

// Badan teks CMS adalah teks polos: tanpa HTML mentah, sehingga copy
// dari CMS aman dan terstruktur rapi (## subjudul, - daftar, 1. urutan,
// > kutipan, ![alt](url "caption") foto dari storage Nimantra).
export default function CmsBody({ body }: { body: string }) {
  const blocks = parseCmsBlocks(body);

  return (
    <div className={styles.partnerBody}>
      {blocks.map((block, i) => {
        if (block.type === "h2") {
          return (
            <h2 key={i} id={block.id}>
              {block.text}
            </h2>
          );
        }
        if (block.type === "h3") {
          return (
            <h3 key={i} id={block.id}>
              {block.text}
            </h3>
          );
        }
        if (block.type === "blockquote") {
          return (
            <blockquote key={i}>
              <p>{block.text}</p>
            </blockquote>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={i}>
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={i}>
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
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
        return <p key={i}>{block.text}</p>;
      })}
    </div>
  );
}
