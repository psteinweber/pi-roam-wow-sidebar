// The page part: the views around Pi Roam's rail with the row of icons, the menu items, the commands, the texts.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CodingRailActions } from "@earendil-works/pi-roam/v1/web/coding";
import { preferenceView } from "@earendil-works/pi-roam/v1/web/preferences";
import { ROW_ACTIONS } from "./actions.ts";
import { aroundBuiltIn } from "./built-in.ts";
import { switchCommands } from "./commands.tsx";
import { ListingPicker } from "./listing.tsx";
import { messages } from "./messages.ts";
import { Listing } from "./own.ts";
import { railAround } from "./rail.tsx";

export default defineFacet((host, self) => {
	aroundBuiltIn(host, railAround);
	self.contribute(CodingRailActions, ROW_ACTIONS);
	switchCommands(self);
	preferenceView(self, {
		preference: Listing,
		title: messages.message("listing"),
		description: messages.message("listingWords"),
		group: messages.message("sidebar"),
		component: ListingPicker,
	});
	self.contribute(Translations, messages.translations);
});
