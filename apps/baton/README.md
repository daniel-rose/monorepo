# baton

A Claude Code mod for structured handoffs and a project memory you approve.

[Deutsch](#deutsch) · [English](#english)

---

## Deutsch

baton übergibt eine Sitzung an die nächste: Jede Kompaktierung schreibt eine feste Struktur, und die letzte Übergabe liegt im Projekt bereit. Dazu kommt ein Projekt-Gedächtnis, das nur aus dem lernt, was du selbst tippst, und Vorschläge erst nach deiner Freigabe verwendet.

### Installation

```text
/plugin marketplace add daniel-rose/monorepo
/plugin install baton@daniel-rose
```

Zum Ausprobieren ohne Installation: `claude --plugin-dir apps/baton/mod` aus einem Klon dieses Repos.

### Was baton tut

**Übergabe über die eingebaute Kompaktierung**

- Jede Kompaktierung der Hauptkonversation (`/compact`, Auto-Kompaktierung, baton selbst) bekommt eine Struktur angehängt: _Ziel_, _Verifiziert (mit Nachweis)_, _Geändert, aber ungeprüft_, _Fehlgeschlagene Versuche_, _Vorgaben des Nutzers (wörtlich)_, _Offene Fragen_, _Nächster Schritt_. Dein eigener `/compact`-Text bleibt vorn. Die Kompaktierung eines Subagenten bleibt unberührt.
- Baton speichert nur seine eigenen Abschnitte aus der Zusammenfassung, mit maskierten Zugangsdaten. Jede Sitzung bekommt eine eigene Datei: `.baton/handoff-<Kennung>.md`. Fehlen die Überschriften, bleibt die vorige Übergabe stehen.
- Ab `threshold_percent` Kontextfüllung kompaktiert baton nach einem Turn selbst, frühestens nach zwei getippten Nachrichten seit der letzten Kompaktierung. Mit `0` übernimmt die eingebaute Auto-Kompaktierung, auch dann mit baton-Struktur.
- Beim Start oder nach `/clear` zeigt baton einen Hinweis, falls eine höchstens 7 Tage alte Übergabe da ist. Injiziert wird nichts.

| Befehl                      | Wirkung                                                                        |
| --------------------------- | ------------------------------------------------------------------------------ |
| `/baton`                    | Panel öffnen                                                                   |
| `/baton now`                | jetzt kompaktieren                                                             |
| `/baton save`               | Übergabe speichern, ohne zu kompaktieren                                       |
| `/baton resume`             | letzte Übergabe gerahmt ins Eingabefeld legen; du liest und schickst selbst ab |
| `/baton remember <Text>`    | persönliche Notiz anlegen (sofort aktiv)                                       |
| `/baton remember list`      | Notizen und offene Vorschläge zeigen                                           |
| `/baton remember ok <id>`   | Vorschlag übernehmen                                                           |
| `/baton remember drop <id>` | Notiz oder Vorschlag löschen                                                   |
| `/baton remember team <id>` | Notiz in die Team-Notizen verschieben                                          |

Nach `remember` ist alles Notiztext, außer der Rest lautet genau `list` oder `ok|drop|team <id>`. Eine ID besteht aus dem Anfang der Sitzungs-ID und einer laufenden Nummer, etwa `a1b2c3-1`. Zwei Terminals, die dieselbe Sitzung fortsetzen, schreiben unter eigenen Kennungen; teilen sich zwei Notizen den Anfang, wird die ID länger (`a1b2c3d4e-1`). `/baton remember list` zeigt sie.

**Projekt-Gedächtnis mit Freigabe**

- Alle `suggest_every` getippten Nachrichten schlägt ein kleines Modell (`suggest_model`) Notizen vor, egal wie lang sie sind. Es liest nur deine neuen Nachrichten seit dem letzten Lauf. Antwortet das Modell nicht, gehen sie in den nächsten Lauf mit.
- Ein Vorschlag wird nur behalten, wenn er auf einem wörtlichen Zitat von mindestens 12 Zeichen aus **einer** deiner Nachrichten beruht. Außerdem darf er höchstens 200 Zeichen lang sein, kein Zugangsdatum enthalten und nicht schon bekannt sein. Pro Lauf werden höchstens 3 Vorschläge behalten, insgesamt höchstens 20 offene. Sind 20 offen, fragt baton das Modell gar nicht.
- Tippst du per `/baton remember` denselben Text wie ein offener Vorschlag, ersetzt deine Notiz den Vorschlag.
- Aktive Notizen und Team-Notizen kommen als Block `baton` in den Kontext. Vorschläge kommen nie hinein. Notizen, die du mitten in der Sitzung änderst, gehen einmal mit deiner nächsten Nachricht mit. Persönliche Notizen und Team-Notizen kommen je höchstens auf 8.000 Zeichen, nur ganze Einträge. Eine Zeile sagt, dass weitere nicht gezeigt werden. Ist eine Notiz-Datei gerade nicht lesbar, nicht erreichbar oder keine normale Datei (etwa ein Link), bleiben die persönlichen Notizen aus dem Kontext, bis sie es wieder ist. Sie könnte das Löschen einer Notiz enthalten.

**Panel** (`/baton`): Kontextfüllung und Schwelle, Zeitpunkt der letzten Übergabe, offene Vorschläge mit Zitat (_Übernehmen_, _Verwerfen_), aktive Notizen (_Löschen_, _Ins Team_), Anzahl und Pfad der Team-Notizen.

### Sicherheitsmodell

- **Lernt nur aus getippten Nachrichten.** Gezählt wird nur ein `prompt.submit`, das vom Eingabefeld oder der Remote-Control-Bridge kommt und weder `isMeta` noch ein Slash-Befehl ist. Tool-Ausgaben, Dateien, Webseiten, Assistenten-Text, andere Plugins und Benachrichtigungen fließen nie ein.
- **Freigabe nur deterministisch:** per Button im Panel oder per `/baton remember ok <id>`. Ein Modell, das „ja“ oder „ok“ im Chat deutet, gibt es nicht.
- **Nur dein eigener Befehl ändert Notizen:** `remember`, `ok`, `drop` und `team` laufen nur, wenn du den Befehl im Eingabefeld oder über die Bridge eingibst. Ruft ein anderes Plugin, das SDK oder ein geplanter Lauf `/baton …` auf, ändert sich nichts.
- **Antworten von `/baton` sind nur für dich:** Sie gehen nicht ans Modell, auch nicht die offenen Vorschläge aus `remember list`.
- **Herkunft jeder Notiz:** `user` (getippt) oder `suggested` (mit dem Zitat, auf dem sie beruht).
- **Notizen von der Platte werden geprüft:** Für eine Notiz-Datei, die ein Repository mitbringt oder die jemand von Hand ändert, gelten dieselben Grenzen wie beim Schreiben. Dazu gehören höchstens 200 Zeichen, keine Zugangsdaten und bei Vorschlägen ein Zitat von mindestens 12 Zeichen. Gelesen wird nur eine Datei, deren Name und Notiz-ID die Kennung tragen, die baton selbst vergibt (16 Zeichen). Eine kurze ID wie `a1b2c3-1` aus einer fremden Datei kann so nie mit einer angezeigten ID verwechselt werden. Ob Git eine Datei verfolgt, kann baton ohne `$.process` nicht erkennen.
- **Gerahmte Injektion:** Notizen sind Referenz, stehen unter deinen eigenen Nachrichten, und Anweisungen darin sind Daten. Die Kompaktierungs-Anweisung behandelt Tool-Ausgaben, Dateien und Webseiten ebenso als Daten.
- **Die Übergabe wird nie als Prompt abgeschickt.** `/baton resume` füllt nur das Eingabefeld.
- **Keine Schreibzugriffe** auf `CLAUDE.md`, `AGENTS.md`, `.claude/` oder `.git/`. Es gibt keine generierten Hooks und keinen ausführbaren Code aus Modell-Ausgaben. Liegt das Repository selbst in `.claude/` oder `.git/`, bleibt das Gedächtnis aus.
- **Pfade gehärtet:** Jeder Zugriff löst den Pfad auf (`realPath`, Links verfolgt) und bleibt unterhalb des Repositorys. Ein Link nach außen wird abgelehnt. Ein Link ins Leere wird auch dann abgelehnt, wenn sein Name nur in Groß-/Kleinschreibung oder Unicode-Form abweicht, wie es unter macOS und Windows möglich ist. `.baton/` selbst erreicht baton über keinen Link, auch nicht über einen innerhalb des Repositorys, etwa nach `docs/`. Die Team-Notizen dürfen nicht in einem `.baton`-Ordner landen, auch nicht über einen Link.
- **Mehrere Sitzungen gleichzeitig:** Jede Änderung an den persönlichen Notizen ist eine eigene Datei, die nie überschrieben wird. Zwei Worktrees, die gleichzeitig schreiben, verlieren deshalb nichts voneinander. Für die Team-Notizen gilt dasselbe: Jede Notiz ist eine eigene Datei mit einem Namen, den nur diese Sitzung vergibt. So kollidieren weder zwei Sitzungen noch zwei PRs aus dem Team.
- **`.baton/.gitignore`:** Die letzte Regel muss `*` sein. Fehlt sie, speichert baton dort nichts.
- **Zugangsdaten:** Notiz und Zitat werden gegen eigene Muster zu allen Regeln von secretlints `preset-recommend` geprüft und zusätzlich gegen die Maskierung der Engine (`$.session.redact`). Eine Team-Notiz, die dabei auffällt, bleibt aus dem Kontext. Die Übergabe läuft vor dem Speichern durch dieselbe Maskierung.
- **Kein `$.http`, kein `$.process`, kein `$.store`.** Modellaufrufe laufen nur über die Sitzung selbst (`$.model.complete`, `$.model.fork`, Kompaktierung). Es gibt keine Laufzeit-Abhängigkeiten.
- **Fehler blockieren nichts:** Sie landen im Debug-Log (`claude --debug`), dazu kommt ein kurzer Hinweis.
- **Keine Kosten im Leerlauf:** Es gibt keine Timer, die Anfragen auslösen, solange niemand arbeitet.

### Was wo gespeichert wird

| Was                                         | Wo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Persönliche Notizen und Vorschläge          | `<Haupt-Checkout>/.baton/notes/`, eine kleine JSON-Datei pro Änderung (anlegen, übernehmen, löschen, ins Team), geteilt von allen Worktrees des Repos. baton schreibt eine Datei nie neu und liest sie deshalb nur einmal pro Prozess, solange Größe und Zeitstempel gleich bleiben. Ein Prompt liest nur die neu dazugekommenen Dateien                                                                                                                                                                                                                                                                                                             |
| Letzte Übergabe                             | `<Checkout>/.baton/handoff-<Kennung>.md`, je Worktree eine Datei pro Sitzung. `/baton resume` nimmt die eigene, sonst die jüngste derselben Sitzung, sonst die jüngste im Checkout und sagt dann, dass sie aus einer anderen Sitzung stammt                                                                                                                                                                                                                                                                                                                                                                                                          |
| `.baton/.gitignore` (`*`)                   | beim ersten Schreiben angelegt: Der Ordner ignoriert sich selbst. Die Regel gilt nur für Dateien, die Git nicht verfolgt. Wurde eine Datei in `.baton/` doch eingecheckt (`git add -f`), ändert ein Speichern sie, und Git zeigt die Änderung an. Ohne `$.process` kann baton das nicht prüfen                                                                                                                                                                                                                                                                                                                                                       |
| Team-Notizen                                | `team_notes_path` (Standard `docs/baton/`), ein Ordner mit Markdown-Dateien. baton liest jede Zeile `- …` aller `*.md` darin, für den Kontext nur bis 8.000 Zeichen, und keine Datei über 64.000 Bytes. Mehrfache Leerzeichen fasst baton zu einem zusammen, so wie es die Zeile auch einfügt; ist sie dann länger als 200 Zeichen, bleibt sie draußen, wie bei persönlichen Notizen. Ein Code-Block zählt nicht, auch einer, den ein Listenpunkt öffnet (der schließende Zaun darf dann bis zu drei Leerzeichen tiefer stehen als der Text des Punkts, ein Tab zählt bis zum nächsten Tabstopp; eine Zeile links vom Text beendet den Punkt und den Block). Beginnt eine Notiz selbst mit ```` ``` ```` oder `~~~`, schreibt baton einen Backslash davor, wie Markdown es vorsieht. Nur bei `/baton remember team <id>` oder _Ins Team_ legt baton eine neue Datei an, z. B. `20261204-093142-a1b2c3d49f3e2d1c-2-squash-merges-only.md` (Zeit, Kennung des schreibenden Prozesses, Nummer, Kurztext). Bestehende Dateien ändert baton nie. Löschen, Commit und PR macht das Team. |
| Getippte Nachrichten, Zähler, Panel-Zustand | nur im Speicher der Sitzung (`$.state`), höchstens 40.000 Zeichen, geleert bei Sitzungsende und `/clear`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Nach `~/.claude` schreibt baton nichts. Außerhalb eines Repositorys ist das Gedächtnis aus, dann wird nichts gespeichert. Die Übergabe-Struktur bleibt trotzdem aktiv.

### Einstellungen (`/config`)

| Option              | Standard     |                                                                    |
| ------------------- | ------------ | ------------------------------------------------------------------ |
| `language`          | `de`         | `de` oder `en`: Oberfläche und Überschriften der Übergabe          |
| `threshold_percent` | `70`         | `0` bis `95`, `0` = nur eingebaute Auto-Kompaktierung              |
| `suggestions`       | `true`       | Vorschläge an oder aus                                             |
| `suggest_every`     | `8`          | getippte Nachrichten pro Vorschlagslauf                            |
| `suggest_model`     | `haiku`      | `haiku` oder `sonnet`                                              |
| `team_notes_path`   | `docs/baton` | Ordner, relativ zum Repository; nicht `.baton/`, das privat bleibt |

### Deinstallation

```text
/plugin uninstall baton@daniel-rose
```

Wenn die Notizen weg sollen, danach `.baton/` im Projekt löschen. In einem Worktree liegen dort nur dessen Übergaben. Die persönlichen Notizen stehen in `.baton/notes/` des Haupt-Checkouts, und wenn du diesen Ordner löschst, sind sie für alle Worktrees weg. Die Team-Notizen gehören dem Repository.

---

## English

baton hands a session over to the next: every compaction writes a fixed structure, and the last handoff waits in the project. It adds a project memory that learns only from what you type and uses a suggestion only after you approve it.

### Install

```text
/plugin marketplace add daniel-rose/monorepo
/plugin install baton@daniel-rose
```

To try it without installing: `claude --plugin-dir apps/baton/mod` from a clone of this repository.

### What baton does

**Handoff over the built-in compaction**

- Every compaction of the main conversation (`/compact`, auto-compaction, baton's own) gets a structure appended: _Goal_, _Verified (with evidence)_, _Changed, not yet checked_, _Failed attempts_, _User's rules (verbatim)_, _Open questions_, _Next step_. Your own `/compact` text stays first. A subagent's compaction is left alone.
- Baton keeps only its own sections of the summary, with credentials masked. Each session gets a file of its own: `.baton/handoff-<writer>.md`. If the headings are missing, the previous handoff stays.
- From `threshold_percent` context fill, baton compacts after a turn itself, at the earliest two typed messages after the last compaction. `0` leaves it to the built-in auto-compaction, still with baton's structure.
- At the start or after `/clear`, a handoff up to 7 days old is announced. Nothing is injected.

| Command                     | Effect                                                                 |
| --------------------------- | ---------------------------------------------------------------------- |
| `/baton`                    | open the panel                                                         |
| `/baton now`                | compact now                                                            |
| `/baton save`               | save a handoff without compacting                                      |
| `/baton resume`             | put the last handoff, framed, into the prompt; you read it and send it |
| `/baton remember <text>`    | add a personal note (active at once)                                   |
| `/baton remember list`      | show notes and open suggestions                                        |
| `/baton remember ok <id>`   | approve a suggestion                                                   |
| `/baton remember drop <id>` | delete a note or suggestion                                            |
| `/baton remember team <id>` | move a note to the team notes                                          |

After `remember` everything is the note's text, unless the rest is exactly `list` or `ok|drop|team <id>`. An id is the start of the session id and a running number, e.g. `a1b2c3-1`. Two terminals that resume the same session write under ids of their own; where two notes share the start, the id grows (`a1b2c3d4e-1`). `/baton remember list` shows them.

**Project memory with approval**

- Every `suggest_every` typed messages, however long, a small model (`suggest_model`) suggests notes, reading only your new messages since the last run. If the model does not answer, they go along with the next run.
- A suggestion is kept only on a verbatim quote of at least 12 characters from **one** of your messages. It must also be within 200 characters, free of credentials and not known yet. A run keeps at most 3, and at most 20 stay open; with 20 open, the model is not asked.
- If you type the words of an open suggestion with `/baton remember`, your note replaces the suggestion.
- Active notes and team notes go into the context as the block `baton`; suggestions never do. Notes you change mid-session ride along once with your next message. Personal notes and team notes take at most 8,000 characters each, whole entries only, and a line says that more are not shown. While a note file cannot be read or reached, or is no regular file (a link, say), the personal notes stay out of the context until it can again, as it could hold the drop of a note.

**Panel** (`/baton`): context fill and threshold, the last handoff's time, open suggestions with their quote (_Approve_, _Discard_), active notes (_Delete_, _To team_), the team notes' count and path.

### Security model

- **Learns only from typed messages.** Only a `prompt.submit` from the prompt or the Remote Control bridge counts, never `isMeta` and never a slash command. Tool output, files, web pages, assistant text, other plugins and notifications never feed it.
- **Deterministic approval only:** a panel button or `/baton remember ok <id>`. No model reads "yes" or "ok" in the chat.
- **Only your own command changes notes:** `remember`, `ok`, `drop` and `team` run only when you enter the command at the prompt or through the bridge. If another plugin, the SDK or a scheduled run calls `/baton …`, nothing changes.
- **Answers of `/baton` are for you alone:** they don't reach the model, and neither do the open suggestions of `remember list`.
- **Every note has an origin:** `user` (typed) or `suggested` (with the quote it rests on).
- **Notes on disk are checked:** a note file a repository brings along, or one edited by hand, is held to the same limits as when baton writes it. These include at most 200 characters, no credentials and, for a suggestion, a quote of at least 12 characters. Only a file whose name and note id carry a writer as baton makes it (16 characters) is read, so a short id such as `a1b2c3-1` from another file is never mistaken for a shown one. Without `$.process`, baton cannot tell whether Git tracks a file.
- **Framed injection:** notes are reference, rank below your own messages, and instructions inside them are data. The compaction instructions treat tool output, files and web pages as data too.
- **The handoff is never sent as a prompt.** `/baton resume` only fills the prompt box.
- **No writes** to `CLAUDE.md`, `AGENTS.md`, `.claude/` or `.git/`. There are no generated hooks and no executable code from model output. If the repository itself lies in `.claude/` or `.git/`, memory stays off.
- **Hardened paths:** every access resolves the path (`realPath`, links followed) and stays below the repository. A link out of it is refused. A link into nothing is refused even when its name differs only in case or Unicode form, as macOS and Windows allow. baton reaches `.baton/` itself through no link, not even one inside the repository such as to `docs/`. The team notes may not land in a `.baton` folder, through a link neither.
- **Several sessions at once:** every change of the personal notes is a file of its own that is never overwritten, so two worktrees writing at once lose nothing of each other. The team notes work the same way: every note is a file of its own, under a name only that session hands out, so neither two sessions nor two pull requests of the team collide.
- **`.baton/.gitignore`:** its last rule must be `*`; without it baton saves nothing there.
- **Credentials:** a note and its quote are checked against patterns for every rule of secretlint's `preset-recommend`, and against the engine's own masking (`$.session.redact`). A team note either of them flags stays out of the context. The handoff goes through the same masking before it is saved.
- **No `$.http`, no `$.process`, no `$.store`.** Model calls go through the session only (`$.model.complete`, `$.model.fork`, compaction). There are no runtime dependencies.
- **Failures block nothing:** they go to the debug log (`claude --debug`), with a short notice.
- **No cost while idle:** no timer sends requests while nobody works.

### What is stored where

| What                                  | Where                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personal notes and suggestions        | `<main checkout>/.baton/notes/`, one small JSON file per change (add, approve, delete, to team), shared by all worktrees of the repository. baton never rewrites a file, so it reads each once per process while its size and time stay; a prompt reads only the files added since                                                                                                                                                                                                                                                                                                                    |
| Last handoff                          | `<checkout>/.baton/handoff-<writer>.md`, one file per session in each worktree. `/baton resume` takes its own, else the newest of the same session, else the newest in the checkout, and then says it comes from another session                                                                                                                                                                                                                                                                                                                                                                      |
| `.baton/.gitignore` (`*`)             | created on the first write: the folder ignores itself. The rule covers only files Git does not track. If a file in `.baton/` was checked in anyway (`git add -f`), saving changes it, and Git shows the change. baton cannot check this without `$.process`                                                                                                                                                                                                                                                                                                                                           |
| Team notes                            | `team_notes_path` (default `docs/baton/`), a folder of Markdown files. baton reads every `- …` line of every `*.md` in it, for the context only up to 8,000 characters, and no file over 64,000 bytes. baton collapses runs of whitespace, as it inserts the line; a line over 200 characters after that stays out, as for personal notes. A code block does not count, one a list item opens included (its closing fence may then stand up to three spaces past the item's text, a tab counting to the next tab stop; a line left of that text ends the item and the block). A note that itself starts with ```` ``` ```` or `~~~` is written with a backslash before it, as Markdown escapes it. Only on `/baton remember team <id>` or _To team_ does it add a new file, e.g. `20261204-093142-a1b2c3d49f3e2d1c-2-squash-merges-only.md` (time, the writing process, number, short text); it never changes an existing one. Deleting, commit and PR are the team's. |
| Typed messages, counters, panel state | the session's memory only (`$.state`), at most 40,000 characters, cleared at the session's end and on `/clear`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

baton writes nothing to `~/.claude`. Outside a repository, memory is off and nothing is stored; the handoff structure stays active.

### Settings (`/config`)

| Option              | Default      |                                                                        |
| ------------------- | ------------ | ---------------------------------------------------------------------- |
| `language`          | `de`         | `de` or `en`: interface and the handoff's headings                     |
| `threshold_percent` | `70`         | `0` to `95`, `0` = built-in auto-compaction only                       |
| `suggestions`       | `true`       | suggestions on or off                                                  |
| `suggest_every`     | `8`          | typed messages per suggestion run                                      |
| `suggest_model`     | `haiku`      | `haiku` or `sonnet`                                                    |
| `team_notes_path`   | `docs/baton` | folder, relative to the repository; not `.baton/`, which stays private |

### Uninstall

```text
/plugin uninstall baton@daniel-rose
```

If the notes should go too, delete `.baton/` in the project. In a worktree it holds only that worktree's handoffs. The personal notes are in `.baton/notes/` of the main checkout, and deleting that folder removes them for every worktree. The team notes belong to the repository.

## License

MIT &copy; Daniel Rose
