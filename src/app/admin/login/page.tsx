import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { isAdminAuthenticated } from "@/lib/session";

export const metadata = {
  title: "Admin sign in · Wedding invitation",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  if (await isAdminAuthenticated()) redirect("/admin");
  return (
    <main className="admin-login-page">
      <Link className="admin-brand" href="/">
        <span className="admin-brand-mark">a</span>
        <span>Wedding <i>invitation</i></span>
      </Link>
      <section className="admin-login-card">
        <p className="admin-kicker">Private access</p>
        <h1>Welcome back</h1>
        <p className="admin-login-intro">Sign in to update your wedding invitation and guest replies.</p>
        <AdminLoginForm />
        <Link className="admin-back-link" href="/"><FiArrowLeft aria-hidden /> View invitation</Link>
      </section>
      <p className="admin-login-footer">Made with love, for one very special day.</p>
    </main>
  );
}
