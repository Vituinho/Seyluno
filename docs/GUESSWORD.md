# GuessWord

The original GuessWord repository was reviewed read-only at revision `4f6bc7d`. The review covered the Next.js game state and vocabulary helpers, Laravel vocabulary attempts, and multiplayer controller. Seyluno uses newly written game code and original course entries. [Original GuessWord revision](https://github.com/Vituinho/GuessWord/tree/4f6bc7d5b87b846c65763ad13181aa8436fec2cb)

## Solo

Classic builds the target from tiles. Every shuffle begins with the full answer, including repeated graphemes, then adds distractors. The learner can use touch, click, or keyboard. Normalization uses NFC and locale-specific casing, preserving meaningful accents and script distinctions. Typing Rush tracks round accuracy, combo, and WPM. Context Challenge uses sentence gaps. Listening Guess uses browser speech. Personal Review draws from due vocabulary. Daily Challenge selects a consistent word for a local date and difficulty.

New solo rounds prioritize due vocabulary and words that have appeared less recently. Classic starts with keyboard focus in the round. Context and Listening Guess offer optional text clues and record that help as assisted evidence. A solved daily word cannot award points again at the same difficulty on the same local date. Ordinary untimed practice does not award speed bonuses.

## Private battles

A host picks a difficulty and shares a random private code. The host can start only with a second member present. Both players get the same three rounds and a server-defined countdown. The Worker authorizes membership, chooses the current question, checks the answer, measures elapsed time, and inserts one result per player and round. Scores do not accept client-supplied time or points. Rooms expire and scheduled cleanup removes expired rows.

Battle prompts currently use a small separate word pool. Score authority prevents changes to the scoring inputs and duplicate rounds. The app assumes players can consult outside material. No public competitive ranking is derived from these rooms.
