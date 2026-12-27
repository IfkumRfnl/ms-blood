// node bench/fuzz.mjs [CASES] [SEED]      random input through the port and the original, compared byte for byte
//
// Half of the cases are strings for `parse`, half are numbers for every way to format. A million by default.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { rng } from "./harness.mjs";
import { fetchUpstream } from "./upstream.mjs";

const [cases = 1_000_000, seed = 1] = process.argv.slice(2).map(Number);
const dir = import.meta.dirname;
const data = path.join(dir, ".data");
const exe = path.join(data, process.platform === "win32" ? "ms-fuzz.exe" : "ms-fuzz");
const file = path.join(data, "cases.json");

mkdirSync(data, { recursive: true });
await fetchUpstream();
const { parse, format } = await import("./.data/upstream.ts");
const blood = [process.env.BLOOD ?? "blood", "build", "ms_fuzz.main", "-o", exe].map((s) => `"${s}"`).join(" ");
execFileSync(blood, { cwd: path.dirname(dir), shell: true, stdio: ["ignore", "ignore", "inherit"] });

const rand = rng(seed);
const below = (n) => Math.floor(rand() * n);
const pick = (xs) => xs[below(xs.length)];
const many = (n, f) => Array.from({ length: n }, f).join("");
const bits = new DataView(new ArrayBuffer(8));

const units = ("ms msec msecs millisecond milliseconds s sec secs second seconds m min mins minute minutes " +
  "h hr hrs hour hours d day days w week weeks mo month months y yr yrs year years").split(" ");
// Characters next to the ones that count, and some that only look or fold like them.
const odd = [..."0189.-+ eExX_,:/@[`{\t\n\r\v\0\u007fSsMmKkZz", "\u00a0", "\u0131", "\u0660", "\u017f", "\u212a", "\uff11", "\u25b2", "\u{1f600}"];
const digits = (max) => many(below(max + 1), () => below(10));

function mutate(s) {
  const chars = [...s];
  for (let n = 1 + below(2); n > 0; n--) {
    const at = below(chars.length + 1);
    if (rand() < 0.4) chars.splice(at, 0, pick(odd));
    else if (rand() < 0.5) chars.splice(at, 1);
    else chars.splice(at, 1, pick(odd));
  }
  return chars.join("");
}

function string() {
  const kind = rand();
  if (kind < 0.05) return many(below(12), () => pick(odd));
  // Around the limit of 100 UTF-16 code units, which is not the number of bytes.
  if (kind < 0.1) return pick(["1", "", "-.5"]) + pick(odd).repeat(44 + below(60)) + pick(["", "h", " days"]);
  const max = rand() < 0.1 ? 60 : rand() < 0.3 ? 18 : 5;
  const number = digits(max) + (rand() < 0.5 ? "." + digits(max) : "");
  const unit = [...(rand() < 0.1 ? "" : pick(units))].map((c) => (rand() < 0.15 ? c.toUpperCase() : c)).join("");
  const s = (rand() < 0.2 ? "-" : "") + number + " ".repeat(pick([0, 0, 1, 1, 2, below(90)])) + unit;
  return rand() < 0.3 ? mutate(s) : s;
}

const sizes = [1, 1e3, 6e4, 36e5, 864e5, 6048e5, 26298e5, 315576e5];
/** The double `steps` places further from zero. */
function nudge(x, steps) {
  bits.setFloat64(0, x);
  bits.setBigUint64(0, BigInt.asUintN(64, bits.getBigUint64(0) + BigInt(steps)));
  return bits.getFloat64(0);
}

function number() {
  const kind = rand();
  const sign = rand() < 0.3 ? -1 : 1;
  if (kind < 0.01) return pick([0, -0, NaN, Infinity, -Infinity, Number.MAX_VALUE, Number.MIN_VALUE, 1e21, 1e-6, 1e-7]);
  if (kind < 0.15) {
    bits.setUint32(0, below(2 ** 32));
    bits.setUint32(4, below(2 ** 32));
    return bits.getFloat64(0);
  }
  // Ties between two counts, and the edges where a unit, a plural or a fourth digit begins.
  if (kind < 0.5) return sign * nudge(pick(sizes) * (below(2100) / 2), below(5) - 2);
  if (kind < 0.6) return sign * nudge(pick(sizes), below(5) - 2);
  const x = 10 ** (rand() * (kind < 0.7 ? 40 : 14) - 1);
  return sign * (kind < 0.85 ? Math.round(x) : Number(x.toFixed(below(8))));
}

const hex = (v) => {
  bits.setFloat64(0, v);
  return bits.getBigUint64(0).toString(16).padStart(16, "0");
};
function parsed(s) {
  let v;
  try { v = parse(s); } catch { return "BadLength"; }
  return Number.isNaN(v) ? "NoMatch" : hex(v);
}
function formatted(x) {
  if (!Number.isFinite(x)) return Array(4).fill("NotFinite").join("|");
  const [short, long] = [format(x), format(x, { long: true })];
  return [short, long, short, long].join("|");
}

const seen = {};
let done = 0;
let wrong = 0;
while (done < cases) {
  const half = Math.min(100_000, Math.ceil((cases - done) / 2));
  const strings = Array.from({ length: half }, string);
  const numbers = Array.from({ length: half }, number);
  // A -0 or a NaN would not survive JSON as a number.
  writeFileSync(file, JSON.stringify({ strings, bits: numbers.map((x) => BigInt("0x" + hex(x)).toString()) }));
  const got = execFileSync(exe, [file], { encoding: "utf8", maxBuffer: 1 << 30 }).split("\n");
  const want = [...strings.map(parsed), ...numbers.map(formatted), ""];
  if (got.length !== want.length) throw new Error(`${got.length} lines instead of ${want.length}`);
  for (let i = 0; i < half * 2; i++) {
    const kind = i >= half ? "formatted" : /^[NB]/.test(want[i]) ? want[i] : "parsed";
    seen[kind] = (seen[kind] ?? 0) + 1;
    if (got[i] === want[i]) continue;
    if (wrong++ < 20) console.log(`${JSON.stringify(strings[i] ?? String(numbers[i - half]))}\n  original  ${want[i]}\n  port      ${got[i]}`);
  }
  done += half * 2;
}
console.log(`${done} cases, ${wrong} differences (${Object.entries(seen).map(([k, n]) => `${k} ${n}`).join(", ")})`);
process.exit(wrong ? 1 : 0);
