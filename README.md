# frandika.com

The front door: one static page that leads to the sites under frandika.com.

- `site/` is served as it is by Cloudflare Workers. No framework, no build.
- `site/door.js` draws the doorway: a halftone on a canvas.
- To add a site, add an `<li>` in `site/index.html` and raise the count in `test/site.test.js`.

```sh
pnpm install
pnpm dev    # http://localhost:5180
pnpm lint
pnpm test   # SITE_URL=https://frandika.com pnpm test checks the live site
```

A push to `main` runs the tests, then deploys. It needs one repository secret,
`CLOUDFLARE_API_TOKEN`: Account → Workers Scripts → Edit, plus Zone → Workers Routes →
Edit and Zone → Zone → Read on `frandika.com`.

Instrument Serif is under the SIL Open Font License (`site/instrument-serif-license.txt`).
