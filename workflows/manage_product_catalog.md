# Workflow: Manage the Product Catalog Admin Form

## Objective
Let the client Create, Update, or Delete rows in the storefront Google Sheet
(read by her Lovable frontend) through a simple PIN-gated web form, instead of
hand-editing the raw sheet.

## Why this isn't a Python tool
Per `CLAUDE.md`, `tools/` is normally Python scripts run locally. This task
needs a tool the client can open and use herself, on demand, without
messaging an agent each time, while holding write credentials to the Sheet
safely. Google Apps Script is the only runtime that satisfies both — it runs
server-side with the Sheet owner's permissions and can be deployed as a
standalone Web App. So the "tool" for this workflow lives in `apps-script/`
instead of `tools/`. `tools/` stays empty for this project.

## Business rules (source of truth)

**Sheet columns (exact header strings required):** Code, Product name,
Category, Tag, Price, Stock, Image URL 1, Image URL 2, Image URL 3, Reel
link, Description, Active, Discount. Renaming a header breaks the script —
update `REQUIRED_HEADERS` in `apps-script/Sheet.gs` if a header must change.

**Category → Code-prefix map** (`CATEGORY_PREFIX_MAP` in `apps-script/Products.gs`):

| Category | Prefix | Category | Prefix |
|---|---|---|---|
| Moissanite Earrings | MOI | Silver look alike | SIL |
| Kashmiri earrings | KAS | Rings | RIN |
| Earcuffs | EAR | Payal | PAY |
| Necklace set | NEC | Mathapatti | MAT |
| Choker set | CHO | Mangtika | MAN |
| Hathphool | HAT | Bracelets | BRA |
| Bangles | BAN | | |

**Adding a new category:** check its first 3 letters (uppercased) against the
table above before adding it to `CATEGORY_PREFIX_MAP`. If it collides (e.g. a
future "Mangalsutra" would collide with MAN), pick a different 3-letter
prefix by hand — the map is a manual override, not derived automatically, so
this is a one-line fix, not a redesign.

**Tag options:** blank (none), HOT, SALE, NEW — `TAG_OPTIONS` in `Products.gs`.

**Active values:** stored as the literal strings `YES` / `NO`, matching what
the sheet and Lovable frontend already expect.

**Product Code:** auto-generated as `PREFIX-###`, immutable once created, and
is the lookup key for Update/Delete. Never accept a client-supplied Code on
update (see `updateProduct` in `Products.gs`).

## Config: Script Properties vs. `.env`
Apps Script cannot read this repo's local `.env` file — it only runs on
Google's servers. `.env` in this repo is the human's local reference copy
only. The real runtime config lives in the Apps Script project's **Script
Properties** (Project Settings → Script Properties in the Apps Script
editor):

- `SHEET_TAB_NAME`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `ADMIN_PIN`

`SHEET_ID` is not needed — the script is container-bound to the Sheet, so
`SpreadsheetApp.getActiveSpreadsheet()` resolves it implicitly.

## Setup / deploy procedure

1. Duplicate the Sheet to get a safe test copy (first time only, for initial
   verification before touching the live sheet).
2. On the target Sheet: Extensions → Apps Script (creates a container-bound
   project). Copy its Script ID from Project Settings.
3. One-time, interactive, must be done by the human: enable the Apps Script
   API at `script.google.com/home/usersettings`, then run `clasp login` in
   `apps-script/` (opens a browser OAuth flow).
4. Point this repo's `apps-script/.clasp.json` at that Script ID
   (`{"scriptId": "...", "rootDir": "."}`) — either via `npx clasp clone
   <scriptId> --rootDir .` (first time) or by hand-editing the file for a
   re-bind.
5. `npx clasp push` to push source.
6. Set the 5 Script Properties in the Apps Script editor (manual, so secrets
   never pass through a committable file).
7. Deploy → New deployment → Web app. Execute as **Me**, access **Anyone
   with the link**. Copy the Web App URL — that's what the client bookmarks.
8. Fill in `.env` locally with the same reference values (not read by the
   running script, just so a human has a record).

## Troubleshooting

- **"I pushed a fix and nothing changed"** — `clasp push` updates source but
  not an existing deployment's served version. Either create a new
  deployment version, or use a `@HEAD`-pinned deployment while iterating.
- **"Script Properties not configured" error** — one of the 5 properties in
  §Config is missing or misspelled; check Project Settings → Script
  Properties.
- **"No tab named ... found"** — `SHEET_TAB_NAME` doesn't match the actual
  tab name in the target spreadsheet (case-sensitive).
- **Cloudinary upload fails** — check `CLOUDINARY_API_KEY` /
  `CLOUDINARY_API_SECRET` / `CLOUDINARY_CLOUD_NAME`, and that the signed
  params in `getCloudinarySignature_` (`Cloudinary.gs`) match exactly what's
  sent in the upload request (`timestamp`, `folder`).
- **Lovable frontend shows stale data after an edit** — that's the
  frontend's own caching behavior, outside this script's control; refresh or
  check its fetch/cache settings if this becomes a recurring complaint.

## Testing checklist
Run against the **duplicate** Sheet's deployment before pointing this at the
live sheet. Re-run an abbreviated version (steps 1, 3, 6, 7) after promoting
to the live sheet.

1. Wrong PIN is rejected — including a direct
   `google.script.run.listProducts('wrong-pin')` call from the browser
   console, to confirm the server-side check blocks it (not just the UI).
2. Correct PIN reveals the action selector.
3. Create a product in a brand-new category → Code is `PREFIX-001`.
4. Create another in the same category → Code increments correctly.
5. Create with 1–3 real images → Sheet row is correct and each Image URL
   resolves to a live Cloudinary image.
6. Update: existing product prefills correctly, edit one field, resubmit,
   confirm only that field changed and Code is unchanged.
7. Delete: confirmation summary is accurate, row is physically removed
   afterward.
8. Upload a large (5–10MB) phone photo — confirm client-side compression
   keeps it fast and under Apps Script's execution limits.
9. Fire two rapid Creates in the same category from two browser tabs —
   confirm no duplicate Code (LockService working).

## Status
Live and verified. Full 9-point test checklist passed against a duplicate
sheet, then an abbreviated smoke test (PIN, create, update, delete on a
throwaway test product) passed against the actual live sheet. The Web App is
deployed and in regular use.

Two separate Apps Script projects exist (each with its own Script ID/deployment):
one bound to the duplicate/test sheet (kept around for trying future changes
safely), one bound to the live sheet (the one actually in use). `apps-script/.clasp.json`
in this repo currently points at the **live** project — re-point it (edit
`scriptId`) before pushing if you need to test a change against the duplicate
sheet first, then re-point back to the live Script ID before deploying for real.
