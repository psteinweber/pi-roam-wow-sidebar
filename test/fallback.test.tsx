// What stays when a part of the plugin can't work: Pi Roam's own sidebar.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, Pi } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import type { RailFootModel, RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { railAround } from "../rail.tsx";
import { footAround } from "../switcher.tsx";

const PI = ids.workspace("00000000-0000-4000-8000-000000000001");

let page: PageStandIns;
afterEach(() => page?.close(context));

const open = async () => {
	page = await pageStandIns(
		{
			tree: { workspace: PI, kind: Pi.name, name: "Root", role: "editor", children: [] },
			builtIns: ["things", "preferences", "sessions"],
		},
		context,
	);
};

const loading = () => ({ kind: "loading" }) as const;
const model = (useLevel: () => unknown) =>
	({ root: PI, rootPath: [PI], sections: [], source: { useLevel } }) as unknown as RailModel;

it("shows Pi Roam's own sidebar when drawing the plugin's fails", async () => {
	await open();
	const Rail = railAround(({ model: { sections } }) => <p>built-in with {sections.length} sections</p>);
	const { error } = console;
	console.error = () => {};
	try {
		page.render(
			<Rail
				model={model(() => {
					throw new Error("a changed Pi Roam");
				})}
			/>,
		);
		// The stand-ins end every wait at a crash, also at one that was caught.
		for (let i = 0; i < 100 && !document.body.textContent?.includes("built-in"); i++)
			await new Promise((done) => setTimeout(done, 10));
		assert.match(document.body.textContent ?? "", /built-in with 0 sections/);
		assert.equal(document.querySelector("[data-wow-sidebar-rail]"), null);
	} finally {
		console.error = error;
	}
});

it("shows the whole tree and no row while the server part isn't there", async () => {
	await open();
	const Rail = railAround(() => <p>the tree</p>);
	const Foot = footAround(() => <p>the foot</p>);
	page.render(
		<>
			<Rail model={model(loading)} />
			<Foot model={{ frame: { kind: "sidebar", collapsed: false } } as RailFootModel} />
		</>,
	);
	await page.screen.findByText("the tree");
	await page.screen.findByText("the foot");
	assert.equal(document.querySelector("[data-wow-sidebar-row]"), null);
});
