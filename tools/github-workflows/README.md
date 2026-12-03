# GitHub Actions workflows (not active yet)

These two workflows build/publish the site and record voices automatically. They live here because the
GitHub login used to push did not have the `workflow` permission, which GitHub needs before a push may add
files under `.github/workflows/`.

To turn them on: run `gh auth refresh -h github.com -s workflow`, move both files to `.github/workflows/`,
push, then GitHub -> Settings -> Pages -> Source: "GitHub Actions".

Until then the site is published by hand: `npm run build` with BASE_PATH=/mochi-game and
NEXT_PUBLIC_SITE_URL=https://weerapatwngyu-ship-it.github.io/mochi-game, add an empty `out/.nojekyll`,
and push the contents of `out/` to the `gh-pages` branch (GitHub Pages serves that branch).
