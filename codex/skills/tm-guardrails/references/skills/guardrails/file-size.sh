#!/usr/bin/env bash
# Pre-commit check offered by the `guardrails` skill: fails when a staged file is over a ceiling of
# tokens and grew. An agent writes long files, and the next agent reads a long file in pieces.
# A token is counted as four bytes. A file that was already over the ceiling can still be edited, as
# long as the commit does not make it longer: the debt stops growing without blocking every commit.
#
# FILE_SIZE_MAX_TOKENS sets the ceiling for one run. Edit MAX_TOKENS, GENERATED and HOW_TO_SPLIT to the
# project. Each line of HOW_TO_SPLIT is `<extended regex of the path> => <how a file of that kind is
# split here>`, taken from the project's stack guide; the first that matches is printed.
set -uo pipefail

MAX_TOKENS="${FILE_SIZE_MAX_TOKENS:-6000}"
BYTES_PER_TOKEN=4

# Nobody splits a file a tool writes.
GENERATED='(^|/)(dist|build|out|node_modules|vendor|coverage|__snapshots__)/|(^|/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|poetry\.lock|go\.sum)$|\.(min\.js|min\.css|snap|map|lock)$'

HOW_TO_SPLIT=(
  '\.(test|spec)\.[a-z]+$ => keep one file per behavior under test, and move shared setup to a builder'
  '. => move one responsibility to a module of its own, and import it here'
)

tokens_of() {
  echo $(( ($1 + BYTES_PER_TOKEN - 1) / BYTES_PER_TOKEN ))
}

is_binary() {
  [[ "$(git diff --cached --numstat -- "$1")" == -* ]]
}

advice_for() {
  local entry
  for entry in "${HOW_TO_SPLIT[@]}"; do
    if [[ "$1" =~ ${entry%% => *} ]]; then
      printf '%s' "${entry#* => }"
      return
    fi
  done
}

over_the_ceiling=0

# A renamed file is measured against the path it had: moving a long file is not growing it.
while IFS= read -r -d '' status && IFS= read -r -d '' path; do
  was_at="$path"
  [[ "$status" == R* ]] && IFS= read -r -d '' path
  [[ "$path" =~ $GENERATED ]] && continue
  is_binary "$path" && continue
  staged="$(tokens_of "$(git cat-file -s ":$path")")"
  (( staged <= MAX_TOKENS )) && continue
  before="$(tokens_of "$(git cat-file -s "HEAD:$was_at" 2>/dev/null || echo 0)")"
  (( before > MAX_TOKENS && staged <= before )) && continue
  was=""
  (( before > 0 )) && was=" (it was ~$before)"
  printf '%s: ~%s tokens, over the ceiling of %s%s. To split it: %s.\n' "$path" "$staged" "$MAX_TOKENS" "$was" "$(advice_for "$path")" >&2
  over_the_ceiling=1
done < <(git diff --cached --name-status --find-renames --diff-filter=ACMR -z)

if (( over_the_ceiling )); then
  printf 'Split what is named above, or commit a change that leaves the file no longer than it was.\n' >&2
  exit 1
fi

exit 0
