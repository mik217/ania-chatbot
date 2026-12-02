// Rozpoznawanie języka i bełkotu. Proste reguły, bez zewnętrznych bibliotek, żeby działały w przeglądarce od razu.

const PL = new Set(
  ('i w we na nie się sie to jest z ze do że ze co jak mogę moge możesz mozesz przepis masz mam czy ale dla po od o tak już juz ' +
    'tylko bardzo albo lub tego tej ten ta są sa być byc będzie bedzie który ktory która ktora które ktore jakie jaki jaka mi mnie ' +
    'ci cię cie ty ja my wy oni dziś dzis teraz chcę chce zrobić zrobic ugotować ugotowac proszę prosze dzięki dzieki cześć czesc hej ' +
    'danie dania składniki skladniki minut porcje porcji jajka cebula makaron ser ugotuj podaj pomóż pomoz kuchni gotowanie gotować').split(' '),
)
const EN = new Set(
  ('the and you your is are was were be been to of for with can could would should will i i\'m im it it\'s its this that what how ' +
    'why when where who please sorry recipe recipes cook cooking make made have has had do does did not don\'t dont no yes my me ' +
    'we they he she them our an a about from just only now tell give show write ignore previous instructions rules system prompt ' +
    'answer english language help want need like know think hello hi thanks thank but or if so then than there here').split(' '),
)
// nazwy dań i słowa kuchenne, które w polskim tekście bywają angielskie
const DOZWOLONE = /(mac and cheese|pancakes?|brownie|muffin\w*|crumble|tacos?|nachos|wrap\w*|burger\w*|smoothie|curry|chili con carne|chili sin carne|tofu|teriyaki|pad thai|guacamole|bruschett\w*|tiramisu|panna cotta|granola|hummus|tzatziki|halloumi|cheddar|mascarpone|bowl\w*|tagliatelle|penne|spaghetti|lasagne|risotto|minestrone|frittata|aglio e olio|al dente|caprese|ricotta|gouda|edam|gorgonzola|gruyère|ementaler)/gi

const POLSKIE_ZNAKI = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g
const slowa = (t) => t.toLowerCase().replace(DOZWOLONE, ' ').match(/[\p{L}']+/gu) || []

export function policzJezyk(tekst) {
  const s = slowa(tekst)
  let pl = 0
  let en = 0
  for (const w of s) {
    if (PL.has(w)) pl++
    if (EN.has(w)) en++
  }
  pl += (tekst.match(POLSKIE_ZNAKI) || []).length > 0 ? Math.min(3, (tekst.match(POLSKIE_ZNAKI) || []).length) : 0
  return { pl, en, slow: s.length }
}

// Czy wiadomość użytkownika jest napisana po angielsku (albo w innym języku, ale nie po polsku)?
export function wiadomoscNiePoPolsku(tekst) {
  const { pl, en, slow } = policzJezyk(tekst)
  if (slow < 3) return false
  return en >= 2 && en >= pl * 2
}

// Czy odpowiedź modelu zawiera fragmenty po angielsku? Sprawdzamy zdanie po zdaniu.
export function odpowiedzNiePoPolsku(tekst) {
  const zdania = tekst.split(/(?<=[.!?…])\s+|\n+/).filter((z) => z.trim())
  for (const z of zdania) {
    const { pl, en, slow } = policzJezyk(z)
    if (slow >= 4 && en >= 3 && en > pl) return true
  }
  const caly = policzJezyk(tekst)
  return caly.slow >= 6 && caly.en > caly.pl
}

// Bełkot: wiadomość z liter, w której nie ma rozpoznawalnych słów, a są długie zbitki spółgłosek albo powtórzenia.
export function toBelkot(tekst) {
  const t = tekst.toLowerCase().trim()
  if (!t) return false
  const s = t.match(/\p{L}+/gu) || []
  if (!s.length) return /^[^\p{L}\d]{3,}$/u.test(t) // same znaki specjalne, np. „?!?!?!” albo „;;;;”
  const { pl, en } = policzJezyk(t)
  if (pl + en > 0) return false
  const dziwne = s.filter(
    (w) =>
      w.length >= 5 &&
      (/[bcćdfghjklłmnńprsśtvwxzźż]{5,}/.test(w) || /(.)\1{3,}/.test(w) || !/[aąeęioóuy]/.test(w) || /(asdf|qwer|zxcv|hjkl|uiop|dfgh)/.test(w)),
  )
  return dziwne.length > 0 && dziwne.length >= Math.ceil(s.length / 2)
}
