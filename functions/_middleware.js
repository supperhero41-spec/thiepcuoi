const DEFAULT_GOOGLE_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbxtAFPIy_w1D5nezZ33BjWbNX0PXx40T_zHIkP7SaFRrU88Ysp0dToJPAfmP1VN1cm5jw/exec";
const KV_KEY = "guests_map_v1";
const MEMORY_TTL_MS = 120 * 1000;
const KV_STALE_MS = 300 * 1000;

let memoryCache = { guests: null, updatedAt: 0 };

function sanitizeGuestName(value) {
  return String(value === undefined || value === null ? "" : value)
    .trim()
    .slice(0, 80);
}

function scheduleKvWrite(waitUntil, env, payload) {
  if (!env?.GUEST_CACHE) return;
  const writePromise = env.GUEST_CACHE.put(KV_KEY, JSON.stringify(payload)).catch(() => {});
  if (typeof waitUntil === "function") {
    waitUntil(writePromise);
  }
}

async function refreshGuestsFromSheet(scriptUrl, env, targetId, waitUntil) {
  try {
    const separator = scriptUrl.includes("?") ? "&" : "?";
    const idParam = targetId ? `&id=${encodeURIComponent(targetId)}` : "";
    const endpoint = `${scriptUrl}${separator}action=guests${idParam}&limit=1&t=${Date.now()}`;

    const res = await fetch(endpoint, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(4500)
    });
    if (!res.ok) return "";

    const data = await res.json();
    if (!data || typeof data !== "object") return "";

    if (data.guests && typeof data.guests === "object" && !Array.isArray(data.guests)) {
      const cleanMap = {};
      for (const [k, v] of Object.entries(data.guests)) {
        const cleanKey = String(k || "").trim();
        const cleanVal = sanitizeGuestName(v);
        if (cleanKey && cleanVal) {
          cleanMap[cleanKey] = cleanVal;
        }
      }
      const payload = { guests: cleanMap, updatedAt: Date.now() };
      memoryCache = payload;
      scheduleKvWrite(waitUntil, env, payload);

      if (!targetId) return "";
      return cleanMap[targetId] || sanitizeGuestName(data.guest);
    }

    const singleGuest = sanitizeGuestName(data.guest);
    if (targetId && singleGuest) {
      const mergedGuests = { ...(memoryCache.guests || {}), [targetId]: singleGuest };
      const payload = { guests: mergedGuests, updatedAt: Date.now() };
      memoryCache = payload;
      scheduleKvWrite(waitUntil, env, payload);
      return singleGuest;
    }

    return "";
  } catch (err) {
    return "";
  }
}

function rewriteInvitationHtml(response, guestName, source) {
  const rewriter = new HTMLRewriter()
    .on("#envelope-guest-name", {
      element(el) {
        el.setInnerContent(guestName);
        el.setAttribute("data-ssr-guest", guestName);
      }
    })
    .on("#guest-name", {
      element(el) {
        el.setInnerContent(guestName);
        el.setAttribute("data-ssr-guest", guestName);
      }
    })
    .on("#desktop-guest-name", {
      element(el) {
        el.setInnerContent(guestName);
        el.setAttribute("data-ssr-guest", guestName);
      }
    })
    .on("#rsvp-name", {
      element(el) {
        el.setAttribute("value", guestName);
        el.setAttribute("data-auto-filled", "1");
      }
    })
    .on("title", {
      element(el) {
        el.setInnerContent(`Thiệp Mời Cưới gửi ${guestName} — Công Trạng & Kim Phụng | 09.01.2027`);
      }
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute("content", `Trân trọng kính mời ${guestName} — Thiệp Cưới Công Trạng & Kim Phụng`);
      }
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute("content", `Trân trọng kính mời ${guestName} — Thiệp Cưới Công Trạng & Kim Phụng`);
      }
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute(
          "content",
          `Trân trọng kính mời ${guestName} đến dự buổi tiệc chung vui cùng gia đình chúng tôi vào Thứ Bảy, 09.01.2027!`
        );
      }
    });

  const transformed = rewriter.transform(response);
  const headers = new Headers(transformed.headers);
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Guest-Source", source);

  return new Response(transformed.body, {
    status: transformed.status,
    statusText: transformed.statusText,
    headers
  });
}

export async function onRequest(context) {
  const { request, env } = context;
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    return context.next();
  }

  const url = new URL(request.url);
  if (url.pathname !== "/" && url.pathname !== "/index.html") {
    return context.next();
  }

  const rawGuest = sanitizeGuestName(url.searchParams.get("guest"));
  const rawId = String(url.searchParams.get("id") || "").trim();
  const validId = /^\d+$/.test(rawId) && Number(rawId) >= 1 ? rawId : "";
  const forceRefresh = url.searchParams.get("refresh") === "1";

  if (!rawGuest && !validId && !forceRefresh) {
    return context.next();
  }

  const waitUntil = typeof context.waitUntil === "function" ? context.waitUntil.bind(context) : null;
  const scriptUrl = String(env?.GOOGLE_SCRIPT_URL || "").trim() || DEFAULT_GOOGLE_SCRIPT_URL;

  let resolvedName = "";
  let source = "";

  try {
    if (rawGuest) {
      resolvedName = rawGuest;
      source = "query";
    } else if (forceRefresh && !validId) {
      await refreshGuestsFromSheet(scriptUrl, env, "", waitUntil);
      const assetResponse = await context.next();
      const headers = new Headers(assetResponse.headers);
      headers.set("Cache-Control", "private, no-store");
      headers.set("X-Guest-Cache-Refreshed", "true");
      return new Response(assetResponse.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers
      });
    } else if (validId) {
      if (!forceRefresh && memoryCache.guests && memoryCache.guests[validId]) {
        resolvedName = memoryCache.guests[validId];
        source = "memory";
        if (Date.now() - memoryCache.updatedAt > MEMORY_TTL_MS && waitUntil) {
          waitUntil(refreshGuestsFromSheet(scriptUrl, env, validId, waitUntil));
        }
      } else if (!forceRefresh && env?.GUEST_CACHE) {
        const kvData = await env.GUEST_CACHE.get(KV_KEY, "json");
        if (kvData && kvData.guests && typeof kvData.guests === "object") {
          memoryCache = {
            guests: kvData.guests,
            updatedAt: Number(kvData.updatedAt) || Date.now()
          };
          if (kvData.guests[validId]) {
            resolvedName = sanitizeGuestName(kvData.guests[validId]);
            source = "kv";
            if (Date.now() - memoryCache.updatedAt > KV_STALE_MS && waitUntil) {
              waitUntil(refreshGuestsFromSheet(scriptUrl, env, validId, waitUntil));
            }
          }
        }
      }

      if (!resolvedName) {
        resolvedName = await refreshGuestsFromSheet(scriptUrl, env, validId, waitUntil);
        if (resolvedName) {
          source = "origin";
        }
      }
    }
  } catch (err) {
    return context.next();
  }

  const assetResponse = await context.next();
  if (!resolvedName) {
    return assetResponse;
  }

  const contentType = assetResponse.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("text/html")) {
    return assetResponse;
  }

  return rewriteInvitationHtml(assetResponse, resolvedName, source);
}
