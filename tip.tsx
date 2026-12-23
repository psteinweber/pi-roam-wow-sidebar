// A button's name on hover, as Pi Roam shows it.

import { Tooltip } from "@earendil-works/elanor-react";
import type { ReactElement, ReactNode } from "react";

export function Tip(props: {
	readonly text: string;
	readonly button: ReactElement;
	readonly children: ReactNode;
	readonly side?: "top" | "bottom";
}) {
	return (
		<Tooltip.Root
			onOpenChange={(_, details) => {
				// Escape also closes what the button is in: it shouldn't take two presses.
				if (details.reason === "escape-key") details.allowPropagation();
			}}
		>
			<Tooltip.Trigger render={props.button}>{props.children}</Tooltip.Trigger>
			<Tooltip.Portal>
				<Tooltip.Positioner side={props.side ?? "top"}>
					<Tooltip.Popup>{props.text}</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}
