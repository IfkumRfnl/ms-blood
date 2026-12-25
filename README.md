<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
  <img src="assets/banner-light.svg" alt="ms: time strings to milliseconds and back, in Blood" width="100%">
</picture>

[`vercel/ms`](https://github.com/vercel/ms) turns `"2 days"` into `172800000` and back. This is that library rebuilt in [Blood](https://blood-lang.org), with the same answers and none of the regex.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/bench-dark.svg">
  <img src="assets/bench-light.svg" alt="Benchmark: parse 8.3x, format 1.7x, format_long 2x and push_format_long 7.1x the speed of vercel/ms on Node" width="100%">
</picture>

Every run first checks that both versions give byte-identical results on the 200,000 benchmark inputs. If one differs, nothing is timed. [Method and raw numbers](bench/results.json), or run it yourself: `node bench/run.mjs`.

## Use it

```sh
blood pkg add https://github.com/IfkumRfnl/ms-blood --branch main --name ms
```

```rust
let timeout = ms.parse("1.5h") ?? 30_000.0
let page = std.bytes.Bytes.new()
page.push_str("timeout is ${ms.format_long(timeout)?}, or ${ms.format(timeout)?}\n")

// Writing many? Append to one buffer and skip the strings.
for elapsed in [840.0f64, 95_000.0, 172_800_000.0] {
    ms.push_format_long(mut page, elapsed)?
    page.push_byte('\n')
}
```

```text
timeout is 2 hours, or 2h
840 ms
2 minutes
2 days
```

| | |
|---|---|
| `ms.parse(s) -> f64` | `"1.5h"` to `5400000.0`. Fails with `ms.ParseError`: `.NoMatch`, or `.BadLength` for empty or over 100 characters |
| `ms.format(x) -> str` | `5400000.0` to `"2h"`. Fails with `ms.NotFinite` for NaN and infinities |
| `ms.format_long(x) -> str` | `5400000.0` to `"2 hours"` |
| `ms.push_format(mut out, x)`<br>`ms.push_format_long(mut out, x)` | The same text, appended to a `std.bytes.Bytes` |

Units, in any case, with or without a space: `ms` `s` `m` `h` `d` `w` `mo` `y`, and their longer spellings such as `msecs`, `hrs` and `minutes`. A bare number is milliseconds.

## Where the speed comes from

The first version of this port translated the JavaScript line by line. It formatted 40% *slower* than Node. So the design changed:

- **Parsing reads the bytes once.** No regex, no copies. Digits collect into an integer, and one division places the decimal point, correctly rounded.
- **Units are found by a perfect hash.** The letters pack into one 64-bit word, and one multiply and one lookup pick out the right one of 34 spellings.
- **Formatting happens in registers.** Below a year, a rounded count never has more than three digits. Sign, digits and unit fit in two machine words, which are written in one go.
- **Nothing touches the heap.** A [test](format_tests.blood) with an allocation budget of zero holds that line.

[DESIGN.md](DESIGN.md) has the details, and the few places where the API differs from the original.

---

An independent port, built and tested on Blood 0.0.23. The original is by [Vercel](https://github.com/vercel/ms). Both are [MIT](LICENSE).
