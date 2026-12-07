# Short game instructions

## Agreed behavior

Use the same short Swedish quick-start guide on the start page and in the game
instructions popup. Cover the goal, command controls, queue, flags, laser and
shield using the current continuous-game rules.

### Start page

- Always show the guide as an expanded inline section.
- Do not require opening a popup or expanding a panel to read it.
- Closing the game popup or selecting “Visa aldrig igen” never hides this section.

### Game instructions popup

- Automatically open once per game-page visit, unless automatic opening has been
  disabled by the saved preference.
- Prefer opening after the player has joined the waiting lobby, so instructions
  can be read before the match starts. Entering a running game directly also
  offers the popup for that visit.
- Starting the match does not reopen a popup already dismissed in the lobby.
  Ordinary tick and state updates do not reset its visibility.
- Reloading counts as a new visit and offers the popup again unless the saved
  preference disables automatic opening. A visit to another match follows the
  same rule.
- Finished matches do not open instructions automatically, but retain manual help.
- Provide a visible **?** control in the joined game context, including the lobby,
  running board and finished result. It always opens the instructions, regardless
  of the saved preference.
- Use a semi-transparent dark panel with fully opaque text and sufficient
  contrast for easy reading. Keep the existing game visible behind it.
- Provide a prominent **Stäng ×** button and support Escape-to-close.
- Treat the popup as an accessible modal: keep keyboard focus inside while open
  and block interaction with the game controls behind it. Restore focus to the
  help control when appropriate after closing.
- Keep the close button easy to find and use on small screens. Allow instruction
  content to scroll within the available viewport if necessary.
- Opening instructions does not pause or otherwise change the multiplayer game.
  Show the short notice: **“Pågående spel fortsätter medan hjälpen är öppen.”**

### “Visa aldrig igen” preference

- Remember the choice in the same browser across reloads and future matches.
- The choice disables automatic opening only. Manual **?** access always works.
- The checkbox reflects the current saved preference when help is reopened.
- Unchecking it restores automatic opening on future visits; it does not create
  another automatic opening within a visit where the popup has already appeared.
- Closing via the button or Escape does not itself change this preference.
- Keep the controls usable if browser storage is unavailable; fall back to a
  session-only preference rather than preventing dismissal or manual help.

## Shared Swedish copy

### Så spelar du

- **Samla flaggor:** Flest flaggor vinner. De låses upp i ordning 1–4; kör in på den markerade flaggan för att ta den.
- **Styr roboten:** Framåt och Backa flyttar roboten. Vänster, Höger och Vänd vrider den.
- **Fyll kön:** Nya kommandon hamnar på första lediga platsen 3–5. Platserna 1–2 är låsta. Inlagda kommandon kan inte ändras.
- **Tänk framåt:** Roboten utför ett kommando per tick, automatiskt. Tomma köplatser innebär att den väntar.
- **Använd laser:** Skjut rakt fram för att knuffa robotar och försöka stjäla nyligen tagna flaggor.
- **Skydda dig:** Skölden kan användas en gång per match. Den startar nästa tick och skyddar i fem tick.

The popup's close control, checkbox and ongoing-game notice surround this shared
guide; the core instruction text stays the same in both locations.

## Implementation and verification notes

- This is frontend instruction and preference behavior. Game rules, authoritative
  state, ticks, command acceptance, match timing and audio behavior stay unchanged.
- Reuse one guide content source so the start page and popup cannot drift apart.
- Exact placement of the help control, panel opacity, spacing and typography are
  implementation details. Preserve readability and usability on narrow portrait
  and landscape screens.
- Reuse the existing browser test seams for the start page, joined lobby and
  authenticated game board. Cover inline visibility, automatic opening boundaries,
  lobby-to-running transitions without reopening, finished matches and manual help.
- Cover preference persistence across reloads and different matches, re-enabling
  automatic opening through manual help, and unavailable browser storage.
- Verify explicit close, Escape, keyboard focus, blocked background controls and
  responsive scrolling with a visible close button.
- Verify that an active match can continue updating while the popup is open.
  Tests for unrelated gameplay may need to seed the instruction preference when
  their intent is to interact directly with the game controls.
- No glossary entry or ADR is needed for this reversible interface change.

## Design status

The user accepted the shared Swedish guide, browser-wide preference, automatic
opening policy and modal behavior, then requested implementation.

## Implementation and verification

- One shared guide supplies the start-page section and native modal dialog.
  The help state belongs to a joined game visit and survives the lobby becoming
  a running board. The modal blocks background input without stopping polling.
- The browser preference uses `wreckage-instructions-hidden`. Reads and writes
  are guarded; blocked storage retains a preference in the current page session.
  Manual help reads the current saved preference, including a cleared value.
  When a write fails but reads still work, the session choice overrides stale
  stored data until a later write succeeds. Existing player/host session storage
  requirements are unchanged by this preference fallback.
- The close button receives initial focus. Tab and Shift+Tab cycle inside the
  dialog; closing or pressing Escape returns focus to the help button. The close
  button and checkbox remain visible while the guide scrolls on small screens.
- TDD confirmed the missing start-page guide, missing popup and preference, and
  stale cleared preference with failing browser checks before their fixes. An
  accessibility check exposed focus escaping the native dialog; explicit cycling
  fixed it.
- All **13 final instruction browser tests passed**, including both checking and
  unchecking the preference when storage is full. The **five command-queue tests**
  also passed using the adapted gameplay fixture. Frontend build (including
  TypeScript checking), lint and whitespace checks passed.
- Standards review found no issues. Spec review identified the failed-write
  session fallback defect; both regression cases failed before its fix and passed
  afterward. The fix is committed on top of the implementation. Follow-up review
  confirmed it resolves that finding, with no unresolved introduced spec findings.
- Existing gameplay specs now use an explicit fixture that seeds automatic help
  as dismissed, including manually created player contexts. Instruction tests use
  stock Playwright fixtures to test real first-visit behavior without that seed.
- The 320×568 screenshot was inspected for readability and the close control.
  Browser checks cover portrait and landscape layouts, preference persistence,
  invitation/join boundaries, lobby transitions, ongoing ticks, blocked input,
  historical finished games, manual access and unavailable preference storage.
- The full default acceptance suite completed on fresh in-memory test servers:
  **203 passed, 41 failed** (244 cases, 13.6 minutes). All 11 instruction scenarios
  collected in that run passed. The two storage-full regression cases were added
  during review and passed in the final 13-case instruction run after the fix.
- Full-suite failures are in existing soundtrack, board, lobby, round-flow,
  recovery, scoring and motion-timing scenarios, rather than instruction tests.
  These failure areas overlap the repository-wide failures recorded during the
  preceding work; this task did not repair those older scenarios or establish a
  fresh baseline for every failing case.
- Backend unit tests were not rerun because backend code and game rules did not
  change. The full browser run used separate local Vite and in-memory backend
  servers, with an increased test-only concurrent-game limit to avoid exhausting
  capacity during the suite.
- Physical-device viewing, other browsers and the separately configured
  fixture-only suites remain unverified. No backend code or game rules changed.
