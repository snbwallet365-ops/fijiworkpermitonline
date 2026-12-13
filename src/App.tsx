import { useEffect, useRef } from "react";
import pageHtml from "./page.html?raw";
import PermitPage, { PERMIT_PATH } from "./PermitPage";

const MENU_ICON = "M4 7h16M4 12h16M4 17h16";
const CLOSE_ICON = "M18 6 6 18M6 6l12 12";
const NOTICE_KEY = "dismissed-notice";

export default function App() {
  if (typeof window !== "undefined" && PERMIT_PATH.test(window.location.pathname)) return <PermitPage />;
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.classList.add("__variable_fc6e6e");
    const root = rootRef.current;
    if (!root) return;

    const header = root.querySelector<HTMLElement>("header.masthead");
    const menu = root.querySelector<HTMLElement>("#mobile-menu");
    const toggle = root.querySelector<HTMLButtonElement>(".masthead-toggle");
    const band = root.querySelector<HTMLElement>(".notice-band");
    const bandClose = root.querySelector<HTMLElement>(".notice-band-close");
    const bandLink = root.querySelector<HTMLAnchorElement>(".notice-band-link");
    const cleanups: Array<() => void> = [];

    let scrolled = false;
    let menuOpen = false;
    const applySolid = () => {
      header?.classList.toggle("is-solid", scrolled || menuOpen);
    };

    // Dismissed notice band
    try {
      if (bandLink && localStorage.getItem(NOTICE_KEY) === bandLink.getAttribute("href")) {
        band?.remove();
      }
    } catch {
      /* ignore */
    }
    const onBandClose = () => {
      try {
        if (bandLink) localStorage.setItem(NOTICE_KEY, bandLink.getAttribute("href") || "");
      } catch {
        /* ignore */
      }
      band?.remove();
    };
    bandClose?.addEventListener("click", onBandClose);
    cleanups.push(() => bandClose?.removeEventListener("click", onBandClose));

    // Scroll state for overlay masthead
    const onScroll = () => {
      scrolled = window.scrollY > 40;
      applySolid();
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    cleanups.push(() => window.removeEventListener("scroll", onScroll));

    // Mobile menu
    const setMenu = (open: boolean) => {
      if (!menu || !toggle || !header) return;
      menuOpen = open;
      if (open) {
        menu.removeAttribute("hidden");
        header.style.setProperty("--menu-top", `${Math.max(0, header.getBoundingClientRect().bottom)}px`);
        document.body.style.overflow = "hidden";
      } else {
        menu.setAttribute("hidden", "");
        document.body.style.overflow = "";
      }
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      toggle.querySelector("path")?.setAttribute("d", open ? CLOSE_ICON : MENU_ICON);
      applySolid();
    };
    const onToggle = () => setMenu(!menuOpen);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menuOpen) setMenu(false);
    };
    const onMenuClick = (e: Event) => {
      if ((e.target as HTMLElement).closest("a")) setMenu(false);
    };
    toggle?.addEventListener("click", onToggle);
    menu?.addEventListener("click", onMenuClick);
    window.addEventListener("keydown", onKey);
    cleanups.push(() => {
      toggle?.removeEventListener("click", onToggle);
      menu?.removeEventListener("click", onMenuClick);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    });

    // Hero slideshow
    const slides = Array.from(root.querySelectorAll<HTMLImageElement>(".hero > div[aria-hidden] > img"));
    if (slides.length > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let index = 0;
      const id = window.setInterval(() => {
        index = (index + 1) % slides.length;
        slides.forEach((img, i) => {
          img.style.opacity = i === index ? "1" : "0";
        });
      }, 6000);
      cleanups.push(() => window.clearInterval(id));
    }

    // Forms: keep the page static
    const onSubmit = (e: Event) => {
      const form = e.target as HTMLFormElement;
      if (form.getAttribute("action")) return;
      e.preventDefault();
    };
    root.addEventListener("submit", onSubmit);
    cleanups.push(() => root.removeEventListener("submit", onSubmit));

    return () => cleanups.forEach((fn) => fn());
  }, []);

  return <div ref={rootRef} dangerouslySetInnerHTML={{ __html: pageHtml }} />;
}
