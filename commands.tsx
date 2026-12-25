// Switching by keyboard: a list in Pi Roam's command menu, and one step on or back.

import type { FacetSelf } from "@earendil-works/pi-roam/v1";
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import {
	AppsIcon,
	CheckIcon,
	type Command,
	command,
	KeepIcon,
	useCommand,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { CommandGroup, CommandItem, useCommandMenuQuery } from "@earendil-works/pi-roam/v1/web/commands";
import { messages } from "./messages.ts";
import { UNREAD, type View } from "./pin-list.ts";
import type { ShownPin } from "./pins.ts";
import { wowSidebarPlugin } from "./plugin.ts";

// Free behind Pi Roam's own `mod+;` prefix.
const Switch: Command = {
	id: wowSidebarPlugin.id("switch"),
	title: messages.message("switchTo"),
	searchTerms: [messages.message("switchWords")],
	icon: AppsIcon,
	keys: ["mod+; s"],
};
const Next: Command = {
	id: wowSidebarPlugin.id("next"),
	title: messages.message("next"),
	icon: KeepIcon,
	keys: ["mod+; ."],
};
const Previous: Command = {
	id: wowSidebarPlugin.id("previous"),
	title: messages.message("previous"),
	icon: KeepIcon,
	keys: ["mod+; ,"],
};

export function switchCommands(self: FacetSelf): void {
	for (const each of [Switch, Next, Previous]) command(self, each);
}

type Props = {
	/** Beside All and Unread, in the order of the row. */
	readonly pins: readonly Pick<ShownPin, "workspace" | "name">[];
	readonly view: View;
	readonly choose: (view: View) => void;
};

export function SwitchCommands(props: Props) {
	const { pins, view, choose } = props;
	const views: readonly View[] = [null, UNREAD, ...pins.map(({ workspace }) => workspace)];
	const step = (by: number) => () => choose(views.at((views.indexOf(view) + by) % views.length) ?? null);
	useCommand(Switch, () => ({ page: <SwitchPage {...props} /> }));
	useCommand(Next, step(1));
	useCommand(Previous, step(-1));
	return null;
}

function SwitchPage({ pins, view, choose }: Props) {
	const { t } = useMessages(messages);
	const query = useCommandMenuQuery();
	const all: readonly { readonly to: View; readonly name: string }[] = [
		{ to: null, name: t("all") },
		{ to: UNREAD, name: t("unreadView") },
		...pins.map(({ workspace, name }) => ({ to: workspace, name })),
	];
	return (
		<CommandGroup title={messages.message("row")}>
			{all
				.filter(({ name }) => query === "" || rankLabel(query, name) > 0)
				.map(({ to, name }) => (
					<CommandItem
						icon={to === view ? CheckIcon : undefined}
						key={to ?? "all"}
						onPick={() => choose(to)}
						title={name}
					/>
				))}
		</CommandGroup>
	);
}
