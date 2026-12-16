import PERMITS from "../data/permits.js";

const norm = (v) => String(v || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({ found: false, error: "method_not_allowed" });
    return;
  }
  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  body = body || {};
  const passport = norm(body.passport);
  const permit = norm(body.permit);
  if (!passport || !permit) {
    res.status(400).json({ found: false, error: "missing_fields" });
    return;
  }
  const codes = (r) => [r.permit, r.reference, ...(Array.isArray(r.permits) ? r.permits : [])].filter(Boolean).map(norm);
  const hit = PERMITS.find((r) => norm(r.passport) === passport && codes(r).includes(permit));
  const matched = hit ? [hit.permit, hit.reference, ...(Array.isArray(hit.permits) ? hit.permits : [])].filter(Boolean).find((c) => norm(c) === permit) : null;
  if (!hit) {
    res.status(200).json({ found: false });
    return;
  }
  res.status(200).json({
    found: true,
    record: {
      passport: hit.passport,
      permit: matched || hit.permit,
      reference: hit.reference,
      name: hit.name,
      nationality: hit.nationality,
      dob: hit.dob,
      type: hit.type,
      kind: hit.kind,
      status: hit.status,
      validity: hit.validity,
      issued: hit.issued,
      lodged: hit.lodged,
      role: hit.role,
      employer: hit.employer,
      conditions: hit.conditions,
    },
  });
};
