# Draft a process from a Playwright run

The reporter, run format and draft command are experimental and outside [the language stability promise](https://github.com/metronforge/concept-map/blob/main/docs/adr/0042-language-stability.md). Use Playwright Test 1.63.0 or later. Its reporter supplies both locator subtitles and step parameters.

## Set up in three steps

1. Install `@metronforge/concept-map` and `zod` in your Playwright project. Add the reporter to your Playwright config. Install `@dagrejs/dagre` if you want to check the drawing.

   ```ts
   import { defineConfig } from "@playwright/test";

   export default defineConfig({
     reporter: [["list"], ["@metronforge/concept-map/playwright"]],
   });
   ```

2. To include page requests, use the automatic fixture in your test files. Run Playwright as usual. The reporter writes one JSON file per attempt, including retries. Pass `{ outputDir: "runs" }` as the second item in the reporter entry to change the default `concept-map-runs` folder. Add `expectedText: true` to record the text that assertions expect. Use it only if those texts are public.

   ```ts
   import { test as base } from "@playwright/test";
   import { recordRequests } from "@metronforge/concept-map/playwright";

   export const test = base.extend<{ capture: void }>({
     capture: [recordRequests, { auto: true }],
   });
   ```

3. Draft from one run file, review the result, and add the `requires` and `rule` clauses you want to test.

   ```sh
   npx concept-map draft concept-map-runs/default-sign-in-attempt-1.json -o sign-in.cmp
   npx concept-map check --all-orders sign-in.cmp
   ```

   Omit `-o` for standard output. Use `--force` to replace an existing draft.

## Shape the draft

Add `--rules rules.json` to hide events, name boxes or group consecutive test actions. Each group makes one box and one step. Its note lists the actions. Page requests between those actions appear after the group. An explicit group takes priority over an outermost `test.step` block.

```json
{
  "hide": ["GET /reset"],
  "names": { "GET /api/orders": "Orders API" },
  "groups": {
    "Sign in": {
      "box": "Sign-in form",
      "events": ["fill Email", "fill Password", "click Sign in"]
    }
  }
}
```

## What the file contains

Version 1 keeps the test title and status, actions and targets, relative times, failures, enclosing step titles, and available HTTP status codes. It names the assertion, such as `toBeDisabled`, numbers the different expected values of one target, and marks actions of hooks and fixtures before the test body. It leaves out typed and expected values, typed keys, file names, error text, headers, bodies, cookies, attachments, hosts, queries and fragments. Path segments become `…` if they cannot be percent-decoded, contain `@` after decoding, or are at least 16 characters long and contain only letters and digits. Segments of that length may also contain `- _ . ~ = + :` and are redacted when they contain a digit. Plain words joined by hyphens stay. Use the redacted path in a naming rule, for example `"POST /reset-password/…": "Password reset API"`. Text written by the author in test names, locators and step titles stays. Keep secrets out of those labels.

The reporter cannot tell which click caused a request. The fixture records only page `fetch` and XHR requests. Those arrows start at the page. The open step shows navigation. Requests made by the test start at the test. The fixture can read responses from the built-in `request` and `page.request` contexts. Playwright's reporter alone has no HTTP status for those calls, or for separately created request contexts. The draft marks unknown statuses without guessing an outcome. Mouse gestures without a target are only counted. Other unsupported actions, steps after the test body, and plain-value assertions in hooks are left out. A run with no recorded events gives a comment-only draft. The reporter warns once if it cannot record, and leaves the Playwright result alone.

## Replay a run on a written process

Draft starts with a run and writes a process you can edit. Experimental replay checks an observed run against a written process.

```sh
npx concept-map replay sign-in.cmp run.json --scenario "Sign in" --rules links.json -o observed.cmp
```

Replay uses the start, view, show list, and ends of the selected scenario. Omit
`--scenario` when the process has one scenario. Omit `-o` for the report alone.
A replay file uses the written process through a relative `use`. Replay writes
the file even when a linked step breaks the process. Use `--force` to replace an existing file.

Automatic links match labels, operation names and types, including draft names
such as `clickElement` and groups named for their outermost `test.step`. Page
requests use opened pages. Test actions use other performers. Explicit links win.

```json
{
  "hide": ["GET /health"],
  "steps": {
    "Fill the form": {
      "events": ["fill Email", "fill Password"],
      "call": "fill(page) by signInTest"
    },
    "Send the request": {
      "events": ["POST /api/login"],
      "call": "request(api) by page",
      "status": {
        "2xx": "outcome accepted",
        "401": "refused",
        "5xx": "outcome failed"
      }
    }
  }
}
```

Rules apply each time their events occur consecutively. Page requests between actions follow the group. An exact status wins over a class. Replay rejects overlapping rules and reports unmatched events.
Passed tests must reach an authored end and use every rule. Failed or timed-out tests stop at the recorded failure, show it as `actual`, and report how many rules had no events to match. Invalid calls are always errors.
The report names the event, time, and operation when a step breaks the process. Replay exits with 0 when the process allows it, 1 for a replay error, or 2 for wrong usage.
