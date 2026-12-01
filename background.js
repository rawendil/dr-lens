// Pobiera DR z darmowego endpointu Ahrefs, z cache i kolejką ograniczającą tempo.
// Działa w Firefoksie (tło jako event page) i w Chrome (service worker).
globalThis.browser ??= chrome;
const API_URL = "https://api.ahrefs.com/v3/public/domain-rating-free";
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// Test 1.12.2026: 30 równoległych zapytań w 0,5 s i 180/min – wszystkie 200. Limit Ahrefs nie jest
// udokumentowany, więc tempo ustawia użytkownik (zapytań na minutę), a przy 429 i tak się cofamy.
const CONCURRENCY = 4;
const DEFAULT_RATE = 0; // zapytań na minutę; 0 = bez limitu
const MAX_RETRIES = 3;

let rateLimit = DEFAULT_RATE;
// Tło może być świeżo obudzone – zanim ruszy pierwsze zapytanie, czekamy na zapisany limit.
const rateReady = browser.storage.local.get("rateLimit").then(({ rateLimit: v }) => {
  if (Number.isFinite(v)) rateLimit = v;
});
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.rateLimit && Number.isFinite(changes.rateLimit.newValue)) {
    rateLimit = changes.rateLimit.newValue;
    nextSlotAt = Math.min(nextSlotAt, Date.now() + minInterval()); // nowy limit działa od razu
  }
});
// Równe odstępy między startami zapytań: limit/60 zapytań na sekundę, bez serii na początku minuty.
const minInterval = () => (rateLimit > 0 ? 60000 / rateLimit : 0);

const queue = [];
const inFlight = new Map(); // domena -> Promise (żeby nie pytać dwa razy o to samo)
let workers = 0;
let nextSlotAt = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getApiKey() {
  const { apiKey } = await browser.storage.local.get("apiKey");
  return (apiKey || "").trim();
}

// Wpis cache: { v: { dr3, dr4 }, t }. Prefiks "drs:" (stary "dr:" trzymał tylko DR3).
const CACHE_PREFIX = "drs:";
const VERSIONS = ["dr3", "dr4"];

async function readCache(domain) {
  const key = CACHE_PREFIX + domain;
  const got = await browser.storage.local.get(key);
  const entry = got[key];
  if (entry && Date.now() - entry.t < CACHE_TTL_MS) return entry.v;
  return null;
}

async function writeCache(domain, value) {
  await browser.storage.local.set({ [CACHE_PREFIX + domain]: { v: value, t: Date.now() } });
}


// ---- Statystyki zapytań (żeby zobaczyć, przy jakim tempie Ahrefs zaczyna blokować) ----
// Tło MV3 jest usypiane po chwili bezczynności, więc okna czasowe też trzymamy w storage:
//   recentTs – dokładne znaczniki czasu z ostatniej godziny,
//   minutes  – liczba zapytań na minutę (klucz = numer minuty od epoki) z ostatnich 24 h.
const STATS_KEY = "stats";
const MAX_EVENTS = 200;
const HOUR = 3600000;
const DAY = 86400000;
let stats = null;

const dayKey = (t) => new Date(t).toLocaleDateString("sv-SE"); // RRRR-MM-DD, czas lokalny
const emptyStats = () => ({
  total: 0, byStatus: {}, byDay: {}, peakPerMin: 0, firstAt: null, events: [], recentTs: [], minutes: {},
});

async function loadStats() {
  if (stats) return stats;
  const got = await browser.storage.local.get(STATS_KEY);
  stats = { ...emptyStats(), ...(got[STATS_KEY] || {}) };
  return stats;
}

function prune(s, now) {
  while (s.recentTs.length && now - s.recentTs[0] > HOUR) s.recentTs.shift();
  const minMinute = Math.floor((now - DAY) / 60000);
  for (const k of Object.keys(s.minutes)) if (Number(k) <= minMinute) delete s.minutes[k];
}

function windowCounts(s, now) {
  prune(s, now);
  let lastMin = 0;
  for (let i = s.recentTs.length - 1; i >= 0 && now - s.recentTs[i] <= 60000; i--) lastMin++;
  const last24h = Object.values(s.minutes).reduce((a, b) => a + b, 0);
  // Ostatnie 60 minut, minuta po minucie (do wykresu).
  const cur = Math.floor(now / 60000);
  const perMinute = Array.from({ length: 60 }, (_, i) => s.minutes[cur - 59 + i] || 0);
  return { lastMin, lastHour: s.recentTs.length, last24h, perMinute };
}

async function recordRequest({ domain, version, status, ms, headers, body }) {
  const s = await loadStats();
  const now = Date.now();
  s.recentTs.push(now);
  const minute = Math.floor(now / 60000);
  s.minutes[minute] = (s.minutes[minute] || 0) + 1;
  const { perMinute, ...w } = windowCounts(s, now);
  s.total++;
  s.firstAt ??= now;
  s.byStatus[status] = (s.byStatus[status] || 0) + 1;
  const day = dayKey(now);
  s.byDay[day] = (s.byDay[day] || 0) + 1;
  s.peakPerMin = Math.max(s.peakPerMin, w.lastMin);
  s.lastAt = now;

  const tag = `[DR Lens] ${status} ${version} ${domain} ${ms}ms | ostatnia min: ${w.lastMin}, godz.: ${w.lastHour}, 24h: ${w.last24h}, dziś: ${s.byDay[day]}, razem: ${s.total}`;
  if (status === 200) {
    console.debug(tag);
  } else {
    console.warn(tag, headers, body);
    s.events.unshift({ t: now, domain, version, status, ...w, today: s.byDay[day], total: s.total, headers, body });
    s.events.length = Math.min(s.events.length, MAX_EVENTS);
  }
  scheduleFlush();
}

// Zapis z krótkim opóźnieniem (seria zapytań = jeden zapis). Bez setInterval – w Chrome
// service worker ginie po ~30 s bezczynności i interwał nie zdążyłby zapisać ostatnich wpisów.
let flushTimer = null;
function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    if (stats) browser.storage.local.set({ [STATS_KEY]: stats });
  }, 500);
}

async function resetStats() {
  stats = emptyStats();
  await browser.storage.local.set({ [STATS_KEY]: stats });
}

async function getStats() {
  const s = await loadStats();
  const { recentTs, minutes, ...rest } = s;
  return { ...rest, now: windowCounts(s, Date.now()) };
}

function extractDr(json) {
  // Udokumentowany kształt: { domain_rating: { domain_rating: 45.0, license: "..." } }
  const dr = json && json.domain_rating;
  if (typeof dr === "number") return dr;
  if (dr && typeof dr.domain_rating === "number") return dr.domain_rating;
  throw new Error("Nieoczekiwana odpowiedź API");
}

async function fetchDr(domain, apiKey, version = "dr3", { persist = true } = {}) {
  const record = (entry) => (persist ? recordRequest(entry) : Promise.resolve());
  for (let attempt = 0; ; attempt++) {
    // Rezerwujemy slot czasowy zanim zaczniemy czekać, żeby równoległe workery się nie nakładały.
    const slot = Math.max(Date.now(), nextSlotAt);
    nextSlotAt = slot + minInterval();
    if (slot > Date.now()) await sleep(slot - Date.now());

    const url = `${API_URL}?target=${encodeURIComponent(domain)}&version=${version}&output=json`;
    const started = Date.now();
    let res;
    try {
      res = await fetch(url, {
        headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      });
    } catch (e) {
      await record({ domain, version, status: "network", ms: Date.now() - started, headers: {}, body: String(e) });
      throw e;
    }

    if (res.ok) {
      await record({ domain, version, status: 200, ms: Date.now() - started });
      return extractDr(await res.json());
    }

    const body = (await res.text().catch(() => "")).slice(0, 300);
    await record({
      domain, version, status: res.status, ms: Date.now() - started,
      headers: Object.fromEntries([...res.headers.entries()].filter(([k]) => k !== "set-cookie")), body,
    });

    if (res.status === 401 || res.status === 403) {
      const err = new Error("Klucz API odrzucony (" + res.status + ")");
      err.code = "auth";
      throw err;
    }
    if (res.status === 429 && attempt < MAX_RETRIES) {
      const retryAfter = Number(res.headers.get("Retry-After"));
      const backoff = (retryAfter > 0 ? retryAfter * 1000 : 15000) * (attempt + 1);
      nextSlotAt = Date.now() + backoff;
      continue;
    }
    const err = new Error("HTTP " + res.status);
    err.code = res.status === 429 ? "rate" : "http";
    throw err;
  }
}

function pump() {
  while (workers < CONCURRENCY && queue.length) {
    workers++;
    worker().finally(() => workers--);
  }
}

async function worker() {
  await rateReady;
  while (queue.length) {
    const job = queue.shift();
    try {
      const apiKey = await getApiKey();
      if (!apiKey) {
        const err = new Error("Brak klucza API");
        err.code = "nokey";
        throw err;
      }
      const persist = !job.private;
      const [dr3, dr4] = await Promise.all(VERSIONS.map((v) => fetchDr(job.domain, apiKey, v, { persist })));
      const value = { dr3, dr4 };
      if (persist) await writeCache(job.domain, value);
      job.resolve({ ok: true, ...value });
    } catch (e) {
      job.resolve({ ok: false, code: e.code || "error", message: e.message });
      // Bez klucza albo ze złym kluczem nie ma sensu męczyć reszty kolejki.
      if (e.code === "nokey" || e.code === "auth") {
        while (queue.length) queue.shift().resolve({ ok: false, code: e.code, message: e.message });
      }
    }
  }
}

// Okna prywatne: cache wolno czytać, ale niczego nie zapisujemy – ani wyników, ani statystyk
// (Mozilla Add-on Policies 6.3: „Data from private browsing sessions must not be stored”).
async function getDr(domain, { force = false, isPrivate = false } = {}) {
  if (!force) {
    const cached = await readCache(domain);
    if (cached !== null) return { ok: true, ...cached, cached: true };
  }
  const key = (isPrivate ? "p:" : "") + domain; // zwykłe i prywatne zapytania nie dzielą się wynikiem
  if (inFlight.has(key)) return inFlight.get(key);
  const p = new Promise((resolve) => {
    queue.push({ domain, resolve, private: isPrivate });
    pump();
  }).finally(() => inFlight.delete(key));
  inFlight.set(key, p);
  return p;
}

async function clearCache() {
  const all = await browser.storage.local.get(null);
  const keys = Object.keys(all).filter((k) => k.startsWith(CACHE_PREFIX) || k.startsWith("dr:"));
  await browser.storage.local.remove(keys);
  return keys.length;
}

function handleMessage(msg, sender) {
  switch (msg?.type) {
    case "getDr":
      return getDr(msg.domain, { force: !!msg.force, isPrivate: !!sender?.tab?.incognito });
    case "openOptions":
      return browser.runtime.openOptionsPage().then(() => ({ ok: true }));
    case "getStats":
      return getStats();
    case "resetStats":
      return resetStats().then(() => ({ ok: true }));
    case "clearCache":
      return clearCache().then((n) => ({ ok: true, removed: n }));
    case "testKey":
      return getApiKey().then(async (k) => {
        if (!k) return { ok: false, message: "Brak klucza API" };
        try {
          return { ok: true, dr: await fetchDr("ahrefs.com", k) };
        } catch (e) {
          return { ok: false, message: e.message };
        }
      });
    default:
      return null;
  }
}

// sendResponse + `return true` działa i w Chrome, i w Firefoksie (Chrome nie zawsze
// przyjmuje Promise zwrócony z listenera).
browser.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  const result = handleMessage(msg, _sender);
  if (!result) return false;
  result.then(sendResponse, (e) => sendResponse({ ok: false, code: "error", message: String(e?.message || e) }));
  return true;
});

browser.action.onClicked.addListener(() => browser.runtime.openOptionsPage());
