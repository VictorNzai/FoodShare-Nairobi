import "@/app/styles/auth.css";
import Link from "next/link";
import { Logo, PillArrow } from "@/components/ui/icon";

export default function NotFound() {
  return (
    <main className="auth" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section className="panel auth-panel">
        <div className="auth-top">
          <Link href="/" className="auth-logo">
            <Logo />
            <span>FoodShare Nairobi</span>
          </Link>
        </div>
        <div className="auth-body">
          <h1 className="section-title auth-title">
            <span>Page</span>
            <span className="indent">Not Found</span>
          </h1>
          <p className="auth-lede">That page doesn&apos;t exist or has moved. Check the address, or head back to the home page.</p>
          <Link href="/" className="pill pill--solid">
            Back to Home
            <PillArrow />
          </Link>
          <p className="auth-foot">
            Have an account?{" "}
            <Link href="/login" className="link">
              Log in
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
