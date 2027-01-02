Target Baseline Widely available. Provide fallbacks for newer APIs.

For cinematic intro or onboarding film work, read `v2/HANDOVER.md` first. The standalone film is separate from website onboarding.

Build pick payloads via `buildPickPayload` and `finalizePickTarget` in `engine.ts`. When touching pick fields, chip logic, or `firestore.rules`, run `npm run rules` as well as `npm run build && npm test`.

`toast()` in `main.ts` routes messages matching `isErrorToastMsg` to `#errorStrip`, replacing any active banner and its Share details button. Keep non-blocking fallback toasts from starting with `"Could not"`, `"Offline"`, etc., and keep error report diagnostics free of PINs, invite codes, and cast names.

Do not use em dashes in UI copy.

## UI & Taste Notes
- **Headers & quiet controls:** Prefer warm serif titles (`var(--title)`, `#f4dfb6`) and inline `.goldLink` text links over uppercase eyebrow labels or bubbly pill buttons.
- **Inline link specificity:** When styling container buttons (e.g. `.epWelcome button`), exclude `.goldLink` with `:not(.goldLink)` so inline links never inherit button padding or `min-height`.
- **Smooth, restrained motion:** Animate disclosures, drawers, and dismissals smoothly (prefer `grid-template-rows` for collapsible sections and `inert` on collapsed panels). Watch for `animation-fill-mode: both` overriding close transitions, and suppress sticky touch hover/focus artifacts on mobile.
- **Progressive, mobile-first UI:** Keep nav and headings single-line on narrow phones, account for sticky bars overlapping scrolled content, align status/score columns cleanly, and hide elements before they are meaningful (e.g. `+/-` diffs until 2+ eps, unchanged save bar, Ep 1 copy on later episodes, and repeated onboarding reminders).
- **Calm & spoiler-free copy:** Plain English, friendly tone, no jargon or error codes upfront, and no spoilers in shared cards or diagnostics.
- **Markup & DOM hygiene:** Use explicit `type="button"` on non-submit buttons, `replaceChildren()` instead of clearing `innerHTML`, and `toSorted()` instead of mutating arrays in place.
- **UK timezone for deadlines:** Episode locks and displayed times are always UK time (`Europe/London`), handled via `ukDateTimeToMillis` and `millisToUkTime` in `engine.ts` rather than the device's local timezone.
- **Rehearsal mode isolation:** Changes to onboarding, picks, or scheduling should keep `?rehearse` working locally without touching Firebase.
- **Build SHA injection:** `vite.config.mjs` defines `__APP_BUILD__` for error reports. Keep it in `.mjs` and avoid Node-only imports in `.ts` config files (`tsconfig.json` does not include `@types/node`).


