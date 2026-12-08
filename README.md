# Client Billing App

A local web app for tracking customers, projects, time entries, and
invoices. No account, no sign-in, no cloud hosting. Your data lives as plain
JSON files in a `data/` folder right next to this app — you own it outright.

## Running it

Use the **Billing** shortcut on your Desktop (or double-click
**`Start Billing App.vbs`** in this folder directly). It starts the local
server silently in the background — no console window — and opens the app
in its own app-style window (no browser tabs or address bar). The server
keeps running in the background after you close the window, so the next
launch is instant; it only starts a new one if it isn't already running.

If you'd rather see what the server is doing (e.g. while troubleshooting),
double-click **`start.bat`** instead — it runs the same server but in a
visible console window, and opening it in your normal browser at
`http://localhost:8787/`. Leave that console window open while you use the
app that way; closing it (or Ctrl+C) stops the server.

Requires Python (already installed on this computer). If you move this
folder to another computer, that computer needs Python installed too —
[python.org](https://python.org) or `winget install Python.Python.3.13` on
Windows.

> The app has to be opened through one of the launchers above, not by
> double-clicking `index.html` directly — browsers block the kind of local
> file access this app needs unless the page is served over `http://`,
> which is exactly what the launchers set up for you.

### Installing it as a browser app (optional, alternative to the launcher)

With the app open, your browser's address bar shows an install icon (Chrome/
Edge) — click it to install Billing as its own app with a Start Menu/taskbar
entry, same as the Desktop shortcut gives you. Either way you still need the
server running (via the Desktop shortcut or `start.bat`); installing through
the browser just gives you another way to launch/pin the window.

## Where your data lives

Everything is in `data/` inside this folder: `customers.json`,
`projects.json`, `time-entries.json`, `invoices.json`, `settings.json`.
That's the entire database — back it up by copying that folder, inspect it
in any text editor, whatever you like.

For a backup in a non-JSON format — or just to look at everything in one
place — **Settings → Data backup → Export to spreadsheet (.xlsx)**
downloads a workbook with a tab each for Customers, Projects, Time
Entries, Invoices, Invoice Line Items, and Settings. It's a snapshot,
not a synced copy — re-export whenever you want an up-to-date one.

## Using it on your phone and other computers (OneDrive mode)

Once set up, the app signs in with your Summit Control Systems Microsoft
account and reads/writes the same `data/*.json` files in this OneDrive
folder directly through Microsoft's API. Works on the laptop and the phone,
from anywhere, with nothing running on the laptop. Until
[js/config.js](js/config.js) is filled in, the app keeps using the local
Python server instead.

The app's code is published as a web page (GitHub Pages) so a phone can open
it. Only the code is published; your data never leaves OneDrive (`data/` is
in `.gitignore`).

### One-time setup

**1. Publish the code to GitHub Pages**

1. Create a new **public** GitHub repository, e.g. `client-billing-app`
   (Pages on a private repo needs a paid plan; the repo holds no data).
2. Push this folder to it, then in the repo: **Settings → Pages → Deploy
   from a branch → `main` / `(root)`**.
3. Note the URL it gives you, e.g. `https://<username>.github.io/client-billing-app/`
   (trailing slash included).

**2. Register the app with Microsoft (Entra ID)**

1. Go to [entra.microsoft.com](https://entra.microsoft.com) as an admin of
   the Summit Control Systems tenant.
2. **Overview** → copy the **Tenant ID**.
3. **App registrations → New registration**:
   - Name: `Client Billing`
   - Supported account types: **Accounts in this organizational directory only**
   - Redirect URI: platform **Single-page application (SPA)**, value = the
     GitHub Pages URL from step 1.3
4. Copy the **Application (client) ID** from the app's Overview page.
5. **Authentication → Single-page application → Add URI** →
   `http://localhost:8787/` (so the Desktop launcher works too).
6. **API permissions** → make sure Microsoft Graph delegated
   `Files.ReadWrite` and `User.Read` are listed → **Grant admin consent**.

No client secret is needed.

**3. Plug the IDs into the app**

In [js/config.js](js/config.js), replace `REPLACE_WITH_CLIENT_ID` and
`REPLACE_WITH_TENANT_ID`, then commit and push. If this folder ever moves
inside OneDrive, update `dataFolderPath` there too.

**4. Phone**

Open the GitHub Pages URL in Safari (iPhone) or Chrome (Android), sign in,
then **Share → Add to Home Screen** for an app icon.

### Edits from two devices

Every save checks that the file hasn't changed since it was loaded. If you
edited on the phone and then save on the laptop without refreshing, the app
won't overwrite the phone's change: it reloads and asks you to redo yours.
Tap **Refresh** when switching devices to avoid that.

## Project layout

```
client-billing-app/
├── Start Billing App.vbs   # silent launcher — no console window (Desktop shortcut points here)
├── start.bat                # visible-console launcher, for troubleshooting
├── serve.py                 # local server: serves the app + reads/writes data/*.json
├── data/                     # created on first run — your actual data
├── index.html, css/, js/, lib/   # the app itself
```
