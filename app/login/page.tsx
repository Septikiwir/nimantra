import LoginForm from "./LoginForm";

/**
 * Halaman masuk pengguna (dari navbar "Masuk"): khusus vendor dan
 * pengguna terdaftar. Login admin lewat /admin.
 */
export default function LoginPage() {
  return <LoginForm variant="user" />;
}
