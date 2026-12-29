# Profile guide

## Files

| Path | Purpose |
| --- | --- |
| `README.md` | The profile page. It must sit at the root of the repository `vikramsingh920/vikramsingh920`. |
| `assets/stats/` | Statistics cards, generated. Do not edit by hand. |
| `assets/icons/`, `assets/projects/`, `assets/typing-*.svg` | Icons, project cards and typing animation, built by `scripts/build-assets.mjs`. |
| `scripts/theme.mjs` | Card colours. Change them here, then run both scripts. |
| `scripts/generate-stats.mjs` | Builds the statistics cards from the GitHub API. |
| `.github/workflows/stats.yml` | Runs that script every day. |

## Publish

GitHub shows a README on your profile when it is in a **public** repository named exactly like your username.

```bash
git init -b main
git add .
git commit -m "Add profile README"
gh repo create vikramsingh920/vikramsingh920 --public --source . --push
gh workflow run stats.yml
gh run watch
```

## GitHub Actions

No secrets or personal tokens are needed: the workflow uses the token GitHub provides to each run.

- It runs daily at 07:47 IST and commits only when a card changed.
- Run it by hand from **Actions → Update profile stats → Run workflow**.
- If a run fails at the push step, open **Settings → Actions → General → Workflow permissions** and choose **Read and write permissions**.
- GitHub can pause scheduled workflows in repositories with no activity for 60 days. Re-enable it on the Actions tab.
- The workflow commits to the repository, so run `git pull` before you edit locally.

To build the cards on your computer (PowerShell):

```powershell
$env:GITHUB_TOKEN = gh auth token
node scripts/generate-stats.mjs
```

## Common updates

**Add or replace a featured project.** Edit `projects` in `scripts/build-assets.mjs`, run `node scripts/build-assets.mjs`, then update the matching link under Featured Projects in `README.md`. Add a live demo only if it works.

**Change the typing titles.** Edit `titles` at the top of `scripts/build-assets.mjs` and run `node scripts/build-assets.mjs`.

**Add a technology.** Add it to `skillIcons` in `scripts/build-assets.mjs` (names are listed at skillicons.dev), run the script, then copy an `<img>` line in the Tech Stack section of `README.md`.

**Change the email on the overview card.** Edit `email` at the top of `scripts/generate-stats.mjs`.

**Add a portfolio link.** When the site is ready, add `· [Portfolio](https://vikramsingh920.github.io)` under Connect With Me in `README.md`.

## Optional features left out

A contribution snake, trophy row, quote card and activity feed were skipped to keep the page short and free of services that can fail. GitHub already shows achievements in the profile sidebar. The view counter comes from komarev.com and the followers badge from shields.io; everything else is stored in this repository.
