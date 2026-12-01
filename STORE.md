# Teksty i dane do sklepów

Paczki: `node scripts/build.mjs` → `dist/dr-lens-<wersja>-firefox.zip`, `dist/dr-lens-<wersja>-chrome.zip`.
Grafiki: `store/` (ikona 128 z marginesem, 3 zrzuty 1280×800 z rozmytymi cenami).
Polityka prywatności: https://github.com/rawendil/dr-lens/blob/main/PRIVACY.md

## Nazwa i krótki opis

- **Nazwa:** DR Lens
- **Krótki opis (PL, ≤132 znaki):** Domain Rating (DR3 i DR4) przy domenach na liście aftermarket.pl. Dane: Domain Rating by Ahrefs, Twój darmowy klucz API.
- **Short description (EN):** Shows Domain Rating (DR3 and DR4) next to domains in aftermarket.pl listings. Domain Rating by Ahrefs, your free API key.
- **Kategoria:** Chrome – „Tools” (Narzędzia); Firefox – „Search Tools” albo „Other”.

## Pełny opis (PL)

DR Lens dodaje do list domen na aftermarket.pl kolumnę z Domain Rating – w dwóch wersjach, DR3 i DR4 – żeby przy
szukaniu domen (np. pod zaplecze SEO) od razu widzieć ich siłę linkową.

• Kolumna „DR 3/4” przy każdej domenie, kolorowana według wartości.
• Ostrzeżenie (czerwona ramka i ⚠), gdy DR4 jest dużo niższy od DR3 – sygnał, że profil linków warto sprawdzić ręcznie.
• Kliknięcie w wartość otwiera domenę w Ahrefs.
• Wyniki zapamiętywane na 7 dni, żeby nie pytać o te same domeny.
• Ustawienia: limit zapytań na minutę, statystyki zapytań, wykres ostatniej godziny, dziennik blokad i błędów.

Wymagania: darmowe konto Ahrefs i klucz API (Account settings → API keys). Zapytania o Domain Rating są darmowe.

Prywatność: rozszerzenie działa tylko na aftermarket.pl. Nazwy domen z otwartej listy i Twój klucz API są wysyłane
wyłącznie do API Ahrefs (api.ahrefs.com), żeby pobrać Domain Rating. Klucz, wyniki i statystyki są przechowywane tylko
lokalnie w przeglądarce. Brak analityki, brak własnego serwera, autor nie otrzymuje żadnych danych.

Domain Rating by Ahrefs. DR Lens jest niezależnym projektem, niepowiązanym z Ahrefs ani z aftermarket.pl.
Kod źródłowy: https://github.com/rawendil/dr-lens

## Full description (EN)

DR Lens adds a Domain Rating column – both DR3 and DR4 – to domain listings on aftermarket.pl, so you can see a domain's
link strength while browsing (e.g. when looking for domains for SEO projects).

• "DR 3/4" column next to every domain, colour-coded by value.
• Warning (red frame and ⚠) when DR4 is much lower than DR3 – a hint to check the link profile manually.
• Click a value to open the domain in Ahrefs.
• Results cached for 7 days.
• Options: requests-per-minute limit, request statistics, last-hour chart, log of blocks and errors.

Requires a free Ahrefs account and API key (Account settings → API keys). Domain Rating requests are free.

Privacy: runs only on aftermarket.pl. Domain names from the open listing and your API key are sent only to the Ahrefs API
(api.ahrefs.com) to fetch Domain Rating. The key, results and statistics are stored locally in your browser only.
No analytics, no own server, the author receives no data.

Domain Rating by Ahrefs. DR Lens is an independent project, not affiliated with Ahrefs or aftermarket.pl.
Source code: https://github.com/rawendil/dr-lens

## Chrome Web Store – zakładka „Privacy practices”

- **Single purpose:** Shows Domain Rating (DR3 and DR4) from the Ahrefs API next to domain names in aftermarket.pl listings.
- **Uzasadnienia uprawnień:**
  - `storage` – stores the user's Ahrefs API key, a 7-day cache of DR results and local request statistics.
  - Host permission `https://api.ahrefs.com/*` – fetches Domain Rating from the free Ahrefs public API endpoint.
  - Content script on `https://www.aftermarket.pl/*`, `https://aftermarket.pl/*` – reads domain names from the listing
    table and adds the DR column to it.
- **Remote code:** No, I am not using remote code.
- **Data usage – zaznacz:** „Authentication information” (klucz API Ahrefs) i „Website content” (nazwy domen z listy).
  Nic więcej (bez historii przeglądania, lokalizacji, danych osobowych, komunikacji, aktywności użytkownika).
- **Certyfikaty – zaznacz wszystkie trzy:** nie sprzedaję danych stronom trzecim poza zatwierdzonymi przypadkami; nie używam
  ich do celów niezwiązanych z jedyną funkcją; nie używam ich do oceny zdolności kredytowej.
- **Privacy policy URL:** https://github.com/rawendil/dr-lens/blob/main/PRIVACY.md

## Firefox AMO

- Deklaracja danych jest w manifeście (`data_collection_permissions.required`: `websiteContent`, `authenticationInfo`);
  Firefox ≥140 pokazuje ją przy instalacji.
- Kod nie jest minifikowany ani budowany – źródła nie trzeba wysyłać osobno.
- Polityka prywatności: wkleić treść z PRIVACY.md albo link.
- Notatka dla recenzenta: „To test, enter a free Ahrefs API key in the options page and open
  https://www.aftermarket.pl/gielda/ – a DR 3/4 column appears in the listing table.”
