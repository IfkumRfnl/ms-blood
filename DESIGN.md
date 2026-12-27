# Design

Upstream: [`vercel/ms@4ff48ce`](https://github.com/vercel/ms/commit/4ff48cec099f0514c3e9bbca18706c9c21122bfb).

## What the original does, and what it costs

| Original | Cost | Here |
|---|---|---|
| One regex with named groups for the whole string | Match, capture object, two substrings | One pass over the bytes |
| `toLowerCase()`, then a `switch` over 34 strings | A new string and a chain of comparisons | Letters packed into a `u64`, one probe of a 64-slot perfect hash |
| `parseFloat` on the number | A general decimal parser | Integer digits and one exact division; the general parser only past 15 digits |
| `if` chain from years down to seconds | Hard-to-predict branches on mixed data | Count the units that fit, then index a table |
| Template strings | A string per part | Text assembled in two `u64`s |

## Why the shortcuts are exact

- **Numbers.** With up to 15 digits, the digits as an integer and the power of ten are both exact doubles. IEEE division of two exact values rounds once, so the result is the correctly rounded one `parseFloat` gives.
- **Three digits.** Counts are at most 999 ms, 60 s, 60 m, 24 h, 7 d, 4 w and 12 mo. Only milliseconds with a fraction, and 1000 years or more, take the general path.
- **Unit letters.** Setting bit `0x20` lower-cases a letter, and no other byte can become a letter that way.
- **The hash.** `tools/tables.mjs` searches for a multiplier that gives all 32 spellings of up to eight letters, and the empty unit, their own slot. The key is compared after the probe, so an unknown unit cannot slip through.

## What was measured

Nanoseconds per call on the benchmark corpus. `bench/results.json` holds the current run and names its machine:

| Version | parse | format | format_long | push_format_long |
|---|---:|---:|---:|---:|
| vercel/ms on Node 22 | 202 | 39 | 58 | 100 |
| Here, on Blood 0.0.25 | 26 | 23 | 24 | 14 |

The steps that led to the design were measured earlier on a faster machine, so compare them only with each other:

| Version | parse | format | format_long |
|---|---:|---:|---:|
| vercel/ms on Node 25 | 183 | 33 | 43 |
| 1. Line-by-line translation | 52 | 56 | 65 |
| 2. Bytes and integers, general integer printer | 27 | 30 | 33 |
| 3. Perfect hash and packed words | 22 | 19 | 22 |

Two later changes, old and new built with Blood 0.0.25 and run in turns on the machine of `bench/results.json`:

| Change | Effect |
|---|---|
| `text_of` stores its two words whole instead of byte by byte, and `js_number` pushes its zeros in one piece | format 23.7 to 23.0, format_long 25.8 to 24.5, push_format_long 14.5 to 13.9 |
| `eq_ignore_ascii_case` from `std` for the two units longer than eight letters | parse 2% slower, so the loop stays |

## How it is checked

- Upstream's own tests, ported, and more for behaviour that its regex and JavaScript's numbers imply.
- `node bench/fuzz.mjs` sends a million random cases through both programs and compares every line: strings close to the pattern and around the length limit, numbers around every unit, tie and plural, and random bits. Five seeds, five million cases, no difference.

## Differences from the original

| Original | Here |
|---|---|
| `ms(value, options)` takes a string or a number | `ms.parse`, `ms.format` and `ms.format_long` |
| `NaN` for a string it cannot read | Fails with `ms.ParseError.NoMatch` |
| Throws for an empty or over-long string | Fails with `ms.ParseError.BadLength` |
| Throws for `NaN` and infinities | Fails with `ms.NotFinite` |
| | `push_format` and `push_format_long` append to a buffer |

Kept on purpose, because callers may rely on them:

- The limit is 100 UTF-16 code units, although upstream's message says 99.
- Ties round toward positive infinity, so `-1500` is `"-1s"`.
- The plural follows the size before rounding, so `-1500` is `"-1 seconds"`.
- Fractions and huge numbers are spelled the way JavaScript spells them.
