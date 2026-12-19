/**
 * Sel CSV aman: kutip selalu, kutip ganda digandakan, dan awalan
 * = + - @ (formula spreadsheet, termasuk setelah spasi/tab) dari
 * teks publik seperti nama/pesan tamu dinetralkan dengan apostrof
 * agar tidak dieksekusi Excel/Sheets saat berkas dibuka.
 */
export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^\s*[=+\-@]/.test(text) || /^[\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
