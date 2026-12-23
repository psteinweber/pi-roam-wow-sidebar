# Wow Sidebar in detail

How pinning and switching work, what the plugin can access, its limits, and how to develop it. The
[README](../README.md) has the short version.

> **Experimental.** An unofficial plugin for [Pi Roam](https://github.com/earendil-works/pi), written by AI agents and tested on
> 1.10.0 and 1.11.0. An update of Pi Roam can break parts of it. Read the code before you install it.

## How it works

Below Search is a row of icons, an idea borrowed from the Arc browser's Spaces. The first one is the whole tree, the second
what is unread. Press **+**, or **Pin to sidebar** in a project's own menu, and the project gets an icon beside them. Folders
inside projects work too, at any depth.

The row stays in place while the list scrolls, unless the window is very low. What is chosen stands on a tile.

Press an icon and the sidebar shows only what is in that project, with its name and its menu at the top. "+ New" starts there
as well. The first icon brings everything back.

- **Icons.** **Choose icon** in the menu of any project or folder, or of a pin, opens the picker: over 600 line icons in Pi
  Roam's own style, and any emoji you type in the search. The search knows everyday words in English and German. There is
  one icon per place: it shows in the row, at the pin's title and in the tree. A pin without one shows its first letter.
- **Colours.** Ten, or none. Each has one shade for light and one for dark, chosen for contrast.
- **The tree.** A project or folder with an icon is a category, on a tile in its colour (grey without one). Any other is a
  level with a chevron. What is in a place starts where its name does. A closed one has a dot when something in it is
  unread, however deep, and a place with no session anywhere in it is paler.
- **Unread.** The second icon lists every unread session below the sidebar's top, at any depth, the newest first. It has a
  blue dot when there is one, else a ring. A session you open from the list stays in it until you leave the view, and the
  sidebar doesn't move away from it.
- **Mute.** In the menu of every session, project and folder. A muted session has no unread dot, isn't in the Unread view and
  lights no dot of a project, a pin or the Unread icon. A muted place covers all that is in it, also what comes later; you can
  unmute one thing in it. A small crossed-out bell marks what you muted yourself. The marks for working and failed, the
  Inbox, alerts and search stay as they are, and Pi Roam's own read marks are never changed.
- **Order.** Drag a pin along the row, or press Shift and an arrow key on it.
- **A dot** says that something in there is unread.
- **Keyboard.** Cmd+; then `.` or `,` goes to the next or the previous one, Cmd+; then `S` lists them all (Ctrl+; on Windows
  and Linux). You can change the keys in your settings.

Your pins, icons and mutes are yours: they are on all your devices, and nobody else sees them. Each device remembers which one it showed.

**Opening something outside the pin**, from the search, a link or the Inbox: the sidebar goes to the pin that has it, or to the
whole tree. It returns to your pin when you open something in there, or when you press its icon.

## What it can access

- It acts as you, with your rights. It has no network of its own and no agent tool.
- It reads the names of the projects you can see, and which sessions are unread. It reads no messages.
- It stores your pins, icons, colours and mutes by their ids with your Pi Roam preferences, and the last one shown in this browser.

## Limits

- It is part of Pi Roam's Coding app. The collapsed sidebar shows no pins, and its "+" starts outside of them.
- It puts itself around Pi Roam's own sidebar, which goes on drawing every row and menu. Another plugin that replaces the
  sidebar can't run beside it.
- There is no swiping between pins: on a phone that gesture closes the sidebar.
- You can have up to 50 pins, icons on up to 300 places, and 1,000 mutes.
- On a phone Pi Roam shows a chevron in place of a project's icon. A category keeps its icon there, and folds at the end of
  its row.

## Where the row is

In a section of Pi Roam's own rail (`RailModel.sections`), before all others. There is a rail for each view, but one row:
`row-place.tsx` moves it into the view that is seen, so it keeps its focus and scroll position. Pi Roam's foot is untouched.

## How the tree is drawn

Pi Roam draws every row, with its link, menu, fold and dragging. The plugin gives it other icons, chevrons and dots through
the rail's model (`RailModel.look`), in `tree-look.tsx`. Spacing and type are a style sheet, `tree.module.css`. It finds the
rows by Pi Roam's data attributes and by a mark that each place's icon or chevron puts on its own row. If those change one
day, the rows look as Pi Roam draws them; none is hidden.

What is unread and what is empty comes from two lists for the whole tree (`inside.tsx`), not from one for each place. Up to
1,000 unread sessions are followed.

## Undo

Turn it off on the Plugins page and the normal sidebar is back. Your pins, icons and mutes are kept in case you turn it on again.

## How icons are stored

In preferences of their own, so that every version of the plugin can read what another one stored:

- `pins` is as it was in 0.1.0: project ids, each with an emoji if it has one. The first 38 line icons are stored there as an
  emoji with Unicode's text mark (U+FE0E) behind it, for example 📈 with the mark for Growth. Older versions show that emoji
  or the icon.
- `looks` is new: the icon and colour of every place that has one, pinned or not. An icon of the library is stored by its
  name with its outline, so the page draws it without the library. Older versions don't know this list: they show the
  letter of such a pin, and leave the list alone.

- `mutes` is new: the ids of what you muted, and of what you unmuted inside it. Older versions leave it alone.

If an older version gives a pin another icon, that one wins. An icon this version can't draw shows the letter, and a colour
it doesn't know shows none; both stay stored.

## The icon library

`library/words.txt` says which icons there are, with their names, search words and groups. After a change run
`node test/make-library.ts`, which writes `library/icons.txt` with the outlines from Elanor Icons. The page fetches that file
(about 300 KB) when the picker first opens, not before.

`material-symbols.tsx` holds the first 38, which the page always has.

Material outlines fill their boxes very differently. `fit.ts` measures what each one covers and centres it at an even size,
within limits that keep its lines about as strong as its neighbours'. The outlines themselves stay unchanged.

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

MIT, see [LICENSE](../LICENSE). The icon outlines in `material-symbols.tsx` and `library/icons.txt` are Google's Material Symbols under the Apache
License 2.0, see [NOTICE](../NOTICE).
