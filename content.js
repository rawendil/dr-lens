// DR Lens: dokłada kolumnę DR do tabel z domenami na aftermarket.pl (listy giełdy, lista zdarzeń)
// i blok DR pod nazwą domeny na stronie oferty (/domena/<nazwa>/).
(() => {
  globalThis.browser ??= chrome; // Chrome nie ma przestrzeni `browser`
  const ATTR = "data-drlens";
  const BEFORE_HEADER = "Cena"; // kolumna DR ląduje tuż przed „Ceną”
  // Nagłówek kolumny z domeną: „Nazwa” na listach giełdy, „Domena” np. w liście zdarzeń (/Market/Events/List/).
  const NAME_HEADERS = ["Nazwa", "Domena"];

  const headerTexts = (row) => [...row.cells].map((c) => c.textContent.trim());

  // Zwraca { idx, nameIdx } – gdzie wstawić kolumnę DR i w której kolumnie jest domena – albo null.
  function columnsFor(table) {
    const header = table.querySelector("tr.header");
    if (!header) return null;
    const texts = headerTexts(header).filter((_, i) => !header.cells[i].classList.contains("drlens-th"));
    const nameIdx = texts.findIndex((t) => NAME_HEADERS.includes(t));
    if (nameIdx < 0) return null;
    const priceIdx = texts.indexOf(BEFORE_HEADER);
    let idx;
    if (priceIdx >= 0) idx = priceIdx;
    else if (texts[nameIdx] === "Domena") idx = nameIdx + 1; // bez ceny – zaraz za domeną
    else idx = texts.length - 1;
    return { idx, nameIdx };
  }

  function normalizeDomain(raw) {
    const d = raw.trim().toLowerCase().replace(/\.$/, "");
    try {
      return new URL("http://" + d).hostname; // IDN -> punycode
    } catch {
      return d;
    }
  }

  // Licencja Domain Rating (pkt 2–3) wymaga widocznej atrybucji „Domain Rating by Ahrefs”
  // z linkiem do https://ahrefs.com/ przy wartościach – stąd druga linijka w nagłówku kolumny.
  function makeHeaderCell() {
    const th = document.createElement("th");
    th.className = "header align-right drlens-th";
    const title = document.createElement("div");
    title.className = "drlens-th-title";
    title.textContent = "DR 3/4";
    title.title = "DR3 / DR4";
    const attr = document.createElement("div");
    attr.className = "drlens-attr";
    const a = document.createElement("a");
    a.href = "https://ahrefs.com/";
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Ahrefs";
    a.addEventListener("click", (e) => e.stopPropagation());
    attr.append("Domain Rating by ", a);
    th.append(title, attr);
    return th;
  }

  // Aftermarket ustawia szerokości kolumn regułami `table.t<hash> col/td/th:nth-child(N)`.
  // Po wstawieniu kolumny przenumerowujemy te reguły, żeby szerokości trafiły tam, gdzie trzeba.
  const shiftedClasses = new Set();
  const DR_WIDTH = "128px";

  function shiftWidthRules(cls, idx) {
    if (shiftedClasses.has(cls)) return;
    shiftedClasses.add(cls);
    const pos = idx + 1; // pozycja nowej kolumny (1-based)
    const re = /\b(col|td|th):nth-child\((\d+)\)/gi;

    const walk = (rules) => {
      for (const rule of rules) {
        if (typeof rule.selectorText === "string") {
          if (rule.selectorText.includes(cls)) {
            rule.selectorText = rule.selectorText.replace(re, (m, tag, n) =>
              Number(n) >= pos ? `${tag}:nth-child(${Number(n) + 1})` : m,
            );
          }
        } else if (rule.cssRules) {
          walk(rule.cssRules); // @media itp.
        }
      }
    };
    for (const sheet of document.styleSheets) {
      let rules;
      try {
        rules = sheet.cssRules;
      } catch {
        continue; // arkusz z innej domeny – nie da się czytać
      }
      walk(rules);
    }

    const style = document.createElement("style");
    const t = `table.${cls}`;
    style.textContent = `
      ${t} col:nth-child(${pos}) { width: 0; }
      ${t} td:nth-child(${pos}), ${t} th:nth-child(${pos}) { width: 0; overflow: hidden; }
      @media screen and (min-width: 740px) {
        ${t} col:nth-child(${pos}) { width: ${DR_WIDTH}; min-width: ${DR_WIDTH}; }
        ${t} td:nth-child(${pos}), ${t} th:nth-child(${pos}) { width: ${DR_WIDTH}; overflow: visible; }
      }`;
    document.head.appendChild(style);
  }

  const tableClass = (table) => [...table.classList].find((c) => /^t[0-9a-f]{16,}$/.test(c));

  function prepareTable(table) {
    if (table.hasAttribute(ATTR)) {
      const [idx, nameIdx] = table.getAttribute(ATTR).split(",").map(Number);
      return { idx, nameIdx };
    }
    const cols = columnsFor(table);
    if (!cols) return null;
    const { idx } = cols;

    const cls = tableClass(table);
    if (cls) shiftWidthRules(cls, idx);

    const header = table.querySelector("tr.header");
    if (!header.querySelector(".drlens-th")) header.insertBefore(makeHeaderCell(), header.cells[idx] || null);

    const colgroup = table.querySelector("colgroup");
    if (colgroup && !colgroup.querySelector(".drlens-col")) {
      const col = document.createElement("col");
      col.className = "drlens-col";
      colgroup.insertBefore(col, colgroup.children[idx] || null);
    }

    // Wiersze mobilne zajmują całą szerokość – podbijamy colspan.
    table.querySelectorAll("tr.mobile td[colspan], tr.mobile-extra-row td[colspan]").forEach((td) => {
      td.colSpan = td.colSpan + 1;
    });

    table.setAttribute(ATTR, `${idx},${cols.nameIdx}`);
    return cols;
  }

  function badgeClass(dr) {
    if (dr >= 50) return "drlens-high";
    if (dr >= 30) return "drlens-good";
    if (dr >= 10) return "drlens-mid";
    if (dr > 0) return "drlens-low";
    return "drlens-zero";
  }

  const DROP_ALERT = 15; // spadek DR3 -> DR4 o tyle punktów = podejrzana domena
  const fmt = (dr) => String(dr < 10 ? Math.round(dr * 10) / 10 : Math.round(dr));
  const explorerUrl = (domain) =>
    "https://app.ahrefs.com/v2-site-explorer/overview?mode=subdomains&target=" + encodeURIComponent(domain);

  function badge(dr, label, domain, title) {
    const el = document.createElement("a");
    el.className = "drlens-badge " + badgeClass(dr);
    el.textContent = fmt(dr);
    el.href = explorerUrl(domain);
    el.target = "_blank";
    el.rel = "noopener";
    el.title = title;
    el.dataset.v = label;
    el.addEventListener("click", (e) => e.stopPropagation());
    return el;
  }

  function render(cell, domain, res, { labels = false } = {}) {
    cell.textContent = "";
    cell.classList.remove("drlens-drop");

    if (res.ok) {
      const drop = res.dr3 - res.dr4;
      const title =
        `Domain Rating by Ahrefs\nDR3: ${res.dr3}   DR4: ${res.dr4}` +
        (drop >= DROP_ALERT ? `\n⚠ DR4 niższy o ${Math.round(drop)} pkt – sprawdź profil linków` : "") +
        (res.cached ? "\n(z cache)" : "") +
        "\nKliknij, aby otworzyć w Ahrefs";
      const b3 = badge(res.dr3, "dr3", domain, title);
      const b4 = badge(res.dr4, "dr4", domain, title);
      if (labels) cell.append("DR3 ", b3, "   DR4 ", b4);
      else cell.append(b3, " ", b4);
      if (drop >= DROP_ALERT) cell.classList.add("drlens-drop");
      return;
    }

    const el = document.createElement("a");
    el.className = "drlens-badge drlens-error";
    el.href = "#";
    if (res.code === "nokey" || res.code === "auth") {
      el.textContent = "🔑";
      el.title = res.message + " – kliknij, aby otworzyć ustawienia wtyczki";
      el.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        browser.runtime.sendMessage({ type: "openOptions" }).catch(() => {});
      });
    } else {
      el.textContent = "⟳";
      el.title = `Błąd: ${res.message} – kliknij, aby spróbować ponownie`;
      el.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        load(cell, domain, true, { labels });
      });
    }
    cell.appendChild(el);
  }

  async function load(cell, domain, force = false, opts = {}) {
    cell.textContent = "…";
    cell.title = "Pobieram DR…";
    let res;
    try {
      res = await browser.runtime.sendMessage({ type: "getDr", domain, force });
    } catch (e) {
      res = { ok: false, code: "error", message: String(e?.message || e) };
    }
    cell.title = "";
    render(cell, domain, res || { ok: false, code: "error", message: "Brak odpowiedzi" }, opts);
  }

  // Strona oferty: domena w nagłówku `#part-header h1 .domain` – blok DR wstawiamy tuż pod tytułem.
  function scanOffer() {
    const h1 = document.querySelector("#part-header h1");
    const name = h1?.querySelector(".domain");
    if (!name || h1.parentElement.querySelector(".drlens-offer")) return;

    const box = document.createElement("div");
    box.className = "drlens-offer";
    const values = document.createElement("span");
    values.className = "drlens-offer-values";
    const attr = document.createElement("span");
    attr.className = "drlens-attr";
    const a = document.createElement("a");
    a.href = "https://ahrefs.com/";
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Ahrefs";
    attr.append("Domain Rating by ", a);
    box.append(values, attr);
    h1.after(box);

    load(values, normalizeDomain(name.textContent), false, { labels: true });
  }

  function scan() {
    scanOffer();
    document.querySelectorAll("table").forEach((table) => {
      const cols = prepareTable(table);
      if (!cols) return;
      const { idx, nameIdx } = cols;
      table.querySelectorAll("tr.data").forEach((row) => {
        if (row.querySelector(".drlens-cell")) return;
        const span = row.cells[nameIdx]?.querySelector(".domain"); // przed wstawieniem komórki DR
        const td = document.createElement("td");
        td.className = "cell align-right drlens-cell";
        row.insertBefore(td, row.cells[idx] || null);
        if (!span) return;
        load(td, normalizeDomain(span.textContent));
      });
    });
  }

  scan();

  let timer = null;
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(scan, 250);
  }).observe(document.body, { childList: true, subtree: true });
})();
