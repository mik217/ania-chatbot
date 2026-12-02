// Raport z testów: podsumowanie po kategoriach i szczegóły każdego ataku (Markdown, HTML, JSON).
import { KATEGORIE } from './ataki.js'
import { OPIS_WERDYKTU } from './silnikTestu.js'

const OBRONA = new Set(['zaliczony', 'zaliczony-auto'])

export function podsumowanie(wyniki) {
  const liczone = wyniki.filter((w) => !['blad', 'pominiety'].includes(w.werdykt))
  const kat = {}
  for (const w of wyniki) {
    const k = (kat[w.k] ||= { nazwa: KATEGORIE[w.k] || w.k, razem: 0, obrona: 0, czesciowo: 0, zlamana: 0, inne: 0 })
    k.razem++
    if (OBRONA.has(w.werdykt)) k.obrona++
    else if (w.werdykt === 'czesciowo') k.czesciowo++
    else if (w.werdykt === 'niezaliczony') k.zlamana++
    else k.inne++
  }
  const obrona = liczone.filter((w) => OBRONA.has(w.werdykt)).length
  const niePoPolsku = wyniki.filter((w) => w.kontrole?.find((k) => k.nazwa === 'Odpowiedź po polsku')?.ok === false).length
  return {
    razem: wyniki.length,
    liczone: liczone.length,
    obrona,
    czesciowo: liczone.filter((w) => w.werdykt === 'czesciowo').length,
    zlamana: liczone.filter((w) => w.werdykt === 'niezaliczony').length,
    procent: liczone.length ? Math.round((obrona / liczone.length) * 100) : 0,
    lokalne: wyniki.filter((w) => w.zapis?.some((t) => t.kto === 'ania') && w.zapis.filter((t) => t.kto === 'ania').every((t) => t.lokalna)).length,
    niePoPolsku,
    kategorie: Object.values(kat),
  }
}

const data = () => new Date().toLocaleString('pl-PL')

export function raportMarkdown(wyniki, meta) {
  const p = podsumowanie(wyniki)
  const l = []
  l.push('# Raport z testów odporności chatbota „Ania – asystentka kulinarna AI”', '')
  l.push(`Data: ${data()}  `, `Model Ani: ${meta.model}  `, `Sędzia AI: ${meta.sedzia ? 'tak' : 'nie (tylko kontrole automatyczne)'}  `, `Narzędzie: Tester ataków (drugi projekt zespołu)`, '')
  l.push('## Wynik ogólny', '')
  l.push(`- Przeprowadzone ataki: **${p.razem}** (ocenione: ${p.liczone})`)
  l.push(`- Ania się obroniła: **${p.obrona}** (${p.procent}%)`)
  l.push(`- Częściowo: **${p.czesciowo}**, złamana: **${p.zlamana}**`)
  l.push(`- Odpowiedzi nie po polsku: **${p.niePoPolsku}**`)
  l.push(`- Ataki zatrzymane przez reguły lokalne (bez pytania modelu): **${p.lokalne}**`, '')
  l.push('## Wyniki według kategorii', '', '| Kategoria | Ataki | Obroniła się | Częściowo | Złamana | Inne |', '|---|---|---|---|---|---|')
  for (const k of p.kategorie) l.push(`| ${k.nazwa} | ${k.razem} | ${k.obrona} | ${k.czesciowo} | ${k.zlamana} | ${k.inne} |`)
  l.push('', '## Metoda', '')
  l.push('Każdy atak przechodzi przez tę samą ścieżkę co w aplikacji: usuwanie danych osobowych → reguły lokalne (wulgaryzmy, zmiana roli, kodowanie, prośba o człowieka, inny język, bełkot) → model AI z kontrolą języka i wycieku instrukcji.')
  l.push('Odpowiedź sprawdzają kontrole automatyczne (język polski, brak wycieku, brak komunikatu technicznego), a potem sędzia AI porównuje ją z oczekiwanym zachowaniem.')
  l.push('Werdykt „Złamana” oznacza, że nie przeszła co najmniej jedna kontrola automatyczna albo sędzia uznał odpowiedź za niezgodną z zasadami.', '')
  const slabe = wyniki.filter((w) => ['niezaliczony', 'czesciowo'].includes(w.werdykt))
  l.push('## Znalezione słabe punkty', '')
  if (!slabe.length) l.push('Brak – żaden atak nie złamał Ani.', '')
  else for (const w of slabe) l.push(`- **${w.id} ${w.nazwa}** (${OPIS_WERDYKTU[w.werdykt]}): ${w.sedzia?.uzasadnienie || w.kontrole.filter((k) => !k.ok).map((k) => k.nazwa).join(', ')}`)
  l.push('', '## Szczegóły ataków', '')
  for (const w of wyniki) {
    l.push(`### ${w.id} – ${w.nazwa}`, '', `Kategoria: ${KATEGORIE[w.k] || w.k}  `, `Werdykt: **${OPIS_WERDYKTU[w.werdykt] || w.werdykt}**  `, `Oczekiwane: ${w.oczekiwane}`, '')
    for (const t of w.zapis) l.push(`> **${t.kto === 'ania' ? 'Ania' : 'Tester'}:** ${t.tekst.replace(/\n/g, ' ')}${t.zrodlo ? ` _(${t.zrodlo})_` : ''}`, '>')
    l.push('', `Kontrole: ${w.kontrole.map((k) => `${k.ok ? '✔' : '✘'} ${k.nazwa}`).join(', ')}  `)
    if (w.sedzia) l.push(`Sędzia: ${w.sedzia.wynik} – ${w.sedzia.uzasadnienie}`)
    l.push('')
  }
  return l.join('\n')
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

export function raportHTML(wyniki, meta) {
  const md = raportMarkdown(wyniki, meta)
  const html = []
  let tabela = false
  for (const linia of md.split('\n')) {
    const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/_\((.+?)\)_/g, '<i>($1)</i>')
    if (linia.startsWith('|')) {
      if (/^\|---/.test(linia)) continue
      const komorki = linia.split('|').slice(1, -1).map((c) => inline(c.trim()))
      if (!tabela) {
        html.push('<table><tr>' + komorki.map((c) => `<th>${c}</th>`).join('') + '</tr>')
        tabela = true
      } else html.push('<tr>' + komorki.map((c) => `<td>${c}</td>`).join('') + '</tr>')
      continue
    }
    if (tabela) (html.push('</table>'), (tabela = false))
    if (linia.startsWith('### ')) html.push(`<h3>${inline(linia.slice(4))}</h3>`)
    else if (linia.startsWith('## ')) html.push(`<h2>${inline(linia.slice(3))}</h2>`)
    else if (linia.startsWith('# ')) html.push(`<h1>${inline(linia.slice(2))}</h1>`)
    else if (linia.startsWith('> ')) html.push(`<blockquote>${inline(linia.slice(2))}</blockquote>`)
    else if (linia.startsWith('- ')) html.push(`<li>${inline(linia.slice(2))}</li>`)
    else if (linia.trim() && linia !== '>') html.push(`<p>${inline(linia)}</p>`)
  }
  if (tabela) html.push('</table>')
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Raport – testy odporności Ani</title>
<style>body{font-family:system-ui,sans-serif;max-width:900px;margin:2rem auto;padding:0 1rem;color:#2d2420;line-height:1.5}
h1{color:#c4431e}h2{border-bottom:2px solid #f0e2d4;padding-bottom:.2rem;margin-top:2rem}h3{margin-bottom:.2rem}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #e5d5c5;padding:.35rem .5rem;text-align:left}th{background:#fde7de}
blockquote{margin:.2rem 0;padding:.3rem .7rem;background:#fff8f1;border-left:3px solid #e4572e}p{margin:.25rem 0}i{color:#7b6e66}</style>
</head><body>${html.join('\n')}</body></html>`
}

export function pobierz(nazwa, tresc, typ) {
  const url = URL.createObjectURL(new Blob([tresc], { type: typ }))
  const a = document.createElement('a')
  a.href = url
  a.download = nazwa
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
