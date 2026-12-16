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

const EVENT_META = {
  "dinh-hon": {
    ogImage: "https://congtrang-kimphung.pages.dev/assets/images/og-dinh-hon.jpg?v=1",
    defaultTitle: "Thiệp Mời Lễ Đính Hôn — Kim Phụng & Công Trạng | 01.01.2027",
    defaultOgTitle: "Thiệp Mời Lễ Đính Hôn - Kim Phụng & Công Trạng",
    defaultDesc:
      "Trân trọng kính mời bạn đến chung vui cùng gia đình chúng tôi trong Lễ Đính Hôn của Huỳnh Thị Kim Phụng & Nguyễn Công Trạng vào Thứ Sáu, 01.01.2027 tại Tư Gia Nhà Gái!",
    guestTitle: (g) => `Thiệp Mời Lễ Đính Hôn gửi ${g} — Kim Phụng & Công Trạng | 01.01.2027`,
    guestOgTitle: (g) => `Trân trọng kính mời ${g} — Lễ Đính Hôn Kim Phụng & Công Trạng`,
    guestDesc: (g) =>
      `Trân trọng kính mời ${g} đến dự buổi tiệc Lễ Đính Hôn chung vui cùng gia đình chúng tôi vào Thứ Sáu, 01.01.2027 tại Tư Gia Nhà Gái!`
  },
  "nha-trai": {
    ogImage: "https://congtrang-kimphung.pages.dev/assets/images/og-cover.jpg?v=4",
    defaultTitle: "Thiệp Mời Cưới — Công Trạng & Kim Phụng | 09.01.2027",
    defaultOgTitle: "Thiệp Mời Cưới - Công Trạng & Kim Phụng",
    defaultDesc:
      "Trân trọng kính mời bạn đến dự buổi tiệc chung vui cùng gia đình chúng tôi vào Thứ Bảy, 09.01.2027!",
    guestTitle: (g) => `Thiệp Mời Cưới gửi ${g} — Công Trạng & Kim Phụng | 09.01.2027`,
    guestOgTitle: (g) => `Trân trọng kính mời ${g} — Thiệp Cưới Công Trạng & Kim Phụng`,
    guestDesc: (g) =>
      `Trân trọng kính mời ${g} đến dự buổi tiệc chung vui cùng gia đình chúng tôi vào Thứ Bảy, 09.01.2027!`
  },
  "bao-hy": {
    ogImage: "https://congtrang-kimphung.pages.dev/assets/images/og-bao-hy.jpg?v=1",
    defaultTitle: "Thiệp Mời Lễ Báo Hỷ — Công Trạng & Kim Phụng | 17.01.2027",
    defaultOgTitle: "Thiệp Mời Lễ Báo Hỷ - Công Trạng & Kim Phụng",
    defaultDesc:
      "Trân trọng kính mời bạn đến dự tiệc Lễ Báo Hỷ chung vui cùng gia đình chúng tôi vào Chủ Nhật, 17.01.2027 tại Khu Du Lịch Tân Cảng, TP. Hồ Chí Minh!",
    guestTitle: (g) => `Thiệp Mời Lễ Báo Hỷ gửi ${g} — Công Trạng & Kim Phụng | 17.01.2027`,
    guestOgTitle: (g) => `Trân trọng kính mời ${g} — Lễ Báo Hỷ Công Trạng & Kim Phụng`,
    guestDesc: (g) =>
      `Trân trọng kính mời ${g} đến dự tiệc Lễ Báo Hỷ chung vui cùng gia đình chúng tôi vào Chủ Nhật, 17.01.2027 tại Khu Du Lịch Tân Cảng, TP. Hồ Chí Minh!`
  }
};

function resolveEventKey(url) {
  const pathname = url.pathname.replace(/\/+$/, "").toLowerCase() || "/";
  if (pathname === "/dinh-hon") return "dinh-hon";
  if (pathname === "/bao-hy") return "bao-hy";
  if (pathname === "/nha-trai") return "nha-trai";
  if (pathname === "/" || pathname === "/index.html") {
    const queryEvent = (url.searchParams.get("event") || "").trim().toLowerCase();
    if (queryEvent === "dinh-hon" || queryEvent === "bao-hy" || queryEvent === "nha-trai") {
      return queryEvent;
    }
    return "nha-trai";
  }
  return "";
}

function rewriteInvitationHtml(response, eventKey, guestName, source) {
  const meta = EVENT_META[eventKey] || EVENT_META["nha-trai"];
  const pageTitle = guestName ? meta.guestTitle(guestName) : meta.defaultTitle;
  const ogTitle = guestName ? meta.guestOgTitle(guestName) : meta.defaultOgTitle;
  const ogDesc = guestName ? meta.guestDesc(guestName) : meta.defaultDesc;

  let rewriter = new HTMLRewriter()
    .on("html", {
      element(el) {
        el.setAttribute("data-event", eventKey);
      }
    })
    .on("title", {
      element(el) {
        el.setInnerContent(pageTitle);
      }
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute("content", ogDesc);
      }
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute("content", ogTitle);
      }
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute("content", ogTitle);
      }
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute("content", ogDesc);
      }
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute("content", ogDesc);
      }
    })
    .on('meta[property="og:image"]', {
      element(el) {
        el.setAttribute("content", meta.ogImage);
      }
    })
    .on('meta[name="twitter:image"]', {
      element(el) {
        el.setAttribute("content", meta.ogImage);
      }
    });

  if (guestName) {
    rewriter = rewriter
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
      });
  }

  const transformed = rewriter.transform(response);
  const headers = new Headers(transformed.headers);
  headers.set("Cache-Control", guestName ? "private, no-store" : "public, max-age=0, must-revalidate");
  headers.set("X-Event-Key", eventKey);
  if (source) {
    headers.set("X-Guest-Source", source);
  }

  return new Response(transformed.body, {
    status: transformed.status,
    statusText: transformed.statusText,
    headers
  });
}

async function fetchBaseHtmlResponse(context, url, request) {
  const pathname = url.pathname.replace(/\/+$/, "").toLowerCase() || "/";
  if (pathname === "/" || pathname === "/index.html") {
    return context.next();
  }
  if (context.env?.ASSETS && typeof context.env.ASSETS.fetch === "function") {
    const rootUrl = new URL("/", url.origin);
    return context.env.ASSETS.fetch(new Request(rootUrl.toString(), { method: request.method, headers: request.headers }));
  }
  return context.next();
}

export async function onRequest(context) {
  const { request, env } = context;
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    return context.next();
  }

  const url = new URL(request.url);
  const eventKey = resolveEventKey(url);
  if (!eventKey) {
    return context.next();
  }

  const pathname = url.pathname.replace(/\/+$/, "").toLowerCase() || "/";
  const isRootPath = pathname === "/" || pathname === "/index.html";
  const rawGuest = sanitizeGuestName(url.searchParams.get("guest"));
  const rawId = String(url.searchParams.get("id") || "").trim();
  const validId = /^\d+$/.test(rawId) && Number(rawId) >= 1 ? rawId : "";
  const forceRefresh = url.searchParams.get("refresh") === "1";

  if (isRootPath && eventKey === "nha-trai" && !rawGuest && !validId && !forceRefresh) {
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
      const assetResponse = await fetchBaseHtmlResponse(context, url, request);
      const headers = new Headers(assetResponse.headers);
      headers.set("Cache-Control", "private, no-store");
      headers.set("X-Guest-Cache-Refreshed", "true");
      const baseRes = new Response(assetResponse.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers
      });
      return isRootPath && eventKey === "nha-trai" ? baseRes : rewriteInvitationHtml(baseRes, eventKey, "", "");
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
    if (isRootPath && eventKey === "nha-trai") {
      return context.next();
    }
  }

  const assetResponse = await fetchBaseHtmlResponse(context, url, request);
  if (!resolvedName && isRootPath && eventKey === "nha-trai") {
    return assetResponse;
  }

  const contentType = assetResponse.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("text/html")) {
    return assetResponse;
  }

  return rewriteInvitationHtml(assetResponse, eventKey, resolvedName, source);
}
