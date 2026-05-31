# Plutokratie — Aufstieg zur Macht

Ein Wirtschafts- und Machtspiel im Geiste von **Plutocracy**. Du beginnst als
kleiner Unternehmer mit €50.000 und arbeitest dich zum allmächtigen Plutokraten
hoch: Du baust ein Firmenimperium, manipulierst die Börse, bestichst Politiker,
drückst Gesetze durchs Parlament — und versuchst, die Kontrolle über den Staat
zu übernehmen, ohne dass dich das Volk stürzt.

## Spielen

Einfach `index.html` im Browser öffnen — keine Installation, keine Abhängigkeiten.

```
# z. B.
xdg-open index.html      # Linux
open index.html          # macOS
start index.html         # Windows
```

Der Spielstand wird automatisch im Browser (localStorage) gespeichert.

## Ziel

Erreiche **€1 Mrd. Vermögen UND 100 % Macht** über das Parlament.

Du verlierst, wenn du **bankrott** gehst (Vermögen < 0) oder dein
**Ansehen auf 0 %** fällt (Revolution).

## Spielmechaniken

| Bereich | Was du tust |
|---|---|
| 🏭 **Imperium** | Unternehmen kaufen (Bäckerei → Tech-Gigant). Jede Branche bringt Monatsertrag, manche schaden dem Ansehen. Preise steigen exponentiell. |
| 📈 **Börse** | Fünf Aktien mit schwankenden Kursen handeln. Ereignisse und Gesetze bewegen den Markt. |
| 🏛️ **Politik** | Politiker bestechen (Geld → Einfluss), Parlamentssitze sichern (Einfluss → Macht), Gesetze durchsetzen (Steuersenkung, Subventionen, Deregulierung, Monopol …). |
| 📜 **Chronik** | Lückenlose Historie aller Monatsbilanzen und Ereignisse. |

Jeden Monat (`Monat vorrücken ▶` oder `Auto ⏵`) fließen Erträge, werden Steuern
fällig, bewegt sich die Börse, verschiebt sich dein Ansehen — und mit ~45 %
Wahrscheinlichkeit tritt ein **Zufallsereignis** ein (Boom, Rezession, Streik,
Skandal, Proteste …), bei dem du oft eine Entscheidung treffen musst.

### Der Teufelskreis der Macht

Mehr Macht und konzernfreundliche Gesetze steigern deinen Profit — kosten aber
**Ansehen**. Sinkt das Ansehen zu tief, drohen Proteste und Revolution. Halte es
mit Wohltätigkeit, beliebten Branchen (Bäckerei, Medien) oder Propaganda oben.

## Technik

Reines HTML/CSS/JavaScript ohne Build-Schritt oder externe Bibliotheken.

- `index.html` — Struktur
- `styles.css` — Gestaltung
- `game.js` — gesamte Spiellogik

Viel Erfolg, Genosse Plutokrat. 👑
