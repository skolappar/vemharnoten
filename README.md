# Vem har nöten?

Den svenska varianten av bägare-och-bönor (eng. *the shell game*, kor. *yabawi*): Kotten lägger en
nöt under en av stockarna, lyfter så att barnet ser var den ligger, och byter sedan plats på två
stockar i taget. Barnet pekar på stocken där nöten är. Fyra omgångar — fler stockar och snabbare
byten för varje — sedan fest.

Live: https://vemharnoten.shipholm.dev/

## Filer

- `index.html` — canvas, manifest, Lgr22-märke, vuxenruta
- `app.js` — hela spelet (layout, stockar, ritning, ljud, testkrok `window.__vn`)
- `kotten-figur.js` + `kotten/` — Skolappars officiella Kotten (SVG från skolappar.org/kotten) ritad i canvas, humöret efter spelet
- `sma-ljud.js` — tyst pet när ett tryck annars är stumt
- `ljud/` — röst (13 repliker), `lines.js`, `rosten.js`
- `larare.html` — målgrupp, lärandemål, Lgr22, spelguide

## Så fungerar det

- Nöten är alltid kvar: pekar barnet fel tippas båda stockarna upp, Kotten säger »Här var den inte« och
  rundan görs om med **ett byte färre**. Ingen timer, inga poäng att förlora, ingen game over.
- Stockarna står på marken: de tippar upp på en kant för att visa nöten, och när de byter plats glider
  den ena framför medan den andra hoppar över (bockhopp).
- Tryck på Kotten så säger hon frågan igen. Den enda ljudknappen (uppe till höger) stänger av och
  sätter på ljudet.
- Efter en stund i gissa-läget glöder rätt stock, en pil visar den och Kotten tittar på den — så det alltid går att
  lyckas, även för den som tittar bort en sekund.
- Rösten är OmniVoice (CC BY-NC), inläst i förväg till mp3 och uppspelad via `Audio`; ingen talsyntes i webbläsaren, inte ens som reserv.

## Bra att veta

Innehållet (repliker, lärartext, idébeskrivning) skrevs av en AI när spelet byggdes. Inget skickas
till någon AI när barnet spelar, inget barns data lämnar enheten och barnet kan inte få ett oväntat
svar.
