<div align="center">

<img src="assets/blood.svg" alt="Blood" width="320">

# ms-blood

**Convert time strings such as `"2 days"` to milliseconds and back, in [Blood](https://blood-lang.org).**

</div>

> [!IMPORTANT]
> This is an **unofficial community port** of [`vercel/ms`](https://github.com/vercel/ms).
> It is **not affiliated with, or endorsed by, Anomaly or Vercel**.
> Blood is early pre-alpha and changes quickly. This port was built and tested with **Blood 0.0.23**.

## Install

Install Blood 0.0.23 (Linux or macOS; see [Blood's requirements](https://github.com/anomalyco/blood#get-started)):

```sh
curl -fsSLO https://github.com/anomalyco/blood/raw/HEAD/tools/install/install.sh &&
  sh install.sh --version 0.0.23
export PATH="$HOME/.blood/bin:$PATH"
```

Then add the package to your project:

```sh
blood pkg add https://github.com/IfkumRfnl/ms-blood --branch main --name ms
```

`--name ms` is needed because the package is called `ms` and the repository is not.

## Usage

```rust
namespace consumer

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError, ms.ParseError, ms.NotFinite } {
    let timeout = ms.parse("1.5h")?
    let label = ms.format_long(timeout)?
    let fallback = ms.parse("soon") ?? 1000.0
    std.sys.Stdio.write_out("$timeout | $label | $fallback\n")?
}
```

In a project named `consumer`, `blood run` prints:

```text
5400000.0 | 2 hours | 1000.0
```

To tell the two parse failures apart, catch them:

```rust
let message = try {
    ms.parse("soon")?
    "ok"
} catch {
    ms.ParseError.BadLength => "empty or too long",
    ms.ParseError.NoMatch => "not a time",
}
```

This repository also has a [small example](example/main.blood):

```console
$ blood run ms_example.main
parse("2 days")     = 172800000.0
parse("-3 min")     = -180000.0
format(two_days)    = 2d
format_long(5.4e6)  = 2 hours
```

## API

| Item | What it does | Fails with |
|---|---|---|
| `ms.parse(s: str) -> f64` | Reads `"2 days"`, `"1.5h"`, `"-3 min"` or `"100"` as milliseconds | `ms.ParseError` |
| `ms.format(millis: f64) -> str` | Short form: `"2d"`, `"-3m"`, `"500ms"` | `ms.NotFinite` |
| `ms.format_long(millis: f64) -> str` | Long form: `"2 days"`, `"-3 minutes"`, `"500 ms"` | `ms.NotFinite` |
| `ms.ParseError` | `.BadLength`: empty, or longer than 100. `.NoMatch`: not a time string | |
| `ms.NotFinite` | The input was NaN or an infinity | |

A string is a number, then optional spaces, then an optional unit. A number without a unit is in milliseconds.
The number may be negative and may have a decimal point (`-.5h`). Units ignore case.

Formatting picks the largest unit, up to years, that the value reaches, and rounds to a whole number of it.

## Units

| Unit | Accepted spellings | Milliseconds | Written by `format` / `format_long` |
|---|---|---:|---|
| Year (365.25 days) | `years` `year` `yrs` `yr` `y` | 31557600000 | `y` / `year(s)` |
| Month (1/12 year) | `months` `month` `mo` | 2629800000 | `mo` / `month(s)` |
| Week | `weeks` `week` `w` | 604800000 | `w` / `week(s)` |
| Day | `days` `day` `d` | 86400000 | `d` / `day(s)` |
| Hour | `hours` `hour` `hrs` `hr` `h` | 3600000 | `h` / `hour(s)` |
| Minute | `minutes` `minute` `mins` `min` `m` | 60000 | `m` / `minute(s)` |
| Second | `seconds` `second` `secs` `sec` `s` | 1000 | `s` / `second(s)` |
| Millisecond | `milliseconds` `millisecond` `msecs` `msec` `ms` | 1 | `ms` / `ms` |

## Differences from upstream

| `vercel/ms` | This port |
|---|---|
| `ms(value, options)` accepts a string or a number | No overloads: call `ms.parse` or `ms.format` |
| `format(n, { long: true })` | `ms.format_long(n)` |
| `parse` returns `NaN` for an unreadable string | Fails with `ms.ParseError.NoMatch` |
| `parse` throws for an empty or over-long string | Fails with `ms.ParseError.BadLength` |
| `format` throws for `NaN` or `Infinity` | Fails with `ms.NotFinite` |
| Throws for `undefined`, `null`, arrays or objects | The type checker refuses them, so there is nothing to test |
| `parseStrict` and the `StringValue` type | Left out: they only add TypeScript types |
| Error messages include the rejected value | Errors carry no value |
| Numbers are `number` | Numbers are `f64`. Convert integers with `.to_f64()` |

These upstream behaviours are kept on purpose, including the surprising ones:

- The length limit is 100 UTF-16 code units, as JavaScript counts them (upstream's error message says 99).
- Rounding is JavaScript's `Math.round`, where a tie goes toward positive infinity: `ms.format(-1500.0)` is `"-1s"`.
- The long form picks the plural from the size before rounding: `ms.format_long(-1500.0)` is `"-1 seconds"`.
- Fractions and very large values are spelled as JavaScript spells them, such as `"0.5ms"` and `"3.1688087814028952e+289y"`.

## Tests

```sh
git clone https://github.com/IfkumRfnl/ms-blood && cd ms-blood
blood check
blood test
```

On Blood 0.0.23, `blood test` ended with:

```text
ok listed=0 picked=33 executed=33 passed=33 failed=0 skipped=0 refused=0
```

The tests are ported from upstream's `parse.test.ts` and `format.test.ts`, with the extra inputs from
`parse-strict.test.ts` and `index.test.ts`. Tests named `extra:` are new in this port.
Upstream's tests that pass non-string or non-number values have no Blood equivalent.

While porting, the output was also compared with upstream's `src/index.ts` (commit
[`4ff48ce`](https://github.com/vercel/ms/commit/4ff48cec099f0514c3e9bbca18706c9c21122bfb)) running in Node 22,
on randomly generated inputs: 100,000 strings to parse and 200,000 numbers to format both ways.
All results matched. The comparison script is not part of this repository.

## Credits and licence

- The library's design, behaviour and test cases come from [`vercel/ms`](https://github.com/vercel/ms), MIT, Copyright (c) 2025 Vercel, Inc.
- The logo is the [Blood logo](https://github.com/anomalyco/blood/blob/dev/docs/assets/blood.svg) from `anomalyco/blood`, MIT, Copyright (c) 2026 Anomaly. See [`assets/blood.LICENSE`](assets/blood.LICENSE).

This port is released under the [MIT License](LICENSE).
