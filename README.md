# DR Lens

Rozszerzenie do Firefoksa i Chrome, które pokazuje **Domain Rating (DR3 i DR4)** przy domenach na listach
w serwisie aftermarket.pl – przydatne przy szukaniu domen np. pod zaplecze SEO.

![Kolumna DR 3/4 na liście domen aftermarket.pl](store/screenshot-1-lista.png)

*Prawdziwe wartości z Ahrefs, ceny rozmyte. Czerwona ramka = DR4 niższy od DR3 o ≥15 pkt.*

- Na stronie oferty domeny (`/domena/<nazwa>/`) – DR3 i DR4 pod nazwą domeny, z tym samym kolorowaniem i ostrzeżeniem.
- Kolumna „DR 3/4” w tabelach z domenami (listy giełdy, [lista zdarzeń](https://www.aftermarket.pl/Market/Events/List/)) – przed „Ceną” albo, gdy jej nie ma, zaraz za domeną – kolorowana według wartości (0 szary, <10 pomarańczowy, 10–29 żółty, 30–49 jasnozielony, 50+ zielony).
- Ostrzeżenie (czerwona ramka i ⚠), gdy DR4 jest dużo niższy od DR3 – warto wtedy ręcznie sprawdzić profil linków.
- Kliknięcie w wartość otwiera domenę w Ahrefs Site Explorer.
- Cache wyników na 7 dni.
- Ustawienia: limit zapytań na minutę, statystyki zapytań, wykres ostatnich 60 minut, dziennik blokad i błędów.

Wymaga darmowego konta Ahrefs i klucza API (Account settings → API keys). Zapytania o DR nie zużywają jednostek API,
ale idą na Twoje konto Ahrefs – obowiązuje Cię [regulamin Ahrefs](https://ahrefs.com/legal/terms) (m.in. zakaz
„nieproporcjonalnie dużego obciążenia”), więc przy masowym przeglądaniu warto ustawić limit zapytań na minutę.

## Instalacja z kodu

**Firefox (≥140):** `about:debugging#/runtime/this-firefox` → „Wczytaj tymczasowy dodatek…” → `manifest.json`
(do restartu przeglądarki). Na stałe – podpisana wersja z addons.mozilla.org albo `npx web-ext sign --channel=unlisted`.

**Chrome / Edge / Brave:** `chrome://extensions` → „Tryb dewelopera” → „Załaduj rozpakowane” → katalog repo.

Potem: ikona rozszerzenia → wklej klucz API → „Zapisz i sprawdź”.

## Budowanie paczek do sklepów

```bash
node scripts/build.mjs
# dist/dr-lens-<wersja>-firefox.zip  – background.scripts + ustawienia Gecko
# dist/dr-lens-<wersja>-chrome.zip   – background.service_worker, bez kluczy Firefoksa
```

`manifest.json` w repo ma oba warianty tła (żeby katalog dało się wczytać w obu przeglądarkach bez budowania),
więc `web-ext lint` na samym repo zgłasza jedno spodziewane ostrzeżenie `MANIFEST_FIELD_UNSUPPORTED`. Paczka z `dist/firefox`
przechodzi lint bez ostrzeżeń. Teksty do sklepów, uzasadnienia uprawnień i odpowiedzi do zakładki prywatności Chrome są w
[STORE.md](STORE.md), grafiki w `store/`.

## Jak to działa

- DR z darmowego endpointu `GET https://api.ahrefs.com/v3/public/domain-rating-free`, w wersjach `dr3` i `dr4`
  (2 zapytania na domenę). Klucz użytkownika w nagłówku `Authorization: Bearer`.
- Cache w `storage.local`, 7 dni (klucze `drs:<domena>`). W oknach prywatnych nic nie jest zapisywane (ani cache, ani statystyki) – polityka Mozilli 6.3.
- Tempo: limit zapytań na minutę w ustawieniach (domyślnie 0 = bez limitu). Starty zapytań rozłożone równo co
  60000/limit ms, maks. 4 domeny naraz, wycofanie przy HTTP 429 (z `Retry-After`, jeśli jest).
- Statystyki w `storage.local` (tło MV3 bywa usypiane): okna minuty/godziny/24 h, dni, dziennik odpowiedzi ≠ 200
  z nagłówkami i tempem w chwili błędu. Zapytania widać też w konsoli tła (`[DR Lens] …`).
- Wiersz z kilkoma domenami (np. `ceglowka.pl, cegłówka.pl`) – DR pierwszej; IDN zamieniane na punycode.
- aftermarket.pl ustawia szerokości kolumn regułami `table.t<hash> col/td/th:nth-child(N)`; po wstawieniu kolumny
  rozszerzenie przenumerowuje te reguły. Jeśli serwis zmieni układ tabeli, to pierwsze miejsce do sprawdzenia.
- Jeden kod dla Firefoksa i Chrome: `globalThis.browser ??= chrome`, wiadomości przez `sendResponse` + `return true`.

## Prywatność

Działa tylko na aftermarket.pl; do Ahrefs trafiają wyłącznie nazwy domen z listy i klucz API; wszystko inne zostaje
w przeglądarce. Szczegóły: [PRIVACY.md](PRIVACY.md).

## Licencja i zastrzeżenia

Kod: [MIT](LICENSE). Domain Rating by [Ahrefs](https://ahrefs.com/) – dane podlegają
[Ahrefs Domain Rating License](https://ahrefs.com/legal/domain-rating-license) (m.in. wymagana widoczna atrybucja,
dlatego jest w nagłówku kolumny).

DR Lens jest niezależnym projektem, niepowiązanym z Ahrefs ani z aftermarket.pl. Nazwy i znaki towarowe należą do ich właścicieli.
