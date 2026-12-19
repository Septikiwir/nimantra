import LoginForm from "./LoginForm";

/**
 * Halaman masuk pengguna (dari navbar "Masuk"): akun pribadi, vendor,
 * dan trial. Login admin tidak lewat sini — admin masuk lewat /admin.
 */
export default function LoginPage() {
  return <LoginForm variant="user" />;
}
