// Writes library/icons.txt from library/words.txt and the outlines in Elanor Icons, unchanged. Run it with Node after a
// change of the words: node test/make-library.ts
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export function madeLibrary(): string {
	const lines: string[] = [];
	const problems: string[] = [];
	const seen = new Set<string>();
	for (const line of readFileSync(at("../library/words.txt"), "utf8").split("\n")) {
		if (line === "" || (line.startsWith("#") && !line.startsWith("##"))) continue;
		const parts = line
			.replace(/^## /, "")
			.split("|")
			.map((part) => part.trim());
		if (line.startsWith("##")) {
			lines.push(["#", ...parts].join("\t"));
			continue;
		}
		const [, star = "", symbol = "", own = ""] = /^(\*?)([a-z0-9-]+)(?:=(\w+))?$/.exec(parts[0] ?? "") ?? [];
		const [, en = "", de = "", words = ""] = parts;
		if (symbol === "" || en === "" || de === "") problems.push(`not an icon: ${line}`);
		for (const key of [`symbol ${symbol}`, `en ${en}`, `de ${de}`]) {
			if (seen.has(key)) problems.push(`twice: ${key}`);
			seen.add(key);
		}
		let outline = "";
		try {
			const file = readFileSync(at(`../node_modules/@earendil-works/elanor-icons-react/dist/${symbol}.js`), "utf8");
			outline = /"0 -960 960 960", "([^"]+)"/.exec(file)?.[1] ?? "";
		} catch {}
		if (outline === "") problems.push(`no outline: ${symbol}`);
		// The first icons are in the page already.
		lines.push([star + symbol, en, de, words, own === "" ? outline : `=${own}`].join("\t"));
	}
	if (problems.length > 0) throw new Error(problems.join("\n"));
	return `${lines.join("\n")}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(at("../library/icons.txt"), madeLibrary());
