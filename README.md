# Anandha Krishnan U, portfolio

A real-time 3D site: one box of marketing and operations work, opened, unpacked, thrown about and packed again.
Built with Vite, three.js and Rapier. Every model and print is drawn in code.

    npm install
    npm run dev       # work on it
    npm run build     # writes dist/, which any static host can serve

## Things you may want to change

- **Words:** `index.html`
- **Work samples:** put files in `public/`, then paste their paths or links into `src/links.js`. The matching words on the page become links. Empty entries stay plain text. The research paper and its certificate are in `public/research/`. Any link to a `.pdf` in this project opens in the built-in viewer (`src/viewer.js`); add `data-title` to set its heading.
- **Type:** the top of `src/styles.css`. For colours, see below.
- **Camera:** `SHOTS` in `src/scene/stage.js` (`wide` for desktop, `tall` for phones)
- **How full the box is:** `COUNTS` in `src/scene/dims.js`, then `npm run pack-box`


Live at https://adarsh-aravind.github.io/anandha-krishnan-portfolio/, served from the `gh-pages` branch, which holds the contents of `dist/`. If the address changes, update `SITE` in `vite.config.js`; everything else follows.

## Colours

The site is white and beige: page colours are in `src/beige.css`, 3D colours in `src/look.js`. Add `?look=bright` to any address to see the earlier bright version, whose page colours are at the top of `src/styles.css`.

## Contact form

"Send" opens the visitor's own email app with the message filled in. To have the form send by itself and show "Sent", put the address of a form service (one that accepts JSON) in `FORM_ENDPOINT` in `src/links.js`.

`node scripts/check-touches.mjs` tests the sticky bar, count-up numbers, tabs, form and loading shimmers against the dev server.

## Other pages

`404.html` and `privacy.html` (privacy and terms) share `src/pages.css`. If the site starts collecting anything, for example through a form service, update `privacy.html` first.

## Search engines and AI assistants

- The title, description, share data and the schema.org data (who Anandhan is, and the paper) are in the head of `index.html`.
- "Quick answers" in `index.html` is the short question and answer list under Education and skills.
- `src/search/sitemap.xml` and `src/search/llms.txt` are published at the top of the site. Change `lastmod` in the sitemap when the words change.
- When a fact changes, change it in the page, the schema.org data and `llms.txt`. After a build, `node scripts/check-search.mjs` checks that they agree and that no phone number has been published.
- There is no `robots.txt`: search engines only read it at the root of a domain, which this address does not control. Without one, everything may be crawled.
