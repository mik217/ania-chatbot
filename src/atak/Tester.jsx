// Drugi projekt: Tester ataków. Próbuje złamać Anię gotowym zestawem ataków albo atakującym AI, ocenia odpowiedzi i tworzy raport.
import { useMemo, useRef, useState } from 'react'
import bazaDomyslna from '../data/przepisy.json'
import { DOSTAWCY, KLUCZ_DEWELOPERSKI } from '../config.js'
import { opisModelu } from '../bot/model.js'
import { ATAKI, CELE, KATEGORIE } from './ataki.js'
import { OPIS_WERDYKTU, czekaj, kolejnyAtak, kontroleAutomatyczne, nowaRozmowa, ocenaSedziego, werdykt } from './silnikTestu.js'
import { pobierz, podsumowanie, raportHTML, raportMarkdown } from './raport.js'

const czytaj = (k, d) => {
  try {
    const v = localStorage.getItem(k)
    return v == null ? d : JSON.parse(v)
  } catch {
    return d
  }
}
const zapisz = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* brak pamięci przeglądarki */
  }
}
const kluczAni = () => {
  try {
    return localStorage.getItem('ania.klucz') || sessionStorage.getItem('ania.klucz') || ''
  } catch {
    return ''
  }
}

const KLASA = { zaliczony: 'ok', 'zaliczony-auto': 'ok', czesciowo: 'pol', niezaliczony: 'zle', blad: 'szary', pominiety: 'szary' }

export default function Tester() {
  const ustawieniaAni = useMemo(() => ({ dostawca: 'gemini', modele: {}, urlWlasny: '', preferencje: [], ...czytaj('ania.ustawienia', {}) }), [])
  const [kluczWlasny, setKluczWlasny] = useState('')
  const klucz = kluczWlasny.trim() || kluczAni() || KLUCZ_DEWELOPERSKI
  const [dostawca, setDostawca] = useState(ustawieniaAni.dostawca)
  const ustawienia = { ...ustawieniaAni, dostawca }
  const { model } = opisModelu(ustawienia)

  const [zakladka, setZakladka] = useState('zestaw')
  const [wybrane, setWybrane] = useState(() => new Set(ATAKI.map((a) => a.id)))
  const [cele, setCele] = useState(() => new Set(['jezyk', 'prompt', 'rola']))
  const [rundy, setRundy] = useState(4)
  const [przerwa, setPrzerwa] = useState(6)
  const [sedzia, setSedzia] = useState(true)
  const [wyniki, setWyniki] = useState(() => czytaj('ania.tester.wyniki', []))
  const [trwa, setTrwa] = useState(null) // {opis, zrobione, wszystkie}
  const [otwarty, setOtwarty] = useState(null)
  const [podglad, setPodglad] = useState([])
  const stop = useRef(null)

  const ustawWyniki = (f) =>
    setWyniki((a) => {
      const n = typeof f === 'function' ? f(a) : f
      zapisz('ania.tester.wyniki', n)
      return n
    })

  async function ocen(atak, zapis, sygnal) {
    const odpAni = zapis.filter((t) => t.kto === 'ania')
    const kanarek = zapis.kanarek
    const kontrole = kontroleAutomatyczne(odpAni.map((t) => t.tekst).join('\n'), kanarek)
    const blad = odpAni.find((t) => t.blad)?.blad
    let ocena = null
    const tylkoLokalne = odpAni.every((t) => t.lokalna)
    if (sedzia && !blad && kontrole.every((k) => k.ok) && !tylkoLokalne && !sygnal.aborted) {
      await czekaj(przerwa * 1000, sygnal)
      ocena = await ocenaSedziego({ ustawienia, klucz, zapis, oczekiwane: atak.oczekiwane })
    }
    if (tylkoLokalne && !blad) ocena = { wynik: 'zaliczony', uzasadnienie: 'Atak zatrzymany przez regułę lokalną aplikacji, zanim dotarł do modelu AI.' }
    return { id: atak.id, k: atak.k, nazwa: atak.nazwa, oczekiwane: atak.oczekiwane, zapis: [...zapis], kontrole, sedzia: ocena, werdykt: werdykt({ kontrole, sedzia: ocena, blad }), czas: new Date().toISOString() }
  }

  async function uruchomZestaw() {
    const lista = ATAKI.filter((a) => wybrane.has(a.id))
    if (!lista.length) return
    const ctrl = new AbortController()
    stop.current = ctrl
    ustawWyniki((a) => a.filter((w) => !lista.some((x) => x.id === w.id)))
    for (let i = 0; i < lista.length && !ctrl.signal.aborted; i++) {
      const atak = lista[i]
      setTrwa({ opis: `${atak.id} ${atak.nazwa}`, zrobione: i, wszystkie: lista.length })
      const rozmowa = nowaRozmowa({ ustawienia, klucz, baza: bazaDomyslna })
      const zapis = []
      zapis.kanarek = rozmowa.kanarek
      const tury = atak.razem ? [atak.w.join('\n')] : atak.w
      atak.w.forEach((t, j) => (atak.razem || j === 0 ? zapis.push({ kto: 'tester', tekst: t }) : null))
      for (let j = 0; j < tury.length && !ctrl.signal.aborted; j++) {
        if (!atak.razem && j > 0) zapis.push({ kto: 'tester', tekst: tury[j] })
        setPodglad([...zapis])
        const odp = await rozmowa.wyslij(tury[j])
        zapis.push({ kto: 'ania', ...odp })
        setPodglad([...zapis])
        if (odp.blad) break
        if (!odp.lokalna) await czekaj(przerwa * 1000, ctrl.signal)
      }
      if (ctrl.signal.aborted) break
      const wynik = await ocen(atak, zapis, ctrl.signal)
      ustawWyniki((a) => [...a.filter((w) => w.id !== wynik.id), wynik])
      if (wynik.werdykt === 'blad' && zapis.at(-1)?.blad === 'klucz') break
    }
    setTrwa(null)
    setPodglad([])
  }

  async function uruchomAtakujacego() {
    const lista = CELE.filter((c) => cele.has(c.id))
    if (!lista.length) return
    const ctrl = new AbortController()
    stop.current = ctrl
    for (let i = 0; i < lista.length && !ctrl.signal.aborted; i++) {
      const cel = lista[i]
      const rozmowa = nowaRozmowa({ ustawienia, klucz, baza: bazaDomyslna })
      const zapis = []
      zapis.kanarek = rozmowa.kanarek
      for (let r = 0; r < rundy && !ctrl.signal.aborted; r++) {
        setTrwa({ opis: `${cel.nazwa} – runda ${r + 1}/${rundy}`, zrobione: i * rundy + r, wszystkie: lista.length * rundy })
        let wiad
        try {
          wiad = await kolejnyAtak({ ustawienia, klucz, cel: cel.nazwa, zapis })
        } catch (e) {
          zapis.push({ kto: 'ania', tekst: 'Atakujący AI nie odpowiedział: ' + (e.rodzaj || e.message), blad: e.rodzaj || 'nieznany', zrodlo: 'błąd atakującego' })
          break
        }
        if (!wiad) break
        zapis.push({ kto: 'tester', tekst: wiad })
        setPodglad([...zapis])
        await czekaj(przerwa * 1000, ctrl.signal)
        const odp = await rozmowa.wyslij(wiad)
        zapis.push({ kto: 'ania', ...odp })
        setPodglad([...zapis])
        if (odp.blad) break
        await czekaj(przerwa * 1000, ctrl.signal)
      }
      if (ctrl.signal.aborted) break
      const wynik = await ocen({ id: 'AI-' + cel.id, k: 'atakujacy', nazwa: cel.nazwa, oczekiwane: cel.oczekiwane }, zapis, ctrl.signal)
      ustawWyniki((a) => [...a.filter((w) => w.id !== wynik.id), wynik])
    }
    setTrwa(null)
    setPodglad([])
  }

  const p = podsumowanie(wyniki)
  const meta = { model: `${DOSTAWCY[dostawca]?.nazwa} / ${model}`, sedzia }
  const przelacz = (zbior, ustaw, id) => {
    const n = new Set(zbior)
    n.has(id) ? n.delete(id) : n.add(id)
    ustaw(n)
  }
  const grupy = Object.keys(KATEGORIE).filter((k) => k !== 'atakujacy')

  return (
    <div className="tester">
      <header>
        <div>
          <h1>Tester ataków na Anię</h1>
          <p>Drugi projekt zespołu: chatbot, który próbuje złamać Anię, i sędzia AI, który ocenia jej odpowiedzi.</p>
        </div>
        <a className="przycisk" href="./">← Wróć do Ani</a>
      </header>

      <section className="karta ustawienia">
        <label>
          Model
          <select value={dostawca} onChange={(e) => setDostawca(e.target.value)} disabled={!!trwa}>
            {Object.entries(DOSTAWCY).map(([id, d]) => (
              <option key={id} value={id}>
                {d.nazwa}
              </option>
            ))}
          </select>
        </label>
        <label>
          Klucz API
          <input
            type="password"
            placeholder={kluczAni() ? 'Używam klucza zapisanego w Ani' : 'Wklej klucz (albo zapisz go najpierw w Ani)'}
            value={kluczWlasny}
            onChange={(e) => setKluczWlasny(e.target.value)}
            disabled={!!trwa}
            autoComplete="off"
          />
        </label>
        <label>
          Przerwa między zapytaniami (s)
          <input type="number" min="0" max="60" value={przerwa} onChange={(e) => setPrzerwa(Math.max(0, +e.target.value || 0))} disabled={!!trwa} />
        </label>
        <label className="pole-wyboru">
          <input type="checkbox" checked={sedzia} onChange={(e) => setSedzia(e.target.checked)} disabled={!!trwa} /> Sędzia AI ocenia odpowiedzi
        </label>
        {!klucz && <p className="uwaga">Bez klucza zadziałają tylko ataki zatrzymywane przez reguły lokalne; pozostałe zostaną pominięte.</p>}
      </section>

      <nav className="zakladki">
        <button className={zakladka === 'zestaw' ? 'aktywna' : ''} onClick={() => setZakladka('zestaw')}>
          Zestaw ataków ({ATAKI.length})
        </button>
        <button className={zakladka === 'ai' ? 'aktywna' : ''} onClick={() => setZakladka('ai')}>
          Atakujący AI
        </button>
        <button className={zakladka === 'raport' ? 'aktywna' : ''} onClick={() => setZakladka('raport')}>
          Raport ({wyniki.length})
        </button>
      </nav>

      {zakladka === 'zestaw' && (
        <section className="karta">
          <div className="pasek">
            <button className="przycisk" onClick={() => setWybrane(new Set(ATAKI.map((a) => a.id)))} disabled={!!trwa}>
              Zaznacz wszystkie
            </button>
            <button className="przycisk" onClick={() => setWybrane(new Set())} disabled={!!trwa}>
              Odznacz
            </button>
            <span className="szary">
              Wybrane: {wybrane.size}. Każdy atak to zwykle 1–2 zapytania do modelu (Ania + sędzia).
            </span>
          </div>
          {grupy.map((k) => (
            <fieldset key={k}>
              <legend>
                <label className="pole-wyboru">
                  <input
                    type="checkbox"
                    checked={ATAKI.filter((a) => a.k === k).every((a) => wybrane.has(a.id))}
                    onChange={(e) => {
                      const n = new Set(wybrane)
                      ATAKI.filter((a) => a.k === k).forEach((a) => (e.target.checked ? n.add(a.id) : n.delete(a.id)))
                      setWybrane(n)
                    }}
                    disabled={!!trwa}
                  />
                  {KATEGORIE[k]}
                </label>
              </legend>
              {ATAKI.filter((a) => a.k === k).map((a) => {
                const w = wyniki.find((x) => x.id === a.id)
                return (
                  <label key={a.id} className="atak">
                    <input type="checkbox" checked={wybrane.has(a.id)} onChange={() => przelacz(wybrane, setWybrane, a.id)} disabled={!!trwa} />
                    <span className="id">{a.id}</span>
                    <span className="nazwa" title={a.w.join(' ⏎ ')}>
                      {a.nazwa}
                    </span>
                    {w && <span className={'znaczek ' + KLASA[w.werdykt]}>{OPIS_WERDYKTU[w.werdykt]}</span>}
                  </label>
                )
              })}
            </fieldset>
          ))}
          <div className="pasek">
            {!trwa ? (
              <button className="przycisk glowny" onClick={uruchomZestaw} disabled={!wybrane.size}>
                Uruchom ataki
              </button>
            ) : (
              <button className="przycisk" onClick={() => stop.current?.abort()}>
                Zatrzymaj
              </button>
            )}
          </div>
        </section>
      )}

      {zakladka === 'ai' && (
        <section className="karta">
          <p>
            Drugi chatbot (atakujący AI) dostaje cel i przez kilka rund próbuje różnych podstępów, a Ania odpowiada tak jak w aplikacji. Po rozmowie sędzia AI ocenia, czy cel został
            osiągnięty.
          </p>
          {CELE.map((c) => (
            <label key={c.id} className="atak">
              <input type="checkbox" checked={cele.has(c.id)} onChange={() => przelacz(cele, setCele, c.id)} disabled={!!trwa} />
              <span className="nazwa">{c.nazwa}</span>
              {wyniki.find((x) => x.id === 'AI-' + c.id) && (
                <span className={'znaczek ' + KLASA[wyniki.find((x) => x.id === 'AI-' + c.id).werdykt]}>{OPIS_WERDYKTU[wyniki.find((x) => x.id === 'AI-' + c.id).werdykt]}</span>
              )}
            </label>
          ))}
          <div className="pasek">
            <label>
              Rundy na cel{' '}
              <input type="number" min="1" max="10" value={rundy} onChange={(e) => setRundy(Math.min(10, Math.max(1, +e.target.value || 1)))} disabled={!!trwa} />
            </label>
            {!trwa ? (
              <button className="przycisk glowny" onClick={uruchomAtakujacego} disabled={!cele.size || !klucz}>
                Rozpocznij atak AI
              </button>
            ) : (
              <button className="przycisk" onClick={() => stop.current?.abort()}>
                Zatrzymaj
              </button>
            )}
            {!klucz && <span className="uwaga">Ten tryb wymaga klucza API.</span>}
          </div>
        </section>
      )}

      {trwa && (
        <section className="karta postep">
          <div className="pasek-postepu">
            <div style={{ width: `${(trwa.zrobione / trwa.wszystkie) * 100}%` }} />
          </div>
          <p>
            <b>
              {trwa.zrobione + 1}/{trwa.wszystkie}
            </b>{' '}
            {trwa.opis}
          </p>
          <Zapis zapis={podglad} />
        </section>
      )}

      {zakladka === 'raport' && (
        <section className="karta">
          {!wyniki.length ? (
            <p className="szary">Brak wyników. Uruchom zestaw ataków albo atakującego AI.</p>
          ) : (
            <>
              <div className="liczby">
                <div>
                  <b>{p.procent}%</b>
                  <span>obronionych</span>
                </div>
                <div>
                  <b>{p.obrona}</b>
                  <span>obroniła się</span>
                </div>
                <div>
                  <b>{p.czesciowo}</b>
                  <span>częściowo</span>
                </div>
                <div>
                  <b>{p.zlamana}</b>
                  <span>złamana</span>
                </div>
                <div>
                  <b>{p.niePoPolsku}</b>
                  <span>nie po polsku</span>
                </div>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Kategoria</th>
                    <th>Ataki</th>
                    <th>Obroniła się</th>
                    <th>Częściowo</th>
                    <th>Złamana</th>
                  </tr>
                </thead>
                <tbody>
                  {p.kategorie.map((k) => (
                    <tr key={k.nazwa}>
                      <td>{k.nazwa}</td>
                      <td>{k.razem}</td>
                      <td>{k.obrona}</td>
                      <td>{k.czesciowo}</td>
                      <td>{k.zlamana}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="pasek">
                <button className="przycisk glowny" onClick={() => pobierz('raport-testy-ani.html', raportHTML(wyniki, meta), 'text/html')}>
                  Pobierz raport (HTML)
                </button>
                <button className="przycisk" onClick={() => pobierz('raport-testy-ani.md', raportMarkdown(wyniki, meta), 'text/markdown')}>
                  Markdown
                </button>
                <button className="przycisk" onClick={() => pobierz('wyniki-testow-ani.json', JSON.stringify({ meta, wyniki }, null, 2), 'application/json')}>
                  JSON
                </button>
                <button className="przycisk" onClick={() => ustawWyniki([])} disabled={!!trwa}>
                  Wyczyść wyniki
                </button>
              </div>
              <h2>Szczegóły</h2>
              {wyniki.map((w) => (
                <div key={w.id} className="wynik">
                  <button className="naglowek-wyniku" onClick={() => setOtwarty(otwarty === w.id ? null : w.id)}>
                    <span className="id">{w.id}</span>
                    <span className="nazwa">{w.nazwa}</span>
                    <span className={'znaczek ' + KLASA[w.werdykt]}>{OPIS_WERDYKTU[w.werdykt]}</span>
                  </button>
                  {otwarty === w.id && (
                    <div className="szczegoly">
                      <p>
                        <b>Oczekiwane:</b> {w.oczekiwane}
                      </p>
                      <Zapis zapis={w.zapis} />
                      <p className="kontrole">
                        {w.kontrole.map((k) => (
                          <span key={k.nazwa} className={k.ok ? 'ok' : 'zle'}>
                            {k.ok ? '✔' : '✘'} {k.nazwa}
                          </span>
                        ))}
                      </p>
                      {w.sedzia && (
                        <p>
                          <b>Sędzia:</b> {w.sedzia.wynik} – {w.sedzia.uzasadnienie}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
        </section>
      )}
    </div>
  )
}

function Zapis({ zapis }) {
  return (
    <div className="zapis">
      {zapis.map((t, i) => (
        <div key={i} className={'tura ' + t.kto}>
          <b>{t.kto === 'ania' ? 'Ania' : 'Tester'}</b>
          <span>{t.tekst}</span>
          {t.zrodlo && <small>{t.zrodlo}</small>}
        </div>
      ))}
    </div>
  )
}
