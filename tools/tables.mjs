// Prints the lookup tables in ms.blood. Run it after changing a unit, and paste the result.
const units = {
  YEAR: "y yr yrs year years", MONTH: "mo month months", WEEK: "w week weeks", DAY: "d day days",
  HOUR: "h hr hrs hour hours", MINUTE: "m min mins minute minutes", SECOND: "s sec secs second seconds",
  ONE: "ms msec msecs",
};
const pack = (s) => [...s].reduce((k, c) => (k << 8n) | BigInt(c.charCodeAt(0)), 0n);
const entries = Object.entries(units).flatMap(([u, names]) => names.split(" ").map((n) => [pack(n), u, n]));
entries.push([0n, "ONE", ""]);

// A multiplier that sends every spelling to its own slot of 64.
const mask = (1n << 64n) - 1n;
let x = 0x9e3779b97f4a7c15n;
const next = () => { x ^= (x << 13n) & mask; x ^= x >> 7n; x ^= (x << 17n) & mask; return x | 1n; };
let magic, slots;
do {
  magic = next();
  slots = new Map(entries.map((e) => [Number(((e[0] * magic) & mask) >> 58n), e]));
} while (slots.size < entries.length);

const hex = (n) => "0x" + n.toString(16);
const rows = (xs, per) => xs.reduce((o, v, i) => o + (i % per ? " " : "\n    ") + v + ",", "") + "\n";
console.log(`priv const UNIT_HASH: u64 = ${hex(magic)}`);
const all = Array.from({ length: 64 }, (_, i) => slots.get(i));
// An empty slot holds a key no input can produce there.
console.log(`priv const UNIT_KEYS: [u64; 64] = [${rows(all.map((e) => hex(e ? e[0] : mask)), 4)}]`);
console.log(`priv const UNIT_SCALES: [f64; 64] = [${rows(all.map((e) => (e ? e[1] : "ONE")), 8)}]`);

const le = (s) => hex([...s].reduceRight((k, c) => (k << 8n) | BigInt(c.charCodeAt(0)), 0n));
const short = ["ms", "s", "m", "h", "d", "w", "mo", "y"];
const long = ["ms", "second", "minute", "hour", "day", "week", "month", "year"].flatMap((n, i) => [` ${n}`, i ? ` ${n}s` : ` ${n}`]);
console.log(`priv const SHORT: [u64; 8] = [${rows(short.map(le), 8)}]`);
console.log(`priv const SHORT_LEN: [u64; 8] = [${rows(short.map((s) => s.length), 8)}]`);
console.log(`priv const LONG: [u64; 16] = [${rows(long.map(le), 4)}]`);
console.log(`priv const LONG_LEN: [u64; 16] = [${rows(long.map((s) => s.length), 16)}]`);
