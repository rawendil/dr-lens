# DR Lens – polityka prywatności / Privacy policy

Ostatnia aktualizacja / Last updated: 2026-12-01

## Polski

DR Lens to rozszerzenie przeglądarki, które pokazuje Domain Rating (DR3 i DR4) przy domenach na listach
w serwisie aftermarket.pl. Nie ma własnego serwera, nie używa analityki ani reklam i nie sprzedaje żadnych danych.

**Jakie dane są przetwarzane**

| Dane | Skąd | Dokąd trafiają | Po co |
|---|---|---|---|
| Nazwy domen z listy na aftermarket.pl | odczytywane z otwartej strony | do API Ahrefs (`api.ahrefs.com`) | pobranie Domain Rating |
| Twój klucz API Ahrefs | wpisujesz go w ustawieniach | przechowywany lokalnie; wysyłany tylko do API Ahrefs w nagłówku `Authorization` | uwierzytelnienie zapytań |
| Wyniki DR (cache, 7 dni) | odpowiedzi API Ahrefs | tylko lokalnie, w pamięci rozszerzenia | żeby nie pytać ponownie o te same domeny |
| Statystyki zapytań (liczniki, dziennik błędów z nazwą domeny i nagłówkami odpowiedzi) | rozszerzenie | tylko lokalnie | podgląd tempa zapytań i blokad w ustawieniach |

- Rozszerzenie działa wyłącznie na stronach `aftermarket.pl`. Nie czyta historii przeglądania ani innych stron.
- Wszystkie dane lokalne są w `storage.local` przeglądarki, na Twoim urządzeniu; nie są synchronizowane.
- W oknach prywatnych rozszerzenie niczego nie zapisuje (ani wyników, ani statystyk) – korzysta tylko z wyników zapisanych wcześniej w zwykłych oknach.
- Połączenia z Ahrefs idą wyłącznie przez HTTPS. Zapytania są wykonywane na Twoim koncie Ahrefs (Twoim kluczem),
  więc Ahrefs przetwarza je jak każde Twoje użycie API – zgodnie z [regulaminem](https://ahrefs.com/legal/terms)
  i [polityką prywatności Ahrefs](https://ahrefs.com/legal/privacy-policy) (regulamin dopuszcza m.in. wykorzystanie
  treści użytkownika do ulepszania usług).
- Autor rozszerzenia nie otrzymuje żadnych danych.

**Usunięcie danych:** „Wyczyść cache DR” i „Wyzeruj statystyki” w ustawieniach; odinstalowanie rozszerzenia usuwa wszystko,
łącznie z kluczem API.

**Zgodność z zasadami Chrome Web Store:** użycie danych jest zgodne z wymogami Chrome Web Store User Data Policy,
w tym z wymogami Limited Use. Dane służą wyłącznie jedynej funkcji rozszerzenia – pokazywaniu Domain Rating przy
domenach – i nie są przekazywane dalej poza zapytaniem do API Ahrefs niezbędnym do tej funkcji.

## English

DR Lens is a browser extension that shows Domain Rating (DR3 and DR4) next to domain names in listings on aftermarket.pl.
It has no server of its own, uses no analytics or ads, and does not sell any data.

**Data processed**

| Data | Source | Sent to | Purpose |
|---|---|---|---|
| Domain names from aftermarket.pl listings | read from the open page | Ahrefs API (`api.ahrefs.com`) | fetching Domain Rating |
| Your Ahrefs API key | you enter it in the options page | stored locally; sent only to the Ahrefs API in the `Authorization` header | authenticating requests |
| DR results (7-day cache) | Ahrefs API responses | local only | avoiding repeated lookups |
| Request statistics (counters, error log with domain name and response headers) | the extension | local only | showing request rate and blocks in the options page |

- The extension runs only on `aftermarket.pl` pages. It does not read your browsing history or other sites.
- All local data is kept in the browser's `storage.local` on your device and is not synced.
- In private browsing windows the extension stores nothing (no results, no statistics); it only reads results saved earlier in normal windows.
- Requests to Ahrefs use HTTPS only. They are made on your Ahrefs account (with your key), so Ahrefs handles them like
  any other API use of yours, under the [Ahrefs terms](https://ahrefs.com/legal/terms) and
  [Ahrefs privacy policy](https://ahrefs.com/legal/privacy-policy) (the terms allow, among other things, using user
  content to improve their services).
- The extension author receives no data.

**Deleting data:** use "Wyczyść cache DR" (clear DR cache) and "Wyzeruj statystyki" (reset statistics) in the options page;
uninstalling the extension removes everything, including the API key.

**Chrome Web Store compliance:** the use of information complies with the Chrome Web Store User Data Policy, including
the Limited Use requirements. Data is used solely for the extension's single purpose – showing Domain Rating next to
domain names – and is not transferred anywhere except the Ahrefs API request required for that purpose.

Kontakt / Contact: https://github.com/rawendil/dr-lens/issues

DR Lens is an independent project, not affiliated with, endorsed by or sponsored by Ahrefs or aftermarket.pl.
Domain Rating by [Ahrefs](https://ahrefs.com/).
