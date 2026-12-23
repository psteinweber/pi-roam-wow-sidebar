# Wow Sidebar in detail

How pinning and switching work, what the plugin can access, its limits, and how to develop it. The
[README](../README.md) has the short version.

> **Experimental.** An unofficial plugin for [Pi Roam](https://github.com/earendil-works/pi), written by AI agents and tested on
> 1.10.0 and 1.11.0. An update of Pi Roam can break parts of it. Read the code before you install it.

## How it works

At the bottom of the sidebar is a row of icons, an idea borrowed from the Arc browser's Spaces. The first one is the whole
tree. Press **+**, or **Pin to sidebar** in a project's own menu, and the project gets an icon beside it. Folders inside
projects work too, at any depth.

Press an icon and the sidebar shows only what is in that project. "+ New" starts there as well. The first icon brings
everything back.

- **Icons.** A pin starts with its first letter. Right-click it (on a phone: press and hold) to choose one of 38 line icons
  in Pi Roam's own style or any emoji, move it or unpin it. Its name shows on hover.
- **Order.** Drag a pin along the row, or press Shift and an arrow key on it.
- **A dot** says that something in there is unread.
- **Keyboard.** Cmd+; then `.` or `,` goes to the next or the previous one, Cmd+; then `S` lists them all (Ctrl+; on Windows
  and Linux). You can change the keys in your settings.

Your pins are yours: they are on all your devices, and nobody else sees them. Each device remembers which one it showed.

**Opening something outside the pin**, from the search, a link or the Inbox: the sidebar goes to the pin that has it, or to the
whole tree. It returns to your pin when you open something in there, or when you press its icon.

## What it can access

- It acts as you, with your rights. It has no network of its own and no agent tool.
- It reads the names of the projects you can see, and which sessions are unread. It reads no messages.
- It stores a list of project ids and icons with your Pi Roam preferences, and the last one shown in this browser.

## Limits

- It is part of Pi Roam's Coding app. The collapsed sidebar shows no pins, and its "+" starts outside of them.
- It puts itself around Pi Roam's own sidebar, which goes on drawing every row and menu. Another plugin that replaces the
  sidebar can't run beside it.
- There is no swiping between pins: on a phone that gesture closes the sidebar.
- You can have up to 50 pins.

## Undo

Turn it off on the Plugins page and the normal sidebar is back. Your pins are kept in case you turn it on again.

## How icons are stored

A line icon is stored as an emoji with Unicode's text mark (U+FE0E) behind it, for example 📈 with the mark for Growth.
Version 0.1.0 shows it as that emoji, so both versions can read the same pins. An emoji without the mark stays an emoji. A
value this version doesn't know shows the first letter, and stays stored.

Icons that Pi Roam exports to plugins come from there. `material-symbols.tsx` holds only the others.

## Develop

Needs Node 26.15.1 or newer. The browser tests need Chrome or Chromium.

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page
PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=/usr/bin/google-chrome npm test
```

`test/screenshots.test.ts` takes the pictures of the README too: they land as `docs-….png` in `PI_ROAM_SHOTS`, else in
`/tmp/pi-roam-shots/`. Copy them to `docs/` without the `docs-`.

`test/speed.test.ts` measures a switch with 300 sessions in 40 projects.

## License

MIT, see [LICENSE](../LICENSE). The icon outlines in `material-symbols.tsx` are Google's Material Symbols under the Apache
License 2.0, see [NOTICE](../NOTICE).
