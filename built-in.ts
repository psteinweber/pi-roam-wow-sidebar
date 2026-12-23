// Puts the plugin's own view around Pi Roam's rail, which goes on drawing everything itself.
//
// Pi Roam lets a plugin replace it, but doesn't hand the replacement the view it replaces. So this reads it from the
// registry of components before it contributes anything. If it isn't there, nothing is replaced: the normal sidebar.

import { contribute } from "@earendil-works/pi-roam/v1";
import { Components, componentOf } from "@earendil-works/pi-roam/v1/web";
import { type RailModel, RailRowView, RailView } from "@earendil-works/pi-roam/v1/web/coding";
import type { ComponentEntry, ComponentToken } from "@earendil-works/pi-roam/v1/web/kit";
import type { ComponentType } from "react";
import { wowSidebarPlugin } from "./plugin.ts";

export type Rail = ComponentType<{ readonly model: RailModel }>;

/** Marks the plugin's own view, so that a new version of it never goes around the one it takes over from. */
const OWN = Symbol.for("wow.sidebar.own");

type Found = ReadonlyMap<string, { readonly value: ComponentEntry }>;

const NONE: readonly ComponentEntry[] = [];

/** Contributes what `wrap` makes of the built-in rail in its place. */
export function aroundBuiltIn(host: Parameters<typeof contribute>[0], wrap: (builtIn: Rail) => Rail): void {
	contribute(host, wowSidebarPlugin.id("around"), (self) => {
		const components = self.registry(Components);
		const entries = self.writable(NONE);
		self.contribute(Components, entries);
		// A row view of the same plugin: another one says that Pi Roam's sidebar was loaded anew.
		let row: unknown;
		let wrapped = false;
		const follow = (now: Found) => {
			const [rail, latest] = [viewOf(now, RailView), viewOf(now, RailRowView)];
			if (wrapped) {
				if (latest !== row) {
					wrapped = false;
					entries.set(NONE);
				}
				return;
			}
			if (rail === undefined) return;
			row = latest;
			wrapped = true;
			const own = wrap(rail);
			Object.defineProperty(own, OWN, { value: true });
			entries.set([componentOf(RailView, own, { replaces: true })]);
		};
		// Before the first page is drawn, then at every change.
		self.open(
			async () => follow(components.value),
			() => {},
		);
		self.on(components, ({ value }) => follow(value));
	});
}

function viewOf<Props>(now: Found, token: ComponentToken<Props>): ComponentType<Props> | undefined {
	// The registry keeps the props erased; an entry under a token's name has that token's.
	const view = now.get(token.name)?.value.component as ComponentType<Props> | undefined;
	return view !== undefined && OWN in view ? undefined : view;
}
