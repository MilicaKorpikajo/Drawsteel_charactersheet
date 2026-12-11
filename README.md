# Hetki's Draw Steel sheet

My sheet for Hetki hetkien välissä, a High Elf time-bending Talent. It runs on my Mac and I open it on my phone over home Wi-Fi, so the character itself never leaves the house.

## How I play with it

### Starting it on the Mac

Open Terminal and run these two lines:

```bash
cd ~/Documents/GitHub/Drawsteel_charactersheet
```

```bash
HOST=0.0.0.0 node serve.js
```

Then just leave the window open. The Mac has to stay on, awake and on the same Wi-Fi as the phone.

### Opening it on the phone

In Safari: **http://Milicas-MacBook-Pro.local:8765**

If that won't load, the Mac's IP address works too, something like `http://192.168.50.252:8765`. You can find it in System Settings → Wi-Fi → Details.

### When the session's over

Click the Terminal window and press **Control + C**.

## Saving

Everything I change on the phone gets copied to the Mac a moment later. When it works, the status under Hetki's name says **"copied to Mac"**.

The copies end up in the `saves` folder: `latest.json` is the newest one, and `history` keeps one per day I played. That folder stays on my Mac and isn't part of this repo.

If I open the sheet somewhere else, like the Mac's own browser, a banner asks if I want to **Load it**. If two devices changed things, nothing gets overwritten quietly. I pick **Load it** or **Keep this one**, and the replaced copy goes into `saves/replaced` just in case.

If the Mac isn't running, the status says **"Mac not reachable"**. The phone still saves everything and catches up next time.

## Little things worth remembering

- The phone saves first, so turning the Mac off doesn't lose anything. The page just won't open until the Mac is running again.
- Always open it the same way. The name address, the number address and a Home Screen icon each keep their own save.
- To add it to the Home Screen: Share → Add to Home Screen in Safari.
- Download a backup every now and then from the download icon. The same menu has **Import** for bringing a backup back in.
- The download icon also has the themes. Moonlit Rose is my favourite 🌹
- It has two layouts: **By situation** (Combat, Out of combat, Downtime, Sheet) and **Classic** (Play, Abilities, Hero, Story, Gear). Same character either way, and Classic is the one our DM likes.
- On the Sheet, every feature, trait and title has a **Show in** setting, so it pops up in the right place (in combat, on tests and so on). It can also be linked to the skills it gives an edge on.
- Hetki's picture goes in under **Hero → Choose picture**.
- The **Party** tab keeps the group's recipes, project sources and shared inventory. It's saved along with Hetki.

## About

This is a fan-made sheet, not an official one. The ability and rules text is from *Draw Steel: Heroes*, and the design is my own. No art or logos from the books are used.

Hetki's Sheet is an independent product published under the DRAW STEEL Creator License and is not affiliated with MCDM Productions, LLC. DRAW STEEL © 2026 MCDM Productions, LLC.
