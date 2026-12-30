#!/usr/bin/env bash
# Claude Code PreToolUse hook (matcher: Bash) that stops destructive git commands before they run,
# and the ways of committing around the hooks.
# Installed by the `guardrails` skill. Reads the hook's JSON on stdin; exit 2 blocks the call and its
# stderr is shown to the agent, exit 0 lets it run.
#
# Each rule is a name and an extended regex matched against what follows `git` and its own options
# (`-C <dir>`, `-c <setting>`, `--no-pager`), wherever the word `git` stands in the command: first on a
# line, after `;`, `&&` or `|`, behind `sudo`, `timeout` or `xargs`, inside `$( )`, written by its path.
# A rule reads one command at a time, so `.*` in it never crosses a `;`. After the regex a rule may say
# ` and <regex>`, which the same command must also match, and ` unless <regex>`, which lets it through.
# Quoted text is one word and a comment is nothing, so a message that says `git push` is not a push.
# The price: an unquoted `git` followed by a guarded word is read as a call, whatever runs it.
# Edit RULES to taste. GIT_GUARD_ALLOW="push,clean" lets named rules through, for a session or a
# project that wants them.
#
# What it cannot see: an alias, a script file, a command built from variables or from pieces of quoted
# text, one sent to another machine. It stops the command an agent writes by reflex, not one hidden
# on purpose.
#
# It runs with bash 3.2, cat and sed alone: a machine with no jq, python3 or node is still guarded.
set -uo pipefail

# Bytes, not characters: reading one at a time stays fast on a long command.
LC_ALL=C

# Where a word ends: a flag followed by `;` or `>` is still the flag.
END='([[:space:];&|)<>]|$)'
# The key of a git setting is read in any case.
HOOKS_PATH='[cC][oO][rR][eE]\.[hH][oO][oO][kK][sS][pP][aA][tT][hH]'
# git reads a long option cut short.
NO_VERIFY="--no-v(e(r(i(fy?)?)?)?)?$END"
FORCE="(-[a-zA-Z]*f[a-zA-Z]*|--f(o(r(ce?)?)?)?)$END"

RULES=(
  "push|push$END"
  "reset-hard|reset[[:space:]](.*[[:space:]])?--ha(rd?)?$END"
  # A dry run deletes nothing, whatever else it is given.
  "clean|clean[[:space:]](.*[[:space:]])?$FORCE unless [[:space:]](-[a-zA-Z]*n[a-zA-Z]*|--d[a-z-]*)$END"
  'branch-force-delete|branch[[:space:]](.*[[:space:]])?-[a-zA-Z]*D'
  "branch-force-delete|branch[[:space:]](.*[[:space:]])?(-[a-zA-Z]*d[a-zA-Z]*|--d(e(l(e(te?)?)?)?)?)$END and [[:space:]]$FORCE"
  "checkout-discard|checkout[[:space:]](.*[[:space:]])?--$END"
  # A restore rewrites the working tree unless it is told to touch the index alone.
  "restore-worktree|restore$END unless [[:space:]](--staged|-[a-zA-Z]*S[a-zA-Z]*)$END"
  "restore-worktree|restore[[:space:]](.*[[:space:]])?(--worktree|-[a-zA-Z]*W[a-zA-Z]*)$END"
  "stash-drop|stash[[:space:]]+(drop|clear)$END"
  # `-n` skips the hooks on a commit and on an am only: on a push it is a dry run. It counts anywhere
  # in a cluster of letters that take no value (`-anm`).
  "skip-hooks|commit[[:space:]](.*[[:space:]])?($NO_VERIFY|-[aeiopqsvz]*n)"
  'skip-hooks|am[[:space:]](.*[[:space:]])?-[3cikmqrsu]*n'
  "skip-hooks|(push|merge|pull|rebase|cherry-pick|revert|am)[[:space:]](.*[[:space:]])?$NO_VERIFY"
  # Reading the hooks path is no way around the hooks; giving it a value or taking it away is.
  "skip-hooks|config[[:space:]](.*[[:space:]])?${HOOKS_PATH}[[:space:]]+[^[:space:]] unless (--get|[[:space:]]get[[:space:]]|${HOOKS_PATH}[[:space:]]+[0-9]*[<>])"
  "skip-hooks|config[[:space:]](.*[[:space:]])?(--unset|--unset-all|unset)[[:space:]](.*[[:space:]])?${HOOKS_PATH}$END"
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

# With sed alone the command comes out as JSON wrote it: `\n` is still two characters. sed turns each
# escape back, a line at a time: a substitution inside bash 3.2 takes minutes on a long command.
json_unescaped() {
  local kept_backslash=$'\002' line_break=$'\\\n' tab=$'\t' carriage_return=$'\r'
  sed -e "s/\\\\\\\\/$kept_backslash/g" -e "s/\\\\n/$line_break/g" -e "s/\\\\t/$tab/g" -e "s/\\\\r/$carriage_return/g" \
    -e 's/\\"/"/g' -e "s/$kept_backslash/\\\\/g"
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

A_SHELL='([^[:space:]]*/)?(ba|z|da|k)?sh'
FEEDS_A_SHELL="(^|[[:space:]])$A_SHELL([[:space:]]|\$)"
# `sh -c`, behind whatever options the shell takes first, and `eval`: the text that follows is code.
RUNS_ITS_ARGUMENT="(^|[[:space:]])($A_SHELL([[:space:]]+(-o[[:space:]]+[a-z]+|-[a-zA-Z-]+))*[[:space:]]+-[a-zA-Z]*c|eval)[[:space:]]+\$"
RUNS_ITS_HERE_STRING="(^|[[:space:]])$A_SHELL([[:space:]].*)?<<<[[:space:]]*\$"
# The characters the reading stops at: everything between two of them is copied in one step.
SPLITS_A_COMMAND=$'[\\\\\'"#\n;&|()`$<]'
ENDS_PLAIN_QUOTED_TEXT='[\\"`$]'
ENDS_PLAIN_HERE_TEXT='[\\`$]'
# How far ahead the reading looks for the next of them. Copying the whole rest at every step, or
# rewriting a long text one character at a time, costs bash 3.2 the square of the length.
STRIDE=512

# A quoted text as the one word it is, left in `word`. A text that holds a space or a separator is a
# message: what it says after its first word is dropped, and a dash it opens with is no flag.
word=""
as_one_word() {
  local first="${1%%[!A-Za-z0-9_.,:=/@%+~-]*}"
  if [[ "$first" == "$1" ]]; then
    word="${1:-_}"
  else
    [[ "$first" == -* ]] && first="_${first#-}"
    word="${first}_"
  fi
}

# The command as a shell splits it, for the rules to read one command at a time:
# - a line break is a `;`, and a line continued with `\` is one line;
# - a comment is dropped;
# - a quoted text is one word, so `echo "git push"` runs echo and `git commit "--no-verify"` still
#   skips the hooks;
# - what a `$( )` or a pair of backticks runs is a command of its own, written after the one that holds
#   it, where it leaves the word `_`: `git commit -m "$(head -n 1 notes)"` commits with a message;
# - the text handed to `sh -c`, to `eval` or to a shell by `<<<` is read as the commands it is;
# - the body of a here-document is data. It is read as commands when a shell reads it (its own
#   command is a shell, its line pipes into one, it sits in text handed to `eval`), only what it
#   substitutes is read when its delimiter is bare, and all of it is read when it never closes.
# The second argument says the text is such a body, read for what it substitutes.
read_as_a_shell() {
  local text="$1" out="" extra="" inside="${2:-c}" ch top rest plain content piece delimiter line length spec body level
  local i=0 at=0 n=${#1} segment_start=0 quote_start=0 message=0 found=0 closed=0 strip_tabs=0 quoted=0 feeds=0 body_start=0
  local -a heredocs=() held_out=() held_segment=() held_quote=() held_message=()

  # A substitution opens a command of its own: the one being read waits for it.
  open_substitution() {
    held_out+=("$out"); held_segment+=("$segment_start"); held_quote+=("$quote_start"); held_message+=("$message")
    out=""; segment_start=0; quote_start=0; message=0; inside+="$1"
  }
  close_substitution() {
    level=$((${#held_out[@]} - 1))
    extra+=" ; $out"
    out="${held_out[level]}_"; segment_start="${held_segment[level]}"; quote_start="${held_quote[level]}"; message="${held_message[level]}"
    unset "held_out[$level]" "held_segment[$level]" "held_quote[$level]" "held_message[$level]"
    inside="${inside%?}"
  }
  hands_over_code() {
    [[ "${out:segment_start}" =~ $RUNS_ITS_ARGUMENT || "${out:segment_start}" =~ $RUNS_ITS_HERE_STRING ]]
  }
  # The text between `$'` and its closing quote, where a backslash keeps the quote that follows it.
  ansi_quoted() {
    content=""
    while (( i < n )); do
      piece="${text:i}"; piece="${piece%%[\\\']*}"; content+="$piece"; i=$((i + ${#piece}))
      if [[ "${text:i:1}" == "\\" ]]; then
        ch="${text:i+1:1}"; [[ "$ch" == n ]] && ch=$'\n'
        content+="$ch"; i=$((i + 2))
      else
        i=$((i + 1)); return
      fi
    done
  }
  # A whole word of code, glued from its quoted pieces: `'git commit -m '"'"'wip'"'"' -n'` is one.
  code_word() {
    local code=""
    while (( i < n )); do
      ch="${text:i:1}"
      case "$ch" in
        "'")
          piece="${text:i+1}"
          if [[ "$piece" == *\'* ]]; then piece="${piece%%\'*}"; i=$((i + ${#piece} + 2)); else i=$n; fi
          code+="$piece" ;;
        '"')
          i=$((i + 1))
          while (( i < n )); do
            piece="${text:i}"; piece="${piece%%[\\\"]*}"; code+="$piece"; i=$((i + ${#piece}))
            if [[ "${text:i:1}" == "\\" ]]; then code+="${text:i+1:1}"; i=$((i + 2)); else i=$((i + 1)); break; fi
          done ;;
        "\\") code+="${text:i+1:1}"; i=$((i + 2)) ;;
        '$')
          if [[ "${text:i+1:1}" == "'" ]]; then i=$((i + 2)); ansi_quoted; code+="$content"; else code+='$'; i=$((i + 1)); fi ;;
        [[:space:]] | ';' | '&' | '|' | '(' | ')' | '<' | '>') break ;;
        *) piece="${text:i:STRIDE}"; piece="${piece%%[\\\'\"\$[:space:];&|()<>]*}"; code+="$piece"; i=$((i + ${#piece})) ;;
      esac
    done
    out+=" $(read_as_a_shell "$code") ; "; segment_start=${#out}
  }
  # The bodies of the here-documents opened on the line that just ended, from `at` on.
  skip_here_documents() {
    closed=1
    for spec in "${heredocs[@]}"; do
      strip_tabs="${spec:0:1}"; quoted="${spec:2:1}"; feeds="${spec:4:1}"; delimiter="${spec:6}"; found=0; body_start=$at
      while (( at < n )); do
        line="${text:at}"; line="${line%%$'\n'*}"; length=${#line}
        [[ "$strip_tabs" == 1 ]] && line="${line#"${line%%[!$'\t']*}"}"
        if [[ "$line" == "$delimiter" ]]; then found=1; break; fi
        at=$((at + length + 1))
      done
      if (( ! found )); then closed=0; return; fi
      body="${text:body_start:at-body_start}"
      at=$((at + length + 1))
      if (( feeds )); then
        extra+=" ; $(read_as_a_shell "$body")"
      elif (( ! quoted )) && [[ "$body" == *'$('* || "$body" == *'`'* ]]; then
        extra+=" ; $(read_as_a_shell "$body" h)"
      fi
    done
  }

  while (( i < n )); do
    rest="${text:i:STRIDE}"
    ch="${rest:0:1}"
    top="${inside: -1}"
    if [[ "$top" == d || "$top" == h ]]; then
      if [[ "$top" == d ]]; then plain="${rest%%$ENDS_PLAIN_QUOTED_TEXT*}"; else plain="${rest%%$ENDS_PLAIN_HERE_TEXT*}"; fi
      if [[ -n "$plain" ]]; then
        if [[ "$top" == d ]] && (( ! message )); then
          piece="${plain%%[!A-Za-z0-9_.,:=/@%+~-]*}"; out+="$piece"
          if [[ "$piece" != "$plain" ]]; then out+="_"; message=1; fi
        fi
        i=$((i + ${#plain}))
        continue
      fi
      case "$ch" in
        '"')
          content="${out:quote_start}"
          if [[ -z "$content" ]]; then out+="_"; elif (( message )) && [[ "$content" == -* ]]; then out="${out:0:quote_start}_${content#-}"; fi
          message=0; inside="${inside%?}"; i=$((i + 1)) ;;
        "\\") if [[ "$top" == d ]] && (( ! message )); then out+="_"; message=1; fi; i=$((i + 2)) ;;
        '`') open_substitution t; i=$((i + 1)) ;;
        *)
          if [[ "${rest:1:1}" == "(" ]]; then
            open_substitution s; i=$((i + 2))
          else
            [[ "$top" == d ]] && (( ! message )) && out+="_"
            i=$((i + 1))
          fi ;;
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
        if hands_over_code; then
          code_word
        else
          content="${text:i+1}"
          if [[ "$content" == *\'* ]]; then
            content="${content%%\'*}"; as_one_word "$content"; out+="$word"; i=$((i + ${#content} + 2))
          else
            # A quote that never closes hides nothing: what follows is still read.
            out+="_"; i=$((i + 1))
          fi
        fi ;;
      '"')
        if [[ "$top" == e ]]; then
          inside="${inside%?}"; out+=" ; "; segment_start=${#out}
        elif hands_over_code; then
          inside+="e"; out+=" "; segment_start=${#out}
        else
          inside+="d"; quote_start=${#out}; message=0
        fi
        i=$((i + 1)) ;;
      '#')
        if [[ -z "$out" || "${out: -1}" == [[:space:]\;\&\|\(] ]]; then
          content="${text:i}"; content="${content%%$'\n'*}"; i=$((i + ${#content}))
        else
          out+="#"; i=$((i + 1))
        fi ;;
      $'\n')
        if (( ${#heredocs[@]} )); then
          at=$((i + 1)); skip_here_documents
          (( closed )) && i=$((at - 1))
          heredocs=()
        fi
        out+=";"; segment_start=${#out}; i=$((i + 1)) ;;
      ';' | '&' | '|') out+="$ch"; segment_start=${#out}; i=$((i + 1)) ;;
      '(') out+="("; inside+="p"; segment_start=${#out}; i=$((i + 1)) ;;
      ')')
        if [[ "$top" == s ]]; then
          close_substitution
        else
          [[ "$top" == p ]] && inside="${inside%?}"
          out+=")"; segment_start=${#out}
        fi
        i=$((i + 1)) ;;
      '`')
        if [[ "$top" == t ]]; then close_substitution; else open_substitution t; fi
        i=$((i + 1)) ;;
      '$')
        if [[ "${rest:1:1}" == "(" ]]; then
          open_substitution s; i=$((i + 2))
        elif [[ "${rest:1:1}" == "'" ]]; then
          if hands_over_code; then code_word; else i=$((i + 2)); ansi_quoted; as_one_word "$content"; out+="$word"; fi
        else
          out+='$'; i=$((i + 1))
        fi ;;
      *)
        if [[ "${rest:0:3}" == "<<<" ]]; then
          out+="<<<"; i=$((i + 3))
        elif [[ "${rest:0:2}" == "<<" ]]; then
          feeds=0
          [[ "$inside" == *e* || "${out:segment_start}" =~ $FEEDS_A_SHELL ]] && feeds=1
          i=$((i + 2)); strip_tabs=0; quoted=0
          if [[ "${text:i:1}" == "-" ]]; then strip_tabs=1; i=$((i + 1)); fi
          while [[ "${text:i:1}" == [[:blank:]] ]]; do i=$((i + 1)); done
          ch="${text:i:1}"
          if [[ "$ch" == "'" || "$ch" == '"' ]]; then
            delimiter="${text:i+1:STRIDE}"; delimiter="${delimiter%%"$ch"*}"; i=$((i + ${#delimiter} + 2)); quoted=1
          else
            delimiter="${text:i:STRIDE}"; delimiter="${delimiter%%[[:space:];&|()<>]*}"; i=$((i + ${#delimiter}))
            [[ "$delimiter" == *\\* ]] && quoted=1
            delimiter="${delimiter//\\/}"
          fi
          line="${text:i}"; line="${line%%$'\n'*}"
          [[ "$line" =~ $FEEDS_A_SHELL ]] && feeds=1
          [[ -n "$delimiter" ]] && heredocs+=("$strip_tabs:$quoted:$feeds:$delimiter")
          out+="<<_"
        else
          out+="<"; i=$((i + 1))
        fi ;;
    esac
  done
  # A substitution that never closes is still read.
  while (( ${#held_out[@]} )); do close_substitution; done
  printf '%s' "$out$extra"
}

command="$(extract_command)"
# No rule fires on a command that never says git: most calls stop here.
[[ "$command" != *git* ]] && exit 0

command_line="$(read_as_a_shell "$command")"
allowed=",${GIT_GUARD_ALLOW:-},"
before_a_word='(^|[[:space:]{}!])'
git_word="${before_a_word}([^[:space:]]*/)?git"
options='([[:space:]]+(-[Cc]|--git-dir|--work-tree|--namespace|--exec-path|--config-env)[[:space:]]+[^[:space:]]+|[[:space:]]+-[^[:space:]]+)*'
git_call="${git_word}${options}[[:space:]]+"
hooks_off_for_git="${before_a_word}${HOOKS_OFF}[[:space:]]+(.*[[:space:]])?([^[:space:]]*/)?git${END}"
hooks_off_exported="${before_a_word}export[[:space:]]+(.*[[:space:]])?${HOOKS_OFF}"
hooks_path_for_git="${git_word}([[:space:]].*)?[[:space:]]-c[[:space:]]*${HOOKS_PATH}="

# Whether one command breaks a rule: its regex, what it says the command must `and` match, and what
# lets the command through `unless`.
breaks() {
  local one_command="$1" pattern="$2" also="" unless=""
  if [[ "$pattern" == *" unless "* ]]; then unless="${pattern##* unless }"; pattern="${pattern% unless *}"; fi
  if [[ "$pattern" == *" and "* ]]; then also="${pattern##* and }"; pattern="${pattern% and *}"; fi
  [[ "$one_command" =~ ${git_call}${pattern} ]] || return 1
  [[ -z "$also" || "$one_command" =~ $also ]] || return 1
  [[ -n "$unless" && "$one_command" =~ $unless ]] && return 1
  return 0
}

remaining="$command_line"
exported=0
calls_git=0
while [[ -n "$remaining" ]]; do
  one_command="${remaining%%[;&|()]*}"
  remaining="${remaining:${#one_command}}"
  remaining="${remaining:1}"
  [[ "$one_command" =~ $hooks_off_exported ]] && exported=1
  [[ "$one_command" == *git* ]] || continue
  [[ "$one_command" =~ $git_call ]] && calls_git=1
  for rule in "${RULES[@]}"; do
    name="${rule%%|*}"
    [[ "$allowed" == *",$name,"* ]] && continue
    breaks "$one_command" "${rule#*|}" && block "$name"
  done
  if [[ "$allowed" != *",skip-hooks,"* ]]; then
    [[ "$one_command" =~ $hooks_off_for_git || "$one_command" =~ $hooks_path_for_git ]] && block skip-hooks
  fi
done

# Exported, the variable reaches every git call of the command, on whatever line it stands.
(( exported && calls_git )) && [[ "$allowed" != *",skip-hooks,"* ]] && block skip-hooks

exit 0
