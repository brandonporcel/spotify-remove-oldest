# Spotify Remove Oldest

Small CLI + scheduled GitHub Action that removes the **oldest** track from your
liked songs and/or from one or more playlists.

Here "oldest" means the item with the earliest `added_at` timestamp from the
Spotify Web API — **not** the first row you happen to see in the playlist. Items
are sorted by date before deleting; when timestamps tie (common in old or
imported playlists) the original playlist position is used as a deterministic
tie-breaker.

![image](/public/1.png)
![image](/public/2.png)

![image](/public/3.png)

![image](https://github.com/brandonporcel/spotify-remove-oldest/assets/66080281/f6b281e5-cadf-4d7c-ac60-66db23b32734)

## How it works

- **Interactive CLI** (`src/index.ts`): choose liked songs and/or playlists,
  authorize once, paste the access token, and it removes the oldest item from
  each target.
- **Scheduled job** (`src/script.ts`): non-interactive. It reads a refresh token
  from environment variables so it can run on GitHub Actions on a schedule.
- The delete logic lives in `src/actions/` and is shared by both entrypoints.

## Requirements

- Node.js 18+ (the Action runs on Node 20)
- A Spotify app: <https://developer.spotify.com/dashboard>
- Scopes used:
  - `user-library-read` and `user-library-modify` (liked songs)
  - `playlist-modify-public` and `playlist-modify-private` (playlists)

### Redirect URI

Spotify no longer accepts `http://localhost`. For local development use a
loopback IP literal instead:

```
http://127.0.0.1:8888/callback
```

Register it under **Settings → Redirect URIs** in your Spotify app. It must match
exactly what the app sends, so don't mix `localhost` and `127.0.0.1`.

## Install

```bash
git clone https://github.com/brandonporcel/spotify-remove-oldest.git
cd spotify-remove-oldest
npm install
```

Copy `.env.example` to `.env` and fill it in.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `CLIENT_ID` | yes | Spotify app client id |
| `CLIENT_SECRET` | yes | Spotify app client secret |
| `REFRESH_TOKEN` | scheduled job | Long-lived token used by `src/script.ts` |
| `PORT` | no | Callback port, default `8888` |
| `PLAYLIST_IDS` | no | Comma-separated playlist URLs/ids for the scheduled job |
| `DELETE_FROM_LIKED_SONGS` | no | `true`/`false`, default `false` |

## CLI usage

```bash
npm run dev
```

1. Toggle liked songs and/or playlists.
2. Open the printed authorization URL and approve the app.
3. Paste the access token the browser shows you.
4. Enter playlists separated by commas or spaces (one prompt, as many as you
   want).

The CLI prints the `added_at` date of every removed track so you can verify what
was deleted.

## Automation with GitHub Actions

The workflow in `.github/workflows/main.yml` runs `dist/script.js`:

- on a weekly schedule (`0 0 * * 0` — Sundays at 00:00 UTC),
- on every push to `main`,
- and manually via **workflow_dispatch**.

Add these repository **secrets** (Settings → Secrets and variables → Actions →
Secrets):

- `CLIENT_ID`
- `CLIENT_SECRET`
- `REFRESH_TOKEN`

Optionally add repository **variables** (same screen, *Variables* tab):

- `PLAYLIST_IDS` — comma-separated playlist URLs/ids. Overrides the default in
  `src/script.ts`.
- `DELETE_FROM_LIKED_SONGS` — `true` or `false`. Overrides the default (`false`).

`REFRESH_TOKEN` is obtained from the Authorization Code flow: the first token
exchange returns a `refresh_token` next to the access token. Store it as a
secret; `src/script.ts` uses it to get a fresh access token on each run.

> ⚠️ Because the workflow also runs on `push` to `main`, pushing a commit
> triggers a run immediately — meaning it will delete a song right away.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Interactive CLI (`src/index.ts`) |
| `npm run script` | Run the scheduled job locally (`src/script.ts`) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled CLI (`dist/index.js`) |

## Notes / gotchas

- Spotify deprecated `/me/tracks` and `/playlists/{id}/tracks` in favor of
  `/me/library` and `/playlists/{id}/items`. They still work, but a migration may
  be needed eventually.
- For very old or imported playlists many items can share the same `added_at`,
  making "oldest" ambiguous. In that case the app falls back to playlist order.
- If the same track appears more than once in a playlist, the current Spotify
  endpoint ignores `positions` and removes every occurrence of that URI, so it
  can't remove a single duplicate.
- Never commit your `.env` or tokens. `.env` and `dist/` are already gitignored.

## To-Do

- [ ] Add multi-language support for prompts (EN)
- [ ] Migrate to the `/items` endpoints

## Feedback

I'd love to hear your thoughts! Contact me via
[mail](mailto:brandon7.7porcel@gmail.com) or
[LinkedIn](https://www.linkedin.com/in/brandonporcel/)
