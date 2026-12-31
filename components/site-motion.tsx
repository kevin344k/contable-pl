"use client";

import { useEffect } from "react";

/** Activa animaciones de aparición suave al hacer scroll (respeta reduced-motion). */
export function SiteMotion() {
  useEffect(() => {
    const elementos = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    const reducir = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reducir || !("IntersectionObserver" in window)) {
      elementos.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    document.documentElement.classList.add("has-site-motion");

    const observer = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (!entrada.isIntersecting) continue;
          entrada.target.classList.add("is-visible");
          observer.unobserve(entrada.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );

    elementos.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return null;
}
