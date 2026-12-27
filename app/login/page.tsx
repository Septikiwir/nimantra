import type { Metadata } from "next";
import LoginForm from "./LoginForm";

/**
 * Halaman masuk pengguna (dari navbar "Masuk"): khusus vendor dan
 * pengguna terdaftar. Login admin lewat /admin.
 */
export default function LoginPage() {
  return <LoginForm variant="user" />;
}

/** Login selalu noindex,nofollow dari kode (Fase 2 SEO CMS). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};
