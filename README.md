# Oxford Master Painters — website

Single-page static site: `index.html`, `styles.css`, `main.js`, `story.js`. No build step.
Animation libraries (GSAP + ScrollTrigger, Lenis smooth scroll, Three.js) load from CDNs; if they
fail, the page still works — just without the motion.

## The 3D scroll story (`story.js`)
Opens the page: Oxford at dusk (the Radcliffe Camera's dome gets dipped in paint) → a house gets
painted → fly through the front door → the room goes from plaster to green → a mural is painted.
All built in code with Three.js — no models or photos. Devices without WebGL, and visitors with
"reduce motion" switched on, skip it and see the normal page. Chapter text lives in `index.html`
(`.story__ch` blocks); camera route and paint timings are the `keys` list and the `range(...)`
calls in `frame()`.

## Logo — "the dipped dome"
The Radcliffe Camera with its dome dipped in Merton Brick paint, drips running down the columns.
- `logo.svg` — full lockup (mark + wordmark). It uses the Fraunces / JetBrains Mono web fonts;
  for print, signage or van livery, open it in a vector app and convert the text to outlines.
- `logo-mark.svg` — the mark on its own (social avatar, stickers, WhatsApp profile).
- `favicon.svg` — browser-tab icon.

Brand colours: Radcliffe Ink `#1E2A2B`, Merton Brick `#B5553C`, Bodleian Stone `#E9DFC9`,
Christ Church Ochre `#D9A441`, Port Meadow `#6F8B5E`, Cherwell `#3D6A84`.

## Contact details live in
- `index.html` (header, menu, hero, contact list, footer, phone dock, JSON-LD)
- `main.js` → `ENQUIRY_EMAIL` and `WHATSAPP` at the top

## Preview locally
    python3 -m http.server 8000   # then open http://localhost:8000
(or just double-click index.html)

## Deploy (any static host)
- **Cloudflare Pages / Netlify**: drag this folder into "Deploy manually", then add
  `oxfordmasterpainters.co.uk` as the custom domain and follow its DNS instructions.
- **GitHub Pages**: push to a repo, Settings → Pages → deploy from branch, add the custom domain.

## The quote form
A 3-step wizard. The last step has two buttons:
- **Send enquiry** — goes straight to your inbox via Formspree (see below). Until that's set up,
  it opens the visitor's own email app, addressed to info@.
- **Send on WhatsApp** — opens a chat to 07577 846896 with the enquiry pre-filled.

### Switching on Formspree (2 minutes, free)
1. Sign up at https://formspree.io with info@oxfordmasterpainters.co.uk.
2. Create a new form; copy its address (looks like `https://formspree.io/f/abcdwxyz`).
3. Paste it into `FORM_ENDPOINT` at the top of `main.js`.
4. Send yourself a test enquiry from the live site and confirm the email from Formspree.
Enquiries then arrive by email with the customer's email set as reply-to. A hidden spam trap
(`_gotcha`) filters most bots.

## Privacy
`privacy.html` is linked from the form and the footer. If anything about how you handle enquiries
changes (e.g. you stop using Formspree, add analytics), update that page.

## Sharing, icons and search
- `og-image.png` — the preview card shown when the link is shared (WhatsApp, Facebook, etc.).
- `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `site.webmanifest` — home-screen icons.
- `sitemap.xml`, `robots.txt` — help Google find the pages. `404.html` — the "page not found" page.

**When the domain is connected:** replace `https://karthik-ramasamy01.github.io/ox-mp/` with
`https://oxfordmasterpainters.co.uk/` in `index.html` (canonical, og:url, og:image, JSON-LD),
`sitemap.xml` and `robots.txt`.

## Before going live — facts to confirm with Shaban
- Father-and-son team; covering Oxford & Oxfordshire.
- Checkatrade score / review count (site says 9.8 and 36+; Checkatrade may now show ~40+).
- The landmark dates in the opening animation.
- Public liability insurance — if yes, it's worth adding "Fully insured" to the site.
- The FAQ answers in `index.html` (section `#faq`, plus the matching FAQPage data in the page head) —
  especially: supplying paint, moving furniture, tidy-up, and the areas covered.
- The retention periods in the privacy notice (12 months for enquiries, ~6 years for customer records).
