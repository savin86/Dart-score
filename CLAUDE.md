# Dart Score
Personal dart scoring web app for iPhone (Home Screen), hosted on GitHub Pages from `main`.
Plain HTML, CSS and JavaScript. No build step. Test with `npm test`.
The owner reviews each stage. Write all text in Simplified Technical English, for a phone.

## Requirements
- Magnetic board with standard layout. Adults and children. Up to 8 players.
- Score entry: one tap on the board picture for each dart. Undo.
- 301/501: start score (101, 201, 301, 501) and finish rule (any segment or double) for each player.
- Around the Clock: 1 to 20 then bull; any ring counts as one step.
- Cricket: 15 to 20 and bull; three marks close; points setting on or off.
- Killer: own number; own double makes a killer; 1 to 5 lives (default 3); own-double setting.
- Finish suggestions, spoken darts and scores with off switch, speech in silent mode with a recorded voice (default off), screen stays on.
- History, statistics (3-dart average, highest turn, finish %), backup export and import.
- No real names in the code (public repository).

## Stages
0 GitHub (done) · 1 foundation (done) · 2 301/501 (version 0.2.0) · 3 Around the Clock (version 0.3.0) · 4 Cricket (version 0.4.0) · 5 Killer (version 0.5.0) · 6 suggestions and speech (version 0.6.0) · 7 history and statistics (version 0.7.0) · 8 family test (done) · 9 speech for each dart and silent mode (version 0.8.1) · 10 last turn and screen fit (version 0.9.0) · 11 guidance for 301/501 (version 0.10.0) · 12 game start (version 0.11.0) · 13 "Tap again" reset, numbers on a win, backup date (version 0.12.0) · 14 match play (version 0.13.0).

## Match play
The first player to win 2 legs (best of 3) or 3 legs (best of 5) wins, also with 3 or more players. Only 301 and 501. The setup screen has 1 leg, best of 3 or best of 5. The next player in the order starts each new leg. The history has one entry for each match: it counts as one game, and the averages use all legs.

## Speech in silent mode
The iPhone can stop `speechSynthesis` in silent mode, also with `audioSession` = 'playback' (owner test, version 0.8.0). `voice.js` plays recorded clips in an audio element. If you change spoken text, `voice.test.js` must pass. Make new clips with `tools/make-voice.py`.

## Release rule
Change the version in `app.js` and `sw.js`, and add new files to the list in `sw.js`.
