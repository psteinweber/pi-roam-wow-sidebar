// How fast a switch is, with 300 sessions in 40 projects. Skipped without PI_ROAM_BROWSER_TESTS=1 and CHROMIUM_BIN.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { APP, NAMES, pinButton, ROW, TITLE, world } from "./world.ts";

type Run = { readonly painted: number; readonly longest: number; readonly dropped: number; readonly frames: number };

/** Presses a button and watches: when the new view was painted, and the frames until its slide has ended. */
const MEASURE = (selector: string, title: string) => `new Promise((done) => {
	const frames = [];
	const start = performance.now();
	document.querySelector(${JSON.stringify(selector)}).click();
	let painted;
	let last = start;
	const frame = (now) => {
		frames.push([now - last, painted !== undefined]);
		last = now;
		if (painted === undefined && ${TITLE} === ${JSON.stringify(title)}) {
			const channel = new MessageChannel();
			channel.port1.onmessage = () => { painted = performance.now() - start; };
			channel.port2.postMessage(0);
		}
		if (painted === undefined || now - start - painted < 250) return requestAnimationFrame(frame);
		const gaps = frames.filter(([, after]) => after).slice(0, 12).map(([gap]) => gap);
		done({ painted, longest: Math.max(...gaps), dropped: gaps.reduce((sum, gap) => sum + Math.max(0, Math.round(gap / (1000 / 60)) - 1), 0), frames: gaps.length });
	};
	requestAnimationFrame(frame);
})`;

const median = (values: readonly number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

it("switches at once with 300 sessions in 40 projects", { skip: BROWSER_SKIP, timeout: 240_000 }, async (t) => {
	const w = await world({ viewport: { width: 1280, height: 900, phone: false } });
	try {
		const teams: WorkspaceId[] = [];
		for (let i = 0; i < 4; i++) teams.push(await w.project(`Club ${i + 1}`));
		const projects: WorkspaceId[] = [];
		for (let i = 0; i < 36; i++) projects.push(await w.project(`Garden plot ${i + 1}`, teams[i % 4]));
		const places = [...teams, ...projects];
		for (let i = 0; i < 300; i++) await w.session(places[i % 40] as WorkspaceId, `Watering plan ${i + 1}`);
		await w.pin([...teams, ...projects.slice(0, 4)]);
		await w.open(APP);
		await w.wait(`document.querySelectorAll("[data-wow-sidebar-pin]").length === 8`);
		// Everything unfolded: the longest tree there can be.
		await w.wait(`document.querySelectorAll("[data-coding-fold]").length >= 4`);
		for (let i = 0; i < 2; i++) {
			await w.browser.evaluate(
				`document.querySelectorAll('[data-wow-sidebar-view="all"] [data-coding-fold][aria-expanded="false"]').forEach((f) => f.click())`,
			);
			await w.wait(`${NAMES}.length >= ${i === 0 ? 70 : 340}`);
		}
		await w.wait(`document.querySelectorAll("[data-wow-sidebar-view]").length === 9`);
		await new Promise((done) => setTimeout(done, 1500));
		const all = `${ROW} [aria-label='All projects']`;
		for (const [name, rate, limit] of [
			["desktop", 1, 200],
			["CPU 4 times slower", 4, 600],
			["CPU 6 times slower", 6, 900],
		] as const) {
			await w.browser.call("Emulation.setCPUThrottlingRate", { rate });
			const runs: Record<string, Run[]> = { "to a pin": [], "to all": [] };
			for (let i = 0; i < 8; i++) {
				const at = i % 4;
				runs["to a pin"]?.push(
					await w.browser.evaluate<Run>(MEASURE(pinButton(teams[at] as string), `Club ${at + 1}`)),
				);
				await new Promise((done) => setTimeout(done, 300));
				runs["to all"]?.push(await w.browser.evaluate<Run>(MEASURE(all, "")));
				await new Promise((done) => setTimeout(done, 300));
			}
			for (const [way, each] of Object.entries(runs)) {
				const painted = each.map((run) => run.painted);
				t.diagnostic(
					`${name}, ${way}: painted after ${Math.round(median(painted))} ms (worst ${Math.round(Math.max(...painted))}), then the slide: longest frame ${Math.round(median(each.map((run) => run.longest)))} ms, dropped ${median(each.map((run) => run.dropped))} of ${median(each.map((run) => run.frames))} frames`,
				);
				assert.ok(median(painted) < limit, `${name}, ${way}: ${median(painted)} ms`);
			}
		}
	} finally {
		await w.end();
	}
});
