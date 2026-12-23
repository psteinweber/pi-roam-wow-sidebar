// The page part: the views around Pi Roam's rail, the row of icons above its foot, the menu items, the commands, the texts.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CodingRailActions } from "@earendil-works/pi-roam/v1/web/coding";
import { ROW_ACTIONS } from "./actions.ts";
import { aroundBuiltIn } from "./built-in.ts";
import { switchCommands } from "./commands.tsx";
import { messages } from "./messages.ts";
import { railAround } from "./rail.tsx";
import { footAround } from "./switcher.tsx";

export default defineFacet((host, self) => {
	aroundBuiltIn(host, ({ rail, foot }) => ({ rail: railAround(rail), foot: footAround(foot) }));
	self.contribute(CodingRailActions, ROW_ACTIONS);
	switchCommands(self);
	self.contribute(Translations, messages.translations);
});
