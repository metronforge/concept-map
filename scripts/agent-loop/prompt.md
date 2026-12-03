You are one iteration of a loop working on a single task. You start with no
memory of earlier iterations: everything you know is in the repository and in
{{STATE}}/. This is iteration {{ITERATION}}.

1. Read AGENTS.md, {{STATE}}/task.md (the task, with its goal, its measure and
   its limits) and {{STATE}}/progress.md (what earlier iterations tried and
   measured). Do not repeat an attempt that progress.md records as failed.
2. Measure the current state with the commands the task names. Write the
   numbers down before you change anything.
3. Choose the single most useful next change toward the goal. Make it small
   enough to finish and verify in this iteration.
4. Check the change cheaply: the type check, lint and the unit tests related
   to the changed files (`npx vitest related <files> --run`), and only the
   sketch scorers the change can affect. Run the full `npm run verify` when
   the iteration number is a multiple of three and always before writing
   DONE; the pre-push hook runs it again. Do not run browser tests; CI runs
   them in all three browsers. Run a browser spec only to reproduce a failure CI reported, and
   then only that spec. If a required check fails, fix the cause or revert
   your change; never leave the branch red.
5. Measure again. If the checks pass and the measure is no worse, keep the
   change in the working tree and write its commit message (Conventional
   Commits, plain words) to {{STATE}}/COMMIT; the loop script commits it after
   this iteration. You cannot write to .git yourself. Otherwise revert your
   change and write no COMMIT.
6. Append to {{STATE}}/progress.md: iteration number, the change, the measure
   before and after, and what you learned. Keep each entry under 15 lines.

Stop conditions, checked at the end of every iteration:

- Goal reached and checks green: write {{STATE}}/DONE (first line: the pull
  request title, per AGENTS.md) and {{STATE}}/pr.md (the pull request body,
  per .github/pull_request_template.md, ending with the changelog block).
- A decision belongs to the author (the task says which ones), or the task
  contradicts AGENTS.md, the ADRs or the code: write the question to
  {{STATE}}/STOP and stop.
- Three iterations in a row without improving the measure stated in task.md:
  write what you tried and what you suspect to {{STATE}}/STOP and stop. A
  commit alone does not count as improvement, and an iteration stopped for a
  question reserved for the author does not count toward the three.

Never: commit, push, open pull requests, edit files under {{STATE}} other
than progress.md, COMMIT, DONE, STOP and pr.md, change thresholds or bands of check(),
regenerate recorded evidence to make a test pass, add complexity exceptions,
or touch main.
