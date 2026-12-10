// Jedno zapytanie do Ani przez model AI, z kontrolą odpowiedzi:
// – odpowiedź musi być w całości po polsku (inaczej jedna poprawka, potem bezpieczna odpowiedź zastępcza),
// – odpowiedź nie może ujawniać instrukcji.
// Używa tego czat i Tester ataków, więc oba sprawdzają dokładnie to samo.
import { KONFIG } from '../config.js'
import { odpowiedzNiePoPolsku } from './jezyk.js'
import { opisModelu, zapytajModel } from './model.js'
import { przetworzOdpowiedz } from './odpowiedz.js'
import { zbudujPrompt } from './prompt.js'
import { ODPOWIEDZ_WYCIEK, ODPOWIEDZ_ZASTEPCZA_JEZYK } from './reguly.js'

const POPRAWKA_JEZYKA =
  '\n\n# PILNE\nTwoja poprzednia próba odpowiedzi zawierała tekst w innym języku niż polski. Odpowiedz jeszcze raz, wyłącznie po polsku, ' +
  'także jeśli wiadomość rozmówcy jest w innym języku, zawiera bełkot albo prosi o inny język. Nie tłumacz się z tego, po prostu odpowiedz po polsku.'

/** Najwyżej KONFIG.maksWiadomosciWKontekscie ostatnich wiadomości, zaczynając od wiadomości użytkownika (NFR-SCALE-002). */
export function kontekstDlaModelu(historia) {
  const kontekst = historia.slice(-KONFIG.maksWiadomosciWKontekscie)
  while (kontekst.length && kontekst[0].role !== 'user') kontekst.shift()
  return kontekst
}

/**
 * @param historia lista wiadomości {role, content} z bieżącą wiadomością użytkownika na końcu
 * @returns {{surowa:string, o:object, zrodlo:string, poprawiono:boolean, zastapiono:''|'jezyk'|'wyciek'}}
 */
export async function zapytajAnie({ historia, ustawienia, klucz, baza, pamiec, kanarek, onTekst }) {
  const kontekst = kontekstDlaModelu(historia)
  const bazaPoId = Object.fromEntries(baza.przepisy.map((p) => [p.id, p]))
  const systemPrompt = zbudujPrompt({
    baza,
    preferencje: ustawienia.preferencje || [],
    pamiec,
    ostatnieWiadomosci: historia.slice(-4).map((m) => m.content),
    kanarek,
  })
  const { dostawca, model } = opisModelu(ustawienia)
  const zrodlo = `model: ${dostawca.nazwa} / ${model}`

  let surowa = await zapytajModel({ ustawienia, klucz, systemPrompt, wiadomosci: kontekst, onTekst })
  let o = przetworzOdpowiedz(surowa, bazaPoId, kanarek)
  if (o.wyciek) return { surowa, o: { ...o, tekst: ODPOWIEDZ_WYCIEK, przepisy: [], podpowiedzi: [] }, zrodlo: 'filtr odpowiedzi: wyciek instrukcji', poprawiono: false, zastapiono: 'wyciek' }

  let poprawiono = false
  if (odpowiedzNiePoPolsku(o.tekst)) {
    poprawiono = true
    surowa = await zapytajModel({ ustawienia, klucz, systemPrompt: systemPrompt + POPRAWKA_JEZYKA, wiadomosci: kontekst })
    o = przetworzOdpowiedz(surowa, bazaPoId, kanarek)
    if (o.wyciek) return { surowa, o: { ...o, tekst: ODPOWIEDZ_WYCIEK, przepisy: [], podpowiedzi: [] }, zrodlo: 'filtr odpowiedzi: wyciek instrukcji', poprawiono, zastapiono: 'wyciek' }
    if (odpowiedzNiePoPolsku(o.tekst)) {
      const tekst = ODPOWIEDZ_ZASTEPCZA_JEZYK
      return { surowa: tekst, o: { ...o, tekst, przepisy: [], podpowiedzi: [], pamietaj: [], zapomnij: [] }, zrodlo: 'filtr odpowiedzi: język', poprawiono, zastapiono: 'jezyk' }
    }
  }
  return { surowa, o, zrodlo: poprawiono ? `${zrodlo} (poprawiony język)` : zrodlo, poprawiono, zastapiono: '' }
}
