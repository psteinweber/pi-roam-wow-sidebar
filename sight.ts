// Tells what is in a view whether that view is the one that is seen.

import { createContext } from "react";

/**
 * Whether the view around is the one that is seen. Not the answer itself: a context that changes makes React walk
 * through every row below.
 */
export class Sight {
	#seen: boolean;
	readonly #listeners = new Set<() => void>();

	constructor(seen: boolean) {
		this.#seen = seen;
	}

	readonly read = () => this.#seen;

	readonly subscribe = (changed: () => void) => {
		this.#listeners.add(changed);
		return () => {
			this.#listeners.delete(changed);
		};
	};

	set(seen: boolean): void {
		if (seen === this.#seen) return;
		this.#seen = seen;
		for (const changed of this.#listeners) changed();
	}
}

export const SightOfView = createContext(new Sight(true));
