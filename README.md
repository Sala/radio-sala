# Radio Sala

Personal station. One Cloudflare Worker serves the Vue app as static assets and a Hono API. A Durable Object is the clock for each live station. YouTube's own player stays visible and plays in the browser.

## Run locally

```sh
npm install
npm run dev
```

Open http://127.0.0.1:8787

`npm run dev` applies the D1 migration to the local database, builds the Vue app into `dist/`, and starts `wrangler dev` on port 8787. This does not deploy.

Production Worker: https://radio-sala.scorbaciufermecat.workers.dev

Google Cloud Console (OAuth client) must allow:

- Authorized JavaScript origin: `https://radio-sala.scorbaciufermecat.workers.dev`
- Authorized redirect URI: `https://radio-sala.scorbaciufermecat.workers.dev/api/auth/callback`

Keep the local origin `http://127.0.0.1:8787` and redirect `http://127.0.0.1:8787/api/auth/callback` for `wrangler dev`.

## IP allowlist

Every request (SPA, API, listen sockets, clip audio) must come from an IP in `vars.ALLOWED_IPS` in `wrangler.jsonc`. Cloudflare sets `CF-Connecting-IP`; anything else gets **403**.

To add more IPs: edit `ALLOWED_IPS` to a comma-separated list (e.g. `"78.96.154.27,1.2.3.4"`), then redeploy. For local `wrangler dev`, put `ALLOWED_IPS=127.0.0.1,::1` in `.dev.vars` so it overrides the production value. This is separate from the Google email allowlist.

## Bindings

Secrets are names only. Put values in `.dev.vars` (see `.dev.vars.example`) for local Wrangler. For a later deploy, use `wrangler secret put`. Do not write the values into the repo.

| Name | Kind | What it is |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | secret | Google OAuth client id |
| `GOOGLE_CLIENT_SECRET` | secret | Google OAuth client secret |
| `SESSION_SECRET` | secret | HMAC key for the session cookie |
| `YOUTUBE_API_KEY` | secret | YouTube Data API key |
| `ALLOWED_IPS` | var | Comma-separated client IPs allowed to hit the site |
| `DB` | D1 `radio-sala` | Allowlist, DJs, users, settings, tracks, stations |
| `CLIPS` | R2 `radio-sala-clips` | Cached DJ speech mp3s |
| `AI` | Workers AI | Speech model `@cf/deepgram/aura-1`. Bound as `"ai": { "binding": "AI", "remote": true }` because there is no local simulator. `wrangler login` is required for `wrangler dev`. |
| `STATION` | Durable Object `Station` | One object per live station |
| `ASSETS` | static assets | The built Vue app |

Google's redirect URI for this local server is `http://127.0.0.1:8787/api/auth/callback`.

Production D1 is `radio-sala` (`1921bd55-76bf-4f1a-a1f2-00ea69a2b068`). Local `wrangler dev` still uses a local SQLite file.

## What works before the secrets are set

The gate loads and names any unset secret. A share link opens the listen-only route. Sign-in, settings, starting a station, YouTube search, and DJ speech wait until the binding they need is present. A missing key is shown on the screen. It does not throw a blank error.

Allowed sign-in is seeded as `scorbaciufermecat@gmail.com`. Signed-in allowlisted users can add and remove emails in Settings. The last remaining allowed email cannot be removed, so the station cannot lock everyone out. The DJs seeded in D1 are Vinnie Vega, Rosa Marquez, Miles Crowe, Delia Frost, Kai Rivera, and June Holloway. Favorites in Settings choose who appears on the start screen.

## Speech

DJ speech calls Workers AI model `@cf/deepgram/aura-1` and stores the mp3 in the R2 binding `CLIPS`. No other voice provider is configured. The `AI` binding is remote (`remote: true`) so `wrangler login` is required for local speech. If synthesis fails, the break stays on screen as text with a clear error note.

Breaks pick one enabled topic per break. Sources are Wikipedia's on-this-day feed, a Wikipedia or MusicBrainz note about the real artist, Open-Meteo for the city in settings, and GDELT headlines for world, Romania, or music, with BBC RSS as a fallback when GDELT is rate-limited. If a source does not answer, the screen says so and the DJ does not invent the missing fact.

Songs kept from YouTube are public, embeddable, in the music category, and between 1.5 and 7 minutes. Age-restricted videos, region-restricted videos, YouTube Topic art tracks, and mixes are dropped. If the player still refuses one, the host or a listener skips to the next candidate. The start screen picks one song, from a mood or a lookup. Later tracks follow that song: another by the same artist, then a related mood, not more results for the words that found the first one.
