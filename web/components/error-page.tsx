"use client";

import "@/app/styles/auth.css";
import { useEffect } from "react";

/** Shown when a page fails. Links are plain <a>: a full reload clears whatever went wrong. */
export function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="auth" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section className="panel auth-panel">
        <div className="auth-body">
          <h1 className="section-title auth-title">
            <span>Something</span>
            <span className="indent">Went Wrong</span>
          </h1>
          <p className="auth-lede">Sorry, this page could not be loaded. Nothing you saved earlier is lost. Try again, or go back to the home page.</p>
          <div className="btn-row">
            <button type="button" className="btn btn--solid" onClick={retry}>
              Try Again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="btn" href="/">
              Back to Home
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
