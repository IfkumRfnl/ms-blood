// The original this port is measured and checked against, pinned to one commit.
import path from "node:path";
import { fetchOnce } from "./harness.mjs";

const COMMIT = "4ff48cec099f0514c3e9bbca18706c9c21122bfb";
const to = path.join(import.meta.dirname, ".data/upstream.ts");

/** Downloads upstream's source once, to where `rival.mjs` and `fuzz.mjs` import it from. */
export const fetchUpstream = () => fetchOnce(`https://raw.githubusercontent.com/vercel/ms/${COMMIT}/src/index.ts`, to);
