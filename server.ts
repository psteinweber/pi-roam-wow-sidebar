// The server part: it lets Pi Roam keep each person's pins, looks and mutes, finds websites' icons, and answers which sessions are unread.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveSelections } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { serveFavicons } from "./favicon-store.ts";
import { Figures, Listing, Looks, Mutes, Pins, Spaces, Unread, Viewed } from "./own.ts";

export default defineFacet((host, self) => {
	self.contribute(Preferences, [Pins, Looks, Mutes, Listing, Figures, Spaces]);
	serveFavicons(host);
	serveSelections(host, [Unread, Viewed]);
});
