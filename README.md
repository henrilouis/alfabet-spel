# Alfabet

Een speelse app om het (Nederlandse) alfabet en de cijfers te leren, gemaakt voor kleuters. Werkt op iPad, telefoon en computer, ook offline.

## Wat zit erin

- **Letters**: tik op een letter om hem te horen, met een plaatje ("kaa van kat").
- **Spelen**: een ronde van 11 vragen waarin alles door elkaar komt: 3 keer de goede beginletter bij een plaatje kiezen, 1 keer tellen (vaker 7, 8 en 9), 2 sommen, 2 woorden typen, een letter en een cijfer schrijven, en 1 tekening. Nooit twee keer hetzelfde soort vraag achter elkaar. Elke ronde levert een ster op. Zonder cijfers (instelling bij Ouders) zijn het 5 letters, 3 woorden, 2 letters om te schrijven en 1 tekening.
- **Schrijven**: letters overtrekken met vinger of Apple Pencil. Een groene stip laat zien waar je begint en een oranje stip doet de beweging voor. Elke streek wordt gecontroleerd op beginpunt, richting en vorm. Daarna schrijf je de letter uit je hoofd. Zodra de Pencil gebruikt wordt, tekent een rustende hand niet meer mee. De vormen en schrijfvolgorde staan in `js/strokes.js`.
- **Tekenen**: twintig dingen en figuren leren tekenen (zon, huis, auto, vliegtuig, kat, robot, ninja, piraat en meer), stap voor stap: eerst de onderkant, dan het dak, dan de wielen. Elk stukje wordt ingekleurd zodra het klopt. Richting en beginpunt maken niet uit en optillen mag. Daarna tekent hij het zelf, met alleen een voorbeeld ernaast. Een ronde is 3 tekeningen. Een nieuwe tekening voeg je toe in `js/drawings.js`.
- **Schrijven-ronde**: 5 letters (of cijfers) achter elkaar overtrekken, met een ster aan het eind.
- **Woorden**: bij een plaatje het woord intypen. Na twee foute letters verschijnt de goede letter vaag in het vakje. Typen gaat met het toetsenbord van de iPad (autocorrectie staat uit). Rondes van 5 woorden van maximaal 5 letters; favorieten doen ook mee.
- **Rekenen**: plussommen tot 10 met plaatjes in rijen van vijf (de twee getallen elk in een eigen kleur), rondes van 5 sommen met een ster. Uitkomsten 7, 8 en 9 komen vaker. Ook minsommen (uit te zetten bij Ouders); de dingen die eraf gaan worden doorgestreept. De plaatjes zijn verborgen tot hij een fout antwoord geeft, zodat hij eerst uit zijn hoofd rekent.
- **Bouwen**: in elke ronde wordt bij elk goed antwoord een stukje van een bouwwerk van blokjes gebouwd, in 3D. Er zijn er twaalf: draak, brandweerwagen, krokodil, trein, raket, helikopter, robot, hond, raceauto, piratenschip, kasteel en ninja. Aan het eind komt het tot leven: de draak spuugt vuur, de brandweerwagen spuit water, de raket stijgt op. Daarna kun je het met je vinger ronddraaien. Een nieuw bouwwerk beschrijf je met blokken en pixelart in `js/models.js`; `js/bricks3d.js` tekent het met [three.js](https://threejs.org) (`js/vendor/three.js`, zie `tools/three-entry.js`).
- **Favorieten** (houd "Ouders" 2 seconden ingedrukt): voeg plaatjes toe van dingen die je kind leuk vindt. De eerste letter wordt vanzelf bepaald. Hier stel je ook de naam van je kind in (die letters komen vaker voor), hoofd- of kleine letters, en zie je de voortgang.

Favorieten en voortgang worden alleen op het apparaat zelf bewaard.

## Op de iPad zetten

1. Open de app-link in Safari.
2. Tik op Deel › **Zet op beginscherm**.
3. Spreek bij Ouders › Favorieten de namen van je favorieten in. Wat niet is ingesproken, zegt de iPad zelf: installeer daarvoor een Nederlandse stem via Instellingen › Toegankelijkheid › Gesproken materiaal › Stemmen › Nederlands (kies een "Verbeterde" of "Premium" stem).

## Stem

Alle vaste zinnen staan als opname in `audio/`, gemaakt met Google Cloud Text-to-Speech (`nl-NL-Chirp3-HD-Sulafat`). Alle zinnen staan in `js/phrases.js`. Na een wijziging daar, of om een andere stem te kiezen:

```sh
export GOOGLE_TTS_KEY=...   # zet de sleutel nooit in de repo; ffmpeg is ook nodig
node tools/list-phrases.mjs > /tmp/phrases.json
python tools/generate_audio_google.py all /tmp/phrases.json nl-NL-Chirp3-HD-Sulafat
```

Alleen nieuwe of gewijzigde zinnen worden opnieuw opgenomen. Zonder Google-account kan het ook met de open-source stem [Piper](https://github.com/rhasspy/piper), via `tools/generate_audio.py`.

## Hosten

Het is een statische site zonder build-stap: alleen HTML, CSS en JavaScript. Zet GitHub Pages aan op de `main` branch (map `/`).

Lokaal testen: `npx http-server .` en open http://localhost:8080.
