"use client";

import { useEffect } from "react";

/** The landing page's small behaviours: mobile menu, sticky header shadow, back-to-top, ribbon and counters */
export function LandingEffects() {
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    const on = <K extends keyof WindowEventMap>(target: Window | Element, type: K | string, fn: EventListener) => {
      target.addEventListener(type, fn);
      cleanups.push(() => target.removeEventListener(type, fn));
    };

    // Mobile menu
    const menuBtn = document.getElementById("mobileMenuBtn");
    const menu = document.getElementById("mobileMenu");
    if (menuBtn && menu) {
      const setOpen = (open: boolean) => {
        menu.classList.toggle("active", open);
        menuBtn.textContent = open ? "✕" : "☰";
      };
      on(menuBtn, "click", () => setOpen(!menu.classList.contains("active")));
      menu.querySelectorAll("a").forEach((link) => on(link, "click", () => setOpen(false)));
    }

    // Header shadow and the back-to-top button follow the scroll position
    const header = document.getElementById("header");
    const scrollTop = document.getElementById("scrollTop");
    const onScroll = () => {
      header?.classList.toggle("scrolled", window.scrollY > 50);
      scrollTop?.classList.toggle("visible", window.scrollY > 400);
    };
    on(window, "scroll", onScroll);
    onScroll();
    if (scrollTop) on(scrollTop, "click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

    // Smooth scroll for in-page links that have a target
    document.querySelectorAll<HTMLAnchorElement>('.landing a[href^="#"]').forEach((anchor) =>
      on(anchor, "click", (e) => {
        const target = document.querySelector(anchor.getAttribute("href") ?? "");
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }),
    );

    // Slide the ribbon text along its curve while the photos are on screen
    const ribbon = document.getElementById("ribbonText") as SVGTextPathElement | null;
    const ribbonSection = ribbon?.closest(".split");
    if (ribbon && ribbonSection && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const SPEED = 40; // SVG units per second
      // The markup repeats the phrase 3x; one phrase is the loop length
      const copy = `${(ribbon.textContent ?? "").trim().replace(/\s+/g, " ")} `;
      ribbon.textContent = copy;
      let period = 0;
      let frame = 0;
      const slide = (now: number) => {
        period ||= ribbon.getSubStringLength(0, copy.length / 3);
        ribbon.setAttribute("startOffset", String(-(((now / 1000) * SPEED) % period)));
        frame = requestAnimationFrame(slide);
      };
      const observer = new IntersectionObserver(([entry]) => {
        cancelAnimationFrame(frame);
        if (entry.isIntersecting) frame = requestAnimationFrame(slide);
      });
      observer.observe(ribbonSection);
      cleanups.push(() => {
        observer.disconnect();
        cancelAnimationFrame(frame);
      });
    }

    // Count the impact numbers up the first time each card is on screen
    const counter = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          counter.unobserve(entry.target);
          const el = entry.target.querySelector(".impact-value");
          if (!el) continue;
          const end = Number.parseInt((el.textContent ?? "").replace(/\D/g, ""), 10);
          const start = performance.now();
          const tick = (now: number) => {
            const progress = Math.min((now - start) / 1600, 1);
            const eased = 1 - (1 - progress) ** 3;
            el.textContent = `${Math.round(end * eased).toLocaleString()}${progress === 1 ? "+" : ""}`;
            if (progress < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.5 },
    );
    document.querySelectorAll(".impact-card").forEach((card) => counter.observe(card));
    cleanups.push(() => counter.disconnect());

    return () => cleanups.forEach((fn) => fn());
  }, []);
  return null;
}
