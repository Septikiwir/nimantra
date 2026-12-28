// Encoding path objek untuk canonical URI SigV4 R2/S3.
// encodeURIComponent saja tidak cukup: ia membiarkan ! ' ( ) * apa
// adanya, padahal SigV4 hanya mengecualikan karakter unreserved
// A-Za-z0-9 - _ . ~ dari percent-encoding. Server meng-encode ulang
// tanda kurung saat memverifikasi tanda tangan, sehingga canonical
// URI yang ditandatangani berbeda dan request ditolak HTTP 403
// (terjadi pada DELETE file musik lama ber-spasi dan bertanda
// kurung, 2026-12-28). Spasi menjadi %20, kurung menjadi %28/%29.

export function encodeR2PathSegment(segment: string): string {
  return encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

export function encodeR2ObjectPath(path: string): string {
  return path.split("/").map(encodeR2PathSegment).join("/");
}
