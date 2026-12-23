// Invented projects and sessions on a real test server, and the plugin's page in a real browser.
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type PiRoamPrincipal,
	until,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { CodingApp, Project } from "@earendil-works/pi-roam/v1/coding";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { ReadAt, ROOT_MAIN, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	DESKTOP,
	ids,
	type OpenPageOptions,
	openPage,
	owner,
	type PagePerson,
	SHOTS,
	targetPath,
	thingsStore,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { type Pin, Pins } from "../own.ts";
import { pluginCopy } from "./plugin-copy.ts";

export type World = Awaited<ReturnType<typeof world>>;

export const APP = `/?app=${CodingApp}`;
export const ROW = "[data-wow-sidebar-row]";
/** The names of the rows seen in the rail, from the top. */
export const NAMES = `[...document.querySelectorAll("[data-coding-row-name]")].filter((n) => n.checkVisibility() && !n.closest("[data-wow-sidebar-title]")).map((n) => n.textContent)`;
export const TITLE = `[...document.querySelectorAll("[data-wow-sidebar-title] [data-coding-row-name]")].filter((n) => n.checkVisibility()).map((n) => n.textContent).join()`;
export const pinButton = (workspace: string) => `[data-wow-sidebar-pin="${workspace}"]`;

export async function world(options: Partial<OpenPageOptions> & { readonly plugin?: boolean } = {}) {
	const copy = await pluginCopy();
	const folder = ids.folder(await mkdtemp(join(tmpdir(), "wow-sidebar-projects-")));
	await mkdir(SHOTS, { recursive: true });
	const { plugin = true, ...page } = options;
	const opened = await openPage({ plugins: plugin ? [copy.dir] : [], as: owner, viewport: DESKTOP, ...page }, context);
	const { server, browser } = opened;
	const me = opened.as;
	const store = await thingsStore(server.host, context);
	const by = { kind: "person", person: (await owner(server, context)).person } as const;
	const paths = new Map<WorkspaceId, readonly WorkspaceId[]>([[store.pi, [store.pi]]]);
	const make = (kind: typeof Project | typeof SessionWorkspace, workspace: WorkspaceId, name: string) =>
		server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const input = kind === Project ? { folder } : {};
			const made = (
				await makeWorkspace(things, kind as typeof Project, { workspace, name, input: input as never, by }, ctx)
			).workspace;
			paths.set(made, [...(paths.get(workspace) ?? []), made]);
			return made;
		}, context);
	const as = async <T>(who: PagePerson, fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) =>
		(await server.client(who, context)).root(fn, context);
	const pinsOf = (who: PagePerson = me) =>
		as(who, async (ctx) => {
			const mine = await ctx.get(MyPreferences, { key: Pins.name });
			const { value } = await until(mine.current, ({ version }) => version > 0, within("the pins", ctx));
			return value as readonly Pin[];
		});
	const frame = async (name: string, width?: number) => {
		const [w, h] = await browser.evaluate<[number, number]>("[innerWidth, innerHeight]");
		const clip = { x: 0, y: 0, width: width ?? w, height: h, scale: 2 };
		const { data } = (await browser.call("Page.captureScreenshot", { format: "png", clip })) as { data: string };
		await writeFile(join(SHOTS, `${name}.png`), Buffer.from(data, "base64"));
	};
	return {
		...opened,
		copy,
		store,
		pi: store.pi,
		project: (name: string, workspace = store.pi) => make(Project, workspace, name),
		session: (workspace: WorkspaceId, name: string) => make(SessionWorkspace, workspace, name),
		as,
		pinsOf,
		me,
		pin: (pins: readonly (WorkspaceId | Pin)[], who: PagePerson = me) =>
			as(who, async (ctx) => {
				const value = pins.map((pin) => (typeof pin === "string" ? { workspace: pin } : pin));
				await (await ctx.get(MyPreferences, { key: Pins.name })).set({ version: Pins.version, value }, ctx);
			}),
		/** The session has an answer its reader hasn't seen, or has. */
		unread: async (session: WorkspaceId, is: boolean, who: PagePerson = me) => {
			const at = Date.now();
			await store.setFacts(
				{
					row: session,
					kind: SessionWorkspace.name,
					touchedAt: ids.epochMs(at),
					summary: { run: "idle", busy: 0, answeredAt: at, main: ROOT_MAIN },
				} as never,
				context,
			);
			await store.setMark(
				{
					person: who.person,
					workspace: session,
					row: session,
					mark: ReadAt.name,
					value: is ? at - 1000 : at,
				} as never,
				context,
			);
		},
		/** The address of a place or a session in the coding app. */
		at: (workspace: WorkspaceId) =>
			`${targetPath(paths.get(workspace) ?? [], { kind: "workspace", workspace })}?app=${CodingApp}`,
		names: () => browser.evaluate<string[]>(NAMES),
		title: () => browser.evaluate<string>(TITLE),
		/** Waits until the rail shows exactly these rows, in any order. */
		shows: async (names: readonly string[], title = "") => {
			const want = JSON.stringify([...names].sort());
			await waitFor(
				opened,
				`${TITLE} === ${JSON.stringify(title)} && JSON.stringify(${NAMES}.sort()) === ${JSON.stringify(want)}`,
				`${NAMES}.join() + " in " + ${TITLE}`,
			);
		},
		wait: (expression: string) => waitFor(opened, expression),
		press: async (key: string, code: string, windowsVirtualKeyCode: number, modifiers = 0) => {
			const event = { key, code, modifiers, windowsVirtualKeyCode };
			await browser.call("Input.dispatchKeyEvent", { type: "rawKeyDown", ...event });
			await browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...event });
		},
		click: async (selector: string, button: "left" | "right" = "left") => {
			const at = await browser.evaluate<{ x: number; y: number }>(
				`(() => { const r = [...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.checkVisibility()).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`,
			);
			await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
			for (const type of ["mousePressed", "mouseReleased"])
				await browser.call("Input.dispatchMouseEvent", { type, ...at, button, clickCount: 1 });
		},
		/** A picture of the page as it is now, or of its first `width` pixels. */
		frame,
		/** The same once everything has settled. */
		shot: async (name: string, width?: number) => {
			// Out of the way: what the pointer rests on is highlighted.
			await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 450, y: 5 });
			await browser.evaluate("document.fonts.ready.then(() => new Promise((done) => setTimeout(done, 450)))");
			await frame(name, width);
		},
		end: async () => {
			try {
				await opened.close(context);
			} finally {
				await rm(folder, { recursive: true, force: true });
				await copy.remove();
			}
		},
	};
}

/** `browser.wait` only ends with the whole case: this one gives up after 15 seconds and says what it sees. */
async function waitFor(
	{ browser }: Pick<Awaited<ReturnType<typeof openPage>>, "browser">,
	expression: string,
	see = "document.body.innerText.slice(0, 600)",
): Promise<void> {
	const end = Date.now() + 15_000;
	while (!(await browser.evaluate<boolean>(`Boolean(${expression})`))) {
		if (Date.now() > end) {
			await browser.screenshot(join(SHOTS, "failure.png"));
			throw new Error(
				`Not on the page: ${expression}\nSeen: ${await browser.evaluate(see)}\n${browser.errors.join("\n")}`,
			);
		}
		await new Promise((done) => setTimeout(done, 50));
	}
}

/** The two projects of the pictures: one flat, one with subfolders. */
export async function gardenAndBakery(w: World) {
	const bakery = await w.project("Bakery Website");
	const club = await w.project("Garden Club");
	const events = await w.project("Events", club);
	const fair = await w.project("Spring Fair", events);
	const members = await w.project("Members", club);
	const session = {
		hours: await w.session(bakery, "Opening hours"),
		checkout: await w.session(bakery, "Checkout"),
		launch: await w.session(bakery, "Launch"),
		newsletter: await w.session(club, "Newsletter"),
		summer: await w.session(events, "Summer party"),
		permit: await w.session(fair, "Fair permit"),
		posters: await w.session(fair, "Posters"),
		fees: await w.session(members, "Yearly fees"),
	};
	return { bakery, club, events, fair, members, session };
}
