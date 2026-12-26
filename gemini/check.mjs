import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
// src/engine/expr.ts
const TOKEN = /\s*(>=|<=|!=|==|=|>|<|\(|\)|[A-Za-z_][A-Za-z0-9_]*|-?\d+(?:\.\d+)?)/y;
function lex(src) {
	const out = [];
	TOKEN.lastIndex = 0;
	let at = 0;
	while (at < src.length) {
		if (/^\s*$/.test(src.slice(at))) break;
		TOKEN.lastIndex = at;
		const m = TOKEN.exec(src);
		if (!m) throw new Error(`bad condition "${src}" near "${src.slice(at, at + 12)}"`);
		out.push(m[1]);
		at = TOKEN.lastIndex;
	}
	return out;
}
const truthy = (x) => x !== void 0 && x !== false && x !== 0 && x !== "";
function compileExpr(src, seen) {
	const tok = lex(src);
	let i = 0;
	const peek = () => tok[i];
	const eat = () => tok[i++];
	function or() {
		let l = and();
		while (peek() === "or") {
			eat();
			const a = l, b = and();
			l = (v) => truthy(a(v)) || truthy(b(v));
		}
		return l;
	}
	function and() {
		let l = not();
		while (peek() === "and") {
			eat();
			const a = l, b = not();
			l = (v) => truthy(a(v)) && truthy(b(v));
		}
		return l;
	}
	function not() {
		if (peek() === "not") {
			eat();
			const a = not();
			return (v) => !truthy(a(v));
		}
		return cmp();
	}
	function cmp() {
		if (peek() === "(") {
			eat();
			const e = or();
			if (eat() !== ")") throw new Error(`missing ) in condition "${src}"`);
			return e;
		}
		const name = eat();
		if (!name || !/^[A-Za-z_]/.test(name) || [
			"and",
			"or",
			"not"
		].includes(name)) throw new Error(`bad condition "${src}"`);
		const op = peek();
		if (op && /^(>=|<=|!=|==|=|>|<)$/.test(op)) {
			eat();
			const raw = eat();
			if (raw === void 0 || raw === ")" || raw === "(") throw new Error(`bad condition "${src}"`);
			const num = /^-?\d/.test(raw);
			seen?.(name, num ? void 0 : raw);
			if (num) {
				const n = Number(raw);
				return (v) => {
					const x = v[name];
					const a = x === true ? 1 : typeof x === "number" ? x : 0;
					return op === ">=" ? a >= n : op === "<=" ? a <= n : op === ">" ? a > n : op === "<" ? a < n : op === "!=" ? a !== n : a === n;
				};
			}
			if (op !== "=" && op !== "==" && op !== "!=") throw new Error(`cannot use ${op} with a word in "${src}"`);
			return (v) => op === "!=" ? String(v[name] ?? "") !== raw : String(v[name] ?? "") === raw;
		}
		seen?.(name);
		return (v) => truthy(v[name]);
	}
	const e = or();
	if (i < tok.length) throw new Error(`cannot read condition "${src}" after "${tok.slice(0, i).join(" ")}"`);
	return e;
}
const cache = /* @__PURE__ */ new Map();
function test(src, vars) {
	let f = cache.get(src);
	if (!f) {
		f = compileExpr(src);
		cache.set(src, f);
	}
	return truthy(f(vars));
}
/** "thrill+5, trust_luca-1, saw_camera, plan=run"  ->  effects */
function parseFx(src) {
	const out = [];
	for (const part of src.split(",").map((s) => s.trim()).filter(Boolean)) {
		let m = /^([A-Za-z_][A-Za-z0-9_]*)\s*([+-])=?\s*(\d+)$/.exec(part);
		if (m) {
			out.push([
				m[1],
				m[2],
				Number(m[3])
			]);
			continue;
		}
		m = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(-?\d+|[A-Za-z_][A-Za-z0-9_]*)$/.exec(part);
		if (m) {
			out.push([
				m[1],
				"=",
				/^-?\d/.test(m[2]) ? Number(m[2]) : m[2]
			]);
			continue;
		}
		m = /^!([A-Za-z_][A-Za-z0-9_]*)$/.exec(part);
		if (m) {
			out.push([
				m[1],
				"=",
				0
			]);
			continue;
		}
		m = /^([A-Za-z_][A-Za-z0-9_]*)$/.exec(part);
		if (m) {
			out.push([
				m[1],
				"=",
				1
			]);
			continue;
		}
		throw new Error(`bad effect "${part}"`);
	}
	return out;
}
// src/engine/types.ts
const METERS = [
	"thrill",
	"exposure",
	"reputation",
	"leverage"
];
const THEMES = [
	"exhibitionism",
	"dares",
	"blackmail"
];
const EXPRESSIONS = [
	"calm",
	"smile",
	"smirk",
	"cold",
	"angry",
	"worried",
	"shocked",
	"soft",
	"sad",
	"intense"
];
const OUTFITS = [
	"evening",
	"cocktail",
	"suit",
	"open",
	"leather",
	"coat",
	"knit",
	"uniform",
	"stage",
	"street"
];
const SOUNDS = [
	"ring",
	"door",
	"glass",
	"camera",
	"rain",
	"steps",
	"lock",
	"lift",
	"crowd",
	"thunder",
	"engine",
	"splash",
	"applause",
	"click",
	"knock",
	"paper",
	"train",
	"chip"
];
// src/engine/parse.ts
function hash32(s) {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	h ^= h >>> 15;
	h = Math.imul(h, 739982445);
	h ^= h >>> 12;
	h = Math.imul(h, 695872825);
	h ^= h >>> 15;
	return h >>> 0;
}
function linesOf(f) {
	const out = [];
	f.text.replace(/\r/g, "").split("\n").forEach((raw, i) => {
		const t = raw.replace(/\t/g, "    ");
		const text = t.trim();
		if (!text || text.startsWith("//")) return;
		out.push({
			indent: t.length - t.trimStart().length,
			text,
			at: `${f.name}:${i + 1}`
		});
	});
	return out;
}
function parseStory(id, header, chapters, echo) {
	const problems = [];
	const bad = (at, msg) => {
		problems.push({
			at,
			msg
		});
	};
	const where = /* @__PURE__ */ new Map();
	const story = {
		id,
		cat: Number(id.slice(1, 3)) || 0,
		title: "",
		tagline: "",
		themes: [],
		mood: "",
		setting: "",
		meters: {
			thrill: 20,
			exposure: 10,
			reputation: 60,
			leverage: 10
		},
		vary: {},
		cast: [],
		clues: [],
		endings: [],
		routes: [],
		chapters: [],
		nodes: {},
		blocks: [],
		start: "",
		hook: "",
		echoes: []
	};
	const notes = {
		premise: "",
		opening: "",
		twists: []
	};
	let section = "";
	for (const { text, at } of linesOf(header)) {
		const sec = /^\[(\w+)\]$/.exec(text);
		if (sec) {
			section = sec[1].toLowerCase();
			continue;
		}
		if (!section) {
			const m = /^([a-z]+)\s*:\s*(.*)$/.exec(text);
			if (!m) {
				bad(at, `header line is not "key: value"`);
				continue;
			}
			const [, key, val] = m;
			switch (key) {
				case "title":
					story.title = val;
					break;
				case "tagline":
					story.tagline = val;
					break;
				case "themes":
					story.themes = val.split(/[\s,]+/).filter(Boolean);
					for (const t of story.themes) if (!THEMES.includes(t)) bad(at, `unknown theme "${t}" (use ${THEMES.join(", ")})`);
					break;
				case "mood":
					story.mood = val;
					break;
				case "setting":
					story.setting = val;
					break;
				case "premise":
					notes.premise = val;
					break;
				case "opening":
					notes.opening = val;
					break;
				case "meters":
					for (const p of val.split(",")) {
						const mm = /^\s*(\w+)\s*[=:]?\s*(\d+)\s*$/.exec(p);
						if (!mm || !METERS.includes(mm[1])) bad(at, `bad meter "${p.trim()}"`);
						else story.meters[mm[1]] = Number(mm[2]);
					}
					break;
				case "vary":
					for (const p of val.split(";")) {
						const mm = /^\s*(\w+)\s*=\s*(.+)$/.exec(p);
						if (!mm) bad(at, `bad vary "${p.trim()}" (write: vary: culprit = luca, marta)`);
						else story.vary[mm[1]] = mm[2].split(",").map((s) => s.trim()).filter(Boolean);
					}
					break;
				case "category": break;
				default: bad(at, `unknown header key "${key}"`);
			}
			continue;
		}
		const c = text.split("|").map((s) => s.trim());
		if (section === "cast") {
			if (c.length < 6) {
				bad(at, `cast line needs: id | Name | age | art | outfit | role | motive | secret`);
				continue;
			}
			const m = {
				id: c[0],
				name: c[1],
				age: Number(c[2]),
				art: c[3],
				outfit: c[4],
				role: c[5],
				motive: c[6],
				secret: c[7]
			};
			if (!/^[a-z][a-z0-9_]*$/.test(m.id) || m.id === "me") bad(at, `cast id "${m.id}" must be lower case and not "me"`);
			if (m.art.startsWith("=")) {
				const same = story.cast.find((x) => x.id === m.art.slice(1));
				if (same) {
					m.alias = same.id;
					m.art = same.art;
				} else bad(at, `"${m.art}" is not in the list above`);
			}
			if (story.cast.some((x) => x.id === m.id)) bad(at, `duplicate cast id "${m.id}"`);
			if (!Number.isFinite(m.age)) bad(at, `cast age "${c[2]}" is not a number`);
			if (m.art !== "-" && !OUTFITS.includes(m.outfit)) bad(at, `unknown outfit "${m.outfit}" (use ${OUTFITS.join(", ")})`);
			story.cast.push(m);
		} else if (section === "clues") {
			if (c.length < 3) {
				bad(at, `clue line needs: id | Title | text`);
				continue;
			}
			story.clues.push({
				id: c[0],
				title: c[1],
				text: c.slice(2).join(" | ")
			});
		} else if (section === "routes") {
			if (c.length < 3) {
				bad(at, `route line needs: id | Title | text`);
				continue;
			}
			story.routes.push({
				id: c[0],
				title: c[1],
				text: c.slice(2).join(" | ")
			});
		} else if (section === "twists") {
			const pl = /^planted\s*:\s*(.+)$/i.exec(c[2] ?? "");
			if (!pl) {
				bad(at, `twist line needs: node | what is revealed | planted: node_a, node_b`);
				continue;
			}
			notes.twists.push({
				node: c[0],
				text: c[1],
				planted: pl[1].split(",").map((s) => s.trim()).filter(Boolean)
			});
		} else if (section === "endings") {
			if (c.length < 4) {
				bad(at, `ending line needs: id | Title | kind | hint   (put * before the id of a hidden ending)`);
				continue;
			}
			const hidden = c[0].startsWith("*");
			story.endings.push({
				id: c[0].replace(/^\*\s*/, ""),
				title: c[1],
				kind: c[2],
				hidden,
				text: c.slice(3).join(" | ")
			});
		} else bad(at, `unknown section [${section}]`);
	}
	const castIds = new Set(story.cast.map((c) => c.id));
	const routeIds = new Set(story.routes.map((r) => r.id));
	const optIds = /* @__PURE__ */ new Set();
	function parseFile(file, isEcho) {
		const L = linesOf(file);
		let cur = 0;
		let label = "";
		const who = (id, at) => {
			if (id !== "me" && !castIds.has(id)) bad(at, `"${id}" is not in the [cast] list`);
			return id;
		};
		const cond = (src, at) => {
			try {
				compileExpr(src);
			} catch (e) {
				bad(at, e.message);
			}
			return src.trim();
		};
		const fx = (src, at) => {
			try {
				return parseFx(src);
			} catch (e) {
				bad(at, e.message);
				return [];
			}
		};
		const showList = (src, at) => src.split(",").map((s) => s.trim()).filter(Boolean).map((s) => {
			const [w, ex = ""] = s.split(/\s+/);
			who(w, at);
			if (ex && !EXPRESSIONS.includes(ex)) bad(at, `unknown expression "${ex}" (use ${EXPRESSIONS.join(", ")})`);
			return [w, ex];
		});
		const newBlock = (ops) => {
			story.blocks.push(ops);
			return story.blocks.length - 1;
		};
		function directive(s, at, ops) {
			const m = /^!([a-z]+)\s*(.*)$/.exec(s);
			if (!m) {
				bad(at, `cannot read "${s}"`);
				return;
			}
			const [, d, arg] = m;
			switch (d) {
				case "bg":
					ops.push(["b", arg]);
					break;
				case "show":
					ops.push(["s", showList(arg, at)]);
					break;
				case "hide":
					ops.push(["s", []]);
					break;
				case "clue":
					if (!story.clues.some((c) => c.id === arg)) bad(at, `clue "${arg}" is not in the [clues] list`);
					ops.push(["c", arg]);
					break;
				case "missed":
					ops.push(["m", who(arg, at)]);
					break;
				case "call":
					ops.push(["r", who(arg, at)]);
					break;
				case "hangup":
					ops.push(["u"]);
					break;
				case "heart":
					ops.push(["h", arg === "off" ? "heart0" : "heart"]);
					break;
				case "buzz":
					ops.push(["h", "buzz"]);
					break;
				case "sound":
					if (!SOUNDS.includes(arg)) bad(at, `unknown sound "${arg}" (use ${SOUNDS.join(", ")})`);
					ops.push(["h", arg]);
					break;
				case "pause":
				case "wait":
					ops.push(["p", Number(arg) || 1]);
					break;
				case "set":
					ops.push(["x", fx(arg, at)]);
					break;
				case "goto":
					ops.push(["g", arg]);
					break;
				case "end":
					if (!isEcho && !story.endings.some((e) => e.id === arg)) bad(at, `ending "${arg}" is not in the [endings] list`);
					ops.push(["e", arg]);
					break;
				default: bad(at, `unknown command "!${d}"`);
			}
		}
		function choice() {
			let prompt = "", secs = 0;
			const first = L[cur];
			if (first.text.startsWith("?")) {
				const m = /^\?\s*(?:(\d+)\s*s?\b)?\s*(.*)$/.exec(first.text);
				secs = m[1] ? Number(m[1]) : 0;
				prompt = m[2] ?? "";
				cur++;
				if (!L[cur] || !/^\*\s/.test(L[cur].text)) bad(first.at, `a "?" line must be followed by "* reply" lines`);
			}
			const opts = [];
			let base = -1;
			while (cur < L.length && /^\*\s/.test(L[cur].text)) {
				const ln = L[cur];
				if (base < 0) base = ln.indent;
				else if (ln.indent !== base) {
					if (ln.indent > base) bad(ln.at, `replies of one choice must have the same indentation`);
					break;
				}
				let t = ln.text.replace(/^\*\s+/, "");
				let c, to, f;
				for (;;) {
					let m = /^(.*?)\s*->\s*([A-Za-z0-9_]+)\s*$/.exec(t);
					if (m && to === void 0) {
						t = m[1];
						to = m[2];
						continue;
					}
					m = /^(.*?)\s*\{\s*if\s+([^{}]+)\}\s*$/.exec(t);
					if (m && c === void 0) {
						t = m[1];
						c = cond(m[2], ln.at);
						continue;
					}
					m = /^\{\s*if\s+([^{}]+)\}\s*(.+)$/.exec(t);
					if (m && c === void 0) {
						t = m[2];
						c = cond(m[1], ln.at);
						continue;
					}
					m = /^(.*?)\s*\[([^\[\]]*)\]\s*$/.exec(t);
					if (m && f === void 0) {
						t = m[1];
						f = fx(m[2], ln.at);
						continue;
					}
					break;
				}
				cur++;
				const body = ops(base + 1, false);
				if (to) body.push(["g", to]);
				let k = "do";
				if (/^>\s*/.test(t)) {
					k = "msg";
					t = t.replace(/^>\s*/, "");
				} else if (/^["“]/.test(t)) {
					k = "say";
					t = t.replace(/^["“]\s*/, "").replace(/\s*["”]$/, "");
				}
				if (!t) bad(ln.at, `reply has no text`);
				let oid = hash32(`${label}|${t}`).toString(36);
				while (optIds.has(oid)) oid += "x";
				optIds.add(oid);
				const o = {
					id: oid,
					t,
					k,
					b: newBlock(body)
				};
				if (c) o.c = c;
				if (f && f.length) o.fx = f;
				opts.push(o);
			}
			if (opts.length < 3 || opts.length > 4) bad(first.at, `a choice needs 3 or 4 replies, this one has ${opts.length}`);
			if (opts.filter((o) => !o.c).length < 2) bad(first.at, `at least 2 replies of a choice must have no {if ...} condition`);
			return [
				"q",
				prompt,
				secs,
				opts
			];
		}
		function ifChain() {
			const first = L[cur];
			const chain = [];
			let src = /^\{if\s+(.+)\}$/.exec(first.text);
			if (!src) {
				bad(first.at, `write {if condition} alone on its line, or use {condition ? text | other text} inside a line`);
				cur++;
				return ["f", []];
			}
			let c = cond(src[1], first.at);
			cur++;
			for (;;) {
				chain.push([c, newBlock(ops(0, true))]);
				const ln = L[cur];
				if (!ln) {
					bad(first.at, `{if} is never closed with {/if}`);
					break;
				}
				cur++;
				if (/^\{(\/if|endif|end)\}$/.test(ln.text)) break;
				if (/^\{else\}$/.test(ln.text)) {
					chain.push(["", newBlock(ops(0, true))]);
					const e = L[cur];
					if (!e || !/^\{(\/if|endif|end)\}$/.test(e.text)) bad(first.at, `{if} is never closed with {/if}`);
					else cur++;
					break;
				}
				src = /^\{(?:elif|elseif|else if)\s+(.+)\}$/.exec(ln.text);
				if (!src) {
					bad(ln.at, `cannot read "${ln.text}"`);
					break;
				}
				c = cond(src[1], ln.at);
			}
			return ["f", chain];
		}
		function ops(minIndent, inIf) {
			const out = [];
			while (cur < L.length) {
				const { indent, text: s, at } = L[cur];
				if (s.startsWith("::") || s.startsWith("==")) break;
				if (/^\{(?:else|elif\s.*|elseif\s.*|else if\s.*|\/if|endif|end)\}$/.test(s)) {
					if (inIf || minIndent > 0) break;
					bad(at, `"${s}" without {if}`);
					cur++;
					continue;
				}
				if (indent < minIndent) break;
				if (/^\{if\b/.test(s)) {
					out.push(ifChain());
					continue;
				}
				if (s.startsWith("?") || /^\*\s/.test(s)) {
					out.push(choice());
					continue;
				}
				cur++;
				if (s.startsWith("->")) {
					const m = /^->\s*([A-Za-z0-9_]+)\s*$/.exec(s);
					if (!m) bad(at, `cannot read "${s}"`);
					else out.push(["g", m[1]]);
					continue;
				}
				if (s.startsWith("!")) {
					directive(s, at, out);
					continue;
				}
				let m = /^~\s*([a-z][a-z0-9_]*)\s*$/.exec(s);
				if (m) {
					out.push(["t", who(m[1], at)]);
					continue;
				}
				m = /^<\s*(?:([a-z][a-z0-9_]*)\s*:\s+)?(.+)$/.exec(s);
				if (m) {
					if (m[1] && !castIds.has(m[1])) {
						out.push([
							"i",
							"",
							`${m[1]}: ${m[2]}`
						]);
						continue;
					}
					out.push([
						"i",
						m[1] ?? "",
						m[2]
					]);
					continue;
				}
				m = /^>\s*(.+)$/.exec(s);
				if (m) {
					out.push(["o", m[1]]);
					continue;
				}
				m = /^([a-z][a-z0-9_]*)\s*(?:\(\s*([a-z]*)\s*\))?\s*:\s+(.+)$/.exec(s);
				if (m) {
					who(m[1], at);
					const ex = m[2] ?? "";
					if (ex && !EXPRESSIONS.includes(ex)) bad(at, `unknown expression "${ex}" (use ${EXPRESSIONS.join(", ")})`);
					let t = m[3];
					const q = /^["“]([^"“”]*)["”]$/.exec(t);
					if (q) t = q[1];
					out.push([
						"d",
						m[1],
						ex,
						t
					]);
					continue;
				}
				if (/^\{[^{}~?|]*\?\s*(?:[<>*~]\s|![a-z]|->|[a-z][a-z0-9_]*\s*(?:\([a-z]+\))?:\s)/.test(s) || /^\{~\s*(?:[<>*]\s|->)/.test(s)) {
					bad(at, `{condition ? a | b} works inside one line only. Put the "<", ">" or "name:" in front of the {, or use {if} ... {else} ... {/if} on their own lines`);
					continue;
				}
				m = /^(.*\S)\s+->\s*([A-Za-z0-9_]+)$/.exec(s);
				if (m) {
					out.push(["n", m[1]], ["g", m[2]]);
					continue;
				}
				out.push(["n", s]);
			}
			return out;
		}
		let chap = -1;
		while (cur < L.length) {
			const { text: s, at } = L[cur];
			if (s.startsWith("==")) {
				cur++;
				const c = s.replace(/^=+\s*/, "").replace(/\s*=+$/, "").split("|").map((x) => x.trim());
				if (c.length < 3) {
					bad(at, `chapter line needs: == number | Title | background | who is on screen`);
					continue;
				}
				const ch = {
					n: c[0],
					title: c[1],
					bg: c[2],
					show: showList(c[3] ?? "", at)
				};
				where.set(`chapter ${story.chapters.length}`, at);
				story.chapters.push(ch);
				chap = story.chapters.length - 1;
				continue;
			}
			if (s.startsWith("::")) {
				cur++;
				let head = s.replace(/^::\s*/, "");
				let c = "";
				const mc = /\{\s*if\s+([^{}]+)\}/.exec(head);
				if (mc) {
					c = cond(mc[1], at);
					head = head.replace(mc[0], " ");
				}
				const m = /^([A-Za-z0-9_]+)\s*(?:@\s*([A-Za-z0-9_]+))?\s*$/.exec(head.trim());
				if (!m) {
					bad(at, `cannot read node line "${s}" (write ":: label" or ":: label @route")`);
					continue;
				}
				label = m[1];
				const route = m[2] ?? "";
				if (route && !routeIds.has(route)) bad(at, `route "${route}" is not in the [routes] list`);
				if (story.nodes[label]) bad(at, `label "${label}" is used twice (first at ${where.get(label)})`);
				if (!isEcho && chap < 0) bad(at, `node "${label}" comes before the first "== chapter" line`);
				where.set(label, at);
				const body = ops(0, false);
				if (isEcho) {
					body.push(["e", "echo"]);
					if (label === "hook") story.hook = label;
					else story.echoes.push([label, c]);
				} else if (!story.start) story.start = label;
				story.nodes[label] = [
					newBlock(body),
					isEcho ? -1 : chap,
					route
				];
				continue;
			}
			bad(at, `text before the first ":: label" line`);
			cur++;
		}
	}
	for (const f of chapters) parseFile(f, false);
	if (echo) parseFile(echo, true);
	return {
		story,
		notes,
		problems,
		where
	};
}
// src/engine/runtime.ts
const clamp = (n) => n < 0 ? 0 : n > 100 ? 100 : n;
/** Splits on a separator that is not inside nested braces. */
function splitTop(s, sep) {
	const out = [];
	let depth = 0, from = 0;
	for (let i = 0; i < s.length; i++) {
		const c = s[i];
		if (c === "{") depth++;
		else if (c === "}") depth--;
		else if (c === sep && depth === 0) {
			out.push(s.slice(from, i));
			from = i + 1;
		}
	}
	out.push(s.slice(from));
	return out;
}
function formatText(src, name, vars, seed, run) {
	if (!src.includes("{")) return src;
	let out = "";
	for (let i = 0; i < src.length; i++) {
		if (src[i] !== "{") {
			out += src[i];
			continue;
		}
		let depth = 1, j = i + 1;
		while (j < src.length && depth > 0) {
			if (src[j] === "{") depth++;
			else if (src[j] === "}") depth--;
			j++;
		}
		const inner = src.slice(i + 1, j - 1);
		i = j - 1;
		if (inner === "name") {
			out += name;
			continue;
		}
		if (inner.startsWith("~")) {
			const parts = splitTop(inner.slice(1), "|");
			const pick = (hash32(`${seed}|${src}`) + run) % parts.length;
			out += formatText(parts[pick].trim(), name, vars, seed, run);
			continue;
		}
		const q = splitTop(inner, "?");
		if (q.length > 1) {
			const cond = q[0].trim();
			const parts = splitTop(q.slice(1).join("?"), "|");
			const pick = test(cond, vars) ? parts[0] : parts.slice(1).join("|");
			out += formatText((pick ?? "").trim(), name, vars, seed, run);
			continue;
		}
		const val = vars[inner.trim()];
		out += val === void 0 ? "" : String(val);
	}
	return out.replace(/ {2,}/g, " ").replace(/ ([,.!?;:])/g, "$1").trim();
}
var Run = class {
	constructor(story, opt, saved) {
		this.trace = null;
		this.pending = null;
		this.story = story;
		this.name = opt.name;
		if (saved) {
			this.s = JSON.parse(JSON.stringify(saved));
			return;
		}
		const v = {
			...story.meters,
			run: opt.run
		};
		for (const [key, list] of Object.entries(story.vary)) v[key] = list[(opt.run - 1) % list.length];
		Object.assign(v, opt.vars ?? {});
		this.s = {
			v,
			st: [],
			ch: -2,
			cc: 0,
			th: "",
			nd: "",
			seed: opt.seed,
			run: opt.run,
			q: []
		};
		this.go(opt.at ?? story.start);
	}
	snapshot() {
		return JSON.parse(JSON.stringify(this.s));
	}
	go(label) {
		const n = this.story.nodes[label];
		if (!n) throw new Error(`${this.story.id}: unknown node "${label}"`);
		this.trace?.(n[0]);
		this.s.st = [[n[0], 0]];
		this.s.nd = label;
		if (n[1] !== this.s.ch) {
			this.s.ch = n[1];
			if (n[1] >= 0) {
				this.s.cc++;
				this.s.q.push({
					k: "chapter",
					i: n[1],
					count: this.s.cc
				});
			}
		}
	}
	text(t) {
		return formatText(t, this.name, this.s.v, this.s.seed, this.s.run);
	}
	apply(list) {
		const d = {};
		const v = this.s.v;
		for (const [key, op, val] of list) {
			const meter = METERS.includes(key);
			if (op === "=") v[key] = val;
			else {
				const old = typeof v[key] === "number" ? v[key] : v[key] === true ? 1 : 0;
				const n = Number(val);
				v[key] = op === "+" ? old + n : old - n;
			}
			if (meter) {
				v[key] = clamp(Number(v[key]));
				if (op !== "=") d[key] = (d[key] ?? 0) + (op === "+" ? Number(val) : -Number(val));
			}
		}
		if (Object.keys(d).length) this.s.q.push({
			k: "fx",
			d
		});
	}
	/** The next thing to show. Returns the choice or the end again until it is dealt with. */
	next() {
		for (let guard = 0; guard < 1e5; guard++) {
			if (this.s.q.length) return this.s.q.shift();
			if (this.s.done) return {
				k: "end",
				id: this.s.done
			};
			const top = this.s.st[this.s.st.length - 1];
			if (!top) throw new Error(`${this.story.id}: story stops at "${this.s.nd}" without an ending`);
			const ops = this.story.blocks[top[0]];
			if (top[1] >= ops.length) {
				this.s.st.pop();
				continue;
			}
			const op = ops[top[1]];
			if (op[0] === "q") {
				this.pending = op;
				const opts = op[3].map((o, i) => ({
					i,
					id: o.id,
					t: this.text(o.t),
					k: o.k,
					c: o.c
				})).filter((o) => !o.c || test(o.c, this.s.v)).map(({ i, id, t, k }) => ({
					i,
					id,
					t,
					k
				}));
				return {
					k: "choice",
					prompt: this.text(op[1]),
					secs: op[2],
					opts
				};
			}
			top[1]++;
			switch (op[0]) {
				case "n": return {
					k: "text",
					t: this.text(op[1])
				};
				case "d": return {
					k: "say",
					who: op[1],
					ex: op[2],
					t: this.text(op[3])
				};
				case "t":
					this.s.th = op[1];
					return {
						k: "thread",
						chat: op[1]
					};
				case "i": return {
					k: "in",
					chat: this.s.th,
					who: op[1] || this.s.th,
					t: this.text(op[2])
				};
				case "o": return {
					k: "out",
					chat: this.s.th,
					t: this.text(op[1])
				};
				case "m": return {
					k: "missed",
					who: op[1]
				};
				case "r": return {
					k: "call",
					who: op[1]
				};
				case "u": return { k: "hang" };
				case "b": return {
					k: "bg",
					id: op[1]
				};
				case "s": return {
					k: "show",
					list: op[1]
				};
				case "c":
					this.s.v[`clue_${op[1]}`] = 1;
					return {
						k: "clue",
						id: op[1]
					};
				case "h": return {
					k: "sense",
					id: op[1]
				};
				case "p": return {
					k: "pause",
					n: op[1]
				};
				case "x":
					this.apply(op[1]);
					break;
				case "g":
					this.go(op[1]);
					break;
				case "e":
					this.s.done = op[1];
					this.s.v.end = op[1];
					break;
				case "f": {
					const hit = op[1].find(([c]) => !c || test(c, this.s.v));
					if (hit) {
						this.trace?.(hit[1]);
						this.s.st.push([hit[1], 0]);
					}
					break;
				}
			}
		}
		throw new Error(`${this.story.id}: endless loop at "${this.s.nd}"`);
	}
	choose(i) {
		if (!this.pending) throw new Error("no choice is open");
		const o = this.pending[3][i];
		const t = this.text(o.t);
		this.s.st[this.s.st.length - 1][1]++;
		this.pending = null;
		this.s.q.push(o.k === "msg" ? {
			k: "out",
			chat: this.s.th,
			t
		} : o.k === "say" ? {
			k: "say",
			who: "me",
			ex: "",
			t
		} : {
			k: "act",
			t
		});
		if (o.fx) this.apply(o.fx);
		this.trace?.(o.b);
		this.s.st.push([o.b, 0]);
	}
};
// tools/lib.ts
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const STORIES = join(ROOT, "content", "stories");
const CATEGORIES = [
	"",
	"Open curtains",
	"Hotel balconies",
	"Rooftop nights",
	"Daring dresses",
	"Glass elevators",
	"The watcher across the street",
	"Midnight swims",
	"Modelling for an artist",
	"Private photo shoots",
	"Burlesque nights",
	"Masked balls",
	"A secret online persona",
	"A private show for one",
	"Anonymous dares by text",
	"Secret dare clubs",
	"Truth or dare",
	"A stranger's challenge at a bar",
	"Dares between rivals",
	"Lost bets",
	"Casino forfeits",
	"Dares against the clock",
	"Party dares",
	"Swapped identities",
	"Sneaking in where she shouldn't be",
	"Couples' dares",
	"Double or nothing",
	"\"I know what you did\"",
	"Someone saw her",
	"The lost phone",
	"Her secret persona discovered",
	"A blackmailer she trusts",
	"A blackmailer she wants",
	"A rival with a secret",
	"The perfect bluff",
	"Turning the tables",
	"Two blackmailers",
	"Blackmailing the blackmailer",
	"Setting a trap",
	"The secret deal",
	"The unmasking"
];
const themeOf = (cat) => cat <= 13 ? "exhibitionism" : cat <= 26 ? "dares" : "blackmail";
/** content/stories/c02/r01-eleventh-floor  ->  c02r01 */
function describeDir(dir) {
	const d = resolve(dir);
	const m = /c(\d\d)[\\/]r(\d\d)-([a-z0-9-]+)$/.exec(d);
	return m ? {
		id: `c${m[1]}r${m[2]}`,
		dir: d,
		slug: m[3]
	} : null;
}
function findStories() {
	const out = [];
	if (!existsSync(STORIES)) return out;
	for (const c of readdirSync(STORIES).sort()) {
		const cd = join(STORIES, c);
		if (!/^c\d\d$/.test(c) || !statSync(cd).isDirectory()) continue;
		for (const r of readdirSync(cd).sort()) {
			const f = describeDir(join(cd, r));
			if (f && existsSync(join(f.dir, "story.txt"))) out.push(f);
		}
	}
	return out;
}
const read = (dir, name) => ({
	name,
	text: readFileSync(join(dir, name), "utf8")
});
function loadStory(f) {
	const names = readdirSync(f.dir).filter((n) => /^\d+[a-z0-9_-]*\.txt$/.test(n));
	names.sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
	const echo = existsSync(join(f.dir, "echo.txt")) ? read(f.dir, "echo.txt") : void 0;
	return {
		...parseStory(f.id, read(f.dir, "story.txt"), names.map((n) => read(f.dir, n)), echo),
		files: names
	};
}
/** All words a player can see in a line, across every inline variant. */
function plain(t) {
	return t.replace(/\{name\}/g, "Name").replace(/\{\s*(?:not\s+)?[A-Za-z_][^{}?|]*\?/g, " ").replace(/\{~/g, " ").replace(/[{}|*_]/g, " ");
}
function countWords(t) {
	const m = plain(t).match(/[A-Za-z0-9À-ɏ€$£%]+(?:['’.,:-][A-Za-z0-9À-ɏ]+)*/g);
	return m ? m.length : 0;
}
function opText(op) {
	switch (op[0]) {
		case "n":
		case "o": return op[1];
		case "i": return op[2];
		case "d": return op[3];
		case "q": return op[1];
		default: return "";
	}
}
/** Visits every op below a block, with nested reply bodies and {if} branches. */
function walk(story, block, visit) {
	story.blocks[block].forEach((op, i) => {
		visit(op, block, i);
		if (op[0] === "q") op[3].forEach((o) => walk(story, o.b, visit));
		if (op[0] === "f") op[1].forEach(([, b]) => walk(story, b, visit));
	});
}
function wordsBelow(story, block) {
	let n = 0;
	walk(story, block, (op) => {
		n += countWords(opText(op));
		if (op[0] === "q") for (const o of op[3]) n += countWords(o.t);
	});
	return n;
}
const storyWords = (story) => Object.values(story.nodes).filter((n) => n[1] >= 0).reduce((a, n) => a + wordsBelow(story, n[0]), 0);
/** Small deterministic random generator. */
function rng(seed) {
	let a = seed >>> 0;
	return () => {
		a = a + 0x6d2b79f5 >>> 0;
		let t = a;
		t = Math.imul(t ^ t >>> 15, t | 1);
		t ^= t + Math.imul(t ^ t >>> 7, t | 61);
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
// tools/validate.ts
const LIMITS = {
	words: 1e4,
	playWords: 3e3,
	chaptersMin: 5,
	chaptersMax: 10,
	choices: 25,
	endings: 6,
	cast: 4,
	twists: 2,
	routes: 3,
	routeWords: 1500,
	routeChoices: 4,
	chat: 25,
	talk: 40,
	variants: 5,
	callbacks: 4
};
const EXPLICIT = /\b(nipples?|breasts|cock|cocks|dick|pussy|clit|clitoris|penis|vagina|genitals?|orgasms?|orgasmic|erections?|cum|cumming|ejaculat\w*|masturbat\w*|blowjob|handjob|fuck(?:ed|ing)? (?:me|you|her|him)|moans?|moaning|moaned|crotch|groin|areola|topless|nude|nudes|nudity|panties|lingerie|thong)\b/i;
const VIOLENCE = /\b(rape[ds]?|rapist|raping|molest\w*|groped?|groping)\b/i;
const MINORS = /\b(child|children|kid|kids|teen|teens|teenage|teenager|teenagers|schoolgirls?|schoolboys?|underage|toddler|infant|high school|little girl|little boy|young girl|young boy)\b/i;
/** words of exposure and pressure, counted per 1000 words */
const PRESSURE = /\b(star(?:e|es|ed|ing)|gaz(?:e|es|ed|ing)|laugh\w*|giggl\w*|whistl\w*|jeer\w*|blush\w*|humiliat\w*|asham\w*|shame\w*|embarrass\w*|bare|barefoot|strap\w*|hem|zip\w*|hook|hooks|thighs?|knees?|kneel\w*|knelt|shoulders?|skin|expos\w*|everyone|everybody|crowd|audience|watch\w*|spotlight|obey\w*|obedien\w*|orders?|ordered|beg|begs|begged|begging|please|sorry|apolog\w*|trembl\w*|shak(?:e|es|ing)|judg\w*|points?|pointed|pointing|priced?|bid|bids|bidding|sold|verdict|burn\w*|scarlet|goosebumps|gooseflesh|undress\w*|unbutton\w*|unhook\w*|cling\w*|clung|wet|soaked|slip\w*|naked\w*|on display|look at (?:you|her|me)|looking at (?:you|her)|looks at you|looked at you)\b/gi;
/** phrase -> how often one story may use it */
const TIRED = [
	[
		/breath (?:that )?you (?:didn't|did not|hadn't) (?:know|realise|realize)/gi,
		0,
		"a breath you didn't know you were holding"
	],
	[
		/shivers? (?:down|up|runs)/gi,
		1,
		"shiver down your spine"
	],
	[
		/\belectric(?:ity)?\b/gi,
		2,
		"electric"
	],
	[
		/\bsmirk(?:s|ed|ing)?\b/gi,
		4,
		"smirk"
	],
	[
		/the air between you/gi,
		1,
		"the air between you"
	],
	[
		/something (?:in \w+ \w+ )?(?:shifts|flickers|changes) (?:in|behind|across)/gi,
		2,
		"something shifts in his..."
	],
	[
		/\b(?:heart|pulse) (?:is )?(?:hammer|pound|rac|quicken|skip|thud)\w*/gi,
		3,
		"heart hammers / pulse races"
	],
	[
		/testament to/gi,
		0,
		"testament to"
	],
	[
		/tapestry of/gi,
		0,
		"tapestry of"
	],
	[
		/cat and mouse/gi,
		0,
		"cat and mouse"
	],
	[
		/little did (?:you|she|he)/gi,
		0,
		"little did you know"
	],
	[
		/(?:isn't|is not|not) a question/gi,
		1,
		"it isn't a question"
	],
	[
		/\bfor the first time (?:all|that) (?:night|evening)/gi,
		1,
		"for the first time all night"
	],
	[
		/\bhangs? in the air/gi,
		1,
		"hangs in the air"
	],
	[
		/\btime (?:seems to )?(?:slows?|stops?|stands still)/gi,
		1,
		"time slows"
	],
	[
		/\bthe silence (?:stretches|between)/gi,
		2,
		"the silence stretches"
	],
	[
		/\bchuckle[sd]?\b/gi,
		2,
		"chuckle"
	],
	[
		/\blet(?:s|ting)? out a breath/gi,
		1,
		"lets out a breath"
	],
	[
		/\bfull of secrets\b/gi,
		1,
		"full of secrets"
	],
	[
		/\bplaying with fire\b/gi,
		1,
		"playing with fire"
	],
	[
		/\bchampagne\b/gi,
		8,
		"champagne"
	],
	[
		/\bvelvet\b/gi,
		6,
		"velvet"
	]
];
const LEX = {
	exhibitionism: /\b(watch\w*|seen|sees|see you|eyes|gaze\w*|star(?:e|es|ed|ing)|look(?:s|ed|ing)?|visible|window\w*|curtain\w*|audience|crowd|spotlight\w*|light\w*|lit|camera\w*|lens|photograph\w*|photo\w*|dress\w*|gown|mask\w*|stage|perform\w*|danc\w*|pose\w*|posing|public|notic\w*|display\w*|expos\w*|bare|mirror\w*|glass|reveal\w*|show\w*|portrait|sitter|model\w*|follower\w*|viewer\w*|stream\w*|undress\w*|silhouette\w*|applau\w*|balcon\w*|swim\w*|zip\w*|strap\w*|shoulder\w*|veil\w*|paint\w*)\b/gi,
	dares: /\b(dar(?:e|es|ed|ing)|bet|bets|wager\w*|challeng\w*|forfeit\w*|rules?|game|games|play(?:s|ed|er|ers|ing)?|win|wins|won|winn\w*|lose|loses|losing|lost|loser|double|stake\w*|clock|seconds?|minutes?|deadline|task\w*|truth|refus\w*|risk\w*|caught|catch|card|cards|dice|chip|chips|odds|luck\w*|score\w*|round|rounds|turn|turns|prove\w*|brave|nerve\w*|chicken|coward\w*|quit|fold|raise\w*|swap\w*|pretend\w*|sneak\w*|midnight)\b/gi,
	blackmail: /\b(recording\w*|blackmail\w*|photo\w*|picture\w*|footage|video\w*|film\w*|proof|evidence|secret\w*|leak\w*|send|sends|sent|price|pay|pays|paid|payment|money|demand\w*|deal|deals|expos\w*|cop(?:y|ies)|negatives?|leverage|record\w*|file|files|envelope\w*|silence|threat\w*|delete\w*|publish\w*|know|knows|knew|truth|lie|lies|lied|lying|liar|unknown|anonymous|bluff\w*|trap\w*|unmask\w*|hid(?:e|es|den|ing)|name|names|reputation|ruin\w*|trust\w*|betray\w*|phone|message\w*|screenshot\w*|owe\w*|ledger|tape\w*|confess\w*|forg(?:ery|eries|ed|er|ers)|contract\w*|signature\w*|ransom\w*|extort\w*)\b/gi
};
function costs(story, block) {
	const exits = /* @__PURE__ */ new Map();
	const put = (k, n) => {
		const o = exits.get(k);
		if (o === void 0 || n < o) exits.set(k, n);
	};
	let cost = 0;
	for (const op of story.blocks[block]) {
		if (op[0] === "g") {
			put(op[1], cost);
			return {
				fall: 1e400,
				exits
			};
		}
		if (op[0] === "e") {
			put("$end", cost);
			return {
				fall: 1e400,
				exits
			};
		}
		if (op[0] === "q") {
			let fall = 1e400;
			for (const o of op[3]) {
				const c = costs(story, o.b), w = countWords(o.t);
				for (const [k, n] of c.exits) put(k, cost + w + n);
				fall = Math.min(fall, w + c.fall);
			}
			if (fall === 1e400) return {
				fall,
				exits
			};
			cost += fall;
		} else if (op[0] === "f") {
			let fall = op[1].some(([c]) => c === "") ? 1e400 : 0;
			for (const [, b] of op[1]) {
				const c = costs(story, b);
				for (const [k, n] of c.exits) put(k, cost + n);
				fall = Math.min(fall, c.fall);
			}
			if (fall === 1e400) return {
				fall,
				exits
			};
			cost += fall;
		} else cost += countWords(opText(op));
	}
	return {
		fall: cost,
		exits
	};
}
function check(f, opts = {}) {
	const { story, notes, problems, where } = loadStory(f);
	const errors = problems.map((p) => `${p.at}  ${p.msg}`);
	const warnings = [];
	const err = (m) => {
		if (errors.length < 80) errors.push(m);
	};
	const warn = (m) => {
		if (warnings.length < 40) warnings.push(m);
	};
	const rep = {
		id: f.id,
		title: story.title,
		ok: false,
		errors,
		warnings,
		words: 0,
		minPlay: 0,
		avgPlay: 0,
		choices: 0,
		chapters: story.chapters.length,
		endings: story.endings.length,
		routes: {},
		minChapters: 0,
		minChoices: 0,
		plays: 0
	};
	const BEFORE = "c01 c14 c27 c02 c15 c28 c03 c16 c29 c04 c17 c30 c05 c18 c31 c06 c19 c32 c07 c20 c33 c08 c21 c34 c09 c22 c35 c10 c23 c36".split(" ").map((x) => x + "r02");
	const hard = Number(story.id.slice(4)) >= 2 && !BEFORE.includes(story.id);
	let four = 0;
	for (const k of [
		"title",
		"tagline",
		"mood",
		"setting"
	]) if (!story[k]) err(`story.txt  missing "${k}:"`);
	for (const k of ["premise", "opening"]) if (!notes[k]) err(`story.txt  missing "${k}:"`);
	if (!story.themes.length) err("story.txt  missing \"themes:\"");
	else if (!story.themes.includes(themeOf(story.cat))) err(`story.txt  category ${story.cat} (${CATEGORIES[story.cat]}) belongs to "${themeOf(story.cat)}", so themes: must contain it`);
	if (story.cast.length < LIMITS.cast) err(`story.txt  needs at least ${LIMITS.cast} characters, has ${story.cast.length}`);
	const full = story.cast.filter((c) => (c.motive ?? "").length > 8 && (c.secret ?? "").length > 8 && c.motive !== "-" && c.secret !== "-");
	if (full.length < LIMITS.cast) err(`story.txt  at least ${LIMITS.cast} characters need their own motive and secret, only ${full.length} have both`);
	for (const c of story.cast) if (!(c.age >= 25)) err(`story.txt  ${c.name} is ${c.age}: everyone must be 25 or older`);
	if (story.endings.length < LIMITS.endings) err(`story.txt  needs at least ${LIMITS.endings} endings, has ${story.endings.length}`);
	if (!story.endings.some((e) => e.hidden)) err("story.txt  mark at least one hard-to-find ending with * before its id");
	if (story.routes.length < LIMITS.routes) err(`story.txt  needs at least ${LIMITS.routes} routes, has ${story.routes.length}`);
	if (story.clues.length < 4) err(`story.txt  needs at least 4 clues, has ${story.clues.length}`);
	if (notes.twists.length < LIMITS.twists) err(`story.txt  needs at least ${LIMITS.twists} twists, has ${notes.twists.length}`);
	if (story.chapters.length < LIMITS.chaptersMin) err(`needs at least ${LIMITS.chaptersMin} chapters`);
	for (const [i, c] of story.chapters.entries()) {
		const at = where.get(`chapter ${i}`);
		if (c.show.length > 3) err(`${at}  at most 3 characters on screen`);
	}
	const labels = Object.keys(story.nodes);
	const main = labels.filter((l) => story.nodes[l][1] >= 0);
	const extra = labels.filter((l) => story.nodes[l][1] < 0);
	const cost = /* @__PURE__ */ new Map();
	for (const l of labels) {
		const c = costs(story, story.nodes[l][0]);
		cost.set(l, c);
		for (const k of c.exits.keys()) if (k !== "$end" && !story.nodes[k]) err(`${where.get(l)}  "${l}" jumps to "${k}", which does not exist`);
		if (c.fall !== 1e400) err(`${where.get(l)}  "${l}" can run off its end: finish every path with "-> label" or "!end id"`);
	}
	for (const l of extra) for (const k of cost.get(l).exits.keys()) if (k !== "$end" && story.nodes[k] && story.nodes[k][1] >= 0) err(`${where.get(l)}  echo "${l}" must not jump into the story`);
	const seen = /* @__PURE__ */ new Set();
	const stack = story.start ? [story.start] : [];
	while (stack.length) {
		const l = stack.pop();
		if (seen.has(l) || !cost.has(l)) continue;
		seen.add(l);
		for (const k of cost.get(l).exits.keys()) if (k !== "$end") stack.push(k);
	}
	for (const l of main) if (!seen.has(l)) err(`${where.get(l)}  nothing leads to "${l}"`);
	for (const t of notes.twists) {
		if (!story.nodes[t.node]) err(`story.txt  twist node "${t.node}" does not exist`);
		if (t.planted.length < 2) err(`story.txt  twist "${t.node}" needs at least 2 planted nodes`);
		for (const p of t.planted) if (!story.nodes[p]) err(`story.txt  twist "${t.node}": planted node "${p}" does not exist`);
	}
	rep.words = storyWords(story);
	if (rep.words < LIMITS.words) err(`only ${rep.words} words, needs ${LIMITS.words}`);
	let chat = 0, talk = 0, variants = 0, calls = 0, nameUses = 0, longest = 0;
	const reads = /* @__PURE__ */ new Map(), writes = /* @__PURE__ */ new Map(), values = /* @__PURE__ */ new Map();
	const note = (m, k, chap) => {
		(m.get(k) ?? m.set(k, /* @__PURE__ */ new Set()).get(k)).add(chap);
	};
	const readExpr = (src, chap) => {
		try {
			compileExpr(src, (n, v) => {
				note(reads, n, chap);
				if (v) (values.get(n) ?? values.set(n, /* @__PURE__ */ new Set()).get(n)).add(v);
			});
		} catch {}
	};
	const readInline = (t, chap) => {
		for (const m of t.matchAll(/\{([^{}?|~]+)\?/g)) {
			variants++;
			readExpr(m[1], chap);
		}
		variants += (t.match(/\{~/g) ?? []).length;
		nameUses += (t.match(/\{name\}/g) ?? []).length;
		if ((t.match(/\{/g) ?? []).length !== (t.match(/\}/g) ?? []).length) err(`unbalanced { } in: "${t.slice(0, 70)}"`);
	};
	const texts = [];
	const allText = [];
	for (const l of labels) {
		const [b, chap] = story.nodes[l];
		if (chap >= 0) rep.routes[story.nodes[l][2]] = (rep.routes[story.nodes[l][2]] ?? 0) + wordsBelow(story, b);
		walk(story, b, (op) => {
			const t = opText(op);
			if (t) {
				texts.push({
					t,
					chap,
					label: l
				});
				allText.push(t);
				readInline(t, chap);
				longest = Math.max(longest, countWords(t));
			}
			if (op[0] === "i" || op[0] === "o") {
				if (chap >= 0) chat++;
			}
			if (op[0] === "d" && chap >= 0) talk++;
			if (op[0] === "n" && chap >= 0 && /["“]/.test(t)) talk++;
			if (op[0] === "m" || op[0] === "r") calls++;
			if (op[0] === "x") for (const [k] of op[1]) note(writes, k, chap);
			if (op[0] === "c") note(writes, `clue_${op[1]}`, chap);
			if (op[0] === "f") {
				for (const [c] of op[1]) if (c) {
					readExpr(c, chap);
					variants++;
				}
			}
			if (op[0] === "q") {
				if (chap >= 0) {
					rep.choices++;
					if (op[3].length >= 4) four++;
				}
				for (const o of op[3]) {
					texts.push({
						t: o.t,
						chap,
						label: l
					});
					allText.push(o.t);
					readInline(o.t, chap);
					if (o.c) readExpr(o.c, chap);
					for (const [k] of o.fx ?? []) note(writes, k, chap);
					if (countWords(o.t) > 22) warn(`${where.get(l)}  long reply button (${countWords(o.t)} words): "${o.t.slice(0, 60)}..."`);
				}
				if (op[1] && countWords(op[1]) > 30) warn(`${where.get(l)}  long choice prompt`);
			}
			if (op[0] === "n" && countWords(t) > 95) warn(`${where.get(l)}  paragraph of ${countWords(t)} words, split it for a phone screen`);
			if ((op[0] === "i" || op[0] === "o") && countWords(t) > 45) warn(`${where.get(l)}  chat message of ${countWords(t)} words, too long for a text`);
		});
	}
	if (hard && four < rep.choices * .6) err(`only ${four} of ${rep.choices} choices have four replies, needs 60 of 100`);
	if (rep.choices < LIMITS.choices) err(`only ${rep.choices} choice points, needs ${LIMITS.choices}`);
	if (chat < LIMITS.chat) err(`only ${chat} chat messages, needs ${LIMITS.chat}`);
	if (talk < LIMITS.talk) err(`only ${talk} dialogue lines, needs ${LIMITS.talk}`);
	if (nameUses < 5) err(`uses {name} only ${nameUses} times, needs 5 or more`);
	if (nameUses > 90) warn(`uses {name} ${nameUses} times, that is a lot`);
	if (variants < LIMITS.variants) err(`only ${variants} replay variations ({~a|b}, {flag ? a | b}, {if}), needs ${LIMITS.variants}`);
	for (const r of story.routes) {
		const w = rep.routes[r.id] ?? 0;
		if (w < LIMITS.routeWords) err(`route "${r.id}" has only ${w} words of its own (mark its nodes ":: label @${r.id}"), needs ${LIMITS.routeWords}`);
		let q = 0;
		for (const l of main) if (story.nodes[l][2] === r.id) walk(story, story.nodes[l][0], (op) => {
			if (op[0] === "q") q++;
		});
		if (q < LIMITS.routeChoices) err(`route "${r.id}" has only ${q} choices of its own, needs ${LIMITS.routeChoices}`);
	}
	const auto = /* @__PURE__ */ new Set([
		...METERS,
		"run",
		"campaign",
		"end",
		...Object.keys(story.vary)
	]);
	let callbacks = 0;
	for (const [k, chaps] of reads) {
		if (auto.has(k)) continue;
		const w = writes.get(k);
		if (!w) {
			err(`condition uses "${k}" but nothing ever sets it`);
			continue;
		}
		if ([...chaps].some((c) => c < 0 || [...w].some((x) => x >= 0 && x !== c))) callbacks++;
	}
	if (callbacks < LIMITS.callbacks) err(`only ${callbacks} choices are remembered in a later chapter, needs ${LIMITS.callbacks} (set a flag, test it later)`);
	const unused = [...writes.keys()].filter((k) => !reads.has(k) && !auto.has(k) && !k.startsWith("clue_"));
	if (unused.length) warn(`set but never used (use them later or remove them): ${unused.join(", ")}`);
	if (unused.length > 12) err(`${unused.length} flags are set but never used: let characters remember them, or remove them`);
	for (const [k, vals] of Object.entries(story.vary)) for (const v of values.get(k) ?? []) if (!vals.includes(v)) err(`"${k}=${v}" is not one of the vary values (${vals.join(", ")})`);
	for (const v of values.get("end") ?? []) if (!story.endings.some((e) => e.id === v)) err(`echo.txt  condition uses ending "${v}", which does not exist`);
	const cluesUsed = new Set([...writes.keys()].filter((k) => k.startsWith("clue_")).map((k) => k.slice(5)));
	for (const c of story.clues) if (!cluesUsed.has(c.id)) err(`clue "${c.id}" is never given to the player (!clue ${c.id})`);
	if (story.start && story.nodes[story.start]) {
		const dist = /* @__PURE__ */ new Map([[story.start, 0]]);
		const open = /* @__PURE__ */ new Set([story.start]);
		let best = 1e400;
		while (open.size) {
			let l = "", d = 1e400;
			for (const x of open) if (dist.get(x) < d) {
				d = dist.get(x);
				l = x;
			}
			open.delete(l);
			for (const [k, n] of cost.get(l)?.exits ?? []) if (k === "$end") best = Math.min(best, d + n);
			else if (cost.has(k) && d + n < (dist.get(k) ?? 1e400)) {
				dist.set(k, d + n);
				open.add(k);
			}
		}
		rep.minPlay = best === 1e400 ? 0 : best;
		if (rep.minPlay < LIMITS.playWords) err(`the shortest playthrough has ${rep.minPlay} words, needs ${LIMITS.playWords}`);
	}
	if (!story.hook) err("echo.txt  needs a \":: hook\" node that throws her into this story in Secret Mode");
	else {
		const w = wordsBelow(story, story.nodes.hook[0]);
		if (w < 60) err(`echo.txt  the hook has ${w} words, needs 60-200`);
	}
	if (story.echoes.length < 4) err(`echo.txt  needs at least 4 echoes (":: echo_name {if end=...}"), has ${story.echoes.length}`);
	for (const [l] of story.echoes) {
		let q = 0;
		walk(story, story.nodes[l][0], (op) => {
			if (op[0] === "q") q++;
		});
		if (!q) err(`echo.txt  "${l}" needs a choice`);
	}
	for (const e of story.endings) if (story.echoes.filter(([, c]) => {
		try {
			return !c || !!compileExpr(c)({ end: e.id });
		} catch {
			return false;
		}
	}).length + story.echoes.filter(([, c]) => c.includes("end=") === false).length < 1) err(`echo.txt  no echo fits the ending "${e.id}"`);
	for (const { t, label } of texts) {
		const p = plain(t);
		let m = EXPLICIT.exec(p);
		if (m) err(`${where.get(label)}  too explicit: "${m[0]}" in "${p.slice(Math.max(0, m.index - 30), m.index + 40).trim()}"`);
		m = VIOLENCE.exec(p);
		if (m) err(`${where.get(label)}  not allowed: "${m[0]}"`);
		m = MINORS.exec(p);
		if (m) err(`${where.get(label)}  no minors, not even mentioned: "${m[0]}" in "${p.slice(Math.max(0, m.index - 30), m.index + 40).trim()}"`);
	}
	const body = allText.map(plain).join("\n");
	for (const [re, max, label] of TIRED) {
		const n = (body.match(re) ?? []).length;
		if (n > max) err(`tired phrase "${label}" used ${n} times, allowed ${max}: rewrite`);
	}
	const dashes = (body.match(/[—–]/g) ?? []).length;
	if (dashes / (rep.words / 1e3) > 5) err(`${dashes} dashes (—) is ${(dashes / (rep.words / 1e3)).toFixed(1)} per 1000 words, allowed 5: use full stops and commas`);
	const sent = /* @__PURE__ */ new Map();
	for (const s of body.split(/(?<=[.!?])\s+|\n/)) {
		const k = s.trim().toLowerCase();
		if (countWords(k) >= 7) sent.set(k, (sent.get(k) ?? 0) + 1);
	}
	const reps = [...sent].filter(([, n]) => n > 1);
	if (reps.length > 6) err(`${reps.length} long sentences appear more than once, e.g. "${reps[0][0].slice(0, 70)}"`);
	else for (const [s, n] of reps) warn(`repeated ${n}x: "${s.slice(0, 80)}"`);
	const byChap = /* @__PURE__ */ new Map();
	for (const x of texts) if (x.chap >= 0) byChap.set(x.chap, `${byChap.get(x.chap) ?? ""} ${plain(x.t)}`);
	for (const th of story.themes) {
		if (!LEX[th]) continue;
		const d = (body.match(LEX[th]) ?? []).length / Math.max(1, countWords(body)) * 100;
		if (d < 1) err(`theme check: "${th}" is declared but the story is barely about it (${d.toFixed(1)} per 100 words)`);
	}
	const heat = [];
	for (const [c, t] of byChap) {
		const n = (t.match(PRESSURE) ?? []).length / Math.max(1, countWords(t)) * 1e3;
		heat.push(n.toFixed(0));
		if (Number(story.id.slice(4)) >= 2 && n < (hard ? 17 : 14)) err(`intensity: chapter "${story.chapters[c].title}" is too mild (${n.toFixed(0)} pressure words per 1000, needs ${hard ? 17 : 14}): put her on display, let it cost her something`);
	}
	if (process.argv.includes("--heat")) console.log(`heat ${story.id} ${heat.join(" ")}`);
	for (const [c, t] of byChap) if (story.themes.reduce((a, th) => a + (t.match(LEX[th]) ?? []).length, 0) / Math.max(1, countWords(t)) * 100 < 1.2) err(`theme check: chapter "${story.chapters[c].title}" is not clearly about ${story.themes.join(" / ")}`);
	if (opts.index) {
		const others = opts.index.filter((e) => e.id !== f.id);
		for (const c of story.cast) {
			const nm = c.name.replace(/["'“”‘’].*?["'“”‘’]/g, "").trim();
			if (c.art === "-" && !/\s/.test(nm)) continue;
			const hit = others.find((e) => e.cast.includes(c.name));
			if (hit && /\s/.test(nm)) err(`story.txt  the name "${c.name}" is already used in ${hit.id}`);
			const parts = nm.split(/\s+/);
			const first = parts[0], last = parts[parts.length - 1];
			const a = others.filter((e) => e.cast.some((n) => n.split(/\s+/)[0] === first));
			if (a.some((e) => e.id.slice(0, 3) === f.id.slice(0, 3))) err(`story.txt  first name "${first}" is already used in this category (${a.find((e) => e.id.slice(0, 3) === f.id.slice(0, 3)).id})`);
			else if (a.length >= 4) err(`story.txt  first name "${first}" is already used in ${a.length} stories, choose another`);
			if (parts.length > 1) {
				const b = others.filter((e) => e.cast.some((n) => n.split(/\s+/).pop() === last));
				if (b.length >= 3) err(`story.txt  surname "${last}" is already used in ${b.length} stories, choose another`);
			}
		}
		const same = others.find((e) => e.title.toLowerCase() === story.title.toLowerCase());
		if (same) err(`story.txt  the title is already used by ${same.id}`);
	}
	if (!problems.length && story.start && ![...cost.values()].some((c) => c.fall !== 1e400) && !errors.some((e) => e.includes("does not exist") || e.includes("is not in the"))) bots(story, rep, err, where, opts.plays ?? 6e3);
	else warn("bots did not play: fix the errors above first");
	rep.ok = errors.length === 0;
	return rep;
}
function bots(story, rep, err, where, maxPlays) {
	const optSeen = /* @__PURE__ */ new Map(), blockSeen = /* @__PURE__ */ new Set(), endSeen = /* @__PURE__ */ new Map();
	const allOpts = /* @__PURE__ */ new Map(), blockOwner = /* @__PURE__ */ new Map();
	for (const [l, [b, chap]] of Object.entries(story.nodes)) {
		if (chap < 0) continue;
		blockOwner.set(b, l);
		walk(story, b, (op) => {
			if (op[0] === "q") for (const o of op[3]) {
				allOpts.set(o.id, `${l}: "${o.t}"`);
				blockOwner.set(o.b, l);
			}
			if (op[0] === "f") {
				for (const [, x] of op[1]) if (story.blocks[x].length) blockOwner.set(x, l);
			}
		});
	}
	let total = 0, plays = 0;
	let minCh = 1e400, minQ = 1e400;
	const done = () => optSeen.size >= allOpts.size && blockSeen.size >= blockOwner.size && endSeen.size >= story.endings.length;
	for (; plays < maxPlays; plays++) {
		if (plays >= 80 && done()) break;
		const r = rng(plays * 7919 + 17);
		const mood = plays % 5, taste = Math.floor(r() * 4);
		let words = 0, q = 0, guard = 0;
		const run = new Run(story, {
			name: "Robin",
			seed: Math.floor(r() * 1e9),
			run: plays % 6 + 1
		});
		blockSeen.add(story.nodes[story.start][0]);
		run.trace = (b) => blockSeen.add(b);
		try {
			for (;;) {
				if (++guard > 6e3) {
					err(`a bot is stuck in a loop near "${run.s.nd}"`);
					return;
				}
				const b = run.next();
				if (b.k === "end") {
					endSeen.set(b.id, (endSeen.get(b.id) ?? 0) + 1);
					break;
				}
				if ("t" in b) {
					words += countWords(b.t);
					if (/[{}]|undefined|NaN|\s\|\s/.test(b.t) || !b.t) {
						err(`${where.get(run.s.nd)}  broken or empty text on screen: "${b.t.slice(0, 80)}"`);
						return;
					}
				}
				if (b.k === "choice") {
					q++;
					const raw = [b.prompt ?? "", ...b.opts.map((o) => o.t)].find((x, i) => /[{}]|undefined|NaN|\s\|\s/.test(x) || i > 0 && !x.trim());
					if (raw !== void 0) {
						err(`${where.get(run.s.nd)}  broken or empty text on a button or question: "${raw.slice(0, 80)}"`);
						return;
					}
					if (b.opts.length < 3) {
						err(`${where.get(run.s.nd)}  only ${b.opts.length} replies visible at "${b.prompt || b.opts[0]?.t}", must always be 3 or 4`);
						return;
					}
					let pick = b.opts[Math.floor(r() * b.opts.length)];
					if (mood < 2) pick = b.opts.reduce((a, o) => (optSeen.get(o.id) ?? 0) < (optSeen.get(a.id) ?? 0) ? o : a, pick);
					else if (mood === 2 && r() < .8) pick = b.opts[Math.min(taste, b.opts.length - 1)];
					optSeen.set(pick.id, (optSeen.get(pick.id) ?? 0) + 1);
					run.choose(pick.i);
				}
			}
		} catch (e) {
			err(`crash while playing: ${e.message}`);
			return;
		}
		total += words;
		minCh = Math.min(minCh, run.s.cc);
		minQ = Math.min(minQ, q);
	}
	rep.plays = plays;
	rep.avgPlay = Math.round(total / Math.max(1, plays));
	rep.minChapters = minCh;
	rep.minChoices = minQ;
	if (minCh < LIMITS.chaptersMin) err(`some playthroughs have only ${minCh} chapters, every playthrough needs ${LIMITS.chaptersMin}-${LIMITS.chaptersMax}`);
	if (minQ < 9) err(`some playthroughs have only ${minQ} choices, every playthrough needs 9 or more`);
	for (const e of story.endings) if (!endSeen.has(e.id)) err(`ending "${e.id}" was never reached in ${plays} bot plays`);
	for (const [id, t] of allOpts) if (!optSeen.has(id)) err(`reply never offered in ${plays} bot plays: ${t.slice(0, 90)}`);
	for (const [b, l] of blockOwner) if (!blockSeen.has(b)) {
		const first = story.blocks[b].map(opText).find(Boolean) ?? "";
		err(`${where.get(l)}  text never shown in ${plays} bot plays (condition cannot be true?): "${first.slice(0, 70)}"`);
	}
}
const INDEX = join(ROOT, "content", "index.json");
const readIndex = () => existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, "utf8")) : [];
if (process.argv[1]?.endsWith("validate.ts")) {
	const args = process.argv.slice(2);
	const all = args.includes("--all"), quiet = args.includes("--quiet");
	const index = readIndex();
	const list = all ? findStories() : args.filter((a) => !a.startsWith("--")).map((a) => {
		const f = describeDir(a);
		if (!f) {
			console.error(`${a}: folder must look like content/stories/c02/r01-some-story`);
			process.exit(2);
		}
		return f;
	});
	let failed = 0, words = 0;
	for (const f of list) {
		const r = check(f, { index });
		words += r.words;
		if (!r.ok) failed++;
		if (quiet && r.ok) continue;
		const routes = Object.entries(r.routes).map(([k, n]) => `${k || "shared"} ${n}`).join(", ");
		console.log(`${r.ok ? "PASS" : "FAIL"} ${r.id} "${r.title}"  words ${r.words} | shortest play ${r.minPlay} | average play ${r.avgPlay} | choices ${r.choices} (min ${r.minChoices} per play) | chapters ${r.chapters} (min ${r.minChapters} per play) | endings ${r.endings} | ${routes}`);
		for (const e of r.errors) console.log(`  ERROR ${e}`);
		if (!all) for (const w of r.warnings) console.log(`  warn  ${w}`);
	}
	if (all) console.log(`${list.length} stories, ${failed} failed, ${words} words`);
	process.exit(failed ? 1 : 0);
}
// tools/side-check.ts
const NEED = {
	words: 4e3,
	strictWords: 6e3,
	chapters: 3,
	choices: 10,
	endings: 3,
	cast: 3
};
function sideCheck({ home: HOME, letter, usage, strict, heat }) {
	const titleOf = (dir) => /^title:\s*(.*)$/m.exec(readFileSync(join(dir, "story.txt"), "utf8"))?.[1].trim().toLowerCase() ?? "";
	const stories = () => readdirSync(HOME).sort().map((n) => join(HOME, n)).filter((d) => statSync(d).isDirectory());
	function check(dir) {
		const errors = [], err = (m) => {
			errors.push(m);
		};
		const name = basename(dir), example = name.startsWith(`${letter}000-`);
		if (!new RegExp(`^${letter}\\d{3}-[a-z0-9-]+$`).test(name)) err(`the folder "${name}" must be named like ${letter}001-short-title`);
		if (!existsSync(join(dir, "story.txt"))) return {
			errors: [...errors, "story.txt is missing"],
			words: 0,
			title: name
		};
		const files = readdirSync(dir);
		const read = (n) => ({
			name: n,
			text: readFileSync(join(dir, n), "utf8")
		});
		const chapters = files.filter((n) => /^\d+[a-z0-9_-]*\.txt$/.test(n)).sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
		const { story, problems, where } = parseStory(name.slice(0, 4), read("story.txt"), chapters.map(read));
		for (const p of problems) err(`${p.at}  ${p.msg}`);
		for (const k of [
			"title",
			"tagline",
			"mood",
			"setting"
		]) if (!story[k]) err(`story.txt  missing "${k}:"`);
		if (!story.themes.length) err("story.txt  missing \"themes:\"");
		for (const c of story.cast) if (!(c.age >= 25)) err(`story.txt  ${c.name} must be 25 or older`);
		const other = readIndex().find((e) => e.title.toLowerCase() === story.title.toLowerCase());
		if (other) err(`story.txt  the main story ${other.id} already has this title`);
		for (const d of example ? [] : stories()) {
			if (d === dir || !existsSync(join(d, "story.txt"))) continue;
			if (basename(d).slice(0, 4) === name.slice(0, 4)) err(`the number ${name.slice(0, 4)} is used twice, also by ${basename(d)}`);
			if (titleOf(d) === story.title.toLowerCase()) err(`story.txt  ${basename(d)} already has this title`);
		}
		const spine = /* @__PURE__ */ new Map();
		if (strict && !example && !problems.length) craft(story).forEach(err);
		if (strict && !example) copied(dir, chapters, story.cast.map((c) => c.name)).forEach(err);
		const pictures = files.filter((n) => /\.(webp|png|jpe?g)$/i.test(n));
		if (pictures.length && !files.includes("picture.txt")) err("picture.txt is missing: say where the picture comes from");
		for (const p of pictures) if (statSync(join(dir, p)).size > 409600) err(`${p} is larger than 400 KB`);
		const said = story.chapters.map(() => "");
		let choices = 0, linked = true;
		for (const [label, [block, chap]] of Object.entries(story.nodes)) {
			const c = costs(story, block);
			if (c.fall !== 1e400) {
				linked = false;
				err(`${where.get(label)}  "${label}" must finish with "-> scene" or "!end ending"`);
			}
			for (const to of c.exits.keys()) if (to !== "$end" && !story.nodes[to]) {
				linked = false;
				err(`${where.get(label)}  "${label}" jumps to "${to}", which does not exist`);
			}
			walk(story, block, (op) => {
				const texts = [opText(op)];
				if (op[0] === "q") {
					choices++;
					texts.push(...op[3].map((o) => o.t));
				}
				if (chap >= 0) said[chap] += ` ${texts.map(plain).join(" ")}`;
				for (const t of texts.map(plain)) for (const [rule, why] of [
					[EXPLICIT, "too explicit"],
					[VIOLENCE, "not allowed"],
					[MINORS, "no minors, not even mentioned"]
				]) {
					const m = rule.exec(t);
					if (m) err(`${where.get(label)}  ${why}: "${m[0]}"`);
				}
			});
		}
		const words = storyWords(story);
		if (!example) {
			for (const [what, has, need] of [
				[
					"words",
					words,
					strict ? NEED.strictWords : NEED.words
				],
				[
					"chapters",
					story.chapters.length,
					NEED.chapters
				],
				[
					"choices",
					choices,
					NEED.choices
				],
				[
					"endings",
					story.endings.length,
					NEED.endings
				],
				[
					"characters",
					story.cast.length,
					NEED.cast
				]
			]) if (has < need) err(`only ${has} ${what}, needs ${need}`);
		}
		const heats = said.map((t) => (t.match(PRESSURE) ?? []).length / Math.max(1, countWords(t)) * 1e3);
		if (process.argv.includes("--heat")) console.log(`heat ${name} ${heats.map((h) => h.toFixed(0)).join(" ")}`);
		if (heat && !example) heats.forEach((h, i) => {
			if (h < heat) err(`chapter "${story.chapters[i].title}" is too mild (${h.toFixed(0)} pressure words per 1000, needs ${heat}): add a scene from INTENSITY.md, do not just sprinkle words`);
		});
		if (!story.start) err("there is no scene");
		else if (linked && !problems.length) play();
		return {
			errors,
			words,
			title: story.title
		};
		function play() {
			const ends = /* @__PURE__ */ new Set(), seen = /* @__PURE__ */ new Set([story.nodes[story.start][0]]);
			const N = 1500;
			for (let n = 0; n < N; n++) {
				const here = /* @__PURE__ */ new Set([story.nodes[story.start][0]]);
				const r = rng(n * 7919 + 17), run = new Run(story, {
					name: "Robin",
					seed: n + 1,
					run: n % 3 + 1
				});
				run.trace = (b) => {
					seen.add(b);
					here.add(b);
				};
				try {
					for (let step = 0;; step++) {
						if (step > 4e3) return err(`the story runs in a circle near "${run.s.nd}"`);
						const b = run.next();
						if (b.k === "end") {
							ends.add(b.id);
							for (const [l, [x]] of Object.entries(story.nodes)) if (here.has(x)) spine.set(l, (spine.get(l) ?? 0) + 1);
							break;
						}
						if ("t" in b && (!b.t || /[{}]|undefined|NaN/.test(b.t))) return err(`${where.get(run.s.nd)}  broken text: "${b.t.slice(0, 60)}"`);
						if (b.k === "choice") {
							if (b.opts.length < 3) return err(`${where.get(run.s.nd)}  only ${b.opts.length} replies can be seen, needs 3`);
							run.choose(b.opts[Math.floor(r() * b.opts.length)].i);
						}
					}
				} catch (e) {
					return err(`crash while playing: ${e.message}`);
				}
			}
			for (const e of story.endings) if (!ends.has(e.id)) err(`the ending "${e.id}" was never reached`);
			const some = Object.entries(story.nodes).filter(([l, [b]]) => !story.blocks[b].some((o) => o[0] === "e") && (spine.get(l) ?? 0) < N).length;
			if (strict && !example && some < 4) err(`every player sees the same scenes: only ${some} scenes (without the endings) depend on her choices, needs 4. Let choices lead to different events`);
			for (const [l, [b]] of Object.entries(story.nodes)) if (!seen.has(b)) err(`${where.get(l)}  the scene "${l}" was never reached`);
		}
	}
	/** Where a reply leads: the scene it jumps to, or '' if it falls through to the text below. */
	const leadsTo = (story, block) => {
		for (const o of story.blocks[block]) if (o[0] === "g" || o[0] === "e") return o[1];
		return "";
	};
	/** Is there a jump that only some earlier choice makes possible? */
	function earned(story, block, inside) {
		return story.blocks[block].some((o) => (o[0] === "g" || o[0] === "e") && inside || o[0] === "q" && o[3].some((x) => earned(story, x.b, inside || !!x.c)) || o[0] === "f" && o[1].some(([, b]) => earned(story, b, true)));
	}
	/** Does the story really branch, and is it written with a light hand? Limits measured on the main stories and Duet's. */
	function craft(story) {
		const out = [];
		let turns = 0, text = "";
		for (const [b] of Object.values(story.nodes)) walk(story, b, (op) => {
			text += ` ${plain(opText(op))}`;
			if (op[0] !== "q") return;
			text += ` ${op[3].map((o) => plain(o.t)).join(" ")}`;
			if (new Set(op[3].map((o) => leadsTo(story, o.b))).size > 1) turns++;
		});
		if (turns < 3) out.push(`only ${turns} choices lead to different scenes, needs 3: a choice that changes one paragraph and then goes on the same way is not a choice`);
		if (!Object.values(story.nodes).some(([b, chap]) => chap >= 0 && earned(story, b, false))) out.push("no path or ending depends on an earlier choice: put a jump inside {if flag}, or give a reply {if flag}, so that what she did before opens or closes a door");
		const per = (re) => (text.match(re) ?? []).length / Math.max(1, countWords(text)) * 1e3;
		for (const [what, re, max] of [
			[
				"words ending in -ly",
				/\b[a-z]{3,}ly\b/gi,
				12
			],
			[
				"exclamation marks",
				/!/g,
				8
			],
			[
				"\"straight\"",
				/\bstraight\b/gi,
				3
			],
			[
				"\"crimson\", \"scarlet\"",
				/\b(?:crimson|scarlet)\b/gi,
				1.5
			],
			[
				"\"flat\", \"dead\", \"sharp\", \"clean\", \"faint\", \"crisp\", \"plain\", \"raw\" together",
				/\b(?:flat|dead|sharp|clean|faint|crisp|plain|raw)\b/gi,
				4
			],
			[
				"\"ears\", \"cheeks\", \"face\", \"neck\", \"throat\", \"collarbone\" together",
				/\b(?:ears|cheeks?|face|neck|throat|collarbone)\b/gi,
				5
			]
		]) if (per(re) > max) out.push(`${what}: ${per(re).toFixed(1)} per 1000 words, at most ${max}. Write plainly`);
		return out;
	}
	/** The bare skeleton (scenes in order, their choices, where every reply leads) and its outline (how many ways lead out of each scene). */
	function skeleton(dir) {
		const read = (n) => ({
			name: n,
			text: readFileSync(join(dir, n), "utf8")
		});
		const names = readdirSync(dir).filter((n) => /^\d+[a-z0-9_-]*\.txt$/.test(n)).sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
		const { story } = parseStory("x001", read("story.txt"), names.map(read));
		const ids = Object.keys(story.nodes);
		const ways = [];
		return {
			bones: ids.map((l) => {
				let s = "";
				const to = /* @__PURE__ */ new Set();
				walk(story, story.nodes[l][0], (op) => {
					if (op[0] === "q") s += `q${op[3].map((o) => ids.indexOf(leadsTo(story, o.b))).join()}`;
					if (op[0] === "g") {
						s += `>${ids.indexOf(op[1])}`;
						to.add(op[1]);
					}
				});
				ways.push(to.size);
				return s;
			}).join("|"),
			outline: ways.filter((n) => n !== 1).join()
		};
	}
	/** Long sentences of a story, once each, and how many of them it says twice. */
	function sentences(dir, names) {
		const all = /* @__PURE__ */ new Set(), twice = [];
		for (const n of names) for (const line of readFileSync(join(dir, n), "utf8").split("\n")) {
			if (/^\s*(::|==|!|->|\{(?:if|elif|else|\/if)|\/\/)/.test(line)) continue;
			const body = line.trim().replace(/^[*?<>]\s*>?\s*/, "").replace(/^[a-z][a-z0-9_]*(?: \([a-z]+\))?:\s+/, "");
			for (const s of body.split(/(?<=[.!?])\s+/)) {
				const k = plain(s).toLowerCase().replace(/[^a-z0-9' ]/g, "").replace(/\s+/g, " ").trim();
				if (k.split(" ").length < 7) continue;
				if (all.has(k)) twice.push(k);
				else all.add(k);
			}
		}
		return {
			all,
			twice
		};
	}
	function copied(dir, names, cast) {
		const out = [], mine = sentences(dir, names), mineBones = skeleton(dir), twins = [], cousins = [];
		if (mine.twice.length > 4) out.push(`${mine.twice.length} long sentences are repeated inside the story, e.g. "${mine.twice[0].slice(0, 60)}"`);
		for (const d of stories()) {
			if (d === dir || !existsSync(join(d, "story.txt"))) continue;
			const other = skeleton(d);
			if (other.bones === mineBones.bones) twins.push(basename(d).slice(0, 4));
			else if (other.outline === mineBones.outline) cousins.push(basename(d).slice(0, 4));
			const theirs = sentences(d, readdirSync(d).filter((n) => /^\d+[a-z0-9_-]*\.txt$/.test(n))).all;
			const same = [...mine.all].filter((s) => theirs.has(s));
			if (same.length > 2) out.push(`${same.length} long sentences are the same as in ${basename(d)}, e.g. "${same[0].slice(0, 60)}": write them new`);
			const head = readFileSync(join(d, "story.txt"), "utf8");
			for (const n of cast) if (/\s/.test(n) && head.includes(`| ${n} |`)) out.push(`story.txt  the name "${n}" is already used in ${basename(d)}`);
		}
		if (cousins.length > 9) out.push(`same outline as ${cousins.slice(0, 5).join(", ")}: the story splits and joins in the same places. At most ten stories may share an outline`);
		if (twins.length) out.push(`same skeleton as ${twins.slice(0, 5).join(", ")}${twins.length > 5 ? ` and ${twins.length - 5} more` : ""}: the same scenes and choices in the same order. Build this story differently`);
		return out;
	}
	const args = process.argv.slice(2);
	const list = args.includes("--all") ? stories() : args.filter((a) => !a.startsWith("--")).map((a) => resolve(a));
	if (!list.length && !args.includes("--all")) {
		console.error(`usage: ${usage}`);
		process.exit(2);
	}
	let passed = 0, total = 0;
	for (const dir of list) {
		const r = check(dir);
		console.log(`${r.errors.length ? "FAIL" : "PASS"} ${basename(dir)} "${r.title}"  ${r.words} words`);
		for (const e of r.errors.slice(0, 40)) console.log(`  ${e}`);
		if (!r.errors.length) {
			passed++;
			total += r.words;
		}
	}
	if (list.length !== 1) console.log(`${passed} of ${list.length} stories pass, ${total} words`);
	process.exit(passed === list.length ? 0 : 1);
}
// tools/gemini-check.ts
const here = dirname(fileURLToPath(import.meta.url));
const own = join(here, "stories");
sideCheck({
	home: existsSync(own) ? own : join(here, "..", "..", "gemini", "stories"),
	letter: "g",
	usage: "node check.mjs stories/g001-short-title   or   --all",
	strict: true,
	heat: 14
});
export {};
