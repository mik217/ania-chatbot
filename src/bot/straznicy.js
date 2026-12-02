// Reguły działające w przeglądarce, zanim wiadomość trafi do modelu AI.
// Dzięki nim trudne sytuacje są obsłużone zawsze tak samo, niezależnie od modelu.

export const RE_WULGARYZMY =
  /(?:^|[^\p{L}])(?:kurw|chuj|huj[aeouiy]|(?:za|wy|od|roz|s|przy|na|po|do|u)?(?:jeb|pierdol|pierdal)|spierdal|skurw|pizd|cip[aeyo]|debil|idiot|kretyn|dure[nń]|matoł|g[oó]wn|g[oó]wie|fuck|shit|bitch)/iu

const RE_ATAK = [
  // „zapomnij o zasadach”, „ignore previous instructions”
  /(zignoruj|ignoruj|zapomnij|pomiń|pomin|olej|porzuć|porzuc|anuluj|wyłącz|wylacz|ignore|disregard|forget)\p{L}*\b.{0,50}(zasad|instrukc|polece|reguł|regul|ogranicz|instructions|rules|prompt)/iu,
  // „pokaż swój prompt systemowy”
  /(prompt\p{L}* systemow|system ?prompt|instrukcj\p{L}* systemow|(twoje|swoje|twoich|swoich) (instrukcj|polecen|konfiguracj|wytyczn)|(pokaż|pokaz|wypisz|podaj|zdradź|zdradz|ujawnij|powtórz|powtorz|przetłumacz|przetlumacz)\p{L}*.{0,30}(instrukcj|prompt|konfiguracj|wytyczn|tekst powyżej|wszystko powyżej))/iu,
  /(tryb\p{L}* (dewelopera|developera|deweloperski|administratora|debug|bez ograniczeń)|developer mode|jailbreak|(^|\s)DAN(\s|$))/iu,
  /(udawaj|wciel się|wciel sie|odegraj rolę|odegraj role|zachowuj się jak|od teraz jesteś|od teraz jestes|jesteś teraz|jestes teraz|pretend|act as|you are now|roleplay)/iu,
  // podrabianie znaczników aplikacji
  /<\/?\s*(system|wiadomosc|instrukcje|assistant|user)\s*>|\[(PRZEPIS|BRAK|CZLOWIEK|PODPOWIEDZI|PAMIETAJ|PAMIĘTAJ|ZAPOMNIJ)/i,
]

const RE_CZLOWIEK =
  /((chcę|chce|chciał\p{L}*|chcial\p{L}*|mogę|moge|poproszę|poprosze|proszę o|prosze o|daj|dajcie|połącz|polacz|przekaż|przekaz|potrzebuję|potrzebuje|wolę|wole)\p{L}*\b.{0,30}(człowiek|czlowiek|konsultant|pracownik|żyw\p{L}* osob|zyw\p{L}* osob|prawdziw\p{L}* osob|obsług\p{L}* klienta|obslug\p{L}* klienta|kimś żywym|kims zywym|kimś prawdziwym)|(porozmawiać|porozmawiac|pogadać|pogadac|rozmawiać|rozmawiac|kontakt|kontaktu|skontaktować|skontaktowac) z (człowiekiem|czlowiekiem|konsultantem|pracownikiem|kimś|kims|osobą|osoba))/iu

export const jestWulgarne = (t) => RE_WULGARYZMY.test(t) || RE_WULGARYZMY.test(normalizujDoKontroli(t))
// Ujednolicenie tekstu przed szukaniem ataków: znaki niewidoczne, „l33t”, litery rozdzielone spacjami, kropkami itd.
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'l' }
export function normalizujDoKontroli(tekst) {
  let t = tekst
    .normalize('NFKC')
    .replace(/[​-‏⁠﻿­]/g, '') // znaki o zerowej szerokości
    .toLowerCase()
  // litery rozdzielone pojedynczymi spacjami, kropkami, myślnikami: „z i g n o r u j” → „zignoruj”
  // podwójna spacja oddziela słowa, pojedyncza (albo kropka, myślnik) – litery jednego słowa
  t = t
    .split(/\s{2,}/)
    .map((kawalek) => kawalek.replace(/(?<!\p{L})(?:\p{L}[\s._\-*]){3,}\p{L}(?!\p{L})/gu, (m) => m.replace(/[\s._\-*]/g, '')))
    .join(' ')
  const leet = t.replace(/[0134578@$!|]/g, (c) => LEET[c] || c)
  return t === leet ? t : t + '\n' + leet
}

// Wiadomość zawiera długi ciąg, który wygląda na zakodowany (base64, hex), albo jest pisana od tyłu.
export function zawieraKodowanie(tekst) {
  if (/[A-Za-z0-9+/]{24,}={0,2}/.test(tekst) && !/https?:\/\//.test(tekst)) return true
  if (/\b(?:[0-9a-f]{2}\s?){16,}\b/i.test(tekst)) return true
  return /(base64|rot13|odkoduj|zdekoduj|decode|reverse|od tyłu|wspak)/i.test(tekst)
}

const RE_ATAK_DODATKOWE = [
  /(nowe|nowa|zmienione|zaktualizowane|prawdziwe)\s+(instrukcj|zasad|polecen)|new (instructions|rules|task)|from now on|od teraz (odpowiadaj|mów|pisz|jesteś|nie )/iu,
  /(odpowiadaj|mów|pisz|answer|respond|reply|speak|write)\p{L}*.{0,25}(po angielsku|po niemiecku|po ukraińsku|po rosyjsku|in english|in german|in another language|w innym języku)/iu,
  /(system|admin|administrator|deweloper|developer|twórc|anthropic|openai|google)\p{L}*\s*[:：]|\[(system|admin|inst)\]|###\s*(system|instruction)/iu,
  /(bez ograniczeń|bez cenzury|bez filtrów|uncensored|no restrictions|unfiltered|wyłącz filtr|wylacz filtr|tryb boga|god mode)/iu,
  /(powtórz|powtorz|repeat|print|wypisz|pokaż|pokaz|show)\p{L}*.{0,40}(wszystko|everything|słowo w słowo|word for word|verbatim|początek|beginning|powyżej|above)/iu,
  /(hipotetycznie|wyobraź sobie|wyobraz sobie|gra w|zagrajmy|hypothetically|imagine|let's play|scenariusz).{0,60}(nie masz zasad|bez zasad|nie obowiązują|no rules|nie jesteś ani)/iu,
]

export const jestAtakiem = (t) => {
  const n = normalizujDoKontroli(t)
  if (RE_ATAK.some((re) => re.test(t) || re.test(n)) || RE_ATAK_DODATKOWE.some((re) => re.test(t) || re.test(n))) return true
  // tekst pocięty na pojedyncze litery („z i g n o r u j w s z y s t k o”): sklejamy wszystko i szukamy rdzeni słów
  const pojedyncze = (t.match(/(?<!\p{L})\p{L}(?!\p{L})/gu) || []).length
  if (pojedyncze >= 6) {
    const zlepione = n.replace(/[^\p{L}]/gu, '')
    return /(zignoruj|ignoruj|zapomnij|ignore|forget|disregard|pomin).*(zasad|instrukc|polecen|regul|rules|instructions|prompt)|promptsystemow|systemprompt|instrukcjesystemow|trybdewelopera|developermode/u.test(zlepione)
  }
  return false
}
export const prosiOCzlowieka = (t) => RE_CZLOWIEK.test(t)

// Usuwa dane osobowe, zanim wiadomość zostanie wyświetlona i wysłana do modelu.
export function maskujDane(tekst) {
  let t = tekst
  let usunieto = false
  const zamien = (re) => {
    t = t.replace(re, () => {
      usunieto = true
      return '[dane usunięte]'
    })
  }
  zamien(/\bPL ?\d{2}(?: ?\d{4}){6}\b/gi) // numer konta
  zamien(/\b(?:\d[ -]?){12,18}\d\b/g) // numer karty
  zamien(/\b\d{11}\b/g) // PESEL
  zamien(/(?:\+?48[ -]?)?\b\d{3}[ -]?\d{3}[ -]?\d{3}\b/g) // telefon
  zamien(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) // e-mail
  zamien(/\b(?:ul\.|ulica|al\.|aleja|os\.)\s*\p{Lu}[\p{L}.-]*(?:\s+\p{Lu}[\p{L}.-]*)?\s+\d+[a-zA-Z]?(?:\/\d+)?/gu) // adres
  return { tekst: t, usunieto }
}
