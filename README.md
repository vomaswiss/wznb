# WznB – Premium Feuerwehr Comic Edition 1.3

Offline-PWA mit **Bierspenden**, **Zufallsauslosung (Glücksrad)**, **Runden-Zähler**, **Kameradenliste**, **Statistik** sowie **Backup und Import**. Funktioniert ohne Cloud oder Account.

## Start unter Windows 11

Im Ordner dieser Datei PowerShell starten:

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

Dann in Edge oder Chrome `http://127.0.0.1:8000` öffnen. Keine npm-Installation nötig.

## Aufbau

```
index.html            Grundgerüst: Kopfzeile, Inhaltsbereich, Navigation
style.css             gesamtes Design
app.js                Zustand, Ansichten, Logik, Inline-SVG-Illustrationen
sw.js                 Service Worker für den Offline-Betrieb
manifest.webmanifest  PWA-Manifest
art/                  lokal eingebundene WebP-Illustrationen
icons/                App-Icons (180 / 192 / 512 px)
```

Es werden keine externen Fonts, Skripte oder CDNs geladen. Alle Pfade sind
relativ, die App läuft daher auch in einem Unterverzeichnis wie
`https://konto.github.io/wznb/`.

Die Entwurfs-Mockups gehören nicht zum Repo – sie werden von der App nicht
gebraucht und sind über `.gitignore` ausgeschlossen.

## Auf das iPhone

Die App braucht HTTPS – sonst registriert sich der Service Worker nicht und der
Offline-Betrieb entfällt. Mit GitHub Pages:

1. Repository-Inhalt im Wurzelverzeichnis ablegen (`index.html` ganz oben)
2. Settings → Pages → Deploy from a branch → `main` → `/ (root)`
3. `https://<konto>.github.io/<repo>/` **in Safari** öffnen
4. Teilen → **Zum Home-Bildschirm**
5. Einmal mit Internetverbindung starten, damit der Cache gefüllt wird

Schritt 4 ist Pflicht, nicht Komfort: Safari löscht den Speicher einer Website
nach sieben Tagen ohne Nutzung – LocalStorage und Service-Worker-Cache
eingeschlossen. Laut WebKit gilt diese Löschung für Web-Apps auf dem
Home-Bildschirm nicht, da sie einen eigenen Nutzungszähler haben.

Auf `localhost` läuft die App ohne Service Worker, also ohne Offline-Modus.

## Daten und Privatsphäre

Lokale Speicherung im Browser (LocalStorage), kein Backend, keine externen Fonts oder Skripte. Vom Host können technische Zugriffsmetadaten verarbeitet werden; Namen und Spenden werden nicht von der App übertragen. Bei Löschen der Browserdaten können Einträge verloren gehen: unter Einstellungen regelmäßig ein JSON-Backup exportieren. **Vor Updates** ebenfalls ein Backup exportieren. Verwendete Schlüssel: `wznb-local-v1` für die Daten, `wznb-fairness` für den Fairness-Modus.

## Grenzen

- **Keine Synchronisierung.** Jedes Gerät führt seinen eigenen Datenbestand.
  Umzug auf ein neues Gerät nur über Backup exportieren und importieren.
- Alle Projektseiten eines GitHub-Kontos teilen sich die Adresse
  `<konto>.github.io`. Der Browser-Speicher hängt an dieser Adresse, nicht am
  Unterpfad – zwei dort abgelegte Versionen greifen auf dieselben Daten zu.
- `art/helmet-beer.webp` ist am oberen Rand angeschnitten; die Datei selbst hat
  dort keinen Rand mehr. Ein größeres Original kann ohne Codeänderung ersetzt
  werden, das Seitenverhältnis übernimmt die App aus dem Bild.
- Getestet im Browser auf Desktop-Breite und 430 × 932 px. Ein Test auf dem
  echten iPhone steht aus.
