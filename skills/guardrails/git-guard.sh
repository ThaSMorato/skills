#!/usr/bin/env bash
# Claude Code PreToolUse hook (matcher: Bash) that stops destructive git commands before they run,
# and the ways of committing around the hooks.
# Installed by the `guardrails` skill. Reads the hook's JSON on stdin; exit 2 blocks the call and its
# stderr is shown to the agent, exit 0 lets it run.
#
# Each rule is a name and an extended regex matched against what follows `git` and its own options
# (`-C <dir>`, `-c <setting>`, `--no-pager`), whatever variables are set before it. Edit RULES to taste. GIT_GUARD_ALLOW="push,clean" lets named rules through, for a
# session or a project that wants them.
set -uo pipefail

RULES=(
  'push|push([[:space:]]|$)'
  'reset-hard|reset([[:space:]]+[^;&|]*)?[[:space:]]--hard'
  'clean|clean[[:space:]]+([^;&|]*[[:space:]])?-[a-zA-Z]*f'
  'branch-force-delete|branch[[:space:]]+([^;&|]*[[:space:]])?(-D|--delete[[:space:]]+--force|--force[[:space:]]+--delete)([[:space:]]|$)'
  'checkout-discard|checkout[[:space:]]+([^;&|]*[[:space:]])?--([[:space:]]|$)'
  'restore-worktree|restore[[:space:]]+[^-[:space:]]'
  'stash-drop|stash[[:space:]]+(drop|clear)([[:space:]]|$)'
  # `-n` skips the hooks on a commit only: on a push it is a dry run. It may sit in a cluster (`-anm`).
  'skip-hooks|commit([[:space:]]+[^;&|]*)?[[:space:]](--no-verify|-[aeipoqsvz]*n[aeipoqsvz]*[mFCct]?)([[:space:]]|$)'
  'skip-hooks|(push|merge|pull|rebase|cherry-pick|revert|am)([[:space:]]+[^;&|]*)?[[:space:]]--no-verify([[:space:]]|$)'
  'skip-hooks|config([[:space:]]+[^;&|]*)?[[:space:]]core\.hooksPath[[:space:]]+[^-[:space:];&|]'
)

# A variable or a setting that switches the hooks off for one command, on a line that runs git.
HOOKS_OFF='(^|[[:space:];&|(])(HUSKY=0|SKIP=[^[:space:]]|core\.hooksPath=)'

REASON_DESTRUCTIVE="It can discard work or publish it, so it is the owner's call: tell the owner what you were trying to do and let them run it"
REASON_SKIP_HOOKS="It goes around the checks the hooks run: fix what the hook reports and commit again, or tell the owner why it cannot be fixed"

block() {
  local name="$1" reason="$REASON_DESTRUCTIVE"
  [[ "$name" == skip-hooks ]] && reason="$REASON_SKIP_HOOKS"
  printf 'This command was blocked by the guardrails hook (rule: %s). %s, or ask them to allow the rule with GIT_GUARD_ALLOW=%s.\n' "$name" "$reason" "$name" >&2
  exit 2
}

input="$(cat)"

extract_command() {
  if command -v jq >/dev/null 2>&1; then
    jq -r '.tool_input.command // empty' <<<"$input"
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c 'import json,sys; print(json.load(sys.stdin).get("tool_input",{}).get("command",""))' <<<"$input"
  elif command -v node >/dev/null 2>&1; then
    node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).tool_input?.command ?? ""))' <<<"$input"
  else
    sed -nE 's/.*"command"[[:space:]]*:[[:space:]]*"(([^"\\]|\\.)*)".*/\1/p' <<<"$input" | sed -E 's/\\"/"/g; s/\\\\/\\/g'
  fi
}

# Quoted text is data, not a command: `echo "git push"` runs echo.
strip_quoted() {
  sed -E "s/\"([^\"\\\\]|\\\\.)*\"//g; s/'[^']*'//g"
}

command_line="$(extract_command | strip_quoted)"
allowed=",${GIT_GUARD_ALLOW:-},"
git_call='(^|[;&|(]|&&|\|\|)[[:space:]]*([A-Za-z_][A-Za-z0-9_]*=[^[:space:]]*[[:space:]]+)*git([[:space:]]+-[Cc][[:space:]]+[^[:space:]]+|[[:space:]]+-[^[:space:]]+)*[[:space:]]+'

for rule in "${RULES[@]}"; do
  name="${rule%%|*}"
  pattern="${rule#*|}"
  [[ "$allowed" == *",$name,"* ]] && continue
  [[ "$command_line" =~ ${git_call}${pattern} ]] && block "$name"
done

if [[ "$allowed" != *",skip-hooks,"* && "$command_line" =~ $git_call && "$command_line" =~ $HOOKS_OFF ]]; then
  block skip-hooks
fi

exit 0
