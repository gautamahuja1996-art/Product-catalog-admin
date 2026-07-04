# Product Catalog Admin — Apps Script Web App

Source for the Google Apps Script Web App that lets the client Create/Update/Delete
products in the storefront Google Sheet. Full setup, deploy, and troubleshooting
procedure lives in [`../workflows/manage_product_catalog.md`](../workflows/manage_product_catalog.md) —
read that before making changes here.

## Quick reference

- Push local changes to the bound Apps Script project: `npx clasp push`
- Open the project in the browser editor: `npx clasp open`
- Deploy a new version after pushing: `npx clasp deploy` (or via the editor's Deploy menu)

Remember: `clasp push` updates source but does **not** update an existing deployment's
served version — you need a new deployment (or a `@HEAD`-pinned dev deployment) for
changes to actually take effect for the client.

## Config

This script reads all configuration from **Script Properties**, not from this repo's
`.env` (Apps Script cannot read local files). Set these in the Apps Script editor under
Project Settings → Script Properties:

- `SHEET_TAB_NAME`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `ADMIN_PIN`
