// The server part: it lets Pi Roam keep each person's pins, and answer which sessions are unread.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveSelections } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { Pins, Unread } from "./own.ts";

export default defineFacet((host, self) => {
	self.contribute(Preferences, [Pins]);
	serveSelections(host, [Unread]);
});
