// The person's choices in their own settings: the calm list or the tree, and what stands for a session.

import { nullable, oneOf, type Preference } from "@earendil-works/pi-roam/v1";
import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { type PageSlot, plugin, useHeld, useMessages, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import {
	PreferenceChoice,
	type PreferenceControlProps,
	usePreference,
} from "@earendil-works/pi-roam/v1/web/preferences";
import { createContext, useEffect } from "react";
import { messages } from "./messages.ts";
import { Figures, Listing, type StoredFigures, type StoredListing } from "./own.ts";
import { wowSidebarPlugin } from "./plugin.ts";
import { useLate } from "./view.ts";

const CURRENT = ["current"] as const;
const page = plugin(wowSidebarPlugin.name);

/** What each was on this device the last time: the list doesn't wait for the answer then. */
const LastListing = page.pageSlot<StoredListing | null>("listing", {
	initial: null,
	stored: { version: 1, schema: nullable(oneOf("calm", "tree")) },
});
const LastFigures = page.pageSlot<StoredFigures | null>("figures", {
	initial: null,
	stored: { version: 1, schema: nullable(oneOf("shapes", "pixels")) },
});

/** What the calm list draws for a session. */
export const FiguresOfList = createContext<StoredFigures>(Figures.default);

const pickerOf = <T extends StoredListing | StoredFigures>(preference: Preference<T>, choices: readonly T[]) =>
	function Picker(named: PreferenceControlProps) {
		const [value, set] = usePreference(preference);
		const { t } = useMessages(messages);
		return (
			<PreferenceChoice
				data={{ "data-preference-choice": preference.name }}
				onPick={set}
				options={choices.map((value) => ({ value, label: t(value as StoredListing | StoredFigures) }))}
				value={value}
				{...named}
			/>
		);
	};
export const ListingPicker = pickerOf<StoredListing>(Listing, ["calm", "tree"]);
export const FiguresPicker = pickerOf<StoredFigures>(Figures, ["shapes", "pixels"]);

/** `undefined` while it isn't known, but not for long: a sidebar without a list is worse than another list. */
export const useListing = (): StoredListing | undefined => useChoice(Listing, LastListing);

export const useFigures = (): StoredFigures => useChoice(Figures, LastFigures) ?? Figures.default;

function useChoice<T extends string>(preference: Preference<T>, slot: PageSlot<T | null>): T | undefined {
	const hold = useHeld(MyPreferences, { key: preference.name }, CURRENT);
	const [last, setLast] = usePageSlot(slot);
	const loading = hold.kind === "loading";
	const late = useLate(loading);
	const current = hold.kind === "ready" ? hold.held.data.current : undefined;
	const now = current?.version === preference.version ? readPreferenceValue(preference, current) : preference.default;
	useEffect(() => {
		if (!loading && last !== now) setLast(now);
	}, [loading, now, last, setLast]);
	return loading ? (last ?? (late ? preference.default : undefined)) : now;
}
