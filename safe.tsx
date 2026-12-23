// If anything of the plugin fails while drawing, Pi Roam's own part takes its place.

import { BACKGROUND_CONTEXT, reportError } from "@earendil-works/pi-roam/v1";
import { Component, type ReactNode } from "react";

export class Safe extends Component<{ readonly instead: ReactNode; readonly children: ReactNode }> {
	override state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	override componentDidCatch(error: unknown) {
		reportError("wow-sidebar: showing Pi Roam's own sidebar", error, BACKGROUND_CONTEXT);
	}

	override render() {
		return this.state.failed ? this.props.instead : this.props.children;
	}
}
