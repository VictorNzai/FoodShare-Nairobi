import Link from "next/link";
import { Logo } from "@/components/ui/icon";

/** The split auth layout: form panel on the left, photo on the right */
export function AuthFrame({
  aside,
  title,
  lede,
  wide = false,
  children,
}: {
  aside: React.ReactNode;
  title: [string, string];
  lede: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="auth">
      <section className="panel auth-panel">
        <div className="auth-top">
          <Link href="/" className="auth-logo">
            <Logo />
            <span>FoodShare Nairobi</span>
          </Link>
          <span>{aside}</span>
        </div>
        <div className={`auth-body${wide ? " auth-body--wide" : ""}`}>
          <h1 className="section-title auth-title">
            <span>{title[0]}</span>
            <span className="indent">{title[1]}</span>
          </h1>
          <p className="auth-lede">{lede}</p>
          {children}
        </div>
      </section>
      <figure className="auth-media">
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative photo, same source as before */}
        <img
          src="https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=1400&q=75"
          alt="A market stall stacked with fruit and vegetables"
        />
        <figcaption>Fighting hunger, one meal at a time.</figcaption>
      </figure>
    </main>
  );
}
