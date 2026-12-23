// The rail: Pi Roam's own, once for the whole tree and once for each pin. All but the one shown are hidden, not removed,
// so a switch only changes which one is seen.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { slotOf, useHost } from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { keepForMenus } from "./actions.ts";
import type { Rail } from "./built-in.ts";
import { SwitchCommands } from "./commands.tsx";
import { KeepView } from "./keep.tsx";
import { useMovement } from "./movement.ts";
import type { View } from "./pin-list.ts";
import { modelAt, modelWithoutTree, PinOfView, Sight, SightOfView, whileSeen } from "./pin-model.tsx";
import type { ShownPin } from "./pins.ts";
import { Safe } from "./safe.tsx";
import styles from "./sidebar.module.css";
import { Picking, Root, useFollowPage, useSwitcher } from "./view.ts";

/** How many pins are kept ready before the person has been there. */
const KEPT_MAX = 12;

export function railAround(BuiltIn: Rail): Rail {
	return function WowRail({ model }) {
		return (
			<Safe instead={<BuiltIn model={model} />}>
				<Views BuiltIn={BuiltIn} model={model} />
			</Safe>
		);
	};
}

function Views({ BuiltIn, model }: { readonly BuiltIn: Rail; readonly model: RailModel }) {
	const host = useHost();
	const { root, rootPath } = model;
	const switcher = useSwitcher(root);
	const { shown, ids, change, view, detoured, choose, state } = switcher;
	useFollowPage(switcher);
	useLayoutEffect(() => {
		slotOf(host, Root).set(root);
	}, [host, root]);
	useLayoutEffect(
		() =>
			state === "off" ? undefined : keepForMenus({ ids, change, pickIcon: (pin) => slotOf(host, Picking).set(pin) }),
		[state, ids, change, host],
	);
	// Drawn out of sight once their rows are there.
	const [warm, setWarm] = useState<ReadonlySet<WorkspaceId>>(new Set());
	const onReady = useCallback((workspace: WorkspaceId) => setWarm((before) => new Set(before).add(workspace)), []);
	const current: View = view ?? null;
	const frame = useRef<HTMLDivElement>(null);
	useMovement(frame, view, detoured, shown);
	const [visited, setVisited] = useState<ReadonlySet<WorkspaceId>>(new Set());
	if (current !== null && !visited.has(current)) setVisited(new Set(visited).add(current));
	const kept = shown.filter(({ workspace }, at) => at < KEPT_MAX || visited.has(workspace));
	const views = [undefined, ...shown].filter(
		(pin) => (pin?.workspace ?? null) === current || warm.has(pin?.workspace ?? root),
	);
	return (
		<div className={styles.views} data-wow-sidebar-rail="" ref={frame}>
			<SwitchCommands choose={choose} pins={shown} view={current} />
			<KeepView model={model} onReady={onReady} path={rootPath} workspace={root} />
			{kept.map(({ workspace, path }) => (
				<KeepView key={workspace} model={model} onReady={onReady} path={path} workspace={workspace} />
			))}
			{views.map((pin) => (
				<OneView
					BuiltIn={BuiltIn}
					key={pin?.workspace ?? "all"}
					model={model}
					pin={pin}
					seen={(pin?.workspace ?? null) === current}
					waits={view === undefined}
				/>
			))}
		</div>
	);
}

type ViewProps = {
	readonly BuiltIn: Rail;
	readonly model: RailModel;
	readonly pin: ShownPin | undefined;
	readonly waits: boolean;
};

function OneView({ seen, ...view }: ViewProps & { readonly seen: boolean }) {
	const [sight] = useState(() => new Sight(seen));
	useLayoutEffect(() => sight.set(seen), [sight, seen]);
	return (
		// The mark of Pi Roam's scroller: from a row, it looks for the next one to focus only up to here.
		<div
			className={seen ? undefined : styles.away}
			data-coding-rail-scroll=""
			data-wow-sidebar-seen={seen ? "" : undefined}
			data-wow-sidebar-view={view.pin?.workspace ?? "all"}
		>
			<SightOfView value={sight}>
				<Drawn {...view} />
			</SightOfView>
		</div>
	);
}

const Drawn = memo(function Drawn({ BuiltIn, model, pin, waits }: ViewProps) {
	const own = useMemo(
		() =>
			whileSeen(
				pin !== undefined ? modelAt(model, pin.workspace, pin.path) : waits ? modelWithoutTree(model) : model,
			),
		[model, pin, waits],
	);
	return (
		<PinOfView value={pin}>
			<BuiltIn model={own} />
		</PinOfView>
	);
});
