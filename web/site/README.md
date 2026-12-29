# Techy Clicker Discovery Hub

Static public landing page and searchable wiki for Techy Clicker Web Play and its native Android / Windows releases.

- `index.html`: landing page with a prominent browser-play action and short Try Me sandbox.
- `wiki.html`: searchable game and developer field guide.
- `styles.css`: responsive visual system, scrolling/reveal behavior and reduced-motion support.
- `site.js`: bundled wiki content, local filtering, scroll effects and the isolated sample calculator.
- `assemble-discovery-site.mjs` (in `web/scripts`): copies the static files into the production Pages artifact after the game resource archive has been generated.

No backend, API, account, analytics, external font or cookie is used by the discovery hub. The `/game/` route serves the actual game runtime; its browser saves are separate from native app storage.

For a quick local preview, serve this directory with any static file server. The production workflow runs the same site through GitHub Pages.
