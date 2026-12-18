# SynapseLens — Homepage (HTML / CSS / JS)

Plain static version — no build step, no framework. Open `index.html` directly in a browser.

## Structure
```
synapselens-web/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── script.js
└── media/
    ├── photos/     — placeholder images (SVG)
    └── videos/     — placeholder video (MP4)
```

## About the media files

Ami internet theke real stock photo/video download kore dite pari na (copyright respect korte hoy). Tai `media/` folder e ja ache egulo **branded placeholder graphics** — SynapseLens-er gold/black color scheme e generate kora, just so the layout looks complete:

- `media/photos/company-*.svg`, `category-*.svg` — placeholder cards for company & category thumbnails
- `media/photos/logo.svg` — the aperture logo mark
- `media/videos/placeholder-brand-reel.mp4` — a placeholder video slot (currently just brand-colored text, 5 sec)

**Next step for you:** replace these with real photos/videos from your own shoots, or free stock sites like [Unsplash](https://unsplash.com) or [Pexels](https://pexels.com) — just drop files into `media/photos/` or `media/videos/` with the same filenames, or update the `src=` paths in `index.html`.

## What's now interactive

- **Backend** — accounts, studios, bookings, payments, reviews and photos live in Supabase (see `../Backend/SETUP-GUIDE.md`). `js/config.js` holds the public connection key; all data is protected by server-side Row Level Security.
- **Become a Partner** (nav + CTA section) — opens an application form; submissions are saved to `localStorage` under `lc_partner_applications`.
- **Request Quote** (on each company card) — opens a quote form addressed to that company.
- **Search bar** — filters the three company cards below by city and budget, then scrolls to them.
- **Mobile menu** — hamburger icon appears under 900px width.

To make any of this real (actual accounts, real partner applications landing somewhere, real emails), it needs to connect to a backend — see the Next.js + Supabase project instead, which has the schema and auth pattern ready for exactly this.

## Sending form data to Google Sheets

See `google-sheets-integration/README-google-sheets-setup.md` for step-by-step
instructions to make Register / Become a Partner / Request Quote submissions
land automatically in a Google Sheet (which doubles as your live, downloadable
Excel tracker). Takes about 10 minutes, no coding required on your end.

## Editing
- Colors/fonts/spacing → `css/style.css`
- All interactivity (modals, search, login) → `js/script.js`
- Content/text/sections → `index.html`
- Company data (name, city, price) → edit the `data-price-min`/`data-price-max` attributes and text inside each `.company-card` in `index.html`
