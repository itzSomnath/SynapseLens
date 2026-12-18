# Connecting SynapseLens to Google Sheets (Option A)

This makes form submissions on your website (Register, Become a Partner,
Request Quote) land automatically as rows in a Google Sheet — which you can
open like Excel, or download as `.xlsx` any time (File → Download → Microsoft Excel).

No coding needed on your end — just follow these steps once.

---

## Step 1 — Turn your Excel tracker into a Google Sheet

1. Go to [drive.google.com](https://drive.google.com), log in with your Google account.
2. Click **New → File upload**, and upload `SynapseLens_Data_Tracker.xlsx`
   (the file I gave you earlier).
3. Once uploaded, **right-click it → Open with → Google Sheets**.
4. This creates a live Google Sheet with the same tabs: **Overview**,
   **Accounts**, **Partner Applications**, **Quote Requests** — same colors,
   same formulas. This is now your live tracker.
5. Rename the file if you like (top-left, click the title).

## Step 2 — Add the connector script

1. In that Google Sheet, click **Extensions → Apps Script**.
2. You'll see an empty code editor with a file called `Code.gs`. Select all
   existing text in it and delete it.
3. Open the file `Code.gs` (included alongside this guide) and paste its
   entire contents into that editor.
4. Click the **Save** icon (disk icon), or press Ctrl+S / Cmd+S.

## Step 3 — Deploy it as a web link

1. Top-right, click **Deploy → New deployment**.
2. Click the gear icon next to "Select type" → choose **Web app**.
3. Fill in:
   - **Execute as:** Me (your account)
   - **Who has access:** Anyone
4. Click **Deploy**.
5. Google will ask you to authorize — click **Authorize access**, choose your
   account, and if you see an "unverified app" warning, click **Advanced →
   Go to (project name), unsafe** — this is normal for scripts you write
   yourself, it's just Google being cautious about scripts in general.
6. After deploying, you'll get a **Web app URL** that looks like:
   `https://script.google.com/macros/s/AKfycb.../exec`
   **Copy this URL.**

## Step 4 — Connect the website to it

1. Open `js/script.js` in a text editor.
2. Near the top, find this line:
   ```js
   const GOOGLE_SHEETS_ENDPOINT = "";
   ```
3. Paste your Web app URL between the quotes:
   ```js
   const GOOGLE_SHEETS_ENDPOINT = "https://script.google.com/macros/s/AKfycb.../exec";
   ```
4. Save the file. That's it — re-open `index.html` and any Register,
   Become a Partner, or Request Quote submission will now also land as a row
   in your Google Sheet, in addition to the confirmation shown on the site.

---

## If something doesn't show up

- Double-check the tab names in your Google Sheet are **exactly**:
  `Accounts`, `Partner Applications`, `Quote Requests` (these came pre-named
  from the Excel file, so this should already be correct).
- Re-check the Web app URL was pasted exactly, with no extra spaces.
- If you ever edit the Apps Script code, you must create a **new deployment**
  (or use "Manage deployments → Edit → New version") for changes to take effect.
- Submissions still always save locally in the browser too (that part hasn't
  changed) — the Google Sheet is an additional copy, not a replacement.

## Forgot Password emails

This same Apps Script now also sends "forgot password" emails using Gmail's
built-in `GmailApp.sendEmail()` — so emails come from whichever Gmail account
you deployed the script under (right now: **somnath.subscription@gmail.com**).

Important limitation to know: this site has no real backend/database —
accounts and passwords live only in each visitor's own browser (`localStorage`).
So "forgot password" can't verify identity across devices. What it *does* do:
1. Checks if that email has an account **in the current browser**.
2. Sends a real email (via your Gmail) confirming the request.
3. Lets the person set a new password immediately, right there in the same
   browser session — since that's the only place the account actually exists.

If you'd rather send from **support@synapselens.com** instead of your personal
Gmail, see the comment block at the bottom of `Code.gs` — it walks through
verifying a "Send As" alias in Gmail (free) or moving to Google Workspace
(paid, if synapselens.com has real mailboxes).

Whenever you edit `Code.gs`, remember to create a **new deployment** (Deploy →
Manage deployments → Edit → New version) for changes to actually go live —
just saving the file isn't enough.

## Partner (Photography Company) Email OTP Login

`partner-login.html` is a separate sign-in flow for photography companies —
no password, just email verification:
1. Company fills in their details (register) or just their email (sign in).
2. This script emails them a 6-digit code via Gmail.
3. They enter it on the site to verify and get into `partner-dashboard.html`.

Registering also logs the submission in the **Partner Applications** tab, same
as before, so you still have a record to review/approve manually.

**Important limitation:** real phone SMS OTP isn't set up — that needs a paid
SMS gateway (Twilio, MSG91, etc.) with its own account and API keys, which
is a separate integration from this Google Script. What's here is genuine
**email** OTP, sent for free through the same Gmail connection already used
for the sheet + password reset emails.

## Sending official emails as synapselens2025@gmail.com

`Code.gs` now sends all OTP/verification emails with
`from: 'synapselens2025@gmail.com'`. This only works once that address is
verified as a **"Send As" alias** on the Gmail account the script is deployed
under (somnathlow789@gmail.com) — see the detailed steps in the comment block
near the bottom of `Code.gs` ("REQUIRED SETUP — VERIFYING
synapselens2025@gmail.com AS A SEND AS ALIAS").

Quick summary:
1. In somnathlow789@gmail.com's Gmail Settings → Accounts and Import →
   "Send mail as" → Add synapselens2025@gmail.com.
2. Verify it (Gmail sends a confirmation to that inbox — you need access to
   synapselens2025@gmail.com to click/confirm it).
3. Once verified, emails will show as coming from synapselens2025@gmail.com
   with no further code changes needed.

Until this alias is verified, email sending will fail with a permissions
error — test with `testEmailToMyself()` in the Apps Script editor (temporarily
remove the `from` field there, or verify the alias first) to confirm Gmail
sending works at all before troubleshooting the alias specifically.

## Moving everything to synapselens2025@gmail.com

Instead of an alias, the cleaner option: make synapselens2025@gmail.com the
actual owner of the Sheet + Apps Script. Full steps are in the comment block
at the bottom of `Code.gs` ("REQUIRED SETUP — MOVING THIS SCRIPT TO
synapselens2025@gmail.com"). Short version:

1. Share the existing Sheet with synapselens2025@gmail.com (Editor access).
2. Log into synapselens2025@gmail.com, open the shared Sheet, File → Make a copy.
3. In that copy: Extensions → Apps Script → paste in `Code.gs` → Save.
4. Deploy → New deployment → Web app (Execute as Me, Anyone can access).
5. You'll get a **new** Web app URL — this one is different from the old one.
6. That new URL needs to replace the old one in three files:
   `js/script.js`, `login.html`, and `partner-login.html`
   (search each for `GOOGLE_SHEETS_ENDPOINT`).

Once that's done, every email (OTP + forgot password) sends natively from
synapselens2025@gmail.com — no "via" note, no alias verification needed.

## Dynamic companies + quotation workflow (new)

The 3 hardcoded demo companies are gone. Companies now appear on the site
only after someone registers via **Become a Partner** — including their
uploaded logo, category, and starting price.

**New quotation flow:**
1. Client requests a quote → the partner's registered email gets a
   "notify" email (new `formType: 'notify'` in `Code.gs`) asking them to
   send a quotation.
2. Partner logs into `partner-dashboard.html` → Quote Requests → **Send
   Quotation** (amount, notes, optional file) → client gets notified by
   email that their quotation is ready.
3. Client's dashboard shows the quotation amount and a **Pay Advance**
   button (previously this was available immediately — now it only
   appears once a real quotation exists).
4. On payment, the partner is notified again, and Partner Dashboard →
   Revenue updates with the real quotation amount (minus 10% commission).

All of this still runs on `localStorage` per browser — the emails are real,
but the data linking a request to a specific quotation is per-device, same
limitation as everything else in this README.

## Branded welcome emails (new)

`Code.gs` now sends a fully designed HTML welcome email automatically:
- **New client accounts** (registering via `login.html`) get a welcome email
  with a "What Happens Next" 4-step guide (Search & Compare → Request a
  Quote → Book & Pay Advance → Shoot & Deliver).
- **New partner registrations** (via `partner-login.html`) get a welcome
  email with a "Here's What You Can Do" 3-column guide (Manage Your
  Profile / Get Booked / Grow Your Business).

Both use inline-styled HTML (safe for Gmail/Outlook rendering, no external
images required) matching the site's black/gold/paper branding. These send
automatically — no setup needed beyond the existing Gmail deployment.

If you want to redesign these further, look for `sendClientWelcomeEmail` and
`sendPartnerWelcomeEmail` in `Code.gs` — each builds its own HTML string via
the shared `emailShell()` wrapper (which adds the consistent footer).

## Bug fixes (this round)

1. **Welcome emails sometimes not arriving after registration.** Fixed —
   the site was redirecting to the dashboard immediately after firing the
   email request, and browsers can cancel in-flight network requests when
   the page navigates away. All Google Sheets/email `fetch()` calls now use
   `keepalive: true`, which tells the browser to let the request finish
   even if the page is unloading.

2. **Sending a quotation with a photo attached silently did nothing.**
   Fixed — a real camera photo (often 3–10MB) becomes even larger once
   base64-encoded, and browsers cap `localStorage` at ~5-10MB total. The
   quotation file is now automatically resized/compressed (like the
   partner logo upload) before saving, and any failure now shows a clear
   error message in the form instead of failing silently.

## Multi-event quote requests + drone coverage (new)

The Request Quote form now collects:
- **One or more events**, each with its own name and date (a "+ Add another
  event" link adds more rows, each removable except the first).
- **Drone coverage** — a simple Yes/No toggle.

This applies everywhere a client can request a quote (homepage, portfolio
page, and inside the client dashboard).

**Privacy note:** the automatic email sent to the partner about a new quote
request now contains **only event details** (event names, dates, drone
coverage, and the client's message) — no phone number or email address.
Partners see the client's contact info only after logging into their own
Partner Dashboard, where the full request (including phone) is shown.

## Advance payment percentage (new)

Partners now set an **Advance Payment Required (%)** when registering
(e.g. 20%). When they send a quotation with a total amount, the site
automatically calculates the advance as that percentage of the total —
e.g. a ₹76,000 quotation at 25% advance shows the client "Pay ₹19,000
Advance", not the full ₹76,000. Both dashboards show the breakdown (total
quotation vs. advance %).

## Welcome / login / logout animations (new)

Both client and partner flows now show a brief full-screen branded
transition:
- **New registration:** "Welcome to SynapseLens!" (clients) or "Welcome to
  the SynapseLens Family!" (partners), then redirects to the dashboard.
- **Returning login:** "Welcome back, [Name]!" before redirecting.
- **Logout:** a short "See you soon!" moment before returning to the
  homepage.

These are pure CSS/JS (no images to host) — the aperture icon scales in
with the message, then the page navigates.

## Full delivery pipeline, two-stage payments, T&C, and more (major update)

This update adds a lot — here's what's new:

**Location fields** — quote requests now ask for Address Line, City, State
(needed so the company knows where to show up).

**Contact info gating (both directions)** — partners can't see the client's
name/phone until the advance is paid; clients can't see the partner's phone
until the advance is paid either. Both unlock automatically once the
advance payment goes through.

**Two-stage payments + commission** — partners set an "Advance Payment
Required (%)" at registration. SynapseLens takes 10% commission on the
advance AND another 10% on the final payment (the remaining balance),
matching a real per-transaction 10% platform fee applied twice.

**Full post-shoot delivery pipeline** — after the advance is paid:
1. Partner marks the shoot complete.
2. Partner uploads preview images (RAW/Reels/Sample previews).
3. Client reviews previews and submits a written selection ("Photos 1, 3,
   4 — loved the golden hour shots").
4. Partner uploads a Sample Album based on that selection.
5. If corrections are needed, client and partner talk directly (phone/email
   are already unlocked by this point) — only finished files go through
   the site, never mid-correction exchanges.
6. Partner uploads the Final Album.
7. Client approves it.
8. Client pays the remaining balance (Final Payment) — booking marked
   Completed, second 10% commission applied.

**Download gating** — clients can only download (not just preview) the
uploaded images once they've paid **at least 50%** of the total quotation
— calculated dynamically from actual payments made, so it unlocks
naturally whichever payment (advance or final) crosses that line.

**Important limitation:** all uploaded images (previews, sample album,
final album) are automatically resized/compressed before being stored,
same as the quotation-file fix earlier — this is a `localStorage` size
constraint. In a real production system, this would need real file storage
(Google Drive, S3, etc.) to handle actual full-resolution RAW files and
galleries at scale.

**Terms & Conditions** — both client and partner registration now show a
summary of the terms (commission, delivery process, 50% download rule,
7-day post-delivery payment clause) with a required "I agree" checkbox
before an account can be created.

**Email links** — the "Start Browsing Companies" and partner dashboard
buttons in welcome emails are now real clickable links. Set the `SITE_URL`
variable near the top of `Code.gs` to your actual hosted site URL once you
deploy it somewhere (GitHub Pages, Netlify, etc.) — until then the links
point to a placeholder.

## Bug fixes (this round)

1. **`dashboard.html` had corrupted JavaScript** — an earlier edit left a
   duplicate/stray `</script></body></html>` in the middle of the file,
   which cut the script in half. Everything after that point (Browse
   Companies search, Request Quote modal, quote submission) was rendered
   as literal text on the page instead of running as code — this is why
   companies didn't show up and the page looked broken. Fixed by removing
   the stray closing tags and merging the script back into one block.
   Verified with an automated test — no more raw code showing on the page.

2. **Silent email failures now get logged.** If a welcome email fails to
   send (or a Sheet tab name doesn't match), it used to fail with zero
   visible trace. Now:
   - A new **"Debug Log"** tab is automatically created in your Google
     Sheet the first time something goes wrong.
   - Check that tab for entries — each one shows the timestamp, which
     function failed, and the actual error message from Google.
   - This should reveal exactly why "Welcome" emails weren't sending. If
     you registered a NEW test client/company and still don't see the
     email, check this Debug Log tab first before anything else.

Remember: this Debug Log only shows *new* failures going forward — it
won't retroactively explain earlier attempts. Test with a **brand-new**
account/company after redeploying this file.

## This round's fixes and additions

**1. Welcome emails — structural fix.** Previously, if the Sheet row insert
failed for any reason (tab name mismatch, permissions, etc.), the code
would stop before ever attempting to send the welcome email. Now sheet
logging and email sending are fully independent — a Sheet issue can never
block the email anymore. Also added: if you registered many test accounts
today, Gmail's free daily sending limit (~100/day) could be the reason
emails silently stop — the Debug Log will show a quota-related error if so.

**2. New: existing clients get notified when a new company joins.** Every
client who already has an account now automatically receives an email
when ANY new photography company registers — inviting them to check out
and book the new company.

**3. More professional/graphic emails.** All emails (welcome, new-partner-
alert) now include a circular logo badge, a gold-to-ink gradient divider,
and a small social-icon row in the footer.

**4. Professional payment UI with multiple methods.** The "Pay Advance /
Final" modal now has three tabs: **Card**, **Net Banking** (bank dropdown),
and **UPI / QR** (a stylized QR code + UPI ID field). Still a demo — no real
payment gateway — but now feels like a real checkout with method choice.

## Latest fixes

1. **Logo emoji corruption fixed** — the camera emoji in the email logo
   badge was a raw Unicode character that got corrupted during copy-paste
   (showing as "❓❓❓❓"). Replaced with an HTML numeric entity (`&#128247;`)
   like the other icons, which survives copy-paste reliably.

2. **`SITE_URL` updated** to your real hosted site:
   `https://itzsomnath.github.io/SynapseLens` — email buttons now link
   to your actual live site instead of a placeholder.

3. **Duplicate "New Partner Alert" emails fixed** — if the same email
   address appeared more than once in the Accounts sheet (e.g. from
   re-testing registration after clearing browser storage), that person
   would get one email per duplicate row. Now each unique email address
   is only ever emailed once per new partner registration, no matter how
   many times it appears in the sheet.

4. **OTP verification emails redesigned** — now a clean, professional
   HTML email (previously plain text only) modeled on the reference
   screenshot: icon header, "Please verify to [sign in / register...]"
   heading, individually-boxed code digits, a 10-minute expiry + "don't
   share this code" warning, and a footer disclaimer.

## Latest round of fixes

1. **Real logo everywhere** — replaced the emoji-based logo badge in emails
   with your actual logo image, pulled live from
   `https://itzsomnath.github.io/SynapseLens/media/photos/synapselens-icon.png`.
   The same file now also replaces the site's nav/footer logo and favicons
   (background made transparent, auto-cropped).

2. **Client registration now requires email OTP too** (previously only
   partners had this) — after filling in the signup form (name, phone,
   email, password, Terms checkbox) and clicking "Create Account", a
   6-digit code is emailed and must be entered correctly before the
   account is actually created. Wrong codes are rejected with a clear
   message; a "Resend code" link is available.

3. **"New Partner Alert" no longer emails the partner about themselves** —
   if a company's email happened to already exist as a row in the Accounts
   sheet (e.g. from earlier testing as a "client"), they used to
   incorrectly receive the "a new company joined!" broadcast about their
   own registration. Now the registering partner's own email is always
   excluded from that broadcast.
