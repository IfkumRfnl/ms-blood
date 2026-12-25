// The JavaScript side of the benchmark: the twin of main.blood, running upstream's own source.
import { readFileSync } from "node:fs";
import { parse, format } from "./.data/upstream.ts";

const [mode, stringsFile, numbersFile, passes] = process.argv.slice(2);
// Through JSON, so each string is a flat one of its own and not a slice of the file.
const strings = JSON.parse(JSON.stringify(readFileSync(stringsFile, "utf8").trim().split("\n")));
const numbers = readFileSync(numbersFile, "utf8").trim().split("\n").map(Number);
const long = { long: true };

if (mode === "verify") {
  const bits = new DataView(new ArrayBuffer(8));
  const out = strings.map((s) => {
    const v = parse(s);
    if (Number.isNaN(v)) return "7ff8000000000000";
    bits.setFloat64(0, v);
    return bits.getBigUint64(0).toString(16).padStart(16, "0");
  });
  for (const x of numbers) out.push(format(x), format(x, long), format(x), format(x, long));
  process.stdout.write(out.join("\n") + "\n");
} else {
  const ns = { parse: [], format: [], format_long: [], write: [] };
  let sum = 0;
  let chars = 0;
  for (let p = 0; p < Number(passes); p++) {
    const t0 = process.hrtime.bigint();
    for (const s of strings) sum += parse(s) || 0;
    const t1 = process.hrtime.bigint();
    for (const x of numbers) chars += format(x).length;
    const t2 = process.hrtime.bigint();
    for (const x of numbers) chars += format(x, long).length;
    const t3 = process.hrtime.bigint();
    let page = "";
    for (const x of numbers) page += format(x, long) + "\n";
    chars += Buffer.from(page).length;
    const t4 = process.hrtime.bigint();
    ns.parse.push(Number(t1 - t0));
    ns.format.push(Number(t2 - t1));
    ns.format_long.push(Number(t3 - t2));
    ns.write.push(Number(t4 - t3));
  }
  for (const [name, t] of Object.entries(ns)) {
    console.log(JSON.stringify({ name, ops: name === "parse" ? strings.length : numbers.length, ns: t }));
  }
  console.log(JSON.stringify({ name: "check", sum: String(sum), chars }));
}
