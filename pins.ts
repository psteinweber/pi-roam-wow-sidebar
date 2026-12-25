// The signed-in person's pins, looks and mutes on the page: read live, with what the person may see of each pin.

import { type Context, Locate, NOT_ASKED, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { plugin, useHeldEach } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import { lettersOf } from "./icons.ts";
import { iconInPin, type Look, type Looks, looksOf, withLook } from "./looks.ts";
import { type Mutes, mutesOf } from "./mutes.ts";
import {
	Looks as LooksPreference,
	Mutes as MutesPreference,
	type Pin,
	Pins,
	Spaces as SpacesPreference,
	type StoredLook,
	type StoredMute,
	type StoredSpace,
} from "./own.ts";
import { type Change, useOwnList } from "./own-list.ts";
import { added, removed, withIcon } from "./pin-list.ts";
import { wowSidebarPlugin } from "./plugin.ts";

/** A pin the person can see. */
export type ShownPin = {
	readonly workspace: WorkspaceId;
	readonly name: string;
	readonly kind: string;
	/** The ids from the top down to it. */
	readonly path: readonly WorkspaceId[];
	readonly look: Look | undefined;
	/** What stands for it without an icon. */
	readonly letters: string;
};

export type MyPins = {
	/** `off`: Pi Roam doesn't keep pins now, for example because the plugin's server part isn't running. */
	readonly state: "loading" | "ready" | "off";
	readonly shown: readonly ShownPin[];
	readonly ids: ReadonlySet<WorkspaceId>;
	/** Of every place that has one, pinned or not. */
	readonly looks: Looks;
	/** Whether looks can be changed now. */
	readonly canLook: boolean;
	/** `undefined` while they load; empty when they can't be kept now. */
	readonly mutes: Mutes | undefined;
	/** `undefined` when they can't be changed now. */
	readonly changeMutes: Change<StoredMute> | undefined;
	/** Empty when they can't be kept now. */
	readonly spaces: readonly StoredSpace[];
	/** `undefined` when they can't be changed now. */
	readonly changeSpaces: Change<StoredSpace> | undefined;
	readonly spacesLoading: boolean;
	readonly change: Change<Pin>;
	readonly pin: (workspace: WorkspaceId, context: Context) => Promise<void>;
	/** Its icon stays in the tree. */
	readonly unpin: (workspace: WorkspaceId, context: Context) => Promise<void>;
	readonly setLook: (workspace: WorkspaceId, look: Look, context: Context) => Promise<void>;
};

const page = plugin(wowSidebarPlugin.name);
const PendingPins = page.pageSlot<readonly Pin[] | undefined>("pending", { initial: undefined });
const PendingLooks = page.pageSlot<readonly StoredLook[] | undefined>("pending-looks", { initial: undefined });

const PendingMutes = page.pageSlot<readonly StoredMute[] | undefined>("pending-mutes", { initial: undefined });

const PendingSpaces = page.pageSlot<readonly StoredSpace[] | undefined>("pending-spaces", { initial: undefined });

const LOCATED = ["located"] as const;

/** The person's pins below `root`, the place the sidebar starts at. */
export function usePins(root: WorkspaceId): MyPins {
	const { list: pins, state: pinsState, change } = useOwnList<Pin>(Pins, PendingPins);
	const {
		list: stored,
		state: looksState,
		change: changeLooks,
	} = useOwnList<StoredLook>(LooksPreference, PendingLooks);
	const muted = useOwnList<StoredMute>(MutesPreference, PendingMutes);
	const mutes = useMemo(() => (muted.state === "loading" ? undefined : mutesOf(muted.list)), [muted]);
	const kept = useOwnList<StoredSpace>(SpacesPreference, PendingSpaces);
	const changeSpaces = kept.state === "ready" ? kept.change : undefined;
	const changeMutes = muted.state === "ready" ? muted.change : undefined;
	const holds = useHeldEach(
		Locate,
		useMemo(() => pins.map(({ workspace }) => ({ ...NOT_ASKED, workspace })), [pins]),
		LOCATED,
	);
	const looks = useMemo(() => looksOf(stored, pins), [stored, pins]);
	const canLook = looksState === "ready";
	const edits = useMemo<Pick<MyPins, "change" | "pin" | "unpin" | "setLook">>(() => {
		// Both lists change on the page at once; the calls to the server follow.
		const setLook: MyPins["setLook"] = async (workspace, look, context) => {
			await Promise.all([
				changeLooks(withLook(workspace, look), context),
				change(withIcon(workspace, iconInPin(look)), context),
			]);
		};
		return {
			change,
			setLook,
			pin: (workspace, context) => change(added(workspace, iconInPin(looks.get(workspace) ?? {})), context),
			unpin: async (workspace, context) => {
				const look = looks.get(workspace);
				const known = stored.some((each) => each.workspace === workspace && each.icon === look?.icon);
				await Promise.all([
					// An icon that only the pin holds would be gone with it.
					canLook && look !== undefined && !known ? changeLooks(withLook(workspace, look), context) : undefined,
					change(removed(workspace), context),
				]);
			},
		};
	}, [change, changeLooks, looks, stored, canLook]);
	return useMemo(() => {
		// A letter that turns into an icon is worse than a pin that comes with its icon.
		const known = looksState !== "loading";
		const seen = (known ? pins : []).flatMap(({ workspace }) => {
			const answer = holds[pins.findIndex((each) => each.workspace === workspace)];
			const located = answer?.kind === "ready" ? answer.held.data.located : undefined;
			if (located?.kind !== "ready") return [];
			const last = located.path.at(-1);
			const path = located.path.map((row) => row.workspace);
			if (last?.workspace !== workspace || !last.present || workspace === root) return [];
			if (!path.includes(root)) return [];
			return [{ workspace, look: looks.get(workspace), path, name: last.name, kind: last.kind }];
		});
		const letters = lettersOf(seen.map(({ name }) => name));
		const waits = !known || holds.some(({ kind }) => kind === "loading");
		return {
			...edits,
			state: pinsState === "ready" && waits ? "loading" : pinsState,
			shown: seen.map((pin, at) => ({ ...pin, letters: letters[at] ?? "" })),
			ids: new Set(pins.map(({ workspace }) => workspace)),
			looks,
			canLook,
			mutes,
			changeMutes,
			spaces: kept.list,
			changeSpaces,
			spacesLoading: kept.state === "loading",
		};
	}, [pins, holds, pinsState, looksState, looks, canLook, mutes, changeMutes, kept, changeSpaces, root, edits]);
}
