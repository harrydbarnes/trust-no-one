Target Baseline Widely available. Provide fallbacks for newer APIs.

For cinematic intro or onboarding film work, read `v2/HANDOVER.md` first. The standalone film is separate from website onboarding.

Build pick payloads via `buildPickPayload` and `finalizePickTarget` in `engine.ts`. When touching pick fields, chip logic, or `firestore.rules`, run `npm run rules` as well as `npm run build && npm test`.

`toast()` in `main.ts` routes messages matching `isErrorToastMsg` to `#errorStrip`, replacing any active banner and its Share details button. Keep non-blocking fallback toasts from starting with `"Could not"`, `"Offline"`, etc., and keep error report diagnostics free of PINs, invite codes, and cast names.

Do not use em dashes in UI copy.
