# Wow Sidebar

Pin the projects you work in, and switch the sidebar of [Pi Roam](https://github.com/earendil-works/pi) between them with
one press.

<img src="docs/sidebar.png" alt="The sidebar showing only the project Garden Club, with a row of pinned projects below Search" width="303">

- **Press an icon**, and the sidebar shows only that project. The first icon brings everything back.
- **Press +** to pin a project, or a folder inside one.
- **A dot** means something in there is unread.

Your pins, icons and mutes are on all your devices, and nobody else sees them.

## Pick an icon

Every project and folder has **Choose icon** in its own menu. It shows the icon in the tree and, if it is pinned, in the row.

- **Search** over 600 icons by everyday words, in English or German: "money", "Geld", "hiring".
- **Colours** help to tell them apart.
- **Any emoji** works too: type it in the search.

<img src="docs/icons.png" alt="The icon picker with a search field, ten colours and groups of icons" width="303">

A pin without an icon shows its first letter. Right-click a pin to move it or unpin it.

## A tree that is easy to read

- **With an icon**, a project or folder is a category: a soft tile in its colour, a bold name, some air around it.
- **Without one** it is a plain level with a small chevron.
- **A dot** on a closed one means something in it is unread. A pale one is empty.

<img src="docs/tree.png" alt="The whole tree: categories with coloured tiles, plain levels with chevrons, and sessions" width="304">

## Unread, and Mute

The second icon shows every unread session as one list, however deep it is, the newest first. What you open from there stays
in the list until you leave it.

<img src="docs/unread.png" alt="The Unread view: three sessions, each with the project it is in" width="304">

**Mute** is in the menu of every session, project and folder. It has no unread dot then and isn't in this list, with
everything in it; you can unmute a single session in it. Nothing else changes: your Inbox, alerts and search work as before.

## In the dark

<img src="docs/dark.png" alt="The same sidebar in dark colours" width="303">

## On a phone

Press and hold a pin for its menu.

<img src="docs/phone.png" alt="The sidebar on a phone, with larger icons" width="320">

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
