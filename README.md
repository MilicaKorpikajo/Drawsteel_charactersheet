# Hetki's Draw Steel sheet ❤️

A private character sheet that runs on your Mac and opens on your iPhone over your home Wi-Fi. Nothing goes on the internet.

## Playing on your iPhone

### 1. Start the sheet on your Mac

1. Open the **Terminal** app.
2. Paste this line and press Enter:

   ```bash
   cd ~/Documents/GitHub/Drawsteel_charactersheet
   ```

3. Paste this line and press Enter:

   ```bash
   HOST=0.0.0.0 node serve.js
   ```

4. Leave the window open while you play. Your Mac must stay **on, awake and on the same Wi-Fi** as your iPhone.

### 2. Open it on your iPhone

In **Safari**, go to:

**http://Milicas-MacBook-Pro.local:8765**

If that doesn't load, use your Mac's number address instead, for example `http://192.168.50.252:8765`. Your Mac shows its number under System Settings → Wi-Fi → Details → IP address.

### 3. Stop the sheet when you're done

On the Mac, click in the Terminal window and press **Control + C**.

## Good to know

- **Your progress is saved on your iPhone**, not on the Mac. Turning the Mac off loses nothing. The page just won't open until the Mac is running the sheet again.
- **Always open the sheet the same way.** Safari with the name address, Safari with the number address, and a Home Screen icon each keep a separate save.
- **Home Screen icon (optional):** in Safari, tap **Share**, then **Add to Home Screen**.
- **Back up now and then:** tap the download icon in the sheet, then **Download backup**. To move your character somewhere else, use **Import** there with that file.
- **Themes:** the download icon also has the theme picker. Moonlit Rose is the favourite 🌹
- **Picture:** go to **Hero**, then **Choose picture**.
