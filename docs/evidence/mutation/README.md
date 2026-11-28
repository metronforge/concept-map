# Mutation test report

This is the recorded `npm run test:mutation` output from package version
0.1.0. [run.txt](run.txt) records the command, dry run and test list.
Each source-file report lists surviving or uncovered mutants for that file:

- Model: [flow](model-flow.ts.txt), [frame](model-frame.ts.txt),
  [labels](model-labels.ts.txt), [path](model-path.ts.txt),
  [state](model-state.ts.txt).
- Render: [inline](render-inline.ts.txt), [panel](render-panel.ts.txt),
  [SVG](render-svg.ts.txt).

[scores.txt](scores.txt) records the final score table and report locations.
Run `npm run test:mutation` to produce a new report against the current code.
To reassemble the original log exactly, concatenate the files in this order:

```sh
cat run.txt model-flow.ts.txt model-frame.ts.txt model-labels.ts.txt \
  model-path.ts.txt model-state.ts.txt render-inline.ts.txt \
  render-panel.ts.txt render-svg.ts.txt scores.txt > mutation.txt
```
