/**
 * Safely read and parse req.body on Vercel serverless functions where accessing
 * the lazy req.body getter throws a SyntaxError / "Invalid JSON" error when
 * Content-Type: application/json carries malformed JSON.
 */
export function safeParseJsonBody(req) {
  let raw;
  try {
    raw = req?.body;
  } catch {
    return {
      ok: false,
      error: "INVALID_JSON",
      message: "Malformed JSON request body",
    };
  }
  if (raw === undefined || raw === null) {
    return { ok: true, body: null };
  }
  if (typeof raw === "object") {
    return { ok: true, body: raw };
  }
  if (typeof raw === "string") {
    if (!raw.trim()) return { ok: true, body: null };
    try {
      const parsed = JSON.parse(raw);
      return { ok: true, body: parsed && typeof parsed === "object" ? parsed : null };
    } catch {
      return {
        ok: false,
        error: "INVALID_JSON",
        message: "Malformed JSON request body",
      };
    }
  }
  return { ok: true, body: null };
}

export function sendInvalidJson(res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(400).json({
    ok: false,
    error: "INVALID_JSON",
    message: "Malformed JSON request body",
  });
}
