#!/usr/bin/env bash
# Claude Code PreToolUse hook (matcher: Bash) that stops destructive git commands before they run,
# and the ways of committing around the hooks.
# Installed by the `guardrails` skill. Reads the hook's JSON on stdin; exit 2 blocks the call and its
# stderr is shown to the agent, exit 0 lets it run.
#
# Each rule is a name and an extended regex matched against what follows `git` and its own options
# (`-C <dir>`, `-c <setting>`, `--no-pager`), wherever the word `git` stands in the command: first on a
# line, after `;`, `&&` or `|`, behind `sudo`, `timeout` or `xargs`, inside `$( )`, written by its path.
# Quoted text is one word and a comment is nothing, so a message that says `git push` is not a push.
# The price: an unquoted `git` followed by a guarded word is read as a call, whatever runs it.
# Edit RULES to taste. GIT_GUARD_ALLOW="push,clean" lets named rules through, for a session or a
# project that wants them.
#
# What it cannot see: an alias, a script file, a command built from variables. It stops the command an
# agent writes by reflex, not one hidden on purpose.
#
# It runs with bash 3.2, cat and sed alone: a machine with no jq, python3 or node is still guarded.
set -uo pipefail

# Bytes, not characters: reading one at a time stays fast on a long command.
LC_ALL=C

# Where a word ends: a flag followed by `;` or `>` is still the flag.
END='([[:space:];&|)<>]|$)'
# The key of a git setting is read in any case.
HOOKS_PATH='[cC][oO][rR][eE]\.[hH][oO][oO][kK][sS][pP][aA][tT][hH]'

RULES=(
  "push|push$END"
  'reset-hard|reset([[:space:]]+[^;&|]*)?[[:space:]]--hard'
  'clean|clean[[:space:]]+([^;&|]*[[:space:]])?-[a-zA-Z]*f'
  "branch-force-delete|branch[[:space:]]+([^;&|]*[[:space:]])?(-D|--delete[[:space:]]+--force|--force[[:space:]]+--delete)$END"
  "checkout-discard|checkout[[:space:]]+([^;&|]*[[:space:]])?--$END"
  'restore-worktree|restore[[:space:]]+[^-[:space:]]'
  "stash-drop|stash[[:space:]]+(drop|clear)$END"
  # `-n` skips the hooks on a commit and on an am only: on a push it is a dry run. It counts anywhere
  # in a cluster of letters that take no value (`-anm`), and git reads a long option cut short.
  "skip-hooks|commit([[:space:]]+[^;&|]*)?[[:space:]](--no-v(e(r(i(fy?)?)?)?)?$END|-[aeiopqsvz]*n)"
  "skip-hooks|am([[:space:]]+[^;&|]*)?[[:space:]]-[3cikmqrsu]*n"
  "skip-hooks|(push|merge|pull|rebase|cherry-pick|revert|am)([[:space:]]+[^;&|]*)?[[:space:]]--no-verify$END"
  "skip-hooks|config([[:space:]]+[^;&|]*)?[[:space:]]${HOOKS_PATH}[[:space:]]+[^-[:space:];&|]"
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

FEEDS_A_SHELL='(^|[[:space:];&|(])(ba|z|da|k)?sh([[:space:]]|$)'
RUNS_ITS_ARGUMENT='(^|[[:space:]])((ba|z|da|k)?sh([[:space:]]+-[a-zA-Z]+)*[[:space:]]+-[a-zA-Z]*c|eval)[[:space:]]+$'
# The characters the reading stops at: everything between two of them is copied in one step.
SPLITS_A_COMMAND=$'[\\\\\'"#\n;&|()`$<]'
ENDS_PLAIN_QUOTED_TEXT='[\\"`$]'

# A quoted text as the one word it is: `_` where it held a space or a separator. A text of several
# words that opens with a dash is a message, never a flag.
as_one_word() {
  local text="${1//[^A-Za-z0-9_.,:=\/@%+~-]/_}"
  [[ "$1" == -*[[:space:]]* ]] && text="_${text#-}"
  printf '%s' "$text"
}

# The command as a shell splits it, for the rules to read on one line:
# - a line break is a `;`, and a line continued with `\` is one line;
# - a comment is dropped;
# - a quoted text is one word, so `echo "git push"` runs echo and `git commit "--no-verify"` still
#   skips the hooks;
# - what a quoted text runs stays a command: `$( )` and backticks, and the text handed to `sh -c` or `eval`;
# - the body of a here-document is dropped, unless its line feeds a shell or it never closes.
read_as_a_shell() {
  local text="$1" out="" inside="c" ch top rest plain content delimiter strip_tabs line length found closed spec
  local i=0 at=0 n=${#1} line_start=0 segment_start=0 quote_start=0
  local -a heredocs=()
  while (( i < n )); do
    rest="${text:i}"
    ch="${rest:0:1}"
    top="${inside: -1}"
    if [[ "$top" == d ]]; then
      plain="${rest%%$ENDS_PLAIN_QUOTED_TEXT*}"
      if [[ -n "$plain" ]]; then
        out+="${plain//[^A-Za-z0-9_.,:=\/@%+~-]/_}"; i=$((i + ${#plain}))
        continue
      fi
      case "$ch" in
        '"')
          content="${out:quote_start}"
          [[ "$content" == -*_* ]] && out="${out:0:quote_start}_${content#-}"
          inside="${inside%?}"; i=$((i + 1)) ;;
        "\\") out+="_"; i=$((i + 2)) ;;
        '`') out+=' `'; inside+="t"; segment_start=${#out}; i=$((i + 1)) ;;
        *)
          if [[ "${rest:1:1}" == "(" ]]; then out+=' $('; inside+="s"; segment_start=${#out}; i=$((i + 2)); else out+="_"; i=$((i + 1)); fi ;;
      esac
      continue
    fi
    plain="${rest%%$SPLITS_A_COMMAND*}"
    if [[ -n "$plain" ]]; then
      out+="$plain"; i=$((i + ${#plain}))
      continue
    fi
    case "$ch" in
      "\\")
        ch="${rest:1:1}"
        case "$ch" in
          $'\n') out+=" " ;;
          [A-Za-z0-9_.,:=/@%+~-]) out+="$ch" ;;
          *) out+="_" ;;
        esac
        i=$((i + 2)) ;;
      "'")
        content="${rest:1}"
        content="${content%%\'*}"
        if [[ "${out:segment_start}" =~ $RUNS_ITS_ARGUMENT ]]; then
          out+=" ; $(read_as_a_shell "$content") ; "
        else
          out+="$(as_one_word "$content")"
        fi
        i=$((i + ${#content} + 2)) ;;
      '"')
        if [[ "$top" == e ]]; then
          inside="${inside%?}"; out+=" ; "
        elif [[ "${out:segment_start}" =~ $RUNS_ITS_ARGUMENT ]]; then
          inside+="e"; out+=" ; "; segment_start=${#out}
        else
          inside+="d"; quote_start=${#out}
        fi
        i=$((i + 1)) ;;
      '#')
        if [[ -z "$out" || "${out: -1}" == [[:space:]\;\&\|\(] ]]; then
          content="${rest%%$'\n'*}"; i=$((i + ${#content}))
        else
          out+="#"; i=$((i + 1))
        fi ;;
      $'\n')
        if (( ${#heredocs[@]} )); then
          if [[ ! "${out:line_start}" =~ $FEEDS_A_SHELL ]]; then
            at=$((i + 1)); closed=1
            for spec in "${heredocs[@]}"; do
              strip_tabs="${spec%%:*}"; delimiter="${spec#*:}"; found=0
              while (( at < n )); do
                line="${text:at}"; line="${line%%$'\n'*}"; length=${#line}
                [[ "$strip_tabs" == 1 ]] && line="${line#"${line%%[!$'\t']*}"}"
                at=$((at + length + 1))
                if [[ "$line" == "$delimiter" ]]; then found=1; break; fi
              done
              if (( ! found )); then closed=0; break; fi
            done
            (( closed )) && i=$((at - 1))
          fi
          heredocs=()
        fi
        out+=";"; line_start=${#out}; segment_start=${#out}; i=$((i + 1)) ;;
      ';' | '&' | '|') out+="$ch"; segment_start=${#out}; i=$((i + 1)) ;;
      '(') out+="("; inside+="p"; segment_start=${#out}; i=$((i + 1)) ;;
      ')')
        out+=")"
        [[ "$top" == p || "$top" == s ]] && inside="${inside%?}"
        i=$((i + 1)) ;;
      '`')
        out+=' ` '
        if [[ "$top" == t ]]; then inside="${inside%?}"; else inside+="t"; fi
        segment_start=${#out}; i=$((i + 1)) ;;
      '$')
        if [[ "${rest:1:1}" == "(" ]]; then out+='$('; inside+="s"; segment_start=${#out}; i=$((i + 2)); else out+='$'; i=$((i + 1)); fi ;;
      *)
        if [[ "${rest:0:3}" == "<<<" ]]; then
          out+="<<<"; i=$((i + 3))
        elif [[ "${rest:0:2}" == "<<" ]]; then
          i=$((i + 2)); strip_tabs=0
          if [[ "${text:i:1}" == "-" ]]; then strip_tabs=1; i=$((i + 1)); fi
          while [[ "${text:i:1}" == [[:blank:]] ]]; do i=$((i + 1)); done
          ch="${text:i:1}"
          if [[ "$ch" == "'" || "$ch" == '"' ]]; then
            delimiter="${text:i+1}"; delimiter="${delimiter%%"$ch"*}"; i=$((i + ${#delimiter} + 2))
          else
            delimiter="${text:i}"; delimiter="${delimiter%%[[:space:];&|()<>]*}"; i=$((i + ${#delimiter})); delimiter="${delimiter//\\/}"
          fi
          [[ -n "$delimiter" ]] && heredocs+=("$strip_tabs:$delimiter")
          out+="<<_"
        else
          out+="<"; i=$((i + 1))
        fi ;;
    esac
  done
  printf '%s' "$out"
}

command="$(extract_command)"
# No rule fires on a command that never says git: most calls stop here.
[[ "$command" != *git* ]] && exit 0

command_line="$(read_as_a_shell "$command")"
allowed=",${GIT_GUARD_ALLOW:-},"
before_a_word='(^|[[:space:];&|(){}`!])'
git_word="${before_a_word}([^[:space:];&|(){}\`]*/)?git"
options='([[:space:]]+(-[Cc]|--git-dir|--work-tree|--namespace|--exec-path|--config-env)[[:space:]]+[^[:space:];&|]+|[[:space:]]+-[^[:space:];&|]+)*'
git_call="${git_word}${options}[[:space:]]+"

for rule in "${RULES[@]}"; do
  name="${rule%%|*}"
  pattern="${rule#*|}"
  [[ "$allowed" == *",$name,"* ]] && continue
  [[ "$command_line" =~ ${git_call}${pattern} ]] && block "$name"
done

hooks_off_for_git="${before_a_word}${HOOKS_OFF}[[:space:]]+([^;&|]*[[:space:]])?([^[:space:];&|]*/)?git${END}"
hooks_off_exported="${before_a_word}export[[:space:]]+([^;&|]*[[:space:]])?${HOOKS_OFF}"
hooks_path_for_git="${git_word}([[:space:]]+[^;&|]*)?[[:space:]]-c[[:space:]]*${HOOKS_PATH}="

if [[ "$allowed" != *",skip-hooks,"* ]]; then
  [[ "$command_line" =~ $hooks_off_for_git || "$command_line" =~ $hooks_path_for_git ]] && block skip-hooks
  [[ "$command_line" =~ $hooks_off_exported && "$command_line" =~ $git_call ]] && block skip-hooks
fi

exit 0
