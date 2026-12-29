# Profile guide

## Files

| Path | Purpose |
| --- | --- |
| `README.md` | The profile page. It must sit at the root of the repository `vikramsingh920/vikramsingh920`. |
| `assets/stats/` | Statistics cards, generated. Do not edit by hand. |
| `assets/icons/`, `assets/typing-*.svg` | Icons and typing animation, built by `scripts/build-assets.mjs`. |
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

**A pull request is merged.** In `README.md`, delete its row from the open table, lower the count in `Open pull requests (7)`, and add a row to the merged table:

```markdown
|  | Short description of the change | [#123](https://github.com/OWNER/REPO/pull/123) | [`abc1234`](https://github.com/OWNER/REPO/commit/abc1234) |
```

Put the project name in the first column only on that project's first row.

**Add or replace a featured project.** Edit one `<td>` block under "Featured projects". Keep two per `<tr>`. Add a live link only if the demo works.

**Change the typing titles or add an icon.** Edit `titles` or `icons` at the top of `scripts/build-assets.mjs`, run `node scripts/build-assets.mjs`, and for a new icon add an `<img>` to the Tech stack table.

**Add a portfolio link.** When the site is ready, add `· [Portfolio](https://vikramsingh920.github.io)` to the link lines at the top and bottom of `README.md`.

## Optional features left out

A contribution snake, view counter, trophy row and activity feed were skipped to keep the page short and free of third-party services that can fail. GitHub already shows achievements in the profile sidebar.
