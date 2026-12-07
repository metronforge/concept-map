#!/usr/bin/env bash
# Run a coding agent in a loop on one GitHub issue, with a fresh context each
# time, until it writes DONE or STOP. State lives in .loop/<issue>/ (ignored by
# git). The agent never pushes; this script pushes the branch, which runs the
# pre-push checks, and opens a draft pull request.
#
#   scripts/agent-loop/run.sh <issue> [max-iterations]
#
# AGENT_CMD overrides the agent; it reads the prompt on stdin. Default:
#   codex exec --sandbox workspace-write \
#     -c sandbox_workspace_write.network_access=true -
# Network access is on because the Linux sandbox without it rejects
# socketpair, so spawnSync with piped stdio fails with EPERM (architecture
# tests, publint) although the code under test is fine.
set -euo pipefail

issue=${1:?usage: run.sh <issue> [max-iterations]}
max=${2:-30}
root=$(git rev-parse --show-toplevel)
state="$root/.loop/$issue"
branch="loop/issue-$issue"
agent=${AGENT_CMD:-codex exec --sandbox workspace-write -c sandbox_workspace_write.network_access=true -}
# LOOP_LIGHT=1: a second loop beside a heavy one. Lowest CPU and disk
# priority for this script and everything it starts, light checks in the
# prompt (scripts/agent-loop/light.md), pushes without the pre-push hook; CI
# on the draft pull request is the full check.
light=${LOOP_LIGHT:-}
push_flags=()
if [[ -n $light ]]; then
  renice -n 19 -p $$ >/dev/null 2>&1 || true
  ionice -c 3 -p $$ >/dev/null 2>&1 || true
  push_flags=(--no-verify)
  echo "Light mode: nice 19, light checks, push without the pre-push hook"
fi
export npm_config_ignore_scripts=true
export npm_config_cache=/tmp/concept-map-npm-cache

port=$((4324 + issue % 500))
while ! CONCEPT_MAP_TEST_PORT="$port" node -e '
  const net = require("node:net");
  const server = net.createServer();
  server.once("error", () => process.exit(1));
  server.listen(Number(process.env.CONCEPT_MAP_TEST_PORT), "127.0.0.1", () => server.close());
'; do
  port=$((port + 1))
done
export CONCEPT_MAP_TEST_PORT=$port
echo "Browser test port: $CONCEPT_MAP_TEST_PORT"

stop_test_server() {
  local pids
  pids=$(lsof -tiTCP:"$CONCEPT_MAP_TEST_PORT" -sTCP:LISTEN) || return 0
  echo "Stopping browser test server on port $CONCEPT_MAP_TEST_PORT"
  kill $pids
  for attempt in {1..50}; do
    if ! lsof -tiTCP:"$CONCEPT_MAP_TEST_PORT" -sTCP:LISTEN >/dev/null; then
      return 0
    fi
    sleep 0.1
  done
  echo "Browser test port $CONCEPT_MAP_TEST_PORT is still occupied" >&2
  return 1
}

mkdir -p "$state"
if [[ -n $(git status --porcelain) ]]; then
  stash_name="agent-loop issue $issue startup $(date -u '+%Y-%m-%dT%H:%M:%SZ')"
  git stash push -u -m "$stash_name" >>"$state/agent.log" 2>&1
  echo "Stashed startup changes: $(git stash list -1 --format='%gd %s')" | tee -a "$state/agent.log"
fi
gh issue view "$issue" --json title,body \
  --jq '"# " + .title + "\n\n" + .body' > "$state/task.md"
touch "$state/progress.md"
# A DONE is stale when its pull request was closed, or when the task changed
# after it (an answer appended to the issue for an open pull request).
issue_updated=$(date -d "$(gh issue view "$issue" --json updatedAt --jq .updatedAt)" +%s)
if [[ -f $state/DONE ]] && {
  [[ $issue_updated -gt $(stat -c %Y "$state/DONE") ]] || {
    [[ -z $(gh pr list --head "$branch" --state open --json number \
      --jq '.[0].number // empty') ]] &&
      [[ -n $(gh pr list --head "$branch" --state closed --json number \
        --jq '.[0].number // empty') ]]
  }
}; then
  mkdir -p "$state/previous"
  for file in DONE pr.md COMMIT; do
    if [[ -f $state/$file ]]; then mv "$state/$file" "$state/previous/$file"; fi
  done
fi

git fetch -q origin
if git rev-parse -q --verify "$branch" >/dev/null; then
  merged_head=$(gh pr list --head "$branch" --state merged \
    --json headRefOid --jq '.[0].headRefOid // empty')
  if [[ -z $(gh pr list --head "$branch" --state open --json number \
    --jq '.[0].number // empty') ]] &&
    [[ -n $merged_head ]] &&
    git merge-base --is-ancestor "$merged_head" "$branch"; then
    previous_branch="$branch-$(date -u '+%Y%m%d%H%M%S')"
    git branch -m "$branch" "$previous_branch"
    git switch -q -c "$branch" origin/main
  else
    git switch -q "$branch"
  fi
else
  git switch -q -c "$branch" origin/main
fi

immediate_exits=0
committed_since_push=0
for i in $(seq 1 "$max"); do
  if [[ -f $state/DONE || -f $state/STOP ]]; then break; fi
  echo "== iteration $i/$max ($(date '+%H:%M'))"
  started=$SECONDS
  prompt=("$root/scripts/agent-loop/prompt.md")
  [[ -n $light ]] && prompt+=("$root/scripts/agent-loop/light.md")
  if cat "${prompt[@]}" |
    sed -e "s|{{STATE}}|.loop/$issue|g" -e "s|{{ITERATION}}|$i|g" |
    bash -c "$agent" >>"$state/agent.log" 2>&1; then
    agent_status=0
  else
    agent_status=$?
    echo "   agent exited with $agent_status"
  fi
  elapsed=$((SECONDS - started))
  echo "   elapsed: ${elapsed}s"
  if ((agent_status != 0 && elapsed < 5)); then
    immediate_exits=$((immediate_exits + 1))
  else
    immediate_exits=0
  fi
  # The agent's sandbox keeps .git read-only, so the script commits for it.
  if [[ -s $state/COMMIT ]]; then
    git add -A
    if git commit -q -F "$state/COMMIT"; then
      echo "   committed: $(head -n 1 "$state/COMMIT")"
      committed_since_push=$((committed_since_push + 1))
      if ((committed_since_push == 3)); then
        stop_test_server || true
        if git push "${push_flags[@]}" -u origin HEAD >>"$state/agent.log" 2>&1; then
          echo "   pushed after 3 commits"
        else
          echo "   push failed after 3 commits; continuing (see $state/agent.log)"
        fi
        committed_since_push=0
      fi
    else
      echo "   commit refused (see the message above); changes left in the tree"
    fi
    rm -f "$state/COMMIT"
  fi
  if ((immediate_exits == 2)); then
    echo "Two immediate agent exits; stopping for a possible usage limit." > "$state/STOP"
  fi
done

if [[ -f $state/STOP ]]; then
  echo "Stopped for the author:"
  cat "$state/STOP"
  exit 2
fi
if [[ ! -f $state/DONE ]]; then
  echo "No DONE after $max iterations; see $state/progress.md"
  exit 1
fi

stop_test_server
git push "${push_flags[@]}" -u origin "$branch"
if [[ -n $(gh pr list --head "$branch" --state open --json number \
  --jq '.[0].number // empty') ]]; then
  gh pr edit "$branch" --body-file "$state/pr.md"
else
  gh pr create --draft --base main --head "$branch" \
    --title "$(head -n 1 "$state/DONE")" --body-file "$state/pr.md"
fi
