# Client Billing App

A local web app for tracking customers, projects, time entries, and
invoices. No account, no sign-in, no cloud hosting. Your data lives as plain
JSON files in a `data/` folder right next to this app — you own it outright.

## Running it

Double-click **`start.bat`**. It starts a small local server and opens the
app in your browser at `http://localhost:8787/`. Leave that console window
open while you use the app; closing it (or Ctrl+C) stops the server.

Requires Python (already installed on this computer). If you move this
folder to another computer, that computer needs Python installed too —
[python.org](https://python.org) or `winget install Python.Python.3.13` on
Windows.

> The app has to be opened through `start.bat`, not by double-clicking
> `index.html` directly — browsers block the kind of local file access this
> app needs unless the page is served over `http://`, which is exactly what
> `start.bat` sets up for you.

## Where your data lives

Everything is in `data/` inside this folder: `customers.json`,
`projects.json`, `time-entries.json`, `invoices.json`, `settings.json`.
That's the entire database — back it up by copying that folder, inspect it
in any text editor, whatever you like.

## Using it from more than one computer

Move (or copy) this whole folder — app files and `data/` together — into a
folder that OneDrive syncs. On each computer you want to use it from, make
sure Python is installed, then run `start.bat` from that computer.

A couple of things worth knowing:
- Only run `start.bat` on **one computer at a time**. OneDrive syncs files
  in the background, not instantly, so if two computers write to the data
  files at the same moment you can get a conflict. The app already guards
  against silently losing data — if a file changed on disk since you loaded
  it (e.g. it just synced in from another computer), it'll prompt you to
  reload instead of overwriting.
- Give OneDrive a few seconds to finish syncing after you close the app on
  one computer before opening it on another.

## Local network / phone access (not set up, but possible later)

The server currently only listens on `127.0.0.1` (this computer only) by
design, since anyone who can reach it could read/write your data. If you
ever want to reach it from your phone or another device on your home
network, that needs a different setup (binding to your LAN address, plus
some way to make it reachable when you're not home) — ask and we can revisit
it.

## Project layout

```
client-billing-app/
├── start.bat          # double-click this to run the app
├── serve.py            # local server: serves the app + reads/writes data/*.json
├── data/                # created on first run — your actual data
├── index.html, css/, js/, lib/   # the app itself
```
