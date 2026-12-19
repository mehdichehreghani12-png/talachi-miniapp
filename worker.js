/**
 * Talachi order relay for Cloudflare Workers.
 * Required Worker secrets/variables:
 *   EITAAYAR_TOKEN (secret)
 *   EITAAYAR_CHAT_ID (variable; channel ID from Eitaayar)
 */
const ALLOWED_ORIGIN = "https://mehdichehreghani12-png.github.io";

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

function reply(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      const tokenConfigured = Boolean(env.EITAAYAR_TOKEN);
      const channelConfigured = Boolean(env.EITAAYAR_CHAT_ID);
      return new Response(JSON.stringify({
        ok: true,
        service: "talachi-orders",
        tokenConfigured,
        channelConfigured,
        ready: tokenConfigured && channelConfigured
      }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(origin) });
    }
    if (origin !== ALLOWED_ORIGIN) return reply({ ok: false, error: "Origin not allowed" }, 403, origin);
    const url = new URL(request.url);
    if (request.method !== "POST" || url.pathname !== "/order") {
      return reply({ ok: false, error: "Not found" }, 404, origin);
    }
    if (!env.EITAAYAR_TOKEN || !env.EITAAYAR_CHAT_ID) {
      return reply({ ok: false, error: "Server is not configured" }, 503, origin);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return reply({ ok: false, error: "Invalid JSON" }, 400, origin);
    }

    const name = String(body?.name || "").trim().slice(0, 100);
    const product = String(body?.product || "").trim().slice(0, 100);
    const budget = String(body?.budget || "").trim().slice(0, 80);
    const details = String(body?.details || "").trim().slice(0, 1500);
    const requestId = String(body?.requestId || "").trim().slice(0, 50);
    if (!name || !product || !details || !requestId) {
      return reply({ ok: false, error: "Required fields are missing" }, 400, origin);
    }

    const text = [
      "🛍 درخواست جدید از طلاچی",
      "کد درخواست: " + requestId,
      "نام: " + name,
      "محصول: " + product,
      "بودجه: " + (budget || "تعیین نشده"),
      "توضیحات: " + details,
    ].join("\n");

    try {
      const response = await fetch("https://eitaayar.ir/api/app/sendMessage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: env.EITAAYAR_TOKEN,
          chat_id: env.EITAAYAR_CHAT_ID,
          text,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.ok !== true) {
        return reply({ ok: false, error: "Eitaayar rejected the message" }, 502, origin);
      }
      return reply({ ok: true, requestId }, 200, origin);
    } catch {
      return reply({ ok: false, error: "Could not reach Eitaayar" }, 502, origin);
    }
  },
};
