# Hetki's Draw Steel sheet ❤️

My sheet for Hetki hetkien välissä, a High Elf time-bending Talent. It runs on my Mac and I open it on my phone over home Wi-Fi, so the character itself never leaves the house.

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

## Your character is copied to the Mac automatically

While the sheet is running on the Mac, every change you make on the iPhone is also copied to the Mac a moment later. The status under your name says **"copied to Mac"** when that worked.

- The copies are in the **`saves`** folder next to this file. `latest.json` is the newest copy, and `history` holds one copy for each day you played.
- If you open the sheet on another device (for example the Mac's own browser), a banner offers **Load it** to bring in the newest copy.
- If two devices both changed things, the Mac never silently overwrites anything. The banner lets you choose **Load it** or **Keep this one**. "Keep this one" puts the replaced copy in `saves/replaced`, so nothing is lost.
- If the Mac isn't running the sheet, the status says **"Mac not reachable"**. Your iPhone still saves everything, and it copies across the next time you open the sheet while the Mac is running it.

## Good to know

- **Your progress is saved on your iPhone first**, then copied to the Mac. Turning the Mac off loses nothing. The page just won't open until the Mac is running the sheet again.
- **Always open the sheet the same way.** Safari with the name address, Safari with the number address, and a Home Screen icon each keep a separate save.
- **Home Screen icon (optional):** in Safari, tap **Share**, then **Add to Home Screen**.
- **Back up now and then:** tap the download icon in the sheet, then **Download backup**. To move your character somewhere else, use **Import** there with that file.
- **Themes:** the download icon also has the theme picker. Moonlit Rose is the favourite 🌹
- **Layout:** the download icon also lets you switch between **By situation** (Combat · Out of combat · Downtime · Sheet) and **Classic** (Play · Abilities · Hero · Story · Gear). Both show the same character, so switch whenever you like, for example when your DM wants the classic view.
- **Where things show up:** on the Sheet, each class feature, trait and title has a **Show in** choice (for example "Combat · always on" or "Tests and edges") and can be linked to the skills it gives an edge on.
- **Picture:** go to **Hero**, then **Choose picture**.

## About

A fan-made, unofficial sheet. The ability and rules text comes from *Draw Steel: Heroes*. The design is original; no art or logos from the books are used.

Hetki's Sheet is an independent product published under the DRAW STEEL Creator License and is not affiliated with MCDM Productions, LLC. DRAW STEEL © 2026 MCDM Productions, LLC.
