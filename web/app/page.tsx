import type { Metadata } from "next";
import Link from "next/link";
import "./styles/landing.css";
import { LandingEffects } from "@/components/landing-effects";

export const metadata: Metadata = {
  title: { absolute: "FoodShare Nairobi - Rescue surplus food, feed communities" },
  description: "FoodShare connects food donors with verified charities in Nairobi so surplus food feeds people instead of going to waste.",
};

/* eslint-disable @next/next/no-img-element -- photos from the original landing page, served by Unsplash */
export default function LandingPage() {
  return (
    <div className="landing">
          <header id="header">
            <div className="nav-container">
              <Link href="/" className="logo">
                <svg
                  className="logo-icon"
                  viewBox="0 0 48 48"
                  fill="currentColor"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M13.8261 30.5736C16.7203 29.8826 20.2244 29.4783 24 29.4783C27.7756 29.4783 31.2797 29.8826 34.1739 30.5736C36.9144 31.2278 39.9967 32.7669 41.3563 33.8352L24.8486 7.36089C24.4571 6.73303 23.5429 6.73303 23.1514 7.36089L6.64374 33.8352C8.00331 32.7669 11.0856 31.2278 13.8261 30.5736Z"
                  />
                </svg>
                <span>FoodShare Nairobi</span>
              </Link>

              <nav className="nav-links" aria-label="Primary">
                <a href="#how-it-works">How It Works</a>
                <a href="#features">Features</a>
                <a href="#impact">Impact</a>
                <a href="#testimonials">Testimonials</a>
              </nav>

              <div className="nav-actions">
                <a href="/login" className="nav-login">Login</a>
                <a href="/signup" className="pill pill--cream">
                  Get Started
                  <span className="pill-arrow">
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 8h10M9 4l4 4-4 4" />
                    </svg>
                  </span>
                </a>
              </div>

              <button
                className="mobile-menu-btn"
                id="mobileMenuBtn"
                aria-label="Toggle menu"
              >
                ☰
              </button>
            </div>


            <div className="mobile-menu" id="mobileMenu">
              <nav className="nav-links" aria-label="Mobile">
                <a href="#how-it-works">How It Works</a>
                <a href="#features">Features</a>
                <a href="#impact">Impact</a>
                <a href="#testimonials">Testimonials</a>
              </nav>
              <div className="nav-actions">
                <a href="/login" className="nav-login">Login</a>
                <a href="/signup" className="pill pill--cream">
                  Get Started
                  <span className="pill-arrow">
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 8h10M9 4l4 4-4 4" />
                    </svg>
                  </span>
                </a>
              </div>
            </div>
          </header>


          <section className="hero">
            <div className="panel hero-main">
              <div className="hero-copy">
                <h1 className="hero-title">Fighting Hunger, One Meal at a Time</h1>
                <p className="hero-subtitle">
                  Connect surplus food with verified charities across Nairobi.
                  Together, we can reduce waste and feed communities in need.
                </p>
                <div className="hero-cta">
                  <a href="/signup" className="pill pill--solid">
                    Start Donating
                    <span className="pill-arrow">
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M3 8h10M9 4l4 4-4 4" />
                      </svg>
                    </span>
                  </a>
                  <a href="#how-it-works" className="hero-link">Learn More</a>
                </div>

                <dl className="hero-stats">
                  <div className="hero-stat">
                    <dt>Tons Rescued</dt>
                    <dd>150+</dd>
                  </div>
                  <div className="hero-stat">
                    <dt>Meals Served</dt>
                    <dd>50K+</dd>
                  </div>
                  <div className="hero-stat">
                    <dt>Charities</dt>
                    <dd>30+</dd>
                  </div>
                </dl>
              </div>

              <div className="hero-media">
                <img
                  src="https://images.unsplash.com/photo-1610348725531-843dff563e2c?auto=format&fit=crop&w=1400&q=80"
                  alt="Fresh vegetables and fruit laid out on a wooden table"
                  fetchPriority="high" />
                <div className="hero-badge" aria-hidden="true">
                  <svg className="hero-badge-ring" viewBox="0 0 120 120">
                    <defs>
                      <path
                        id="badgeRing"
                        d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0"
                      />
                    </defs>
                    <text>
                      <textPath href="#badgeRing" textLength="262">
                        LESS WASTE • MORE MEALS • NAIROBI •
                      </textPath>
                    </text>
                  </svg>
                  <svg
                    className="hero-badge-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z" />
                    <path d="M2 21c0-3 1.9-5.4 5.1-6C9.5 14.5 12 13 13 12" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="panel hero-sub">
              <div className="hero-sub-copy">
                <h2 className="hero-sub-title">Good food.<br />No waste.</h2>
                <p className="hero-sub-text">
                  Restaurants, grocers and event hosts list their surplus. Verified
                  charities collect it.
                </p>
                <a href="/signup" className="pill pill--line">
                  Join as a charity
                  <span className="pill-arrow">
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 8h10M9 4l4 4-4 4" />
                    </svg>
                  </span>
                </a>
              </div>

              <div className="hero-cards">
                <figure className="hero-card">
                  <img
                    src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=75"
                    alt="Shelves of fresh vegetables"
                    loading="lazy" />
                  <figcaption>Fresh produce</figcaption>
                </figure>
                <figure className="hero-card">
                  <img
                    src="https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=75"
                    alt="Loaves of seeded bread"
                    loading="lazy" />
                  <figcaption>Baked goods</figcaption>
                </figure>
                <figure className="hero-card">
                  <img
                    src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=75"
                    alt="A plated meal of fish, grains and vegetables"
                    loading="lazy" />
                  <figcaption>Cooked meals</figcaption>
                </figure>
              </div>
            </div>
          </section>


          <section className="section" id="how-it-works">
            <div className="section-head">
              <span className="section-tag">How It Works</span>
              <h2 className="section-title">
                <span>Simple. Transparent.</span>
                <span className="indent">Impactful.</span>
              </h2>
              <p className="section-description">
                Our platform makes food donation easy and efficient for everyone
                involved
              </p>
            </div>

            <div className="panel steps-panel">
              <div className="steps-photo">
                <img
                  src="https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=1200&q=75"
                  alt="Volunteers unloading boxes of donated food"
                  loading="lazy" />
              </div>
              <ol className="steps">
                <li className="step">
                  <span className="step-number" aria-hidden="true">01</span>
                  <h3 className="step-title">Register</h3>
                  <p className="step-description">
                    Sign up as a donor or verified charity in minutes
                  </p>
                </li>
                <li className="step">
                  <span className="step-number" aria-hidden="true">02</span>
                  <h3 className="step-title">Connect</h3>
                  <p className="step-description">
                    Browse available donations or post food needs
                  </p>
                </li>
                <li className="step">
                  <span className="step-number" aria-hidden="true">03</span>
                  <h3 className="step-title">Coordinate</h3>
                  <p className="step-description">
                    Schedule pickups and track your donations
                  </p>
                </li>
                <li className="step">
                  <span className="step-number" aria-hidden="true">04</span>
                  <h3 className="step-title">Impact</h3>
                  <p className="step-description">
                    See your real-time impact on fighting hunger
                  </p>
                </li>
              </ol>
            </div>
          </section>


          <section className="section" id="features">
            <div className="section-head">
              <span className="section-tag">What Makes Us Different</span>
              <h2 className="section-title">
                <span>Built for Real People,</span>
                <span className="indent">Not Red Tape</span>
              </h2>
              <p className="section-description">
                We've stripped away the complexity. Just you, the food, and the people
                who need it.
              </p>
            </div>

            <div className="features-list">
              <div className="feature">
                <h3 className="feature-title">Simple Listing</h3>
                <p className="feature-description">
                  Post what you have in under 2 minutes. No complicated forms, just
                  the essentials.
                </p>
              </div>
              <div className="feature">
                <h3 className="feature-title">Trust &amp; Safety</h3>
                <p className="feature-description">
                  Every charity goes through document verification before they can
                  receive donations.
                </p>
              </div>
              <div className="feature">
                <h3 className="feature-title">Quick Response</h3>
                <p className="feature-description">
                  Charities respond fast when there's food available
                </p>
              </div>
              <div className="feature">
                <h3 className="feature-title">Your Dashboard</h3>
                <p className="feature-description">
                  See everything in one place — active offers, history, stats
                </p>
              </div>
              <div className="feature">
                <h3 className="feature-title">Direct Chat</h3>
                <p className="feature-description">
                  Message charities directly to coordinate pickup times and locations
                </p>
              </div>
            </div>

            <div className="panel feature-highlight">
              <h3 className="feature-highlight-title">
                200+ Successful Donations This Month
              </h3>
              <div>
                <p>
                  Our platform has helped redirect over 150 tons of food from going to
                  waste. Join the movement — whether you're a restaurant with surplus,
                  a grocery store, or just have extra from an event.
                </p>
                <a href="/signup" className="pill pill--solid">
                  Start Donating
                  <span className="pill-arrow">
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 8h10M9 4l4 4-4 4" />
                    </svg>
                  </span>
                </a>
              </div>
            </div>
          </section>


          <div className="split">
            <img
              src="https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=1200&q=75"
              alt="Baskets of cucumbers, carrots and chillies at a market"
              loading="lazy" />
            <img
              src="https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=1200&q=75"
              alt="A market stall stacked with fruit and vegetables"
              loading="lazy" />
            <svg
              className="split-ribbon"
              viewBox="0 0 1440 520"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <defs>
                <path
                  id="ribbonPath"
                  d="M-80 400C240 300 420 470 720 380S1180 250 1520 330"
                />
              </defs>
              <use
                href="#ribbonPath"
                fill="none"
                stroke="#f0eddc"
                strokeWidth="48"
              />
              <text dy="8">

                <textPath href="#ribbonPath" id="ribbonText">
                  SURPLUS SHARED • VERIFIED CHARITIES • NOTHING WASTED • MEALS ON
                  TABLES • SURPLUS SHARED • VERIFIED CHARITIES • NOTHING WASTED •
                  MEALS ON TABLES • SURPLUS SHARED • VERIFIED CHARITIES • NOTHING
                  WASTED • MEALS ON TABLES •
                </textPath>
              </text>
            </svg>
          </div>


          <section className="section" id="impact">
            <div className="section-head">
              <span className="section-tag">Our Impact</span>
              <h2 className="section-title">
                <span>Making Real Change</span>
                <span className="indent">Together</span>
              </h2>
              <p className="section-description">
                See the difference we're making in communities across Nairobi
              </p>
            </div>

            <div className="panel panel--olive impact-grid">
              <div className="impact-card">
                <div className="impact-value">150+</div>
                <div className="impact-label">Tons of Food Rescued</div>
              </div>
              <div className="impact-card">
                <div className="impact-value">50,000+</div>
                <div className="impact-label">Meals Provided</div>
              </div>
              <div className="impact-card">
                <div className="impact-value">30+</div>
                <div className="impact-label">Verified Charities</div>
              </div>
              <div className="impact-card">
                <div className="impact-value">200+</div>
                <div className="impact-label">Active Donors</div>
              </div>
            </div>
          </section>


          <section className="section" id="testimonials">
            <div className="section-head">
              <span className="section-tag">Testimonials</span>
              <h2 className="section-title">
                <span>What Our</span>
                <span className="indent">Community Says</span>
              </h2>
              <p className="section-description">
                Hear from the donors and charities making a difference
              </p>
            </div>

            <div className="testimonials-container">
              <figure className="testimonial-card">
                <div className="testimonial-rating" role="img" aria-label="5 out of 5">
                  ★★★★★
                </div>
                <blockquote className="testimonial-text">
                  "FoodShare Nairobi has transformed how we handle surplus food. Instead
                  of waste, we're now feeding families. It's incredibly rewarding."
                </blockquote>
                <figcaption className="testimonial-header">
                  <img
                    src="https://ui-avatars.com/api/?name=Sarah+M&background=232a1a&color=f0eddc&size=128"
                    alt=""
                    className="testimonial-avatar" />
                  <div>
                    <div className="testimonial-author">Sarah M.</div>
                    <div className="testimonial-role">Restaurant Owner</div>
                  </div>
                </figcaption>
              </figure>
              <figure className="testimonial-card">
                <div className="testimonial-rating" role="img" aria-label="5 out of 5">
                  ★★★★★
                </div>
                <blockquote className="testimonial-text">
                  "The platform is a game-changer. We can now access consistent food
                  supplies and better serve our community. Truly grateful for this
                  service."
                </blockquote>
                <figcaption className="testimonial-header">
                  <img
                    src="https://ui-avatars.com/api/?name=David+K&background=232a1a&color=f0eddc&size=128"
                    alt=""
                    className="testimonial-avatar" />
                  <div>
                    <div className="testimonial-author">David K.</div>
                    <div className="testimonial-role">Charity Director</div>
                  </div>
                </figcaption>
              </figure>
              <figure className="testimonial-card">
                <div className="testimonial-rating" role="img" aria-label="5 out of 5">
                  ★★★★★
                </div>
                <blockquote className="testimonial-text">
                  "Simple, efficient, and meaningful. We've donated over 2 tons of
                  food through FoodShare. The analytics help us track our social
                  impact."
                </blockquote>
                <figcaption className="testimonial-header">
                  <img
                    src="https://ui-avatars.com/api/?name=Grace+W&background=232a1a&color=f0eddc&size=128"
                    alt=""
                    className="testimonial-avatar" />
                  <div>
                    <div className="testimonial-author">Grace W.</div>
                    <div className="testimonial-role">Hotel Manager</div>
                  </div>
                </figcaption>
              </figure>
            </div>
          </section>


          <section className="cta-section">
            <div className="panel cta-panel">
              <h2 className="section-title">
                <span>Ready to Make</span>
                <span className="indent">a Difference?</span>
              </h2>
              <div>
                <p className="section-description">
                  Join hundreds of donors and charities working together to fight
                  hunger and reduce waste
                </p>
                <a href="/signup" className="pill pill--solid">
                  Get Started Now
                  <span className="pill-arrow">
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 8h10M9 4l4 4-4 4" />
                    </svg>
                  </span>
                </a>
              </div>
            </div>
          </section>


          <footer>
            <div className="footer-container">
              <div className="footer-grid">
                <div className="footer-column">
                  <h3>About</h3>
                  <a href="#about">Our Mission</a>
                  <a href="#team">Team</a>
                  <a href="#partners">Partners</a>
                  <a href="#contact">Contact Us</a>
                </div>
                <div className="footer-column">
                  <h3>Resources</h3>
                  <a href="#how-it-works">How It Works</a>
                  <a href="#faq">FAQ</a>
                  <a href="#blog">Blog</a>
                  <a href="#press">Press Kit</a>
                </div>
                <div className="footer-column">
                  <h3>Legal</h3>
                  <a href="#privacy">Privacy Policy</a>
                  <a href="#terms">Terms of Service</a>
                  <a href="#cookies">Cookie Policy</a>
                </div>
                <div className="footer-column">
                  <h3>Connect</h3>
                  <a href="mailto:info@foodsharekenya.org">info@foodsharekenya.org</a>
                  <a href="tel:+254700000000">+254 700 000 000</a>
                  <div className="footer-social">
                    <a href="#twitter">X</a>
                    <a href="#facebook">Facebook</a>
                    <a href="#instagram">Instagram</a>
                    <a href="#linkedin">LinkedIn</a>
                  </div>
                </div>
              </div>
              <div className="footer-bottom">
                © 2025 FoodShare Nairobi. All rights reserved. | Fighting hunger, one
                meal at a time.
              </div>
            </div>
          </footer>


          <button className="scroll-top" id="scrollTop" aria-label="Scroll to top">
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M8 13V3M4 7l4-4 4 4" />
            </svg>
          </button>
      <LandingEffects />
    </div>
  );
}
