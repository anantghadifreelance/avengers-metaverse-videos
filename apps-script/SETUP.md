# Avengers Metaverse content factory: setup

Posts 3 original AI Reels a day, each with a Story, to Instagram **@avengers_metaverse** and the Facebook Page **facebook.com/Avengermetaverse**. Times are **18:10, 19:10 and 20:10 IST**. YouTube and Threads are off.

Files: `Code.gs`, `AVM_SEO.gs` and `appsscript.json`.

This project is separate from DailyBeatClips. It has its own Apps Script project, Drive folder (`AvengersMetaverse`), GitHub repo (`avengers-metaverse-videos`) and `AVM_*` state keys. Do **not** paste these files into the DailyBeatClips project.

## 0. Before you start
1. **GitHub:** create a **public** repo `anantghadifreelance/avengers-metaverse-videos` on branch `main` and add an empty `videos/.gitkeep`. Then give `GITHUB_TOKEN` *Contents: Read and write* on this repo. The DailyBeatClips token only covers its own repo, so either add this repo to that token or make a new one.
2. **Meta:**
   - Make @avengers_metaverse a Business or Creator account and connect it to the Avengermetaverse Page.
   - In the Meta app, generate a **Facebook-Login user token** with these scopes: `instagram_basic`, `instagram_content_publish`, `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `business_management`. Then get the **Page access token** for Avengermetaverse.
   - Read the Page ID and the Instagram business account ID (`IG_USER_ID`).

## 1. Create the Apps Script project
1. Go to script.google.com and click **New project**. Name it `Avengers Metaverse Factory`.
2. In Project Settings, tick **Show "appsscript.json" manifest file in editor**, then replace the manifest with the `appsscript.json` provided. It sets Asia/Kolkata and V8 and adds no advanced services, because YouTube is not needed.
3. Paste `Code.gs` into the default file.
4. Add a second script file named `AVM_SEO` and paste `AVM_SEO.gs` into it.
5. Save.

## 2. Script Properties (Project Settings > Script Properties)
Never put secrets in the code.

| Property | Value |
|---|---|
| `GEMINI_API_KEY` | Gemini API key |
| `AGNES_API_KEYS` | One or more Agnes keys, separated by commas. A separate key from DailyBeatClips is recommended (see CHANGES.md, Risks). |
| `GITHUB_TOKEN` | Token with Contents RW on `avengers-metaverse-videos` |
| `META_ACCESS_TOKEN` | Facebook-Login user token (above) |
| `FACEBOOK_PAGE_ACCESS_TOKEN` | Page token for Avengermetaverse |
| `IG_USER_ID` | Instagram business account ID of @avengers_metaverse |
| `FACEBOOK_PAGE_ID` | Page ID of Avengermetaverse |
| `INSTAGRAM_API_MODE` | `FACEBOOK_LOGIN` |
| `GITHUB_OWNER` | `anantghadifreelance` |
| `GITHUB_REPO` | `avengers-metaverse-videos` |
| `GITHUB_BRANCH` | `main` |

Leave these blank, because they are filled automatically: `PUBLIC_VIDEO_URL_BASE` (derived as `https://raw.githubusercontent.com/anantghadifreelance/avengers-metaverse-videos/main/videos/`), `AVM_CONTENT_ROOT_FOLDER_ID` and `AVM_YEAR_2026_FOLDER_ID`.

## 3. Run order (from the editor, one at a time)
1. `setupNonSecretProperties`: seeds defaults (YouTube scheduling `false`, Threads `false`) and creates the Drive folders `AvengersMetaverse/2026`. It is safe to run again. Approve the Google permission prompt the first time.
2. `TEST_CONFIGURATION`: should list nothing missing and show:
   - brand Avengers Metaverse
   - `youtubeEnabled: false`
   - repo `anantghadifreelance/avengers-metaverse-videos@main`
   - IG window `18:10-20:10`
   - IG and FB slots 18:10, 19:10 and 20:10
   - `watchdogMinutes: 5`
3. `TEST_INSTAGRAM_CONNECTION`: should return the id and username of **avengers_metaverse**.
4. `TEST_FACEBOOK_SETUP`: checks the Page ID and Page token.
5. `SEO_PREVIEW`: shows a sample keyword, IG caption and FB caption. Check that `ipCheck` is `PASS` and `disclaimerInCaptions` is `true`.
6. Optional offline checks (none of them post): `TEST_V13_OFFLINE`, `TEST_INSTAGRAM_EVENING_SCHEDULE`, `TEST_BEST_PUBLISH_TIMES`, `testGitHubAuth`, `TEST_DRIVE_CONFIGURATION`.
7. **You** run `SCHEDULE_FOREVER`. It installs `FACTORY_WATCHDOG` every 5 minutes plus a daily maintenance run near 00:05 IST. From then on it runs by itself.

Do not run `TEST_YOUTUBE_AUTH`, `firstTimeSetup` or any `TEST_*PUBLISH*` / `TEST_FULL_*` / `TEST_COMPLETED_*` function. Those either touch YouTube or post live.

## Daily schedule (IST)
| | Slot 1 | Slot 2 | Slot 3 |
|---|---|---|---|
| Instagram Reel + Story | 18:10 | 19:10 | 20:10 |
| Facebook Reel + Story | 18:10 | 19:10 | 20:10 |

- Video generation starts right after midnight IST, so clips are normally READY hours before 18:10.
- Instagram posts always stay inside 18:10–20:10. A Reel that is still not ready after about 19:58 is not posted that day. The code tries to move it to the next day, but each day's slots start fresh, so in practice that clip is skipped (behaviour inherited from DailyBeatClips; see CHANGES.md).
- Facebook is pinned to the same three times. A Facebook post that runs late, up to 150 minutes, goes out as soon as it can.
- Every caption ends with: *Original AI fan-made universe. Not affiliated with Marvel or Disney.*
