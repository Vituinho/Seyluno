# Phase 2 validation

The local app is ready for learner trials. Public release depends on staging validation, mail delivery, provider evaluation, and the open reliability items below.

## Product and design review

| Surface                        | Finding and change                                                                                                                                                                                                                                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing, Today, navigation     | Kept the warm palette and café illustration. Split less frequent routes out of the initial bundle and updated titles when async pages appear.                                                                                                                                                                    |
| Onboarding and settings        | The single-option course selector added friction. Narrow layouts now stack fields so long choices stay readable. Guest progress still survives reloads and settings remain keyboard-accessible.                                                                                                                  |
| Lessons and listening          | Each of the five passages now has a comprehension check and a distinct real-world application check. Completion offers a contextual writing prompt and model. The reading column uses a calmer measure. Transcript use is tracked separately from an audio-only completion.                                      |
| Writing, grammar, conversation | Demo feedback uses a narrow first-person present-perfect pattern and rotates the retry prompt by context. Saved corrections reopen for review. Real AI retry requests require a receipt bound to the original structured feedback and learner. Conversation transport and UI recovery were tested with fixtures. |
| GuessWord                      | Classic focuses the round immediately. Tiles have press feedback and accessible selection announcements. Context and listening modes offer assisted clues. Recall sessions prioritize due words and spread repeat exposure.                                                                                      |
| Review and progress            | The empty state distinguishes a new learner from one with a scheduled review. Progress explains the retention threshold and separates reading and listening evidence.                                                                                                                                            |
| Account and battles            | Activation establishes mailbox ownership. Recovery links expire and revoke sessions. Password confirmation is enforced for deletion. Rooms bind actions to the intended account and independently shuffle the round order.                                                                                       |
| Offline                        | The production service worker serves the guest shell and lesson assets offline after an initial visit. Remote accounts, mail, provider calls, and private rooms require connectivity.                                                                                                                            |

The review used Unslop on actual desktop and mobile screens, with original source credit in the design notes. Improve Animations was used read-only to review interaction timing. Tile press feedback is immediate, and reduced-motion users see color and state feedback without displacement. [Design notes](DESIGN_SYSTEM.md)

## Reproduce verification

Run `npm run check`, `npm run format:check`, and `npm run build`. The guest browser suite runs with `npm run test:e2e`. The production Worker suite runs with `npm run test:worker` against fresh local migrations and a test-only outbox. Set `SEYLUNO_SCREENSHOT_DIR` to save the desktop and mobile screen captures. Set `SEYLUNO_SCREENSHOT_A11Y=1` to run axe during that capture.

Phase 2 exercised 14 unit and contract tests, 20 desktop and mobile Chromium browser cases, and nine local production Worker cases, including screenshot capture with axe on 16 screens at both viewports. The npm advisory check returned zero vulnerabilities. Wrangler packaged the Worker and static assets in dry-run mode.

The production entry script went from about 96 kB to 85 kB after gzip. That figure covers the initial JavaScript chunk. Route chunks, fonts, and the café image load separately.

## Remaining verification

- Run the chosen mail sender, HTTPS cookies, account recovery, and deletion in an authorized staging environment.
- Configure a compatible AI provider and review real output quality, data retention, latency, and costs.
- Profile large account journals. The current session read can still include the full event log.
- Check actual browser voices and manual assistive technology on target devices. Browser playback supports practice and provides no pronunciation assessment.
- Treat Word Battles as casual competition. Server scoring protects room results from client-provided scores. Players can still use outside reference material.

See the [independent security findings](SECURITY.md) and the historical Cloudflare setup at `38f3f32:docs/DEPLOYMENT.md`.
