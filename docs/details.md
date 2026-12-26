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
  one icon per place: it shows in the row and in the tree. In the list it only gives
  the colour, and a pin's own name is a small grey heading as any other. A pin without one shows its first letter.
- **A website's icon.** Type an address in the picker's search and press Enter. It is fetched once and kept as a small picture:
  it stays when the site is down, and no browser asks the site. Choose it again to refresh it. A folder's colour stays.
- **Colours.** 19, or none. Each has one shade for light and one for dark. In light, the brightest (yellow, amber, lime, mint) are weaker
  as a thin icon.
- **New project inside**, in the menu of a project or folder, opens Pi Roam's own form for a project in it.
- **Spaces.** Up to 20 lists of your own, each with a name, an icon and up to 300 places in its order. They stand after All
  and Unread, in grey, before the pinned folders. **Add agents or folders** in a space's menu finds sessions, folders,
  documents, boards and widgets, also those that agents made in a session. A folder brings all sessions in it and below
  it, new ones at the end, without a heading; you can take out a single one. What you added by hand always shows; the
  documents a folder brings follow the switch in the sidebar's foot.
- **In a space**, pointing at an agent shows its folder, and two with the same name always show it. **New** asks for the
  folder, the space's own first, and puts the session into the space. When you open something that isn't in the space,
  the sidebar goes to the pin that has it or to the whole list. What you can't see any more isn't shown, and is back once
  you can.
- **The list.** Every folder with sessions has one small grey heading, named by its path: "Recipes › Cakes". What is right below
  the top is a main folder: it always has a heading, and its name is left out of the paths below it. When there is only one,
  it has none: the list starts with what is in it, and its name stands at the end, before the Archive, for its menu. Too
  long a path shortens the folders before the last one first. Folders with nothing in them wait in one line at the end of
  their main folder.
- **Folds.** Press a heading to fold it; **Open** is in its menu, and so is **Fold all inside**, also for a folder that is only
  a name before a ›. The chevron shows when you point at a heading, and on a folded one. Folds are Pi Roam's own, shared with the tree, but for one thing: a folder inside a main folder is open until you
  fold it in the list. Folding a main folder keeps how the ones in it were. A folded one has a dot when something in it is
  unread.
- **Shapes.** One of 16, in one of three tones, with a tilt and a gaze, all from the session's id: the same on every device
  and for everybody. The colour is that of the nearest folder with an icon. It is grey without one.
- **Pixel bots** in place of the shapes: in your settings, **Preferences, Session figures**. One of 30, from the same id, in the
  same colours. Muted ones have flat eyes. It is a setting of your own, and others go on seeing what they chose. Things keep their tiles.
- **Things.** Documents and boards stand before the sessions, as in the tree, each with its icon on a square tile in the
  colour of its folder. The layers button in the sidebar's foot shows none, these, or all things. With all, the list stays as
  it is and each folder's settings follow its sessions as small grey lines, then **Inherited** and **Disabled**, folded until
  you press them. The ones of the top level are under **Global** at the end. A folder that is only a name before a › gets a
  heading of its own for its settings, and the line of empty folders says how many are in them. What is in a session shows
  with **Show what is in it** in its menu.
- **The tree** is still there: in your settings, **Preferences, Sidebar list**. A project or folder with an icon is a category, on a tile in its colour (grey without one). Any other is a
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

- It acts as you, with your rights. It has no agent tool. It uses the network for one thing: the icon of a website
  whose address you type (next part).
- It reads the names of the projects and sessions you can see, and what goes on in them: unread, working or failed. It reads no messages.
- It stores your pins, spaces, icons, colours, mutes and the two choices for the list with your Pi Roam preferences, and the last one shown in this browser.

## What the server fetches

Only when a signed-in person types an address in the icon search and presses Enter or the line below it. Typing alone sends
nothing. The server asks, not the browser, and without cookies: for the page, then for the first `<link rel="icon">` in it (else
`apple-touch-icon`), else for `/favicon.ico`. An address that is a picture itself is taken as it is. The link and a redirect can lead
to another host, which is then asked too. Each of them sees the server's address and the name `WowSidebar`.

- **Where to.** Only `http` and `https` on their usual ports, without a name or password. Every address a name has must be
  public, and none of the server's own; it then connects to exactly those. Each of at most 4 redirects is checked the same way.
- **How much.** 8 seconds in all, 512 KB for each answer, and 4,096 pixels a side where the picture says its size.
- **What comes back.** PNG, JPEG, GIF, WebP, ICO or SVG, told by its bytes and not by what the site says. The browser draws it
  into a canvas and sends back that drawing: a PNG of at most 96 pixels and 20 KB. The server checks it before it stores it,
  the page before it shows it, as an `<img>`. The original is never stored.
- **Not found** has one sentence, whatever the reason, so that it tells nothing about the server's network.

## Limits

- It is part of Pi Roam's Coding app. The collapsed sidebar shows no pins, and its "+" starts outside of them.
- It puts itself around Pi Roam's own sidebar, which goes on drawing every row and menu. Another plugin that replaces the
  sidebar can't run beside it.
- There is no swiping between pins: on a phone that gesture closes the sidebar.
- You can have up to 50 pins, 20 spaces, icons on up to 300 places, and 1,000 mutes.
- On a phone Pi Roam shows a chevron in place of a project's icon. A category keeps its icon there, and folds at the end of
  its row.

## Where the row is

In a section of Pi Roam's own rail (`RailModel.sections`), before all others. There is a rail for each view, but one row:
`row-place.tsx` moves it into the view that is seen, so it keeps its focus and scroll position. Pi Roam's foot is untouched.

## How the list is drawn

`levels.tsx` reads each place's level through the rail's model (`RailModel.source`), as Pi Roam's tree does, so rights,
marks and order are the same. Below a folded main folder nothing is read. `list.ts` makes the lines of it, and
`calm-list.tsx` draws them: every session and every folder with Pi Roam's own `RailRowView`. The plugin adds the fold, the
plus and the names between. Settings are read only while all things show, and those of a session only when asked for; how
high and how big their lines are is said once, in `list.ts` (`DESKTOP`, `PHONE`). In a list of more than 40 lines only those near the window are drawn, and the one with the focus.

Pi Roam's own section with the tree still draws the Archive. If the list fails, that section shows the whole tree again.

Not promised to plugins, and what happens if it changes: the name of Pi Roam's list of pinned sessions (one could show
twice), the address of the start screen that **+** opens (the folder itself would open), and the inside of a row, which
`calm.module.css` spaces (the rows look as Pi Roam draws them, and all of them are drawn).

## How a space is drawn

`spaces.ts` says what a space shows, from what is stored and what the person can see. `space-read.tsx` keeps the levels of
the places its sessions are in, through the rail's model, so rights and marks are Pi Roam's. `space-view.tsx` draws them
with the rows of the calm list, also when the tree is chosen.

The widgets, documents and boards of all sessions come from one list of Pi Roam's, which it gives to its owners only. For
others the page looks into their 150 newest sessions while **Add agents or folders** is open.

## How the tree is drawn

Pi Roam draws every row, with its link, menu, fold and dragging. The plugin gives it other icons, chevrons and dots through
the rail's model (`RailModel.look`), in `tree-look.tsx`. Spacing and type are a style sheet, `tree.module.css`. It finds the
rows by Pi Roam's data attributes and by a mark that each place's icon or chevron puts on its own row. If those change one
day, the rows look as Pi Roam draws them; none is hidden.

What is unread and what is empty comes from two lists for the whole tree (`inside.tsx`), not from one for each place. Up to
1,000 unread sessions are followed.

## Undo

Turn it off on the Plugins page and the normal sidebar is back. Your pins, icons and mutes are kept in case you turn it on again.
For the tree alone, choose it in your settings.

## How icons are stored

In preferences of their own, so that every version of the plugin can read what another one stored:

- `pins` is as it was in 0.1.0: project ids, each with an emoji if it has one. The first 38 line icons are stored there as an
  emoji with Unicode's text mark (U+FE0E) behind it, for example 📈 with the mark for Growth. Older versions show that emoji
  or the icon.
- `looks` is new: the icon and colour of every place that has one, pinned or not. An icon of the library is stored by its
  name with its outline, so the page draws it without the library. Older versions don't know this list: they show the
  letter of such a pin, and leave the list alone.

- `spaces` is new: each with its name, icon, folders, its order, and what was taken out. Older versions leave it alone.
- `favicons` is a table of the plugin's own, not a preference: each person's pictures by their hash, at most 320 of 20 KB. A look or
  a space only holds the name, `:site-…`. Older versions show the letter. Unused pictures go when the next one is saved.
- `listing` is new: `calm` or `tree`. Older versions don't know it and show the tree.
- `figures` is new: `shapes` or `pixels`. Older versions don't know it and show the shapes.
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

`test/make-shapes.ts` writes `shapes.ts`, the outlines of the 16 shapes.

`pixels.ts` has the pixel bots as text, 5 rows of 5. Their order is final, as is that of the shapes.

`test/speed.test.ts` measures a switch with 300 sessions in 40 projects.

## License

MIT, see [LICENSE](../LICENSE). The icon outlines in `material-symbols.tsx` and `library/icons.txt` are Google's Material Symbols under the Apache
License 2.0, see [NOTICE](../NOTICE).
