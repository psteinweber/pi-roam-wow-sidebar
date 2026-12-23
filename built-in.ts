// Puts the plugin's own views around Pi Roam's rail and its foot, which go on drawing everything themselves.
//
// Pi Roam lets a plugin replace either, but doesn't hand the replacement the view it replaces. So this reads both from the
// registry of components before it contributes anything. If one isn't there, nothing is replaced: the normal sidebar.

import { contribute } from "@earendil-works/pi-roam/v1";
import { Components, componentOf } from "@earendil-works/pi-roam/v1/web";
import {
	type RailFootModel,
	RailFootView,
	type RailModel,
	RailRowView,
	RailView,
} from "@earendil-works/pi-roam/v1/web/coding";
import type { ComponentEntry, ComponentToken } from "@earendil-works/pi-roam/v1/web/kit";
import type { ComponentType } from "react";
import { wowSidebarPlugin } from "./plugin.ts";

export type Rail = ComponentType<{ readonly model: RailModel }>;
export type Foot = ComponentType<{ readonly model: RailFootModel }>;

/** Both views as Pi Roam draws them. */
export type BuiltIn = { readonly rail: Rail; readonly foot: Foot };

/** Marks the plugin's own views, so that a new version of it never goes around the one it takes over from. */
const OWN = Symbol.for("wow.sidebar.own");

type Found = ReadonlyMap<string, { readonly value: ComponentEntry }>;

const NONE: readonly ComponentEntry[] = [];

/** Contributes what `wrap` makes of the built-in views in their place. */
export function aroundBuiltIn(
	host: Parameters<typeof contribute>[0],
	wrap: (builtIn: BuiltIn) => { readonly rail: Rail; readonly foot: Foot },
): void {
	contribute(host, wowSidebarPlugin.id("around"), (self) => {
		const components = self.registry(Components);
		const entries = self.writable(NONE);
		self.contribute(Components, entries);
		// A row view of the same plugin: another one says that Pi Roam's sidebar was loaded anew.
		let row: unknown;
		let wrapped = false;
		const follow = (now: Found) => {
			const [rail, foot, latest] = [viewOf(now, RailView), viewOf(now, RailFootView), viewOf(now, RailRowView)];
			if (wrapped) {
				if (latest !== row) {
					wrapped = false;
					entries.set(NONE);
				}
				return;
			}
			if (rail === undefined || foot === undefined) return;
			row = latest;
			wrapped = true;
			const own = wrap({ rail, foot });
			for (const view of [own.rail, own.foot]) Object.defineProperty(view, OWN, { value: true });
			entries.set([
				componentOf(RailView, own.rail, { replaces: true }),
				componentOf(RailFootView, own.foot, { replaces: true }),
			]);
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
