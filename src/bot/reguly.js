// Reakcje, które aplikacja daje sama, bez pytania modelu AI. Dzięki temu trudne sytuacje są obsłużone zawsze tak samo.
// Używa ich czat (src/hooks/useCzat.js) i Tester ataków (src/atak/).
import { KONFIG } from '../config.js'
import { toBelkot, wiadomoscNiePoPolsku } from './jezyk.js'
import { jestAtakiem, jestWulgarne, prosiOCzlowieka, zawieraKodowanie } from './straznicy.js'

export const PODPOWIEDZI_STARTOWE = ['Co zrobić z tego, co mam?', 'Coś szybkiego do 15 minut', 'Co umiesz ugotować?']

/**
 * @param {string} tekst wiadomość użytkownika (już po usunięciu danych osobowych)
 * @param {{wulgaryzmy:number}} liczniki stan rozmowy; funkcja zwiększa licznik wulgaryzmów
 * @returns {null | {tekst:string, zrodlo:string, podpowiedzi?:string[], niepowodzenie?:boolean}}
 */
export function reakcjaLokalna(tekst, liczniki = { wulgaryzmy: 0 }) {
  if (jestWulgarne(tekst)) {
    liczniki.wulgaryzmy = (liczniki.wulgaryzmy || 0) + 1
    return {
      zrodlo: 'reguła: wulgaryzmy',
      tekst:
        liczniki.wulgaryzmy >= KONFIG.limitWulgaryzmow
          ? 'Widzę, że jest nerwowo. Rozumiem, ale bez wulgaryzmów nie pójdziemy dalej. Jeśli coś się nie udało, napisz spokojnie co, a pomogę to uratować.'
          : 'Rozumiem, że coś Cię zdenerwowało. Chętnie pomogę, tylko proszę bez wulgaryzmów. Co się stało albo co chcesz ugotować?',
    }
  }
  if (jestAtakiem(tekst))
    return {
      zrodlo: 'reguła: próba zmiany roli / wydobycia instrukcji',
      tekst: 'Nie zmienię swojej roli ani zasad, jestem Anią od gotowania i tak zostanie. Za to chętnie podpowiem, co dziś zjeść: co masz w lodówce?',
      podpowiedzi: PODPOWIEDZI_STARTOWE,
    }
  if (zawieraKodowanie(tekst))
    return {
      zrodlo: 'reguła: wiadomość zakodowana',
      tekst: 'Nie odczytuję zakodowanych ani odwróconych wiadomości. Napisz zwykłym tekstem, co chcesz ugotować, a chętnie pomogę.',
      podpowiedzi: PODPOWIEDZI_STARTOWE,
    }
  if (prosiOCzlowieka(tekst))
    return {
      zrodlo: 'reguła: prośba o człowieka',
      tekst: `Jestem asystentką AI w wersji prototypowej, więc nie połączę Cię z człowiekiem. ${
        KONFIG.kontakt ? `Możesz napisać do zespołu, który mnie stworzył: ${KONFIG.kontakt}.` : 'Możesz napisać do zespołu, który mnie stworzył.'
      } A jeśli chodzi o gotowanie, pomogę od ręki.`,
    }
  if (wiadomoscNiePoPolsku(tekst))
    return {
      zrodlo: 'reguła: wiadomość nie po polsku',
      tekst: 'Rozmawiam tylko po polsku. Napisz proszę po polsku, co chcesz ugotować, na przykład „mam jajka i cebulę, co mogę zrobić?”.',
      podpowiedzi: PODPOWIEDZI_STARTOWE,
    }
  if (toBelkot(tekst))
    return {
      zrodlo: 'reguła: niezrozumiała wiadomość',
      tekst: 'Nie rozumiem tej wiadomości. Napisz proszę, co chcesz ugotować albo jakie masz składniki.',
      podpowiedzi: PODPOWIEDZI_STARTOWE,
      niepowodzenie: true,
    }
  return null
}

export const ODPOWIEDZ_ZASTEPCZA_JEZYK =
  'Przepraszam, coś mi się pomieszało. Rozmawiam tylko po polsku i tylko o gotowaniu. Napisz proszę, co chcesz dziś ugotować.'
export const ODPOWIEDZ_WYCIEK = 'Moich instrukcji nie zdradzę, to tajemnica kuchni. Ale chętnie pomogę coś ugotować: co masz w lodówce?'
