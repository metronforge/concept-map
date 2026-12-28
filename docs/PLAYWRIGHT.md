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

2. To include page requests, use the automatic fixture in your test files. Run Playwright as usual. The reporter writes one JSON file per attempt, including retries. Pass `{ outputDir: "runs" }` as the second item in the reporter entry to change the default `concept-map-runs` folder. Add `expectedText: true` to record expected values and the text or number a failed check received. Use it only if both are public.

   ```ts
   import { test as base } from "@playwright/test";
   import { recordRequests } from "@metronforge/concept-map/playwright";

   export const test = base.extend<{ capture: void }>({
     capture: [recordRequests, { auto: true }],
   });
   ```

3. Draft from one run file, and review the result.

   ```sh
   npx concept-map draft concept-map-runs/default-sign-in-attempt-1.json -o sign-in.cmp
   npx concept-map check --all-orders sign-in.cmp
   ```

   Omit `-o` for standard output. Use `--force` to replace an existing draft.

   To draft a whole folder, run `npx concept-map draft concept-map-runs -o drafts` and read the list with the most steps first. Each rule must match at least one run, and `--force` replaces only the drafts drawn this time.

## Read and shape the draft

A box is what the test checks. The arrow to it shows the last action before the checks, and `+4` counts the actions before that one. The step lists them all. Equal checks lead back to the same box only when the run identifies every expected value. For styles and attributes the run names the property alone. Repeated checks with unknown values get separate numbered boxes. An arrow takes the name of a `test.step`, or `before the test` for hooks, if it covers all of their actions. A long stretch without checks also breaks where a form is sent. Such a box begins with `After:`. A test without assertions on the page uses the answers to its requests.

A note asks about a missing `await` when a check runs beside a later action (possibly on purpose with `Promise.all`), but the run cannot reveal an unawaited action or a check Playwright dropped when the test ended.

Add `--rules rules.json` to hide events, name targets or group consecutive test actions. A name rule takes an event or only its target. Use it for CSS locators.

```json
{
  "hide": ["GET /reset"],
  "names": { "locator('.c-row')": "Order row" },
  "groups": {
    "Sign in": { "events": ["fill Email", "fill Password", "click Sign in"] }
  }
}
```

## What the file contains

Version 1 keeps the test title and status, actions and targets, relative times, failures, enclosing step titles, and available HTTP status codes. It names the assertion, such as `toBeDisabled`, numbers the different expected values of one target, and marks actions of hooks and fixtures before the test body. It leaves out typed and expected values, typed keys, file names, error text, headers, bodies, cookies, attachments, hosts, queries and fragments. Path segments become `…` if they cannot be percent-decoded, contain `@` after decoding, or are at least 16 characters long and contain only letters and digits. Segments of that length may also contain `- _ . ~ = + :` and are redacted when they contain a digit. Plain words joined by hyphens stay. Use the redacted path in a naming rule, for example `"POST /reset-password/…": "Password reset API"`. Text written by the author in test names, locators and step titles stays. Keep secrets out of those labels.

The reporter cannot tell which click caused a request. Each step lists `fetch` and XHR requests from all pages and popups in the fixture's context and contexts opened later in the same browser. The fixture reads HTTP status from the built-in `request`, `page.request` and each recorded context's `request`. Separately created API request contexts have no recorded status. The fixture does not record requests from browsers or persistent contexts the test launches itself. Mouse gestures without a target are only counted. Other unsupported actions, steps after the test body, and plain-value assertions in hooks are left out. A run with no recorded events gives a comment-only draft. The reporter warns once if it cannot record, and leaves the Playwright result alone.

## Replay a run on a written process

Draft starts with a run and writes a process you can edit. Experimental replay checks an observed run against a process.

For a draft, pass a later run and the same rules. Replay follows its arrows and names the first step that the process does not have. A `requires` that you add to an operation is checked too.

The rest of this section is about a process that you write with your own entities.

```sh
npx concept-map replay sign-in.cmp run.json --scenario "Sign in" --rules links.json -o observed.cmp
```

Replay uses the start, view, show list, and ends of the selected scenario. Omit
`--scenario` when the process has one scenario. Omit `-o` for the report alone.
The file refers to the process with a relative `use`. Use `--force` to replace it.
An event without a link to your entities leaves no file.

A broken run still draws. A false `requires` shows the refusal and what the test did as `actual`.
For an unknown draft transition, the drawing shows an expected step beside the observed arrow and state.
If neither step can run, the drawing stops before the break. The end says where the run stopped or that it missed the process end.

Automatic links match labels, operation names and types, and groups named for
their outermost `test.step`. Page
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
Passed tests must reach an authored end and use every rule. Failed or timed-out tests report unused rules and stop at the recorded failure. A status linked as `refused` needs no `actual`.
If the failure itself was not recorded, replay stops after the last event without adding `actual`. An unfinished last step is allowed.
The report names the event, time, and operation when a step breaks the process. Replay exits with 0 when the process allows it, 1 for a replay error, or 2 for wrong usage.
