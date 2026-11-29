# Hetki's Draw Steel sheet

A private, offline character sheet. There's no build step, no backend, and no external assets. Everything is saved in the browser's localStorage.

Files: `index.html`, `styles.css`, `app.js`, and `serve.js` (a tiny local server you only need for testing).

## Run it

On this Mac:

```bash
node serve.js
```

Then open http://127.0.0.1:8765

On your iPhone, over the same Wi-Fi:

```bash
HOST=0.0.0.0 node serve.js
```

Then open `http://<your-Mac's-IP>:8765` in Safari. Your Mac's IP is shown under System Settings → Wi-Fi → Details.

## Storage notes

- Each address keeps its own storage. For example, `127.0.0.1` on the Mac, your Mac's IP on the iPhone, and a Home Screen icon each count as a separate place. Use **Backup → Download backup** in one place and **Import** in the other to move the character.
- Export a backup now and then. Clearing Safari's website data erases the sheet.

## Portrait

Use **Hero → Choose picture**. As an alternative, put a `portrait.jpg` next to `index.html`. It shows whenever no picture has been uploaded.
