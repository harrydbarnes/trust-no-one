# Trust No One

## Try it privately

Open the separate standalone rehearsal HTML in a browser, or use Node 24, run `npm ci` then `npm run dev` and open the local address with `?rehearse`. Use a made-up name. Save picks, simulate a lock, then enter a departing name or try twice and hold. Repeat through episode seven. You can edit results in Admin. Set time advances the rehearsal without inventing results. Reset clears the rehearsal league. Daily puzzle progress stays in that browser for the day. Rehearsal data never goes to Firebase.

## Firebase on Spark

1. Go to [Firebase Console](https://console.firebase.google.com/), select **Create a project**, name it Trust No One, leave Analytics off and stay on Spark. Record the generated project ID.
2. In **Build → Authentication → Get started → Sign-in method**, enable Email/Password. Keep password sign-in enabled and compatible with six digits. Under **Settings → Authorised domains**, add harrydbarnes.github.io.
3. In **Build → Firestore Database**, create the default Standard database in production mode. Use London if available. Choose the location carefully as it is permanent.
4. In **Rules**, replace the editor contents with the complete firestore.rules file, then click **Publish**. Re-publish when rules change. The Pages workflow tests rules locally and leaves your production database untouched.
5. In **Data → Start collection**, enter config. Give the document ID private. Add a string field code containing a newly generated random UUID, e.g. from a password manager. Keep the value private. Use only letters, digits, hyphens and underscores, 12 to 100 characters. Never put this value in Git or GitHub variables.
6. In **Project overview → Add app → Web**, register Trust No One. Leave Firebase Hosting off. Copy the web configuration object. Format it as one line of valid JSON, quoting both keys and values. Include apiKey, authDomain, projectId and appId. This web configuration is visible to browsers. Never use service account credentials.

## GitHub Pages

1. Sign in as harrydbarnes, choose **New repository**, enter trust-no-one, choose **Public** and leave initialisation blank. If it already exists, stop and verify ownership and contents.
2. In the repository, open **Settings → Secrets and variables → Actions → Variables → New repository variable**. Set VITE_FIREBASE_CONFIG to the JSON from step 6.
3. In **Settings → Pages → Build and deployment → Source**, select GitHub Actions. If Pages requires a branch first, do this after pushing, then re-run the workflow.
4. From the extracted source folder, with GitHub authentication configured, run the following for an empty remote. Skip initialisation and committing if using an existing clone with history.

```sh
git init -b main
git add .
git commit -m "Build Trust No One predictions league"
git remote add origin https://github.com/harrydbarnes/trust-no-one.git
git push -u origin main
```

5. Open **Actions → Verify and publish**. Check build and deploy both finish green. Re-run manually after changing the variable. The expected address is https://harrydbarnes.github.io/trust-no-one/.
6. The invitation and link preview use public/faithfully-invited-s5-v2.png. The masthead and scorecards use public/invite-card.jpg. Keep the filename and use a wide crop. Some messaging apps cache previews or drop text from file shares. Copy sends text and link as a fallback.

## Start the league

1. Visit the deployed address followed by # and the private code, with no spaces. Claim your own name and a unique 4 to 6 digit PIN (prefer six). Use a nickname of up to 20 letters, digits, hyphens or underscores. IDs are lower case.
2. In Firestore **Data → players → your name**, copy uid. Start collection admins with this exact UID as document ID and a string field role set to admin. Do this only for the host. Refresh the site.
3. Open **Admin → Install the first five dates**. Verify 1, 2, 6, 7 and 8 January 2027, all at 8pm UK. Add later air dates in sequence and mark the final before picks open. Choose Closed on the upcoming episode when the previous broadcast has revealed a murder. Avoid changing a stage after chips have been committed.
4. Use **Invite** to copy or share. Anyone with the link can join. For a leaked invite remove unwanted players and rotate the link. Existing accounts stay signed in. Give the fresh link to returning players. For a forgotten PIN, verify the player privately and use **Admin → Reset PIN**. Send the one-use link directly. It expires in 30 minutes and a second link invalidates the first. The old sign-in keeps working until redemption. Removed names are retired. The host account is excluded from player resets.
5. You can invite before the cast announcement. Paste one name per line or use the Wikipedia draft and verify it manually. Keep names stable. After each lock, clear your own spoiler seal, select the episode in Admin, enter the results and confirm. When results are unavailable use the hold option. Blank events score nothing and refund applicable chips. Include other departures separately. If an original identity is secret, complete the episode one list only once safe to disclose. Live updates follow published results, the roster, today’s games, cast and schedule. Unsaved forms can delay updates. Use Refresh if sync is interrupted.
6. Before sharing, use a second browser to check joining, persistence, spoiler protection and card sharing. Check Safari and Android sound and hold behaviour on actual devices. Monitor Firebase usage during the series.

## Scoring decisions and limits

- Lone Wolf uses submitted ballots and a strict threshold below 25%. Split Vote counts both names for popularity. Dagger and Clean Sweep multiply the bonus too. Clean Sweep is refunded when either event is void. Chalice is refunded when both are void. Betrayal requires a submitted rival ballot. A successful Chalice cancels only positive episode totals (including recruitment), leaving negative scores and series awards separate.
- Average uses total points divided by submitted episodes with published results. Miss streaks count episodes in which neither scored event was guessed. All In is capped by the computed non-negative balance and 30. Scores recalculate from the latest published data. If an earlier correction invalidates an already reused refund, review the affected pick before announcing winners.
- The app targets the winter UK series. The five seeded dates and admin locks use UTC, which matches London in January. Game dates use London in the browser and UTC in rules. Extend before British Summer Time. Game history reads up to 70 days from 23 December 2026. Sets cycle after 60 days. Completing any one trial keeps the daily streak going. Streaks count submitted games, including zero scores, and have no effect on league points. Daily games are scored separately for the Games Champion trophy and do not add league points. The Armoury keeps the Cauldron storage key for compatibility. Unfinished trials are stored on this device until midnight UK time. Scores are final on submission. Attempt progress is local to a browser, with one result enforced per game per day. The client-side encoding prevents accidental spoilers only.
- Six digits are suitable only for a low-stakes private group. Use a fresh PIN. A completed reset preserves the stable player record and invalidates the former UID for league access. An orphaned Firebase Authentication account can remain. Invite checks protect membership. Firebase sign-up itself is public. The watch marker is self-certified and the seal prevents accidental exposure. Admin can read published results. No cash or personal information should be associated with play.
- Draft import relies on the English Wikipedia article title and recognisable table columns. Manual entry works independently. Results drafts are attributed to Wikipedia contributors under [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/). Cauldron uses a filtered subset of the public-domain [ENABLE1 lexicon](https://github.com/dolph/dictionary/blob/master/enable1.txt). It can omit British variants. The castle illustration is original generated artwork. The MP3 was supplied by the host.
- Local checks use Node 24 and Java 21. Run npm test, npm run rules and npm run build. For local Firebase integration use a gitignored .env.local with VITE_FIREBASE_CONFIG holding a JSON demo project configuration for demo-trust and VITE_EMULATORS=1. Run npx firebase emulators:start --project demo-trust --only auth,firestore in another terminal. Never point automated tests at production.

## During the series

- GitHub Actions checks the schedule at 09:17 UTC in December through February. January and February also have checks at 21:12, 21:42, 22:12 and 22:42 UTC. Scheduled runs can start late. For an extra check use Actions → Verify and publish → Run workflow on main. Remove the schedule block after this season.
- In a signed-in Series Administrator session, the app checks published listings on load, on return and every ten minutes while visible. It appends consecutive future 8pm episodes only when the current listing agrees with existing dates and the stage is clear from a following episode or an explicit finale marker. It never moves existing dates. The last unlabelled listing, conflicting dates, missing numbers and other start times require review in Admin → Episodes. The scheduled job has no Firestore credentials. If no series admin opens the app, listings remain suggestions.
- When caught up, open a departure draft. Check all fields, especially offers, original Traitors, cliffhangers and winners. The monitor only detects explicit banishments and murders in contestant tables. Radio Times links require an explicit matching name and event in a recent feed item. Missing corroboration does not imply a wrong result. Results always require confirmation. Only the signed-in Series Administrator can commit new dates or publish results. To fix an accidental results publish, open **Admin → Results**, select the episode, correct the fields, and publish again — scores recalculate automatically for all leagues. The public broadcast file encodes public episode information to avoid casual spoilers. It contains no league data.
- Sources include [TVmaze](https://www.tvmaze.com/seasons/191161/the-traitors-season-5) and [Wikipedia contributors](https://en.wikipedia.org/wiki/The_Traitors_(British_TV_series)_series_5). The derived schedule and departure summaries are provided under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Radio Times](https://www.radiotimes.com/feed/) provides optional supporting links.
- Under League, preview the current week, last week or your own card. Weekly scores include series points in the week earned. Daily games are tracked separately for the Games Champion trophy. Cards use shared ranks and display up to eight players including you. Only share them with people happy to see league scores. Use Save PNG when file sharing is unsupported. Private invitation links belong only on the Invite screen. **Export league snapshot (JSON)** saves only the league data currently loaded in this browser (not other players’ upcoming picks or other leagues).
