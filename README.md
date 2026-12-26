# Wow Sidebar

A sidebar for [Pi Roam](https://github.com/earendil-works/pi) that puts your sessions first, not your folders. Every session
has a face of its own, so you find the agent you want at a glance.

<img src="docs/light-and-dark.png" alt="The sidebar in light and dark: the sessions, each with a coloured shape and eyes, below small grey headings for their folders" width="608">

- **Sessions are large, folders are small.** A folder is only a quiet heading, and nothing is indented.
- **Every session has a face**, always the same, in the colour of its folder. Muted ones have their eyes shut.
- **Switch projects with one press**: pin them to the row of icons at the top.
- **Make your own lists** of the sessions you need, from any folder. They are called spaces.

Your pins, spaces, icons and mutes are on all your devices, and nobody else sees them.

## Shapes or pixel bots

Prefer small robots to shapes? Choose them in your settings under **Preferences, Session figures**. Only you see the change,
and you can switch back at any time.

<img src="docs/both-looks.png" alt="The same sidebar twice: on the left with shapes, on the right with pixel bots" width="608">

<img src="docs/pixel-bots.png" alt="The sidebar with pixel bots, in light and dark" width="608">

## A calm list

Sessions are what you press. Folders are the headings between them.

<img src="docs/list.png" alt="The list: small grey headings for the folders, and sessions with a shape each" width="304">

- **Press a heading** to fold the folder. Press a name before the › for that folder's menu.
- **Point at a heading** for **+** (a new session there) and its menu, which also opens the folder or folds all in it.
- **New project inside** is in the menu of every project and folder.
- **Documents and boards** have a square tile with their icon.

**All things.** The layers button at the foot of the sidebar also shows each folder's settings in the list, as small grey lines.

You liked the tree better? Choose it in your settings under **Preferences, Sidebar list**.

## One project at a time

Pin the projects you work in, and the row of icons switches the sidebar between them.

<img src="docs/sidebar.png" alt="The sidebar showing only the project Garden Club" width="303">

- **Press an icon**, and the sidebar shows only that project. The first icon brings everything back.
- **Press +** to pin a project, or a folder inside one, or to make a space.
- **A dot** means something in there is unread.

## Spaces: your own lists

A space is a list of the sessions you want close by, in your order. Nothing is moved, and nobody else sees it.

<img src="docs/space.png" alt="The space My week: seven sessions and a document from four folders, in one list" width="304">

- **Make one** with the **+** in the row: **New space**. Grey icons are spaces, coloured ones are folders.
- **Add to space** is in the menu of every session and folder. A folder brings all its sessions, new ones too.
- **Drag** to change the order, or press Shift and an arrow key.
- **Remove from space** only takes it off this list.

## Pick an icon

Every project and folder has **Choose icon** in its own menu. It gives the sessions in there their colour, and shows in the
row if it is pinned.

- **Search** over 600 icons by everyday words, in English or German: "money", "Geld", "hiring".
- **19 colours** help to tell them apart, each with a shade for light and one for dark.
- **Any emoji** works too: type it in the search.
- **A website's icon**: type its address, such as `example.com`, and press Enter. A direct link to a picture works too.
  Your Pi Roam server then fetches it, once: see [below](#before-you-install).

<img src="docs/icons.png" alt="The icon picker with a search field, 19 colours and groups of icons" width="303">

A pin without an icon shows its first letter. Right-click a pin to move it or unpin it.

## Unread, and Mute

The second icon shows every unread session as one list, however deep it is, the newest first. What you open from there stays
in the list until you leave it.

<img src="docs/unread.png" alt="The Unread view: two sessions, each with the project it is in" width="304">

**Mute** is in the menu of every session, project and folder. It has no unread dot then and isn't in this list, with
everything in it; you can unmute a single session in it. Nothing else changes: your Inbox, alerts and search work as before.

## On a phone

Every row has its menu at the end. Press and hold a pin for its own.

<img src="docs/phone.png" alt="The list on a phone, with larger rows" width="320">

## Install

Add this source on Pi Roam's Plugins page:

```
git:github.com/psteinweber/pi-roam-wow-sidebar
```

To undo it, turn it off there. The normal sidebar is back, and your pins, icons and mutes are kept.

## Before you install

This is an unofficial, experimental plugin, written by AI agents and tested on Pi Roam 1.10.0 and 1.11.0.

- It acts as you, with your rights. Read the code first.
- It wraps Pi Roam's own sidebar, so a Pi Roam update can break parts of it.
- It loads something from the internet in one case only: when you type a website's address in the icon search and press Enter
  or the line below it. Then your Pi Roam server, not your browser, asks that website for its page and its icon, and
  follows its redirects and its link to the icon, also to another host. These see your server's address. Your browser makes
  a small picture of it, which your server keeps. Showing it later asks no website.
  [More about this](docs/details.md#what-the-server-fetches)

[How everything works in detail, what it can access, its limits, and how to develop it](docs/details.md)

## License

[MIT](LICENSE). The copied icon outlines are Google's Material Symbols, under [Apache-2.0](licenses/Apache-2.0.txt); see
[NOTICE](NOTICE).
