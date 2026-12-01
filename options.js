globalThis.browser ??= chrome; // Chrome nie ma przestrzeni `browser`
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};
const fmtTime = (t) => (t ? new Date(t).toLocaleString("pl-PL") : "–");
const fmtNum = (n) => Number(n || 0).toLocaleString("pl-PL");

let statusTimer;
function status(text, cls = "ok", sticky = false) {
  const s = $("status");
  s.textContent = text;
  s.className = "pill " + cls;
  s.hidden = false;
  clearTimeout(statusTimer);
  if (!sticky) statusTimer = setTimeout(() => (s.hidden = true), 5000);
}

// ---- Klucz API ----
browser.storage.local.get("apiKey").then(({ apiKey }) => {
  $("apiKey").value = apiKey || "";
});

const save = () => browser.storage.local.set({ apiKey: $("apiKey").value.trim() });

$("toggleKey").addEventListener("click", () => {
  const input = $("apiKey");
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  $("toggleKey").textContent = show ? "Ukryj" : "Pokaż";
});

$("save").addEventListener("click", async () => {
  await save();
  status("Zapisano");
});

$("test").addEventListener("click", async () => {
  await save();
  status("Sprawdzam…", "busy", true);
  const res = await browser.runtime.sendMessage({ type: "testKey" });
  if (res.ok) status(`Działa · DR ahrefs.com = ${res.dr}`);
  else status(`Nie działa: ${res.message}`, "err", true);
});

$("clear").addEventListener("click", async () => {
  const res = await browser.runtime.sendMessage({ type: "clearCache" });
  status(`Usunięto ${fmtNum(res.removed)} wpisów z cache`);
});

$("resetStats").addEventListener("click", async () => {
  if (!confirm("Wyzerować statystyki zapytań?")) return;
  await browser.runtime.sendMessage({ type: "resetStats" });
  refresh();
});

// ---- Limit tempa ----
const DEFAULT_RATE = 0; // musi się zgadzać z background.js

function rateInfo(limit) {
  if (!limit) return "0 = bez limitu: zapytania lecą tak szybko, jak odpowiada API (4 naraz).";
  const perSec = limit / 60;
  const gap = Math.round(60000 / limit);
  return `${perSec.toLocaleString("pl-PL", { maximumFractionDigits: 2 })} zapytań/s – kolejne startuje co ${gap} ms. ` +
    `To ok. ${fmtNum(Math.floor(limit / 2))} domen na minutę (DR3 + DR4).`;
}

browser.storage.local.get("rateLimit").then(({ rateLimit }) => {
  const v = Number.isFinite(rateLimit) ? rateLimit : DEFAULT_RATE;
  $("rateLimit").value = v;
  $("rateInfo").textContent = rateInfo(v);
});

$("rateLimit").addEventListener("input", () => {
  $("rateInfo").textContent = rateInfo(Math.max(0, Math.floor(Number($("rateLimit").value) || 0)));
});

$("saveRate").addEventListener("click", async () => {
  const v = Math.max(0, Math.min(6000, Math.floor(Number($("rateLimit").value) || 0)));
  $("rateLimit").value = v;
  await browser.storage.local.set({ rateLimit: v });
  const s = $("rateStatus");
  s.textContent = v ? `Zapisano: ${v}/min` : "Zapisano: bez limitu";
  s.className = "pill ok";
  s.hidden = false;
  setTimeout(() => (s.hidden = true), 4000);
});

// ---- Statystyki ----
function tile(value, label, cls = "", small = false) {
  return el(
    "div",
    { className: "tile " + cls },
    el("b", { textContent: String(value), className: small ? "small" : "" }),
    el("span", { textContent: label }),
  );
}

function renderChart(perMinute) {
  const max = Math.max(1, ...perMinute);
  $("chartMax").textContent = `maks. ${fmtNum(Math.max(...perMinute))} / min`;
  $("chart").replaceChildren(
    ...perMinute.map((n, i) =>
      el("div", {
        className: n === 0 ? "zero" : n === max ? "peak" : "",
        title: `${60 - i} min temu: ${n} zapytań`,
        style: `height:${n === 0 ? 1 : Math.max(4, (n / max) * 100)}%`,
      }),
    ),
  );
}

function renderDays(byDay) {
  const days = Object.entries(byDay).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14);
  if (!days.length) {
    $("days").replaceChildren(el("p", { className: "hint", textContent: "Brak zapytań." }));
    return;
  }
  const max = Math.max(...days.map(([, n]) => n));
  $("days").replaceChildren(
    el(
      "table",
      {},
      el("tr", {}, el("th", { textContent: "Dzień" }), el("th", { textContent: "Zapytań", className: "num" })),
      ...days.map(([d, n]) =>
        el(
          "tr",
          {},
          el("td", {}, d, el("div", { className: "day-bar", style: `width:${(n / max) * 100}%` })),
          el("td", { textContent: fmtNum(n), className: "num" }),
        ),
      ),
    ),
  );
}

function renderEvents(events) {
  if (!events.length) {
    $("events").replaceChildren(
      el("div", { className: "empty" }, el("b", { textContent: "✓" }), "Brak blokad – wszystkie odpowiedzi 200."),
    );
    return;
  }
  const head = ["Czas", "Status", "Domena", "Min", "Godz.", "Dziś", ""];
  $("events").replaceChildren(
    el(
      "div",
      { className: "table-scroll" },
      el(
        "table",
        {},
        el("tr", {}, ...head.map((h, i) => el("th", { textContent: h, className: i >= 3 && i <= 5 ? "num" : "" }))),
        ...events.map((e) =>
          el(
            "tr",
            {},
            el("td", { textContent: fmtTime(e.t) }),
            el("td", {}, el("span", { className: "status", textContent: String(e.status) })),
            el("td", { textContent: `${e.domain} (${e.version})` }),
            el("td", { textContent: fmtNum(e.lastMin), className: "num", title: "zapytań w ostatniej minucie" }),
            el("td", { textContent: fmtNum(e.lastHour), className: "num", title: "zapytań w ostatniej godzinie" }),
            el("td", { textContent: fmtNum(e.today), className: "num" }),
            el(
              "td",
              {},
              el(
                "details",
                {},
                el("summary", { textContent: "szczegóły" }),
                el("pre", { textContent: JSON.stringify(e.headers || {}, null, 1) + "\n" + (e.body || "") }),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

async function refresh() {
  const s = await browser.runtime.sendMessage({ type: "getStats" });
  const today = s.byDay[new Date().toLocaleDateString("sv-SE")] || 0;
  const errors = Object.entries(s.byStatus).filter(([k]) => k !== "200").reduce((a, [, v]) => a + v, 0);
  const r429 = s.byStatus["429"] || 0;

  $("tiles").replaceChildren(
    tile(fmtNum(s.now.lastMin), "ostatnia minuta", s.now.lastMin ? "accent" : ""),
    tile(fmtNum(s.now.lastHour), "ostatnia godzina"),
    tile(fmtNum(s.now.last24h), "ostatnie 24 h"),
    tile(fmtNum(today), "dziś"),
    tile(fmtNum(s.total), "razem"),
    tile(fmtNum(s.peakPerMin), "szczyt / minutę"),
    tile(fmtNum(r429), "odpowiedzi 429", r429 ? "danger" : ""),
    tile(fmtNum(errors), "wszystkie błędy", errors ? "danger" : ""),
    tile(fmtTime(s.firstAt), "pierwsze zapytanie", "", true),
  );
  renderChart(s.now.perMinute);
  renderDays(s.byDay);
  renderEvents(s.events);
}

refresh();
setInterval(refresh, 2000);
