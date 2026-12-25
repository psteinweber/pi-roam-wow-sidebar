# Wow Sidebar

Pin the projects you work in, and switch the sidebar of [Pi Roam](https://github.com/earendil-works/pi) between them with
one press. Every agent gets a face, in the colour of its folder.

<img src="docs/light-and-dark.png" alt="The sidebar in light and dark: a row of icons for spaces and pinned folders, and below it the agents in their folders, each with a coloured shape and eyes" width="608">

- **Press an icon**, and the sidebar shows only that project. The first icon brings everything back.
- **Press +** to pin a project, or a folder inside one, or to make a space.
- **A dot** means something in there is unread.

<img src="docs/sidebar.png" alt="The sidebar showing only the project Garden Club" width="303">

Your pins, spaces, icons and mutes are on all your devices, and nobody else sees them.

## A calm list

Sessions are what you press, so they are large. Folders are the headings between them, and nothing is indented.

<img src="docs/list.png" alt="The list: small grey headings for the folders, and sessions with a shape each" width="304">

- **Every session has a shape**, always the same, in the colour of the folder it is in. Muted ones have their eyes shut.
- **A folder** is a small grey heading. Press it to fold it. Press a name before the › for that folder's menu.
- **Point at a heading** for **+** (a new session there) and its menu, which also opens the folder or folds all in it.
- **Documents and boards** have a square tile with their icon.

You liked the tree better? Choose it in your settings under **Preferences, Sidebar list**.

## Spaces: your own lists

A space is a list of the agents you want close by, in your order. Nothing is moved, and nobody else sees it.

<img src="docs/space.png" alt="The space My week: seven agents and a document from four folders, in one list" width="304">

- **Make one** with the **+** in the row: **New space**. Grey icons are spaces, coloured ones are folders.
- **Add to space** is in the menu of every session and folder. A folder brings all its sessions, new ones too.
- **Drag** to change the order, or press Shift and an arrow key.
- **Remove from space** only takes it off this list.

## Pick an icon

Every project and folder has **Choose icon** in its own menu. It gives the sessions in there their colour, and shows in the
row if it is pinned.

- **Search** over 600 icons by everyday words, in English or German: "money", "Geld", "hiring".
- **Colours** help to tell them apart.
- **Any emoji** works too: type it in the search.

<img src="docs/icons.png" alt="The icon picker with a search field, ten colours and groups of icons" width="303">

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

[How everything works in detail, what it can access, its limits, and how to develop it](docs/details.md)

## License

[MIT](LICENSE). The copied icon outlines are Google's Material Symbols, under [Apache-2.0](licenses/Apache-2.0.txt); see
[NOTICE](NOTICE).
