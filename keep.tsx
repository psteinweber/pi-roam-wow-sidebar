// Keeps what the views show loaded while they are out of sight, so that a switch finds everything there. Pi Roam lets go
// of a level 30 seconds after the last one who shows it.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useSelection } from "@earendil-works/pi-roam/v1/web";
import type { RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { memo, useEffect, useMemo } from "react";

type Props = {
	readonly model: RailModel;
	readonly workspace: WorkspaceId;
	readonly path: readonly WorkspaceId[];
};

/** Holds a view's levels as far as they are unfolded. `onReady` comes once its first one is there. */
export const KeepView = memo(function KeepView({
	onReady,
	...level
}: Props & { readonly onReady: (workspace: WorkspaceId) => void }) {
	const { model, workspace, path } = level;
	const ready = model.source.useLevel(workspace, path).kind === "ready";
	useEffect(() => {
		if (ready) onReady(workspace);
	}, [ready, onReady, workspace]);
	return (
		<>
			<KeepPinned workspace={workspace} />
			<KeepLevel {...level} />
		</>
	);
});

function KeepLevel({ model, workspace, path }: Props) {
	const level = model.source.useLevel(workspace, path);
	if (level.kind !== "ready") return null;
	return model.level(level.value).places.map((row) => <KeepOpen key={row.workspace} model={model} row={row} />);
}

function KeepOpen({ model, row }: { readonly model: RailModel; readonly row: RailRow }) {
	const opening = model.state.useOpening(row.workspace);
	if (row.kind !== "workspace" || row.workspaceKind === SessionWorkspace.name) return null;
	if (opening === "folded" && row.presence.kind !== "inert") return null;
	return <KeepLevel model={model} path={row.path} workspace={row.workspace} />;
}

/**
 * The list behind Pi Roam's "Pinned" group. Its name isn't promised to plugins: under another one this holds nothing, and
 * the group comes a moment after a switch.
 */
const PINNED_SESSIONS = { name: "pi.coding.pinned-sessions" };

export function KeepPinned({ workspace }: { readonly workspace: WorkspaceId }) {
	usePinnedIn(workspace);
	return null;
}

const NONE: ReadonlySet<WorkspaceId> = new Set();

/** The sessions in the "Pinned" group of the view that starts at `workspace`: exactly the ones it shows. */
export function usePinnedIn(workspace: WorkspaceId): ReadonlySet<WorkspaceId> {
	const list = useSelection(PINNED_SESSIONS, { workspace, screen: CodingApp });
	const ids = list.kind === "ready" ? list.rows.map(({ row }) => row).join() : "";
	return useMemo(() => (ids === "" ? NONE : new Set(ids.split(",") as WorkspaceId[])), [ids]);
}
