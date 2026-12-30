#!/usr/bin/env bash
# Claude Code PreToolUse hook (matcher: Bash) that stops destructive git commands before they run,
# and the ways of committing around the hooks.
# Installed by the `guardrails` skill. Reads the hook's JSON on stdin; exit 2 blocks the call and its
# stderr is shown to the agent, exit 0 lets it run.
#
# Each rule is a name and an extended regex matched against what follows `git` and its own options
# (`-C <dir>`, `-c <setting>`, `--no-pager`), wherever in the command that `git` runs: on any line,
# after `;`, `&&`, `|`, `(`, `then` or `do`, behind `env` or `command`, with variables set before it.
# Edit RULES to taste. GIT_GUARD_ALLOW="push,clean" lets named rules through, for a session or a
# project that wants them.
#
# What it cannot see: a command inside a string another shell runs (`sh -c "git push"`), an alias, a
# script file. It stops the command an agent writes by reflex, not one hidden on purpose.
#
# It runs with bash, cat and sed alone: a machine with no jq, python3 or node is still guarded.
set -uo pipefail

# Where a word ends: a flag followed by `;` is still the flag.
END='([[:space:];&|)]|$)'

RULES=(
  "push|push$END"
  'reset-hard|reset([[:space:]]+[^;&|]*)?[[:space:]]--hard'
  'clean|clean[[:space:]]+([^;&|]*[[:space:]])?-[a-zA-Z]*f'
  "branch-force-delete|branch[[:space:]]+([^;&|]*[[:space:]])?(-D|--delete[[:space:]]+--force|--force[[:space:]]+--delete)$END"
  "checkout-discard|checkout[[:space:]]+([^;&|]*[[:space:]])?--$END"
  'restore-worktree|restore[[:space:]]+[^-[:space:]]'
  "stash-drop|stash[[:space:]]+(drop|clear)$END"
  # `-n` skips the hooks on a commit only: on a push it is a dry run. It may sit in a cluster (`-anm`).
  "skip-hooks|commit([[:space:]]+[^;&|]*)?[[:space:]](--no-verify|-[aeipoqsvz]*n[aeipoqsvz]*[mFCct]?)$END"
  "skip-hooks|(push|merge|pull|rebase|cherry-pick|revert|am)([[:space:]]+[^;&|]*)?[[:space:]]--no-verify$END"
  'skip-hooks|config([[:space:]]+[^;&|]*)?[[:space:]]core\.hooksPath[[:space:]]+[^-[:space:];&|]'
)

# A variable that switches the hooks off. It counts when it is set for the git call itself, or exported
# in a command that also runs git: `SKIP=flake8 pre-commit run` beside a `git status` skips nothing.
HOOKS_OFF='(HUSKY=0|SKIP=[^[:space:];&|]+)'

REASON_DESTRUCTIVE="It can discard work or publish it, so it is the owner's call: tell the owner what you were trying to do and let them run it"
REASON_SKIP_HOOKS="It goes around the checks the hooks run: fix what the hook reports and commit again, or tell the owner why it cannot be fixed"

block() {
  local name="$1" reason="$REASON_DESTRUCTIVE"
  [[ "$name" == skip-hooks ]] && reason="$REASON_SKIP_HOOKS"
  printf 'This command was blocked by the guardrails hook (rule: %s). %s, or ask them to allow the rule with GIT_GUARD_ALLOW=%s.\n' "$name" "$reason" "$name" >&2
  exit 2
}

input="$(cat)"

# With sed alone the command comes out as JSON wrote it: `\n` is still two characters.
json_unescaped() {
  local text kept_backslash=$'\002'
  text="$(cat)"
  text="${text//\\\\/$kept_backslash}"
  text="${text//\\n/$'\n'}"
  text="${text//\\t/ }"
  text="${text//\\\"/\"}"
  printf '%s' "${text//$kept_backslash/\\}"
}

extract_command() {
  if command -v jq >/dev/null 2>&1; then
    jq -r '.tool_input.command // empty' <<<"$input"
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c 'import json,sys; print(json.load(sys.stdin).get("tool_input",{}).get("command",""))' <<<"$input"
  elif command -v node >/dev/null 2>&1; then
    node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).tool_input?.command ?? ""))' <<<"$input"
  else
    sed -nE 's/.*"command"[[:space:]]*:[[:space:]]*"(([^"\\]|\\.)*)".*/\1/p' <<<"$input" | json_unescaped
  fi
}

# The body of a here-document is data, like quoted text: a commit message may say `git push`. One that
# feeds a shell is a script, and stays.
without_heredocs() {
  local line indent closing="" kept=""
  local opens='(^|[^<])<<-?[[:space:]]*["'\'']?([A-Za-z_][A-Za-z0-9_]*)'
  local feeds_a_shell='(^|[[:space:];&|(])(ba|z|da|k)?sh([[:space:]]|$)'
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ -n "$closing" ]]; then
      indent="${line%%[!$'\t']*}"
      [[ "${line#"$indent"}" == "$closing" ]] && closing=""
      continue
    fi
    kept+="$line"$'\n'
    # The opening is matched last: its capture is the closing word.
    [[ ! "$line" =~ $feeds_a_shell && "$line" =~ $opens ]] && closing="${BASH_REMATCH[2]}"
  done
  printf '%s' "$kept"
}

# Quoted text is data, not a command: `echo "git push"` runs echo. One quoted word is still that word:
# `git commit "--no-verify"` skips the hooks.
strip_quoted() {
  local word="[:space:];&|()<>"
  sed -E "s/\"([^\"\\\\$word]*)\"/\\1/g; s/'([^'$word]*)'/\\1/g; s/\"([^\"\\\\]|\\\\.)*\"//g; s/'[^']*'//g"
}

# One line, where each line break is a `;`: the rules stop at a separator, and a line is a command.
# Joined before the quotes are read, so a quoted text that spans lines is dropped whole.
as_one_line() {
  local text
  text="$(extract_command | without_heredocs)"
  text="${text//\\$'\n'/ }"
  strip_quoted <<<"${text//$'\n'/;}"
}

command_line="$(as_one_line)"
allowed=",${GIT_GUARD_ALLOW:-},"
starts='(^|[;&|(){`!])[[:space:]]*((env|command|exec|then|do|else|time)[[:space:]]+)*'
assigns='([A-Za-z_][A-Za-z0-9_]*=[^[:space:];&|]*[[:space:]]+)*'
options='([[:space:]]+-[Cc][[:space:]]+[^[:space:]]+|[[:space:]]+-[^[:space:]]+)*'
git_call="${starts}${assigns}git${options}[[:space:]]+"

for rule in "${RULES[@]}"; do
  name="${rule%%|*}"
  pattern="${rule#*|}"
  [[ "$allowed" == *",$name,"* ]] && continue
  [[ "$command_line" =~ ${git_call}${pattern} ]] && block "$name"
done

hooks_off_for_git="${starts}${assigns}${HOOKS_OFF}[[:space:]]+${assigns}git${END}"
hooks_off_exported="${starts}export[[:space:]]+([^;&|]*[[:space:]])?${HOOKS_OFF}"
hooks_path_for_git="${starts}${assigns}git([[:space:]]+[^;&|]*)?[[:space:]]-c[[:space:]]*core\.hooksPath="

if [[ "$allowed" != *",skip-hooks,"* ]]; then
  [[ "$command_line" =~ $hooks_off_for_git || "$command_line" =~ $hooks_path_for_git ]] && block skip-hooks
  [[ "$command_line" =~ $hooks_off_exported && "$command_line" =~ $git_call ]] && block skip-hooks
fi

exit 0
