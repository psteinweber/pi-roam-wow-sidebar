// The person's choice between the calm list and the tree, in their own settings.

import { nullable, oneOf } from "@earendil-works/pi-roam/v1";
import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { plugin, useHeld, useMessages, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import {
	PreferenceChoice,
	type PreferenceControlProps,
	usePreference,
} from "@earendil-works/pi-roam/v1/web/preferences";
import { useEffect } from "react";
import { messages } from "./messages.ts";
import { Listing, type StoredListing } from "./own.ts";
import { wowSidebarPlugin } from "./plugin.ts";
import { useLate } from "./view.ts";

const CHOICES = ["calm", "tree"] as const;
const CURRENT = ["current"] as const;

/** What it was on this device the last time: the list doesn't wait for the answer then. */
const Last = plugin(wowSidebarPlugin.name).pageSlot<StoredListing | null>("listing", {
	initial: null,
	stored: { version: 1, schema: nullable(oneOf("calm", "tree")) },
});

export function ListingPicker(named: PreferenceControlProps) {
	const [listing, set] = usePreference(Listing);
	const { t } = useMessages(messages);
	return (
		<PreferenceChoice
			data={{ "data-preference-choice": Listing.name }}
			onPick={set}
			options={CHOICES.map((value) => ({ value, label: t(value) }))}
			value={listing}
			{...named}
		/>
	);
}

/** `undefined` while it isn't known, but not for long: a sidebar without a list is worse than another list. */
export function useListing(): StoredListing | undefined {
	const hold = useHeld(MyPreferences, { key: Listing.name }, CURRENT);
	const [last, setLast] = usePageSlot(Last);
	const loading = hold.kind === "loading";
	const late = useLate(loading);
	const current = hold.kind === "ready" ? hold.held.data.current : undefined;
	const now = current?.version === Listing.version ? readPreferenceValue(Listing, current) : Listing.default;
	useEffect(() => {
		if (!loading && last !== now) setLast(now);
	}, [loading, now, last, setLast]);
	return loading ? (last ?? (late ? Listing.default : undefined)) : now;
}
