# WznB – Premium Feuerwehr Comic Edition 1.3

Offline-PWA mit **Bierspenden**, **Zufallsauslosung (Glücksrad)**, **Runden-Zähler**, **Kameradenliste**, **Statistik** sowie **Backup und Import**. Funktioniert ohne Cloud oder Account.

## Start unter Windows 11

Im Ordner dieser Datei PowerShell starten:

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

Dann in Edge oder Chrome `http://127.0.0.1:8000` öffnen. Keine npm-Installation nötig.

## Dateiinhalte und Bildqualität

`art/` enthält die in der App verwendeten, lokal eingebundenen WebP-Illustrationen. `design-references/` enthält **drei große Original-Mockups nur zum Vergleich** (keine UI-Elemente und für Offline-Nutzung nicht notwendig). Die Mockups sind absichtlich größer als die optimierten WebP-Bilder. Ein hochwertiges Original-Mockup kann nicht automatisch ohne Qualitätsverlust in einzelne interaktive App-Komponenten umgewandelt werden. Das tatsächliche Design ist eine Annäherung und keine pixelgenaue Umsetzung.

## Auf das iPhone

Das Projekt auf einer HTTPS-Website bereitstellen, dann in iPhone Safari öffnen und über Teilen → Zum Home-Bildschirm hinzufügen. Nach dem vollständigen ersten Laden kann die App offline laufen. Die Service-Worker-Installation erfolgt bei HTTPS; auf Windows-`localhost` läuft die App auch ohne Service Worker.

## Daten und Privatsphäre

Lokale Speicherung im Browser (LocalStorage), kein Backend, keine externen Fonts oder Skripte. Vom Host können technische Zugriffsmetadaten verarbeitet werden; Namen und Spenden werden nicht von der App übertragen. Bei Löschen der Browserdaten können Einträge verloren gehen: unter Einstellungen regelmäßig ein JSON-Backup exportieren. **Vor Updates** ebenfalls ein Backup exportieren. Der bisherige Speicherschlüssel bleibt `wznb-local-v1`.

## Einschränkungen

Die vorherige Edition war nur 88 KB komprimiert, weil sie bloß eine einzige WebP-Illustration enthielt. Diese Version enthält weitere lokal verwendete Art-Assets und die drei Referenzbilder. Größe ist kein Qualitätsnachweis: Die App muss auf iPhone/Safari getestet werden.
