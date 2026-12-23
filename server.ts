// The server part: it lets Pi Roam keep each person's pins, looks and mutes, and answer which sessions are unread.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveSelections } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { Looks, Mutes, Pins, Unread } from "./own.ts";

export default defineFacet((host, self) => {
	self.contribute(Preferences, [Pins, Looks, Mutes]);
	serveSelections(host, [Unread]);
});
