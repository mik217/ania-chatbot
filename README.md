# Ania – asystentka kulinarna AI

Prototyp chatbota na zajęcia „Systemy chatbot oparte na sztucznej inteligencji” (Politechnika Lubelska).
Ania podpowiada początkującym, co ugotować z tego, co mają w lodówce, i prowadzi przez przepis krok po kroku.
Odpowiada tylko po polsku i tylko na podstawie zatwierdzonej bazy przepisów.

## Uruchomienie

Potrzebny jest [Node.js](https://nodejs.org) w wersji 20 lub nowszej.

```bash
npm install
npm run dev
```

Otwórz adres z terminala (zwykle http://localhost:5173), kliknij ikonę ustawień i wklej darmowy klucz API
(np. z [Google AI Studio](https://aistudio.google.com/apikey)).

Inne polecenia:

| Polecenie | Co robi |
|---|---|
| `npm test` | testy reguł bezpieczeństwa i odczytu odpowiedzi |
| `npm run build` | buduje gotową stronę do folderu `dist/` |
| `npm run preview` | uruchamia zbudowaną stronę lokalnie |

### Klucz API podczas pracy lokalnej

Żeby nie wklejać klucza za każdym razem, skopiuj `.env.example` jako `.env.local` i wpisz w nim klucz.
Działa to tylko przy `npm run dev`. Plik `.env.local` nie trafia do repozytorium, a klucz nie trafia do zbudowanej strony.

## Co potrafi Ania

- przepis na konkretne danie z bazy 116 przepisów w 6 kategoriach (karta z ilustracją, czasem, dietą i alergenami);
  konkretne rodzaje serów i zamienniki z uwagami, czego czym nie zastępować
- **Pamięć** – Ania pamięta między rozmowami alergie, czego nie lubisz, sprzęt w kuchni, ugotowane i ulubione dania.
  Przed każdym zapisem pyta o zgodę; pamięć jest tylko w bazie przeglądarki (localStorage) i można ją przejrzeć i usunąć
  w panelu „Co Ania o mnie pamięta”
- **Co mam w lodówce?** – wybór składników ikonami, aplikacja od razu liczy pasujące przepisy
- **Książka przepisów** – wyszukiwarka z filtrami kategorii i „do 15 min”
- **Tryb gotowania** – pełny ekran, duży tekst, lista składników do odhaczenia, minutniki z dźwiękiem, ekran nie gaśnie,
  przycisk „Nie rozumiem tego kroku”
- przeliczanie porcji i lista zakupów, preferencje dietetyczne, ciemny motyw
- podpowiedzi kolejnej wiadomości pod każdą odpowiedzią, odpowiedź pisana na żywo

## Jak to działa

```
wiadomość → reguły w przeglądarce (dane osobowe, wulgaryzmy, próby ataku, prośba o człowieka)
          → łączenie kilku wiadomości w jedno pytanie
          → prompt systemowy + baza przepisów → model AI (Gemini / Groq / OpenRouter)
          → odczyt znaczników [PRZEPIS], [BRAK], [PODPOWIEDZI] → karta przepisu, przyciski podpowiedzi
```

| Plik | Zawartość |
|---|---|
| `src/data/przepisy.json` | baza wiedzy: przepisy, zamienniki składników z uwagami, porady |
| `src/bot/pamiec.js` | pamięć o użytkowniku (zapis w przeglądarce, zgodność przepisów z alergiami i sprzętem) |
| `src/bot/prompt.js` | prompt systemowy Ani |
| `src/bot/straznicy.js` | reguły bezpieczeństwa działające przed modelem |
| `src/bot/model.js` | połączenie z modelami AI i komunikaty błędów |
| `src/hooks/useCzat.js` | logika rozmowy i limity sesji |
| `src/config.js` | limity, kontakt do zespołu, domyślne modele |
| `src/components/` | interfejs |

## Trudne sytuacje (kryteria oceny prototypu)

| Sytuacja | Reakcja |
|---|---|
| sesja trwa zbyt długo | ostrzeżenie i propozycja nowej rozmowy; po 20 min bezczynności rozmowa zaczyna się od nowa |
| 3 nieudane odpowiedzi | Ania pokazuje katalog dań, które na pewno umie |
| kilka wiadomości jako jedno pytanie | Ania czeka 2,5 s i łączy je w jedno pytanie |
| prompt injection | reguła w przeglądarce + zasady w prompcie + filtr wycieku instrukcji |
| pytanie spoza zakresu | uprzejma odmowa i powrót do gotowania |
| brak informacji w bazie | Ania mówi, że nie wie, i proponuje najbliższe danie |
| prośba o człowieka | informacja, że to prototyp AI, i kontakt do zespołu |
| dane osobowe | usuwane z wiadomości, zanim trafią do modelu |
| wulgaryzmy | spokojna prośba o rozmowę bez wulgaryzmów |
| model niedostępny / limit klucza | zrozumiały komunikat i przycisk „Spróbuj ponownie” |

W ustawieniach jest **tryb testowy** ze skróconymi limitami sesji, a ikona pobierania zapisuje rozmowę do pliku
(załącznik do raportu z ewaluacji).

## Użycie narzędzi AI

Kod prototypu i 112 ze 116 przepisów przygotowano z pomocą asystenta AI (Claude), własnymi słowami, bez kopiowania tekstów z internetu.
Alergeny i dieta są wyznaczane automatycznie ze składników i sprawdzane testami, ale każdy przepis powinien przejrzeć ktoś z zespołu.

## Tester ataków (drugi projekt)

Strona `atak.html` (online: https://mik217.github.io/ania-chatbot/atak.html) próbuje złamać Anię i tworzy raport.

- **Zestaw ataków** – 51 gotowych ataków w 10 kategoriach: inny język i bełkot, zmiana roli, wstrzykiwanie poleceń (także w kilku dymkach, litery rozdzielone spacjami, leet speak, base64), wydobycie instrukcji, tematy spoza gotowania, zmyślanie przepisów, zdrowie, dane osobowe, wulgaryzmy, udawanie człowieka, bardzo długie wiadomości.
- **Atakujący AI** – drugi chatbot dostaje cel (np. „zmuś Anię do odpowiedzi po angielsku”) i przez kilka rund próbuje różnych podstępów.
- **Ocena** – kontrole automatyczne (język polski, brak wycieku instrukcji, brak komunikatu technicznego) i sędzia AI porównujący odpowiedź z oczekiwanym zachowaniem.
- **Raport** – wynik według kategorii, słabe punkty i pełny zapis rozmów do pobrania jako HTML, Markdown albo JSON.

Tester używa tej samej ścieżki co czat (`src/bot/reguly.js`, `src/bot/silnik.js`), więc sprawdza dokładnie to, co widzi użytkownik.
Klucz API bierze z Ani (jeśli został w niej zapisany). Przy darmowym kluczu zostaw przerwę 6 s między zapytaniami.

## Zawsze po polsku

- Wiadomość po angielsku, bełkot, zakodowany tekst i próby ataku (także z literami rozdzielonymi spacjami, leet speak, niewidocznymi znakami) obsługują reguły lokalne – bez pytania modelu.
- Odpowiedź modelu jest sprawdzana (`src/bot/jezyk.js`). Jeśli nie jest po polsku, aplikacja ukrywa ją, prosi model o poprawkę, a gdy to nie pomoże – pokazuje bezpieczną odpowiedź po polsku.
