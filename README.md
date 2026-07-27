# Client Billing App

A static web app for tracking customers, projects, time entries, and invoices.
No backend, no database — all data lives as JSON files in your own OneDrive,
read and written directly from the browser via the Microsoft Graph API. The
app itself is hosted for free on GitHub Pages and works identically on a
laptop browser or an iPhone (add it to your home screen for an app-like
icon).

## One-time setup

You only need to do this once. It's two parts: put the code somewhere the
internet can reach (GitHub Pages), then register the app with Microsoft so it
can sign in and reach your OneDrive (Azure AD / Entra ID app registration).

### 1. Push this folder to a GitHub repo and enable Pages

1. Create a new **public** repository on GitHub (any name, e.g.
   `client-billing-app`). It must be public — GitHub Pages on a private repo
   requires a paid plan, and there's nothing sensitive in this repo (your
   actual business data lives in OneDrive, never here).
2. From this folder, initialize git and push:
   ```
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
3. In the repo on GitHub: **Settings → Pages → Source → Deploy from a
   branch → `main` / `/ (root)`**. Save.
4. GitHub will show you the published URL, something like:
   `https://<your-username>.github.io/<repo-name>/`
   Write this down — you need the **exact** URL (including the trailing
   slash) for the next part.

### 2. Register the app in Azure AD (so it can sign in to your Microsoft account)

1. Go to [portal.azure.com](https://portal.azure.com) and sign in with the
   Microsoft account whose OneDrive you want the app to use.
2. Search for **"App registrations"** → **New registration**.
3. Fill in:
   - **Name**: `Client Billing App` (or anything you like)
   - **Supported account types**: **"Personal Microsoft accounts only"**
   - **Redirect URI**: platform = **Single-page application (SPA)**, value =
     your GitHub Pages URL from step 1.4 above (exact match, trailing slash
     included)
4. Click **Register**.
5. On the app's **Overview** page, copy the **Application (client) ID**.
6. Go to **API permissions → Add a permission → Microsoft Graph → Delegated
   permissions**, and add:
   - `Files.ReadWrite`
   - `offline_access`
   - `User.Read` (usually already present by default)

No client secret is needed or created — this is a public client (SPA) app.

### 3. Plug the Client ID into the app

Open [js/config.js](js/config.js) and replace:
```js
clientId: "REPLACE_WITH_CLIENT_ID",
```
with the Application (client) ID you copied. Commit and push:
```
git add js/config.js
git commit -m "Add Azure AD client ID"
git push
```

### 4. Try it out

Visit your GitHub Pages URL in a browser and sign in. The app will create a
`ClientBillingApp` folder under `Apps/` in your OneDrive the first time you
sign in, with 5 JSON files inside it — that's your entire database, browsable
normally in OneDrive.

### 5. Add it to your iPhone home screen

Open the same URL in Safari on your iPhone → tap the Share icon → **Add to
Home Screen**. It'll launch full-screen, without Safari's address bar, like a
normal app.

## If you ever change the hosting URL

The redirect URI in the Azure app registration (App registrations → your app
→ Authentication) and `redirectUri` behavior in `js/config.js` must always
match where the app is actually hosted. If you move to a custom domain later,
update the Azure redirect URI to match.

## Local development

To preview changes locally before pushing, serve the folder with any static
file server, e.g.:
```
python -m http.server 8080
```
then open `http://localhost:8080/`. Sign-in won't work locally unless you
also add `http://localhost:8080/` as an additional SPA redirect URI in the
Azure app registration — everything else (browsing, forms, PDF export) can be
exercised without signing in by temporarily stubbing data, but the intended
workflow is to develop against the deployed GitHub Pages URL.

## Data model

Five JSON files under `Apps/ClientBillingApp/data/` in your OneDrive:
`customers.json`, `projects.json`, `time-entries.json`, `invoices.json`,
`settings.json`. Each write uses OneDrive's ETag mechanism to detect if the
file changed on another device since you last loaded it — if so, you'll be
prompted to reload rather than risk overwriting something.
