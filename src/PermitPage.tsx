import { useEffect, useRef } from "react";
import permitHtml from "./permit.html?raw";
import "./official-portal.css";

export const PERMIT_PATH = /\/FIDPortal\/view-permit-letter|\/view-permit-letter|\/permit-letter/i;
const STORE = "fwp.lodgements";

type Lodgement = {
  name: string;
  passport: string;
  permit: string;
  type: string;
  status: string;
  validity: string;
  conditions?: string;
  reference?: string;
  dob?: string;
  nationality?: string;
  issued?: string;
  lodged?: string;
  employer?: string;
  role?: string;
  kind?: string;
};

function readRecords(): Lodgement[] {
  try {
    const raw = localStorage.getItem(STORE);
    const list = raw ? (JSON.parse(raw) as Lodgement[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

const norm = (v: string) => v.trim().toUpperCase().replace(/\s+/g, "");

function codeFor(r: Lodgement) {
  let h = 0;
  const s = `${norm(r.passport)}|${norm(r.permit)}|${r.validity}`;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return `FWP-${h.toString(36).toUpperCase().slice(0, 6)}-${r.passport.slice(-3).toUpperCase()}`;
}

export default function PermitPage() {
  const root = useRef<HTMLDivElement>(null);
  const hitRef = useRef<Lodgement | null>(null);

  useEffect(() => {
    document.documentElement.classList.add("__variable_fc6e6e");
    const el = root.current;
    if (!el) return;
    const $ = <T extends HTMLElement>(id: string) => el.querySelector<T>(`#${id}`);
    const form = $<HTMLFormElement>("pv-form");
    const passport = $<HTMLInputElement>("pv-passport");
    const permit = $<HTMLInputElement>("pv-permit");
    const hint = $<HTMLSpanElement>("pv-hint");
    const noRecord = $<HTMLElement>("pv-no-record");
    const letterBtnWrap = $<HTMLElement>("pv-letter-btn-wrap");
    const letterBtn = $<HTMLButtonElement>("pv-letter-btn");
    const wrap = $<HTMLElement>("pv-letter-wrap");

    const set = (id: string, v: string) => {
      const node = $<HTMLElement>(id);
      if (node) node.textContent = v;
    };

    const titleCase = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();

    const paint = (r: Lodgement | null) => {
      set("pv-status", r ? titleCase(r.status) : "--");
      set("pv-validity", r ? r.validity : "--");
      set("pv-name", r ? r.name : "--");
      set("pv-permit-type", r ? (r.type ? `${r.permit} / ${r.type}` : r.permit) : "-- / --");
      set("pv-passport-out", r ? r.passport : "--");
      const statusEl = $<HTMLElement>("pv-status");
      const validityEl = $<HTMLElement>("pv-validity");
      if (statusEl) statusEl.classList.toggle("empty-value", !r);
      const pill = $<HTMLElement>("pv-status-pill");
      const validityPill = $<HTMLElement>("pv-validity-pill");
      const icon = el.querySelector<SVGElement>("#pv-status-icon");
      if (pill) {
        const st = (r?.status || "").toUpperCase();
        const ok = !!r && /APPROVED|ACTIVE|VALID|GRANTED/.test(st);
        const bad = !!r && /EXPIRED|REFUSED|DECLINED|CANCELLED/.test(st);
        pill.classList.toggle("valid-pill", ok);
        pill.classList.toggle("expired-pill", bad);
        validityPill?.classList.toggle("valid-pill", ok);
        validityPill?.classList.toggle("expired-pill", bad);
        if (icon) icon.style.display = ok ? "" : "none";
      }
      if (validityEl) validityEl.classList.toggle("empty-value", !r);
      if (letterBtn) letterBtn.disabled = !r;
      if (letterBtnWrap) letterBtnWrap.hidden = !r;
      if (wrap) wrap.hidden = !r;
      if (!r) return;
      set("pl-ref", codeFor(r));
      set("pl-name", r.name);
      set("pl-passport", r.passport);
      set("pl-permit", r.permit);
      set("pl-type", r.type);
      set("pl-status", r.status);
      set("pl-validity", r.validity);
      set("pl-conditions", r.conditions || "Standard permit conditions apply");
      set("pl-code", codeFor(r));
      set("pl-issued", r.issued || r.lodged || "--");
      set("pl-printed", new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }));
      set("pl-nationality", r.nationality || "--");
      set("pl-dob", r.dob || "--");
      set("pl-reference", r.reference && r.reference !== r.permit ? `/ ${r.reference}` : "");
      set("pl-role", r.role || "REQUIRED - CLIENT/ISSUER MUST PROVIDE");
      set("pl-employer", r.employer || "REQUIRED - CLIENT/ISSUER MUST PROVIDE");
      set("pl-kind", r.kind || "Work Permit");
    };

    const cleanups: Array<() => void> = [];
    const clears = Array.from(el.querySelectorAll<HTMLButtonElement>(".pv-clear"));
    clears.forEach((btn) => {
      const target = el.querySelector<HTMLInputElement>(`#${btn.dataset["for"]}`);
      const run = () => {
        if (!target) return;
        target.value = "";
        target.focus();
      };
      btn.addEventListener("click", run);
      cleanups.push(() => btn.removeEventListener("click", run));
    });

    const onSubmit = async (e: Event) => {
      e.preventDefault();
      const p = passport?.value.trim() || "";
      const perm = permit?.value.trim() || "";
      if (!p || !perm) {
        paint(null);
        if (noRecord) noRecord.hidden = false;
        if (hint) hint.textContent = "Passport No and Permit / Application No are both required.";
        return;
      }
      let found: Lodgement | null = null;
      try {
        const res = await fetch("/api/verify-permit", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ passport: p, permit: perm }),
        });
        if (res.ok) {
          const j = (await res.json()) as { found?: boolean; record?: Lodgement };
          if (j?.found && j.record) found = j.record;
        }
      } catch {
        /* offline: fall back to records saved in this browser */
      }
      if (!found) {
        found =
          readRecords().find(
            (r) =>
              norm(r.passport) === norm(p) &&
              (norm(r.permit) === norm(perm) || norm(r.reference ?? "") === norm(perm)),
          ) || null;
      }
      hitRef.current = found;
      paint(found);
      if (noRecord) noRecord.hidden = !!found;
      if (hint) {
        hint.textContent = found
          ? `Matched our office lodgement record for ${found.name}.`
          : "No record found for that Passport No and Permit / Application No. Contact our office to confirm the lodgement.";
      }
    };

    const onLetter = () => wrap?.scrollIntoView({ behavior: "smooth", block: "start" });
    const onPrint = () => window.print();
    const onCopy = () => {
      const btn = $<HTMLButtonElement>("pv-copy");
      const cur = hitRef.current;
      if (!cur) return;
      navigator.clipboard?.writeText(codeFor(cur));
      if (btn) {
        btn.textContent = "Copied";
        window.setTimeout(() => {
          btn.textContent = "Copy reference";
        }, 1400);
      }
    };

    form?.addEventListener("submit", onSubmit);

    // QR deep link: /view-permit-letter?passport=...&permit=... verifies automatically
    const qs = new URLSearchParams(window.location.search);
    const qp = qs.get("passport");
    const qm = qs.get("permit");
    if (qp && qm && passport && permit) {
      passport.value = qp;
      permit.value = qm;
      window.setTimeout(() => form?.requestSubmit(), 60);
    }
    letterBtn?.addEventListener("click", onLetter);
    $<HTMLButtonElement>("pv-print")?.addEventListener("click", onPrint);
    $<HTMLButtonElement>("pv-copy")?.addEventListener("click", onCopy);
    return () => {
      cleanups.forEach((fn) => fn());
      form?.removeEventListener("submit", onSubmit);
      letterBtn?.removeEventListener("click", onLetter);
      $<HTMLButtonElement>("pv-print")?.removeEventListener("click", onPrint);
      $<HTMLButtonElement>("pv-copy")?.removeEventListener("click", onCopy);
    };
  }, []);

  return <div ref={root} dangerouslySetInnerHTML={{ __html: permitHtml }} />;
}
