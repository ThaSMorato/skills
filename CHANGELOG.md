# Changelog

## 0.8.1

One fix, found reading the retro of the first ticket the software factory ran on 0.8.0 (#101).
The areas planned for 0.8.1 moved to 0.8.2.

### Wave 00: the sessions the factory ran

- **A stage the software factory invoked is one of its ticket's sessions.** `session-extract.mjs`
  read a command's arguments up to the first `<`. The factory appends its rules to the arguments,
  and they hold `<placeholders>`, so the ticket was lost and `--ticket` passed over every Claude
  session the factory ran: on my-rpg-app (2026-12-30), all 7 of one ticket. The arguments now run
  to the closing tag. The review is found once the factory names the ticket in its invocation too.
  Pinned by a skipped test before the fix.

## 0.8.0

Twenty-nine waves, from the backlog of 0.8.0 (#89 to #99). The final run was a short one, on
my-rpg-app (2026-12-30): the plan check of a ticket, its implementation through a pause and a
re-entry, a pair validated twice, and the ADR review on a copy. What it found is under *The final
run*. The other items of the final run's list in #89 were not run live, and are left to use.

### The final run

What running the release on a real project found, fixed. Each bug is pinned by a skipped test
before its fix, for the owner to delete after reading it.

- **A link to a blocker's pull request is not a ticket.** `parseBlockers` read the number that ends
  `https://github.com/<owner>/<repo>/pull/15` as ticket `15`, so a ticket whose blockers were all
  merged, each written with its link, waited in `flow-state.mjs next` on six tickets that do not
  exist. A URL is dropped from the line before the ticket numbers are read.

### Wave 29: the review of the stack

What the review of waves 00 to 28 found, fixed. Each bug was pinned by a test before its fix, and the
pinned tests stay skipped until the owner has read them.

- **The owner's walk hides only what it read as a shell does.** A line of the env file that starts
  with `export`, pads its equals sign or ends in CRLF used to be read as missing, so a failing check
  showed the value in clear. `owner-walk.mjs` reads those and keeps `export` when it rewrites a
  line. A value counts as read when every reader takes it the same way: bare, with nothing a shell
  would cut, expand or redirect (`#`, `$`, `;`, `&`, `|`, `<`, `>`, a parenthesis), or whole inside
  one pair of quotes, with no backslash and no space a shell would drop when it prints the value.
  Any other line is not read, and while one such line or one captured variable is unread, a failed
  call comes with `output_withheld` and the names and lines, not with its output. Every value of a
  name written twice is hidden, and so is the value of a variable someone commented out.
- **The git guard reads a command the way the shell does.** A `git` on the second line of a command,
  a flag followed by `;` and a flag in quotes all went through, for every rule (`git push;` too).
  The guard splits the command in one pass: a line break is a separator, a comment is dropped, a
  quoted text is one word, and what a `$( )` or a pair of backticks runs is a command of its own,
  so `git -C "$(pwd)" push` is a push and `git commit -m "$(head -n 1 notes)"` skips no hook. The
  text handed to `sh -c`, to `eval` or to a shell by `<<<` is read as commands, the shell called by
  its path or behind its options too. The body of a here-document is data unless a shell reads it:
  a `bash build.sh &&` on the same line no longer turns a commit message into commands. A rule
  fires wherever the word `git` stands (behind `sudo`, `xargs`, `if`, inside a substitution, by
  its path) and reads one command at a time; it may name what the command must also hold and what
  lets it through. So `clean --force`, `branch -d -f`, `restore -- <path>`, `restore --worktree`,
  a long option cut short and `config --unset core.hooksPath` are blocked, and `clean -nfd`,
  `config --get core.hooksPath` and `restore --staged` are not. A variable that switches the hooks
  off counts when it is set for the git call or exported beside one. The price: an unquoted `git`
  followed by a guarded word is read as a call, whatever runs it. Two earlier versions of this fix
  rewrote quoted text one character at a time, which bash 3.2 does in the square of the length: a
  16 KB quoted argument held every call for 29 seconds. A 30 KB command is answered in under a
  second now, with sed alone too. It runs on the bash 3.2 of macOS.
- **The file size check sees a rename.** A file renamed and grown past the ceiling used to pass. It
  is measured against the path it had, so moving a long file without growing it still passes.
- **The radius of a change is searched in every file, and says what it skipped.** `change-radius.mjs`
  looked in a fixed list of paths: a PRD split over files, a subfolder of a feature, an ADR whose
  status has a capital letter, an ADR that names a requirement only in its frontmatter, and an
  effort's scope, cut and criteria were left out in silence. It walks `docs/` now and gives each
  file the stage of its folder; text is told by content, so a YAML contract is searched. In an
  effort it reads the folders the flow writes, a file in a ticket's folder under that ticket's
  stage, and names every other folder without opening it: the folder of an effort also holds
  worktrees and installed dependencies, and reading them all took minutes on a real project. Only
  a plain file is opened: a link, a pipe, a file the user may not open and a folder named like a
  document are named, and the search goes on where it used to stop or hang. What is not searched
  comes under `skipped`, grouped by reason with a count. A term is found in the heading of a
  section, inside an emphasis and with its words on two lines. A status key in capitals and CRLF
  line ends are read. A root where nothing was searched exits 1, with why. On two real local
  projects it searches 2,543 and 127 files, in 3 seconds and under 1, where the old list searched
  1,358 and 83.
- **A verdict no longer stands for a plan whose type changed.** `validated-state.mjs` left the whole
  frontmatter out of its record. The fields the rules are chosen by (a plan's `type` and `gear`, a
  document's `level`, the ids an ADR binds) are a part of their own, `(frontmatter)`, read in the
  order of their names; the fields that move by themselves (revision, model, plugin version,
  harness, instructions, status) and the count of SIs, which follows the body, stay out. A record
  from before has that part `added` once: both validators keep the verdict then.
- **The plan check judges a command outside Node, and only where the repository settles it.** A
  finding of this script costs a plan a round, so a command is `missing` when what it needs is
  plainly not there, and `not judged` wherever being wrong would send a sound plan back. A runner
  (`bundle exec`, `go`, `cargo`, `mix`, `rake`, `mvn`, `composer`, `poetry`) is judged by its
  manifest, sought in the folder the command enters and up to three folders below it, unless it is
  asked for what needs no project (`go version`). A make target is read behind `-C`, `-j4` and a
  variable, on a rule line with other targets, and is not judged when the makefile includes
  another or has a pattern rule. npm runs a script behind `run`, `run-script` and `test` alone;
  a command of the manager itself (`npm pack`, `yarn workspace`, `bun test`) and a script sent to
  another package (`-w`, `--filter`) are not judged. A file to run that the repository holds is
  held; one it does not hold may be the file the plan writes, and is not judged. A command nothing
  here knows is the project's when `docs/guidelines.md` lists it as written. A `package.json` that
  is not JSON no longer stops the check. **Item 45 stays narrowed:** its fourth check, a departure
  from a rule with no `> Decided:`, takes judgement and is not in the script; the validator still
  reads for it.
- **`next` holds a ticket at the gate of its set.** A ticket with no node map is sent to
  `/tm-tickets-validate <feature>` while its set has no verdict, and to `/tm-tickets <feature>`
  while the verdict is dirty. It used to be sent on to `/tm-design`.
- **The fifth visual check judges the whole paint.** A ring is the layers centered on the element,
  and is unseen only when each of them is in the surface's color: the usual ring over an offset
  passes, and a ring in the surface's color is caught whatever shadow the element drops beside it.
  A border is read on its four sides, so one on the bottom alone is caught. Run in a real browser
  on the first three cases.
- **The review's second round works in worktree mode.** Each round's diff is kept from step 2 of
  the review, where the first round reads it, as `<NN>-<slug>.run-<n>.diff`; a round that finds none
  runs as a first review and says so.
- **A finding with no written standard reaches the review file.** Synthesis dropped every finding
  without a named rule, and the standards lens was told not to raise one, so `rules_wanted` could
  only be zero. Such a finding stands on its failure scenario.
- **An unattended run follows its table.** A row of `asking/unattended.md` replaces what the stage
  says to do at the same gate; the two contradicted each other on a failure that does not
  reproduce and on the pinned tests, which are the one skip the implement's ban does not cover.
- **The phrase pins that came back are gone.** Twelve tests born after wave 00 held that one given
  stage carries a pointer, or ran over a typed list of stages; two more mixed that with a contract
  and keep only the contract. What they protected is held from the other side, by rules over every
  document found by listing: every `/tm-` command a document names is a command the plugin has,
  every subcommand a document calls `flow-state.mjs` with is one it answers (and the script now
  refuses a word that is none), and no document names `ToolSearch`. That last ban ran over a typed
  list of five documents, and two others still named the tool: `agents/researcher.md` and
  `skills/ticket-design/library-docs.md`, fixed.
- **`tdd` points at the definition of a seam.** A test made it repeat the sentence of
  `architecture/rules/deep-modules.md`; it says where a test stands and names that rule.
- **GitHub folds the generated package.** `.gitattributes` marks `codex/**` as generated: it was
  1,270 of the 1,519 files of the stack's diff.
- **Item 50 stays narrowed.** The backlog asked for a test that requires the literal command in
  every stage's closing. That is the wording of a passage only the model reads, a phrase pin by
  `docs/anatomy/test-anatomy.md`, so it is not written. What is held: each command the script can
  print exists, and each call of the script uses a subcommand it answers. The closing of
  `/tm-acceptance` named two commands with no argument and takes its command from the hand-off
  now.
- **The lists of exceptions only go down, and a test holds it.** `AGENTS.md` said a number of
  `doc-ceiling.json` or `copied-lines.json` is raised only where the review sees it; over this
  stack nine of fifteen ceilings went up with no review between them. `list-ratchet.mjs` compares
  both lists with the base branch (the one a pull request targets, or `main`): a number higher
  than there, or an entry the base does not have, fails `npm test` without a reason written for
  that very number in `scripts/list-raises.json`. The file opens with the reason of every entry
  the two lists have today, each raise with its wave and its bytes. CI fetches the history for
  it. Decided by the owner; a total per folder was left out.
- **These fixes were reviewed twice before they were merged.** A reader with no stake in them, holding
  the review's comments, ran the scripts on inputs of its own after each version. The first reading
  found the guard, the walk, the plan check, the recorded state, the ring and the radius each still
  wrong in a way their tests did not see; the second, with 465 commands for the guard and 280 runs
  of the walk, found the guard, the walk, the plan check and the radius wrong again. Both are fixed
  above, and each was pinned by a test before its fix.
- **The pinned tests are gone.** The 123 skipped `BUG:` tests (119 of this wave, 4 of waves 08 and
  25) held what was wrong while the fixes were read. The owner had them removed on 2026-12-30; the
  tests that hold the right behaviour stay, and the pins are in the history at `0d103e6`.

### Wave 26: the design of the codebase

- **One definition of seam.** `skills/tdd/SKILL.md` now uses the one of
  `architecture/rules/deep-modules.md`: a place where behavior can be changed without editing
  code at that place. A test stands at a seam, and the rule of testing at agreed seams stays.
- **A path for code with no test** (`skills/tdd/untested-code.md`): the change points, the
  outermost seam that already exists, characterization tests there (each shown red by one
  mutation), the extraction that creates the seam, then tests at the new interface and the
  characterization replaced. `/tm-tidy <path>` offers it where it used to say "cover it first".
- **A component declares its public entry.** `templates/boundaries.md` gains Public entries and
  the manifest key `entry`; `boundary-architect` writes them, and `/tm-guardrails` turns each
  into a dependency-linter rule: code outside imports only the entry. The rule's shape was run
  on a small project with `dependency-cruiser`: the import past the entry failed, the import
  through it and the component's own test passed.
- **Design it twice** (`skills/ticket-design/design-twice.md`): a node three or more callers
  will use gets two or three designs from different briefs, compared by depth, locality and
  leverage, and the choice is a `> Decided:` in the map.
- **The rules of `docs/declined.md` live in its template.** `/tm-tidy` and `/tm-trim` point at
  them, and two lines leave the list of lines copied on purpose.
- On the ceiling list: `skills/ticket-design/SKILL.md` rose from 12,845 to 13,021, and
  `skills/tidy/SKILL.md` left the list at 9,798 bytes.

### Wave 25: guardrails and checks

- **The git guard stops a commit that goes around the hooks** (rule `skip-hooks`): `--no-verify`,
  `commit -n` alone or in a cluster, `HUSKY=0` and `SKIP=` before git, and a changed
  `core.hooksPath`. Its message tells the agent to fix what the hook reports.
- **Fixed: two ways any blocked command got through the guard.** It only looked at what followed
  `git` at the start of a command, so `GIT_TRACE=1 git reset --hard` and `git -c x=y push` ran.
  Variables before git and options between git and the subcommand are now read through. The two
  tests that pinned the bug are skipped, for the owner to delete.
- **Each check has a time, a count and a ratchet** (`skills/guardrails/checks.md`): the inventory
  times each command and records how much it examined; the pre-commit hook fits a budget the
  owner picks; a check that fails today can block on the staged files only; a lint tool is split
  rule by rule into blocking and reporting, with the count of each reporting rule. `/tm-retro`
  compares the record with a new run and asks whether a rule that reached zero graduates.
- **A file size check**, optional (`skills/guardrails/file-size.sh`): fails a staged file over a
  ceiling of tokens that the commit made longer, skips generated and binary files, and prints
  how a file of that kind is split, from the stack guide's new "Where code goes when a file grows".
- **An exception list is a suppression too.** `/tm-implement` does not add a path to a check's
  exception list to get green, and `review-standards` reports a diff that does.
- **`/tm-diagnose` hands over the rule that keeps the bug from coming back**, proven red on the
  bug and green on the fix, when the pattern fits a tool the repository already runs.
  `skills/diagnose/SKILL.md` rose from 10,666 to 10,869 on the ceiling list.

### Wave 23: the interview

- **A sensitive surface gets one security question.** When a feature touches sign-in or
  permissions, money, personal data or an upload, the interview asks who may do it, what happens
  to the data and what an abuse would look like, and the answer enters the brief's Constraints.
- **The round reports the terms, not their count:** each term created or renamed, with its
  definition, for the owner to refuse in the next answer.
- **Acceptance is a signal too.** After two rounds with every recommendation accepted, the
  interview asks once whether something important is missing, and goes on; the gate still
  closes the brief.
- **The interview graduates to the map.** When the fog grows or the session gets heavy, it offers
  to leave with `early-exit` and open `/tm-decision-map <effort>`, which reads the brief's Open
  questions. A question at the wrong fidelity becomes an Open question typed `prototype` or
  `research`, never a forced answer.

### Wave 22: the prototype

- **Fidelity is a ladder, written whole** in `skills/prototype/SKILL.md`: a conversation, a
  breadboard, a prototype, the real code, and one goes down a rung before adding variants.
- **Two new branches.** `breadboard.md`: the places, affordances and connections of a flow, in
  text, for the question that does not need a screen yet. `integration.md`: a throwaway spike
  against a real service in its test mode, from a list of checks written first, each with
  `pass`, `fail` or `not run` and its evidence; a key it needs is typed through `/tm-owner-steps`.
- **The record leaves a trail.** It gains `## Checks`, `## Pitfalls` and `## Decided along the
  way` (a confirmed choice is a `> Decided:` marker, which the decision map's sweep already
  finds), and `/tm-design` and `/tm-plan` read the effort's records. UI variants are shown at
  three volumes: empty, one, more than a page.
- **A decision that waits for a prototype is taken with its fallback.** The map's Decided line
  carries `(holds if <condition>, by prototype <slug>; otherwise <the fallback>)`, the record
  answers with `condition: met | not met`, and a failed prototype moves the line to the fallback.
- `skills/ticket-design/SKILL.md` rose from 12,647 to 12,845 on the ceiling list.

### Wave 21: the decision map

- **A new map starts from what was set aside.** `decision-map.mjs evolutions` lists the entries
  of every `evolutions.md` under `docs/` that became nothing yet, and Create offers the ones in the
  effort's area as a decision, as fog or as out of scope once more. On a real project the two
  logs hold 62 and 61 such entries; the first reading found none in one of them, whose titles
  follow a dash and whose `Became` closes with a period or a note, and both shapes are now read.
- **Two sessions never take the same decision.** The map's table gains `In progress`, the day a
  session took the row; `frontier` leaves those out and lists them under `in_progress`. With
  more than one decision on the frontier, the map and `/tm-flow` say the others can run in
  sessions of their own, and the `Next step` lists each `/tm-research` to start in the background.
- **What an answer revealed becomes rows** of Open decisions, with their `Blocked by`.
- **The map feeds the PRD.** `prd-writer` reads the map: each `D-<n>` is cited where it shaped the
  PRD, and a decision that shaped nothing is named by id. `/tm-prd` then runs `decision-map.mjs
  uncited`, which lists the Decided lines the PRD names nowhere, and re-runs the writer until
  there are none. `agents/prd-writer.md` rose from 10,094 to 10,482 on the ceiling list.

### Wave 20: the owner's steps

- **`/tm-owner-steps`**, a new stage (`skills/owner-steps/SKILL.md`), for the steps only a person
  can do: a login on a third party's dashboard, a key shown once, a CI secret. It first rules out
  what an API or a CLI does, then writes a **walk**: each step with the provider's page as its
  source, what that page omits, and how the step is known done.
- **The secret never reaches the agent.** The walk is data; one script, `scripts/owner-walk.mjs`,
  runs it. `run` is typed by the owner in a terminal of their own (it refuses any other shell),
  asks a secret hidden, refuses a value of the wrong shape and an env file git would commit, and
  writes the env file. `check` is what the agent runs: per step, whether each variable is there
  with the right shape and whether a real call accepts it, with every value hidden in what a
  failed call printed.
- An SI marked `Done by: owner` and an owner task of the decision map point at the stage; it
  records the SI in `progress.md` with the check as its evidence, once the owner says so.

### Wave 28: shallow modules

- **`/tm-analyze shallow [<path>]`** hunts, in code that already exists, the modules worth
  deleting or deepening. A new agent, `shallow-module-hunter`, applies the tests of
  `architecture/rules/deep-modules.md` (the deletion test, the second adapter, the interface as
  the test surface) and looks for the same logic written inline in several places and for a
  domain rule nobody named. Each candidate carries counted evidence with the search that
  produced it, the gain in locality and leverage, its strength, and where it goes: `/tm-tidy
  <path>`, `/tm-interview` or `/tm-decision-map`, or the owner when copies diverge. With no path,
  the repo is narrowed by churn, by risk paths or by the folders no test reaches. It writes
  `docs/analysis/shallow-modules.md` and changes nothing.

### Wave 27: rules of the lenses

- **Data Clumps** is a smell of the catalog (`skills/code-smells/rules/data-clumps.md`): the same
  few values travelling together in two or more places, with the test of deleting one.
- **Comment Justifies a Workaround** is another (`rules/comment-justifies-workaround.md`): a
  comment that explains why the code goes around an obstacle says the change took the short way.
  The fix is the cause, or, when the constraint is real, a comment that says how to tell it is
  gone, and `/tm-adr-propose` when it shapes more than the file.
- **A deleted "why" is a reverted decision.** `review-docs` reports a comment giving the reason
  for a choice that the diff deletes or now contradicts; the pull request names it in a new line
  of Merge danger, **Reverted decisions**. That line raised `skills/pr/SKILL.md` from 12,904 to
  13,036 on the ceiling list.

### Wave 19: the stages that drive a browser

- **A browser is found in three places, in order** (`skills/acceptance/browser.md`): the project's
  own record in the router's Data sources, a browser CLI on the PATH (`playwright-cli`,
  `agent-browser`), then the harness's tools and MCP servers. The plugin takes whichever is there
  and prefers none. The search no longer names a tool only Claude Code has.
- **One session per run, closed when the checks end.** A CLI's session is named for the run, and
  the browser is closed before the report, with the closing recorded under `## Means provided`.
  `/tm-acceptance`, its checker, `/tm-ui-audit` and `/tm-ui-design` follow the same file.
- **A fifth visual check: seen against its surface** (`skills/acceptance/visual-checks.md`). A
  border, an outline, a ring or a fill in the computed color of the surface under it fails the
  item that says the user sees it. The function is run by the tests from the document that holds
  it, and was run in a real browser through both CLIs: a ring in the surface's color came back
  `["ring"]`, a ring of another color `[]`.
- `skills/acceptance/SKILL.md` fell from 13,905 to 13,899 on the ceiling list.

### Wave 18: the facts of a project

- **A script someone runs by hand is a row of the commands table**, with a `Symptom` column
  (`templates/guidelines.md`): what the agent sees when that script is the answer. `review-docs`
  reports a diff that adds such a script with no row, or a row without its symptom; the fix is
  `/tm-guidelines`.
- **Data sources** is a table of the router, beside the seeds and the test accounts: each source
  the agent can reach in the project and how to read it, no secret. `/tm-diagnose` and
  `/tm-acceptance` read it before asking the owner for access.
- **The parallel-sessions page says whether each runner leaves nested worktrees out**
  (`templates/parallel-sessions.md`, section 7). `worktrees.mjs` prints the worktrees that are
  `nested` in the repository's folder; on a real project it listed 2 of 7.
- The ceiling list: `agents/guideline-generator.md` rose from 10,288 to 10,619 and
  `skills/diagnose/SKILL.md` from 10,608 to 10,666, by the sentences that point at the new
  tables; `skills/acceptance/SKILL.md` fell from 13,925 to 13,905.

### Wave 17: review and retro

- **The pair table counts the first round and who implemented.** A re-run of the review used to
  leave only its last round, so a ticket whose first review raised 44 findings showed 2.
  `retro-measure.mjs` reads the rounds a re-run keeps (`<NN>-<slug>.run-<n>.md`): `first` is round
  1, `later` a round after it, with `Late` for its findings on lines an earlier round had read;
  `second` is still the other harness's opinion. A ticket's **First-round findings** are its row.
  A first round nobody kept is listed as not measured, never read from a later one. Each lens is
  counted over every round. On a resumed run `/tm-implement` leaves `model`, `harness` and
  `effort` as the first run wrote them.
- **`/tm-retro` reads what the reviewers wrote on the pull requests.** `node
  scripts/review-voices.mjs <scope>` reads, through `gh`, the comments and the review texts of
  each pull request a ticket recorded, every human reviewer with the bots left out and counted.
  Only GitHub is read: a pull request elsewhere is listed with the reason and nothing fails.
  `skills/retro/review-voices.md` says how to read them: a comment written on two pull requests
  is a standard in the wrong place, and one no lens raised measures what the review misses.
- **Rules a review wanted and could not find.** `review-standards` marks a finding it judged by
  the surrounding code with `No written standard` and the rule it wanted, mechanical or
  judgement. The review file lists them in a section of their own and counts them in
  `rules_wanted`; `/tm-plan-validate` reports one without making the plan `dirty`; the retro
  counts a rule wanted in two tickets as a standard to write.
- **A new standard comes with its precedent** (`skills/retro/environment.md`): the retro searches
  the code that already breaks the rule it proposes, and proposes the `/tm-tidy` with it.
- **`/tm-session-analyze <NN-slug>` reads every session of a ticket** as one set
  (`skills/retro/ticket-sessions.md`). `session-extract.mjs --ticket` finds each session in which
  a stage was invoked on it, in Claude Code and in Codex, in the repository's folder and in any
  worktree whose path names the repository. On four real tickets it found 11, 6, 7 and 14
  sessions; searching the repository's folder alone found 0, 5, 1 and 0.
- The ceiling list: `skills/retro/SKILL.md` 13,963 to 13,959, and `commands/tm-session-analyze.md`
  11,893 to 11,888: each pointer replaced a sentence.

### Wave 16: steering, pairs and pruning

- **`/tm-steering-validate` compares each `CLAUDE.md` with the `AGENTS.md` beside it**, and this
  machine's global pair (`~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md`). `steering-files.mjs`
  prints `pairs`, each `same`, `imports` or `diverges`, with the lines the two do not share. A pair
  that tells the two harnesses different things is the new finding `PD`, and makes the verdict
  `dirty`. A file that imports its pair cannot fall behind it. A finding on the global pair cites
  lines and quotes nothing: the verdict file is committed.
- **`/tm-steering-validate prune`** reads the guides rule by rule and proposes which to cut
  (`skills/steering-validate/pruning.md`): `stale`, `contradicts`, `duplicate`, `no-op`,
  `wrong home`, or `mechanical`, which carries the check and how many places break it today. It
  proposes only, and changes no verdict.

### Wave 24: the terms of a glossary

- **The glossary bar** (`skills/domain-model/glossary-bar.md`, beside the ADR bar) says what an
  entry needs (one line, its own words defined, the synonyms to avoid), what does not belong
  (implementation detail, a generic word, a word nobody uses, a value, a term out of scope), and
  how to choose between two words: scenarios first, then the word the users say and the one the
  code already writes. `domain-model` reads it before writing a term.
- **`Avoid`** is a column of the glossary (`templates/context.md`): the synonyms nobody should
  write. `/tm-doc-validate` (`GL-N`) and `review-standards` name a word found there.
- **`node scripts/glossary-terms.mjs`** reads a glossary term by term: `check` prints the entries
  that fail a mechanical test, with the reason, and the glossary's bytes and terms; `drift` prints
  where the code and the text a user reads still say a word under `Avoid`; `count` prints how
  often each candidate word is written. On a real glossary of 65 KB, past what one read returns,
  it read 76 terms with a median definition of 435 characters.
- **`/tm-doc-validate` reports the entries that fail the bar** (`GT-N`), and the owner confirms
  each exit. This row can be cut without the rest; `skills/doc-validate/SKILL.md` grew by it, and
  its number in `scripts/doc-ceiling.json` rose from 11,345 to 11,585.
- **In brownfield, `/tm-interview` ends by listing the drift**, and its closing offers `/tm-tidy`
  before `/tm-prd`. It renames nothing.
- `scripts/markdown-table.mjs` reads a table by its column names, for `glossary.mjs` and
  `glossary-terms.mjs`.

### Wave 13: the amendment in one pass

- **After its gate, `/tm-change` amends the radius in one pass** (`skills/change/amend.md`): it
  dispatches the writer of each document's stage, all at once, each with the change file as its
  only source and its own sections, then validates once, by the delta, each pair with an amended
  end, in a context that did not write them. A `dirty` pair is not looped on: its stage, typed
  again, revises against the verdict.
- **A small radius is amended in the session**: one document, at most three sections, false by the
  same sentence. A line of the boundary contract had cost a whole `/tm-boundaries`.
- **A ticket set or a plan already validated that cites the decision goes back to `dirty`**, with
  a finding that quotes the change. This part can be cut without the rest.
- A test holds each writer the pass dispatches to the one its stage's command calls.

### Wave 12: the radius of a change

- **`/tm-change "<the new decision>"`** is the door for a change of something the documents already
  decide (`skills/change/`). It records the change once, finds every place the old decision is
  written, and shows the radius and the route before anything is rewritten: the owner goes on,
  narrows it or gives it up knowing the cost. One such change had cost 37 stage commands and 29
  validations, each stage reopened in order.
- **`node scripts/change-radius.mjs --term "<words or id>"`** prints the sections that name the
  decision in the living documents, the accepted ADRs and the glossaries, the open tickets, node
  maps and plans that cite it, the finished tickets that shipped it, and the route: the stages that
  own those places, with their arguments, in the order the documents derive from each other.
  A section is the same part the validators' delta records (`documentParts`, from
  `validated-state.mjs`).
- `/tm-flow` sends a change of a written decision to that door, where it used to pick a gear.
- This wave writes no document: the amendment is wave 13.

### Wave 11: the accepted ADRs are reviewed

- **`/tm-adr-identify --review`** reads every accepted ADR against two rules
  (`skills/domain-model/adr-review.md`): it no longer clears the bar, or the code no longer follows
  it. One verdict per ADR (`keep`, `leaves`, `split`, `drifted`), written to
  `docs/validation/adr-review.md`; the owner decides row by row, and an ADR that leaves stays in
  its file, `deprecated`, with `moved-to` saying where its decision lives now. Nothing is deleted
  or rewritten by the review.
- **Contradicting an ADR that no longer clears the bar is an amendment of the document the rule
  belongs to**, and no longer one more amendment of the ADR (`adr-bar.md`, the order's rule 1).
- **"Not ADR-worthy" says where the decision goes and the command that writes it there**
  (`adr-bar.md`, *Where a decision below the bar goes*). It used to stop.
- `/tm-flow` offers the review when a commit by someone else landed after the last one, and once
  when a project has ADRs and no review. `adr-analyzer` reads a comment that says why as a signal.
  `review-standards` says a `deprecated` or `superseded` ADR binds nothing.

### Wave 10: a glossary per context

- **A project with two conversations has two glossaries.** The root `CONTEXT.md` stays the door
  every stage opens: with one context it is the glossary, and nothing changes; with several it is
  the index of glossaries (`templates/context-index.md`), whose `## Contexts` table names each
  context, its glossary file and what it covers. The index carries its own reading rule, so the
  stages that cite `CONTEXT.md` did not change.
- **`node scripts/glossary.mjs [<feature slug or path>]`** prints the glossaries to read for a
  piece of work, in reading order, and the files the index names that the disk does not hold.
- **`skills/domain-model/contexts.md`** says when to split (two groups use one word in two ways,
  both right, and the prefixes keep growing), how, and that a glossary in another repository is
  read and never edited.
- Not done: an ADR scoped to one context. The ADR's `scope` field already names a layer or a
  feature, and nothing measured asks for more.

### Wave 14: the short path in the code

- **In the Direct gear, `/tm-flow` makes the change in the session** (`skills/flow/direct.md`):
  one line saying what changes, the test first, the area's checks, a report. The coordinator used
  to send a one-line change back behind `/clear`, to be asked for again. It stops being Direct, and
  says so before the change, when it needs a decision a document holds, a new dependency edge, a
  migration, a second seam, or a behavior no test covers.
- **`/tm-acceptance` fixes a simple failure in the session** (`skills/acceptance/simple-failure.md`):
  the verdict `failed` is recorded, the owner chooses per failure (gate `acceptance: simple-fix`),
  the fix is made test-first and recorded under `## Fixed during acceptance`, and the stage runs
  again whole. Simple is one place, in a file the ticket already changed, inside what the plan
  decided, with the cause in the evidence. The owner had refused the round through `/clear` and
  `/tm-implement` seven times out of seven.
- `skills/acceptance/SKILL.md` kept its size: the pointer took the place of its hard-coded next
  commands, which the hand-off gives.

### Wave 09: a stage run again reads its verdict

- **A document stage typed with nothing after it revises against the `dirty` verdict about its
  document** (`skills/doc-validate/reentry.md`, which `/tm-prd`, `/tm-hld`, `/tm-components`,
  `/tm-decompose`, `/tm-fdd` and `/tm-tickets` read before writing). 146 stage commands had been
  typed again with "- dirty validation" after them. A clean verdict asks for nothing: a document
  is not rewritten because its command was typed.
- **`/tm-doc-validate` approves a clean document in place**, on the owner's answer to one choice
  per document. 69 "you can approve" turns came right after a clean verdict, in a stage that could
  not record it. No standing answer gives an approval.
- `flow-state.mjs next` names, for each `dirty` pair, the stage that revises it (`revised_by`).
- `commands/tm-tickets.md` lost its hard-coded chain of stages, which the hand-off now gives, and
  its number in `scripts/doc-ceiling.json` came down from 13,051 to 12,981.

### Wave 08: the next command is read from the disk

- **`node scripts/flow-state.mjs next [<ticket>]`** prints what comes next (`scripts/flow-next.mjs`):
  every ticket nothing blocks, with where it stopped and its next command, arguments included; the
  tickets that wait, and on what; the ones whose pull request body is written; the features owed a
  retro; the first living document missing or not approved; each pair with a `dirty` verdict and
  the command that validates it again. "What's next?" was asked 35 times in 28 sessions, and "is
  the slug the only argument?" 26 times.
- **A stage's closing copies that command** (`skills/asking/handoff.md`). `/tm-plan` and
  `/tm-implement` now load `asking`, which they never did. A test holds every command the script
  can print to a command file the plugin has, and to a stage that loads the hand-off.
- **`/tm-flow` is a stage skill** (`skills/flow/`), read by branch: `SKILL.md` (5.7 KB) answers
  "where am I, what's next", and `gears.md`, `documents.md`, `tickets.md` and `parallelism.md` are
  read when the request needs them. It was one command of 25.6 KB, loaded whole at every "what's
  next?". `commands/tm-flow.md` left `scripts/doc-ceiling.json`. The text moved; none was rewritten.
- **Fixed: a date or another id written beside a blocker was read as a ticket.**
  `- 01 (merged 2026-11-05)` named tickets `11` and `05`, and `AC-03` named ticket `03`, so
  `blocker-state.mjs` reported blockers with no ticket file. On a real project the false ones went
  from 373 to 67. The two tests that pinned the bug are skipped, for the owner to delete.
- `scripts/progress-status.mjs` holds the one definition of a finished ticket, which
  `flow-state.mjs`, `flow-next.mjs` and `retro-measure.mjs` read.

### Wave 15: the plan is read against the guides before the code is written

- **`/tm-plan-validate` dispatches the standards lens over the plan**, once, in a context of its own
  (`skills/plan-validate/standards-pass.md`). The validator already opened the rules file in 12 of
  the 13 plan defects the review's standards lens found afterwards, and let the rule pass; a reader
  holding only the rules goes rule by rule. Each rule it reports is an `IC` finding. On a delta it
  reads only the SIs judged again. `review-standards` learns to read a plan as the change when no
  diff exists.
- This wave stands or falls by its exit: the pass run over the plans of those 13 defects. If it
  finds half or fewer of the ones that can be repeated, the wave is reverted.
- `skills/plan-validate/SKILL.md` grew by the pointer, and its number in `scripts/doc-ceiling.json`
  rose from 17,109 to 17,268.

### Wave 07: in Codex, a document is read whole

- **The preamble of every Codex entry gains a reading rule:** one document per command, never less
  output than the default, and when a result says `truncated output`, the missing lines are read by
  range before the document is acted on. Codex returns at most 40,000 bytes for a read and cuts the
  middle; no document of the package is longer, so the cut came from reading several at once. A test
  holds the rule in every entry made from a command. The rule adds 323 bytes to each of them: the
  three commands on the ceiling list (`tm-flow`, `tm-tickets`, `tm-session-analyze`) had their numbers
  raised by that much in `scripts/doc-ceiling.json`.
- **Two source lists stop reading as one command.** `/tm-plan` lists the documents that constrain a
  ticket one per line, and where `/tm-implement` loads its four skills the Codex copy says one per
  command. The lists of `/tm-plan-validate`, `/tm-pr` and `/tm-acceptance` were already one source
  per line and are left as they are: the preamble is what reaches them.

### Wave 06: a document pair nobody touched is not read again

- **`/tm-doc-validate` records what it validated and judges the delta.** The validation file of a
  pair gains `## Validated state`, written by the same `scripts/validated-state.mjs` the plan
  validator uses, one row per section of the pair's two sides. On a later run an untouched pair keeps
  its verdict without its documents being opened; in a pair that changed, the changed sections and
  what cites them are judged again, and the others keep the verdict they had
  (`skills/doc-validate/delta.md`).
- `skills/doc-validate/SKILL.md` lost its paragraph of history and its number in
  `scripts/doc-ceiling.json` went from 11,387 to 11,345.

### Wave 05: a plan is checked by a script before a validator spends a round on it

- **`scripts/plan-check.mjs`.** `/tm-plan` runs it before handing the plan over and after every
  amendment, and `/tm-plan-validate` takes its findings as findings, each under the prefix it carries:
  a request that changed after the tickets were cut, a deliverable naming a script or a make target
  the repository does not have, an SI that edits its own ticket, a criterion the plan does not account
  for, a dependency that does not exist or closes a cycle, a ticket or a node map that is not on disk.
  A command whose runner it does not know is listed as not judged. Run over 400 real plans, it found
  nothing in 260 and a request that had moved in 136.
- **`/tm-plan-validate` judges what changed since its last verdict.** `scripts/validated-state.mjs`
  records each part of the plan, the ticket and the node map under `## Validated state`, and says
  which parts changed. A plan nobody edited keeps its verdict without a second reading; an amended
  one has the changed SIs, and what cites them, judged again (`skills/plan-validate/delta.md`).
- **A step only the owner can do is an SI marked `Done by: owner`**, with the evidence it leaves.
  `/tm-implement` never runs it and waits for the owner to record it in `progress.md`; the validator
  files an unmarked one under `IC`.
- **`blocker-state.mjs` reads `done (PR #123)` as done.** It compared the Status line with the bare
  word, so a blocker the owner annotated still blocked.
- `/tm-plan` no longer reads a kept review round (`.run-<n>.md`) as an earlier ticket's review.
- `skills/plan-validate/SKILL.md` lost three sentences of rationale and its number in
  `scripts/doc-ceiling.json` went from 17,194 to 17,109.

### Wave 04: a review round reads the one before it

- **Each round keeps its record.** A re-run of `/tm-review` copies the review file to
  `reviews/<NN>-<slug>.run-<n>.md` before writing; `reviews/<NN>-<slug>.md` stays the latest round,
  the one the scripts read. The record gains `reviewed_head`, the commit the round read.
- **From the second round on, a lens gets the round before and the delta** (`git diff
  <reviewed_head>..HEAD`; in worktree mode, against the kept diff). The delta is reviewed as a first
  review. A finding on a line the delta did not touch is raised only with an `Escaped round <n>` line
  saying why that round passed it, and is counted in `late`. An empty delta ends the round. The rule
  is `skills/change-review/rounds.md`, read only when the ticket already has a review.
- **A severity floor for a defect of the plan.** A finding whose fix is above the code sends the work
  back to the plan only from `high` up; below that it is fixed in the change or deferred.

### Wave 03: a run nobody answers has its own branch

- **`unattended`, a word of the arguments.** Nine commands take it (`/tm-implement`, `/tm-review`,
  `/tm-acceptance`, `/tm-pr`, `/tm-tidy`, `/tm-trim`, `/tm-plan`, `/tm-plan-validate`,
  `/tm-diagnose`) and read `skills/asking/unattended.md` (§9) before any gate. Without the word every
  gate is asked as before; `continuous` still only skips the pause between SIs.
- **A gate nobody answers takes one of three exits**, after a standing answer was looked for: decide
  from the approved documents and record the decision; go on with the item flagged under
  `## Flagged for the owner`; or keep it as the run's one question, asked last. A change of scope, a
  product choice, a value no source gives, a consent, and any act that leaves the machine are never
  decided there. The file carries the rule gate by gate for the stages a wrapper runs: a failure that
  does not reproduce is recorded as not reproduced and the run goes on, the pinned tests of a bug stay
  skipped and flagged, a suppression is not added.
- **Who wins against the prompt that started the run is settled by subject:** what the session cannot
  do and what happens between stages are the wrapper's; how a stage works inside is the plugin's.
- **`/tm-pr` opens the body with what was flagged.** The `pr` skill grew 163 bytes and its number in
  `scripts/doc-ceiling.json` rose to 12,904.
- The rule that a stage names the next stage for the owner (`scripts/skill-invocation.test.mjs`) did
  not need to change: the branch never tells the run to start a stage.

### Wave 02: an answer the owner gives every time is read, not asked

- **`docs/standing-answers.md`, one file per repo.** A decision the owner takes the same way on every
  run (a gate always answered alike, an instruction typed as an argument every time, a preflight stop
  with one way out) is recorded once, in the format of `templates/standing-answers.md`. A stage reads
  the file before it opens a gate, applies the entry that answers it and says it did; the rule is
  `skills/asking/standing-answers.md` (§8), and `/tm-implement` and `/tm-plan`, which do not load
  `asking`, point at it. A fact about the project stays out, and so does removing a pinned test.
  The stage records an entry only on the owner's yes, offered as one line of its closing report.
- **Six gates have a name**, so an entry and its gate meet without guessing: `review: cut`,
  `review: close`, `pr: open`, `pr: after-open`, `implement: dirty-tree`, `implement: pause`. A test
  holds the list of the template and the names the stages use to each other.
- **`/tm-review` no longer asks what the disk says.** With no fixed point it takes the `fixed_point` of
  the ticket's review file, or the base `blocker-state.mjs` prints; when the ticket's `manifest.txt`
  exists and its files are uncommitted, it reviews the working tree without `--worktree`.
- **`/tm-pr` takes the fixed point from the review file**, and after the pull request opens does what
  a `pr: after-open` answer lists (the tracker's fields, the reviewer, following CI). The `pr` skill
  no longer says CI stays with the owner or that no tracker field is ever set.

### Wave 01: the documents read at every entry carry only what that entry uses

- **`/tm-implement` reads what the entry it is in needs.** The skill was 20,572 bytes, read again
  at every SI, and about half of it ran once. It is five files now. `SKILL.md` (9,853 bytes) is
  the per-SI loop and what every entry needs; `preflight.md` is the checks of every entry;
  `first-run.md` is what a fresh run does before the first SI (the blockers, what the owner
  allows, the baseline, the task list and the mold of `progress.md`); `fix-loop.md` is read when
  an SI's tests fail; `final-verification.md` after the last SI. A resumed run reads 11.6 KB where
  it read 20.6. The text moved as it was. The stop between SIs is said once, in step 6 of the
  loop: the opening paragraph, the Input, the Rules and the command no longer repeat it, and
  `commands/tm-implement.md` is the pointer to the skill. `skills/implement/SKILL.md` leaves the
  ceiling's exception list.

- **`/tm-review` is a pointer, and the review is a stage skill.** The command held the whole
  process, 18,538 bytes, against the anatomy's thin command. It is the `change-review` skill now
  (`review` and `code-review` are names of Claude Code). `SKILL.md` (9,113 bytes) is the path every
  review walks; `dispatch.md` says which lenses a diff leaves out and what every lens is told;
  `review-file.md` is the frontmatter of the review file; `fixing.md` is read when a finding is
  confirmed; `second-opinion.md` with `--second-opinion` and once the review is closed. A review
  with nothing to fix reads 13.8 KB where it read 18.5. The text moved as it was, the call and the
  review file are the same, and `commands/tm-review.md` leaves the ceiling's exception list.

- **Three commands stop repeating their skill.** `/tm-plan` restated the re-entry of a plan and
  the stop without a node map, `/tm-plan-validate` the list of checks, `/tm-pr` the lists of the
  skill's preflight and postflight. Each sense is in the skill only. A command keeps what only it
  says: `/tm-plan` the `amend` argument, the blockers read before slicing and the one next
  command; `/tm-pr` the review that must exist before the body and the question before opening
  the pull request.

- **The artifact header cannot drift.** The four lines every artifact opens with (`plugin_version`,
  `model`, `harness`, `instructions`), with how to fill each one, are written in 22 documents. They
  stay there: a pointer would cost a read at every stage run. A rule in
  `scripts/plugin-version.test.mjs` fails when one copy differs from the others or changes the
  order, and the skill anatomy's checklist names the header.

- **A line written in two documents fails `npm test`.** `scripts/copied-lines.mjs` refuses a line
  of 120 bytes or more that two documents of `skills/`, `commands/`, `agents/` or `templates/`
  hold, so a paste cannot bring back what this wave took out. `scripts/copied-lines.json` lists the
  seven lines copied on purpose with how many documents hold each: the note a stage skill opens
  with (33), the `instructions` line of the artifact header (22), and five pointers and
  instructions that 2 to 5 commands, agents or skills each need. The rule sees a literal copy,
  never the same sense in other words. `AGENTS.md` states it.

### Wave 00: the repository's own tooling

No stage changes what it does in this wave. Every wave after it edits the text of a stage, and this
one makes that edit cheaper: the repository says what the edit carries, a test stops repeating a
sentence, and a document that grew is refused.

- **The repository has its own instructions.** A session opened here did not know that an edit to
  a stage's text carries the rebuild of `codex/`, `npm test` and a line in this file: the owner said
  it each time. `AGENTS.md` says it now, with where a wave's entry goes while `plugin.json` keeps
  the released version (under `## <next version> (in progress)`, the first heading of this file)
  and where the anatomy of a skill, a command and an agent is. `CLAUDE.md` is the import of it:
  probed on Claude Code 2.1.358, an `AGENTS.md` alone is not loaded, and one imported from
  `CLAUDE.md` is. The three rules for writing a skill that lived in the owner's global files live
  there, and the checklist of each anatomy points at the fan-out.
  `scripts/repo-instructions.test.mjs` fails when the two files hold more than one copy of the
  text, or when either cites a path the repository lacks.
- **`/tm-plan 03-checkout` pasted in the terminal opens the stage.** `/tm-plan` typed alone opened
  the menu, but the line a postflight tells the owner to run, pasted with its arguments, answered
  "Unknown command", and the owner went back and wrote `/thasmorato-skills:tm-plan 03-checkout`.
  Each of the 54 commands now carries `name: tm-<file>` in its frontmatter, the one change of this
  wave that someone who installs the plugin sees. The long name still answers and no name changes.
  The accepted risk: the documentation promises the bare name in writing only for a plugin's
  skills, and for a file under `commands/` it rests on "same frontmatter as skills" and on the
  probes (Claude Code 2.1.358). If a later Claude Code stops honouring the field, the plugin is
  back where it was. The Codex build ignores the field. `scripts/command-names.test.mjs` fails on a
  command with no `name`, or with one that is not its file name.
- **`npm test` refuses a document that grew.** Nothing measured the plugin's own documents:
  nineteen were past 10 KB as Codex reads them, the largest `commands/tm-flow.md` at 29,420 bytes,
  and every wave adds text to one of them. The ceiling is a ratchet with two heights. One read in
  Codex returns 40,000 bytes, so no document passes that, with no exception. Below it the target is
  10,000 bytes, and `scripts/doc-ceiling.json` lists each document over it with the size it had
  when listed. That number only goes down: a listed document that grew is refused, and so is one
  that shrank while its number kept the slack, or that is back inside the target and still listed.
  A change that needs the room cuts another passage or raises the number in the same diff, in
  plain sight. A document is measured in the generated package, once per source file, at its
  largest copy (`scripts/doc-ceiling.mjs`). `scripts/doc-size.mjs` is another check, for the living
  documents of the repository that uses the plugin.
- **`DS-N` means one thing.** The code was "Dispersion" in `plan-validate` and in
  `tickets-validate`, and "Document size" in `doc-validate`, so a `DS-3` in a verdict had to be
  read with the validator that wrote it. "Dispersion" keeps the code; "Document size" is `SB-N`
  now (size budget), a code none of the three tables used. A document validation already on disk
  still carries `DS-N` with the old meaning.
- **A test of a stage's text is a contract pin or a writing rule, and the phrase pins are gone.**
  About two in five tests read a stage's text, and most of those repeated a sentence of it
  (`**The SI ends at step 6.**`), so every edit of a stage was an edit of two files and the
  sentence was cemented. Three names now, told apart by who reads the text the test fixes
  (`docs/anatomy/test-anatomy.md`). A *contract pin* fixes a token another file or a script reads:
  a field or a heading of an artifact (`baseline_failures:`, `## Sources checked`), a path, the
  flags of a script. It stays, and names its reader. A *writing rule* holds for every document of
  a kind. It stays. A *phrase pin* fixes wording only the model reads. It is deleted, the ones born
  of a bug included, after a try at rewriting each as one of the other two. A test that mixed the
  two keeps the contract. That one given stage points at a file, an agent or a script was a phrase
  pin on that stage; the two ends of every pointer are rules now, four of them new in
  `scripts/references.test.mjs`: every agent is named by another document, every file of a skill
  is cited by another document, every script is cited by a document or named by another script,
  and every command is listed in the README. The command line of an outside program (`claude`,
  `gh`) is a contract only when the repository holds its other end, and a ban on a wording is a
  rule only when it runs over every folder.

  The behaviors below lost the test that repeated their wording. Each is described in the entry of
  the wave it shipped in; nothing reads their text but the model, so the retro is what notices one
  coming back.
  - **`/tm-implement`** (0.7.0, Waves C2a, D2, D3 and H): tests run through `test-runner`; the
    preflight checks that the dependencies are installed; the final verification runs a build
    smoke test; a stop suggests the `/compact keep:` text; an SI ends at its close-out, step 6;
    each new case is shown red with `mutate-once.mjs`; a visual criterion with no browser tool is
    `blocked`; the seed, the reset and the test account come from the router before any search; a
    session in a linked worktree takes its port and database from `docs/parallel-sessions.md`; a
    merge that resolved a conflict is followed by `after-merge.md` (install, regenerate, rerun the
    area, recheck acceptance), here, in `/tm-pr` and in `/tm-flow`.
  - **The design, the plan and its validation** (0.7.3, and 0.7.0, Wave C1b): the design and the
    plan route each node and each SI by what it does and read the rules file a row names; a
    departure from a guide rule, an ADR or the Exclusions is a `> Decided:` citing file and line;
    the validator reads the stack guides' rules, never the router alone; `IC` against a rule
    holds even when the node map prescribes the departure; every state the plan keeps is traced;
    a file cited as existing and missing is `GR`; an SI that edits the ticket or the criteria
    file is `IC`; `clean` needs `## Sources checked`; the four readers of a library read the
    installed version (`library-docs.md`); the researcher reads the ADRs and the lockfile first;
    the tickets validator checks that an edge names what is consumed; a bugfix is planned only
    from a diagnosis with its cause found; the pattern scout brings the layout and the closest
    sibling rule; a visual criterion names the computed style in the plan and the cascade in the
    design.
  - **`/tm-review`** (0.7.0, Waves D3 and G): a fix that changes what a caller or the user
    observes is asked on its own, before any code; a question with no source carries no
    recommendation, and a rule the project wrote is recommended; a UI or CSS fix is checked in the
    browser; the review never commits to satisfy its preflight, and a file outside the manifest
    stays out of the findings; a skipped second opinion is said with its reason, the command is
    named and never run, no lens receives the first review, and `/tm-flow` names the second
    opinion as optional.
  - **`/tm-pr`, `/tm-pr-map`, `/tm-walkthrough` and `visuals`** (0.7.0, Wave L1): a map lists every
    changed file exactly once with a reading order, drawn with `change-map.mjs`; `/tm-pr-map`
    fetches `pull/<number>/head`, takes its evidence from `gh pr checks`, and never posts,
    comments, approves or checks out; a one-way door is always `close`, storing what a user
    writes raises the attention, and the attention is never a reason to skip the owner's review;
    the body says why in one sentence, an open pull request is edited with `gh pr edit`, and a
    defect found while writing is named as not reviewed; `/tm-pr` has a preflight and a
    postflight.
  - **The tests** (0.7.0, Wave D2): the plan names the behavior that turns a case red, and `tdd`
    the assertions that pass vacuously; `review-tests` reports a surviving mutant and asks that a
    test assert the reason of an error; the mocks limit is about three; the stack guide names the
    mutation tool; `/tm-diagnose` sweeps for the same defect elsewhere (its section 7); the
    guideline generator records where a test account's password comes from, never the value.
  - **`/tm-acceptance`** (0.7.0, Wave D1): the verdicts come from `acceptance-checker`; the visual
    checks are mechanical where they can be (`naturalWidth`, `elementFromPoint`, overflow,
    viewport), from `visual-checks.md`, which `ui-audit` reads too.
  - **The hand-offs** (0.7.0, Wave C2b): the third `dirty` run of a judge hands the decision back
    to the owner; the stages of a ticket read its blockers from `blocker-state.mjs`; a stop report
    opens with where each criterion stands; a question never widens the request, offers the
    minimal variant, and has no recommended "approve" at the stage's own gate; `/tm-trim` and
    `/tm-tidy` check a proposal before offering it; `/tm-flow` asks the gear again when the work
    outgrows it.
  - **Parallel sessions** (0.7.0, Wave H): the env file is described by its variable names, never
    by a value; `/tm-flow` reads every worktree before it builds the matrix, keeps the worktree
    column, asks the worktree question when frontier tickets can run at once, and prints the
    worktree commands only when asked, never running them.
  - **The ADR bar** (0.7.2): the bar is structural, evident, stable and costly to reverse; a base
    technology clears it when chosen or replaced, not when used; a change of mind that is cheap to
    undo stays where it is written; a recorded decision is amended only when the change contradicts
    it; the bar's sections apply in the order its file gives, a temporary choice below, and the
    analyzer follows that order and takes a changed section only through the bar; a writer reports
    each changed decision with its record (`recorded:`, `contradicts:`, `below the bar:`,
    `clears the bar:`); the five stage commands hand a changed decision off through
    `changed-decisions.md` and name no ADR command of their own, and that file names
    `/tm-adr-propose "<decision>"`, never the sweep; a regression is a change that contradicts an
    accepted ADR, never "a changed decision with no ADR"; the back-edge of `/tm-flow` proposes one
    decision.
  - **The decision map** (0.7.0, Wave J): the destination is agreed first, and a map with no fog is
    skipped; each decision type names the stage that resolves it, which the owner runs; one decision
    per session, a revision keeping what it replaced (`was:`) and a new decision taking the next free
    id; each session sweeps what was decided elsewhere and reviews every fog item against it; the map
    never writes code, and closes into `/tm-decompose`; `/tm-flow` offers `/tm-decision-map <effort>`.
  - **The retro and the reports** (0.7.0, Waves I1 and I2, and 0.7.1, Wave B): a finding takes the
    lowest level that resolves it, and a repo's skill extends the plugin's without copying it; the
    four stages that tag a finding cite `levels.md`; `/tm-retro` and `/tm-session-analyze` write the
    report and stop, with no invitation to act, and no stage that looks back edits a plugin file; the
    matrix comes from `flow-state.mjs` and the counts from `retro-measure.mjs`; the last ticket of a
    feature names `/tm-retro` for the owner; the retro ranks a precedent ahead of its copies; the
    retro's command is a pointer with no rule of its own; every step of the retro's workflow ends on
    `**Done when**`; a defect is a `repo-code` finding, never a third kind; a mechanical finding goes
    straight to a check, without the promotion filter; the environment lens says which stage reads
    each category; the session analysis reports the wasted calls, and its analyst reads a `queued`
    turn as the owner's; the flow report puts the other answers, clarifications and overrules beside
    the cost.
  - **Living documents and ADRs** (0.7.0, Waves E2 and E3): the six writers of a living document
    follow `living.md`; `/tm-acceptance` absorbs through `absorb.md`; `/tm-adr-propose` delegates to
    `adr-analyzer`.
  - **Steering and guardrails** (0.7.0, Wave I3): the guidelines generator writes a pointer, never the
    rule copied, into the `CLAUDE.md` and `AGENTS.md` of each subproject; the plan and the design load
    the guides of the files they will create; `Runs in` is detected from the compose file; a `PL`
    finding never makes the steering verdict `dirty`; the guardrails inventory looks for dead code,
    cycles and warnings let through (`knip`, `vulture`, `deadcode`, `madge`), and the message of a
    dependency-linter rule names the fix.
  - **Re-sending the context less** (0.7.1, Wave D): a living document is read by its outline and the
    sections an effort touches, and searched before anything is added; the PRD writer moves the
    `## JSON contract` of an old PRD beside it, which the validator reads as a relocation, not a
    removal; a hand-off reads "you run: `/clear`, then" the next command, in `asking`, in the command
    anatomy, in `/tm-flow` and in the six stages that name what comes next; what only the
    conversation holds is written by `/tm-handoff` before `/clear`; one wait per command, once per
    SI, and in Codex a wait that returns early is followed by another long one; `/tm-acceptance`
    sends the checker to the route and the control, and the checker reads a snapshot before a
    source file; `/tm-review` lists the changed files once (`git diff --name-only`), resolves the
    guides once from the routing table, runs `review-ui` and `review-data` only when the diff
    touches their surface (the data one decided from the hunks), runs every other lens on every
    diff, defines **documentation only**, and runs the full set when in doubt; `review-standards`
    reads the Non-negotiables on every review, the guides the review resolved, and the ADRs whose
    `scope` is `repo-wide`; `/tm-flow-report` names the agent of its fan-out; the session analysis
    passes over a session that only ran it, one session per stage.
  - **The catalogs a review loads** (0.7.0, Wave B), one case each, which a project hit and the
    catalog lacked: bcrypt is only CPU-hard and truncates at 72 bytes, with the minimum Argon2id,
    scrypt and bcrypt parameters; a sealed session cookie (Iron Session) has no revocation of its
    own; refresh rotation consumes atomically, revokes the whole family, and survives a concurrent
    refresh (grace window, single-flight); a one-time link in a GET is consumed by a link scanner
    (`#token=`); a secret typed in a terminal stays in the shell history; a login that returns early
    for an unknown user needs a dummy hash; `NEXT_PUBLIC_` ships to every visitor (`server-only`);
    existence disclosure, 404 or 403, where masking is not authorizing; `review-docs` checks a
    generated OpenAPI spec for a schema with no `properties` and for every status the handler
    returns; `review-architecture` reads `apparent-modularization.md`, the smell with the deletion
    test; a business rule at the edge (guard, interceptor, middleware) is a smell the web detail
    points at; a swallowed error is judged by the boundary of the unit of work (dead-letter); a
    compensation inside one database is a finding; a stack guide mines **Runtime assets**,
    **Configuration** and **Migrations**; Playwright names the app started outside `webServer` and
    the server-side call `page.route` cannot see; MSW has an E2E mode in `instrumentation.ts`; a
    Mermaid label with a syntax character is quoted.
  - **Agent documents and the session analysis** (0.7.1, Wave C): `writing-for-agents` holds its
    seven sections and each named rule under them, and the skill anatomy points at it without
    restating its terms; the guideline generator, the two guide generators, the retro and the
    session analysis call the skill before they write; the session analysis reads the steering
    files of both scopes for no-ops and for rules in the wrong home, cites a personal file by file
    and line number, never quoted or paraphrased, and lists an instruction the session never
    exercised as **Not exercised**, never as a no-op; a query that found nothing is not a failed
    call; an error then a retry is a signal, and tool economy is judged on whether a call failed
    and how many characters came back.
  - **Skill descriptions** (0.7.0, Wave K): the descriptions of `architecture`, `clean-code`,
    `data-access` and `security` open with the trigger ("Use when someone asks") and say to load
    the skill even when the problem looks familiar. Whether a description fires is measured by
    `claude plugin eval` over `evals/`.
  - **Artifacts and audits**: the `instructions:` list of an artifact is filled from the sentinels
    the harness loaded, never by opening a file to find one (the 22 producers); the dependency
    auditor reads the declaration files of agent extensions only through the script and reports env
    names, never values; a live test of a skill runs outside the plugin's source, with no fixture
    that names the answer, with `--setting-sources project,local` and `--strict-mcp-config`; the
    Codex entry of `/tm-implement` names the tools a wait is made with (`yield_time_ms`,
    `wait_agent`, `send_message`); the session analysis names the steering files by the paths each
    harness loads them from (`.claude/CLAUDE.md`, `CLAUDE.local.md`, `~/.claude/CLAUDE.md`,
    `~/.codex/AGENTS.md`).

  Where every document of a kind already complied, a pin on a typed list of files became a rule over
  the folder: no document tags a finding with the old two levels, no living-document template
  carries a milestone tag, no document tells its reader to read a living document whole, and no
  document sends the owner to the next command without `/clear` before it. Of 312 tests of text
  (the estimate was about 209), 100 are deleted, 17 are held by a rule over a folder, 2 became a
  contract, 73 keep only their contract and 120 stay as they were; `scripts/content-rules.test.mjs`
  had nothing left and is gone. The three pins of the 0.7.3 bug, skipped under "delete when read",
  are deleted now that the owner has read them beside the fix: no test of the suite was skipped
  when this wave closed (later waves skip the tests that pin their own bugs).
  `npm test` runs 532 tests, down from 649.

## 0.7.3

One fix, from a retro of the software factory's run of `my-rpg-app` mesa-ao-vivo/04 and the reviews
of biggerpockets (2026-12-18). Five plans on 0.7.0 to 0.7.2, in two projects, prescribed what a stack
guide's rule forbids and were validated `clean`: a `Symbol` sentinel where
`typescript-guide/rules/errors-as-values.md` asks for a tagged variant, screen text in the store
`react-guide/rules/state.md` gives a failure category, `permit!` copied from a sibling controller
against `rails-guide/rules/config-security.md` (a high security finding), a comment of ticket ids,
and `null` for "nothing". The review found each one; in the factory each stopped the run for the
owner. A guide's routing table sends you to a rules file by what the code does ("Returning a
failure"), not only by its path, and the design and the plan matched paths, so the ten design, plan
and validation sessions of mesa-ao-vivo/04 read the router and never the rule.

- **The design and the plan match what each node or SI does against the routing table**, and read
  each rules file a row names (`ticket-design`, `ticket-plan`).
- **A departure is a decision.** A node that departs from a guide rule, an ADR or the ticket's
  Exclusions records a `> Decided:` citing the rule's file and line, or asks the owner. Copying a
  sibling that departs is a departure too (`ticket-design`).
- **The validator applies the rules, and cites them.** `plan-validate` reads the rules files, raises
  `IC` against a rule even when the node map prescribes the departure, and writes
  `## Sources checked` (source, what it binds, the rule applied at file and line). `clean` needs the
  table; the router is never a row of it.
- **Every state the plan keeps is traced.** For each value an SI stores, compares or recomputes, the
  validator names who writes it and who reads it, with the map's signature; a signature that cannot
  carry the value is `IC`. In mesa-ao-vivo/04 a query returned only the visible items while the plan
  kept the last prediction, and the implement had to ask the owner four minutes in.
- **Two checks from the same run:** a file the plan cites as existing and the repository lacks is
  `GR` (a `scripts/init-env.ts` that was never there), and an SI that edits the ticket or the
  criteria file is `IC` (acceptance marks the criteria, `absorb.md`).
- `scripts/rules-read.test.mjs` fails when a reader matches paths only, when the validation file has
  no `## Sources checked`, or when `clean` does not need it. The three bugs are pinned in the same
  file, skipped, for the owner to read and delete.

## 0.7.2

One fix, from a retro of three days of the flow in use on two projects (2026-11-26 to 28). The owner
was sent to `/tm-adr-identify` on every amendment: at least 60 hand-offs, six sweeps in thirteen
hours, two of them empty and one that found a single item the analyzer itself wanted folded into an
existing ADR. The seven analyzer runs took 520 tool calls. The owner's bar, stated twice and saved
each time as a project memory instead of in the plugin: an ADR is architectural, impactful and hard
to change; an amendment or a cheap change of mind is not one.

- **The ADR bar has one home.** It was worded in four places (`domain-model`, `adr-analyzer`,
  `hld-writer`, `templates/declined.md`), each differently, and the analyzer's copy, the one that
  gates, had lost "hard to reverse". It is now `skills/domain-model/adr-bar.md`: structural, evident,
  stable and costly to reverse, all four, with the list of what stays below it (product behavior, a
  change of mind that is cheap to undo, a document catching up with a decision already recorded).
  The other four point at it.
- **Base technology clears the bar when it is chosen or replaced, not when it is used.** The
  analyzer's Step 0 skipped the red flags for anything in a base-technology area, so a price shape
  qualified as "payments". A change of behavior in an area that already uses one goes through the
  four tests.
- **A changed decision carries its record, and only some reach an ADR.** Each of `/tm-prd`,
  `/tm-hld`, `/tm-fdd`, `/tm-components` and `/tm-boundaries` carried the same paragraph: show every
  changed decision, then name `/tm-adr-identify`. Nothing checked the bar, or whether an ADR already
  said it, so a list that gained one entry and a document catching up with yesterday's ADR were sent
  to a sweep of every design document. The rule is now one file,
  `skills/doc-validate/changed-decisions.md`: the writer returns each changed decision with its
  record (`recorded`, `contradicts`, `below the bar` or `clears the bar`), and the command names an
  ADR command only for one that contradicts an accepted ADR or clears the bar. That command is
  `/tm-adr-propose "<decision>"`, the triage of one decision. The sweep stays where the flow has it,
  once the effort's design docs exist.
- **A missing ADR is not a regression.** The commands said "a changed decision with no ADR is a
  regression `/tm-doc-validate` reports". The validator's own rule let a change pass when the
  writer's return had reported it, a return the validator cannot see after `/clear`, and the row in
  the skill had a third wording. `RG` now fires on a change that contradicts an accepted ADR with no
  ADR or Potential ADR amending it. A decision that changed with a source behind it and has no ADR
  is not a finding.
- **The analyzer no longer takes every changed section as a candidate.** On a branch, a change was a
  candidate that amended "the ADR or the section it changed", an ADR for a section that never had
  one. A change that contradicts an ADR amends it; any other is judged by the bar like a new decision.
- **Smaller:** the flow's back-edge and `templates/declined.md` name `/tm-adr-propose` for one
  decision (the template offered `/tm-adr-generate`, which needs a Potential that does not exist yet).
- **From the review (#87):** the order the bar's sections apply in was written only in the analyzer,
  so a writer judging from the bar's file could disagree with it on a decision that matches two
  sections; the order is now in `adr-bar.md`, a temporary choice stays below the bar even when it is
  a base technology, and the analyzer points at it. The validator is told how to find the ADR a
  change contradicts (the accepted ADRs, selected by frontmatter, as `review-standards` does): the
  rule could never fire for a validator that never opened `docs/adr/`. `hld-writer` says what cleared
  the bar in the analyzer's words.
- `scripts/adr-bar.test.mjs` fails when the bar is worded outside its file, when a stage command
  names an ADR command of its own for a changed decision, or when a command calls one a regression.

## 0.7.1

Fixes from two reviews of 0.7.0 in use: a retro of its tool use and token cost over 65 Claude Code
sessions and 356 Codex threads, and a review of the `retro` stage against its own rules. Built as a
stack, one PR per wave (#82 to #85), released together (#86).

### Wave A: the guardrail

- **The repository runs its own tests.** The retro's environment lens calls a repository with no
  pre-commit hook and no CI job a finding, and this one had neither: 482 tests ran only when someone
  remembered the command. `npm test` is now the one test script; `.githooks/pre-commit` runs it
  before every commit (turned on once per clone with `git config core.hooksPath .githooks`), and
  `.github/workflows/test.yml` runs it on every pull request and on `main`. The script uses the
  `dot` reporter: a green run is a few lines, a red one prints each failure.
  `scripts/repo-guardrail.test.mjs` fails when the hook or the job stops running the script.
- **From the review (#82):** the job's token is read-only (`permissions: contents: read`), and the
  guardrail test accepts any `node --test` run over `scripts/*.test.mjs` instead of one exact string.

### Wave B: the retro stage, against its own rules

- **A script sums the measurements.** `/tm-retro` had the model add up about fifty frontmatter fields
  from raw JSON, grouped four ways, and read by hand the files the script skipped. A number added up
  in prose looks exactly like a measured one. `scripts/retro-measure.mjs <feature | feature/NN-slug>...`
  prints the whole Measurements section: one row per finished ticket, totals by plugin version, by
  author and by gear, the reviews by author and reviewer, each lens's precision, the sums per
  artifact, the ticket sets, the instruction sentinels per harness, and each ticket's minutes and
  tool calls from the meta-retros' Cost by stage rows. A field an artifact predates prints
  `not measured`. `flow-state.mjs` now also reads `trim/`, `tidy/`, `walkthrough/`, `diagnoses/` and
  `tickets-validation.md`. `/tm-flow-report` reads the same script per project.
- **One list of measured fields.** The list lived in the skill, in the template and in the flow
  report, each copy different, and the template had no place for about half of it. It is now
  `MEASURED_FIELDS` in the script; the skill and the template cite the script, and tests fail when a
  measured field is one no stage writes, or one the printed section has no place for.
- **A retro names what it covered.** `flow-state` split the free-text `scope` into words and read
  each as a feature, so a retro scoped to a cycle (`scope: 2026-Q4`) covered nothing and its features
  waited for a retro forever, and a retro over the finished tickets of a feature marked the whole
  feature done once the rest finished. The retro's frontmatter now carries `features` and `tickets`,
  printed by the script: a ticket that finishes after the retro leaves its feature `awaiting-retro`
  again. A retro from before the fields is read by its scope, as before. The tickets in scope left
  out as not finished are named.
- **Finished has one definition.** The command accepted `completed`, the skill also `done`, and the
  script neither value from a body: on an older project the command stopped before the skill ran.
  `flow-state.mjs` is the one definition (`completed`, `done`, or `**Status:** completed` in the body
  of a progress file that predates the frontmatter).
- **The command is a pointer.** `commands/tm-retro.md` repeated the skill's workflow as a preflight
  and a postflight, and the two had drifted. Every rule of the stage now lives in the skill, whose
  workflow comes first and ends each step on a completion criterion; the split by author, the
  sentinel check and the cost have a step.
- **A defect is a `repo-code` finding.** `levels.md` called `repo-code` "a defect or a gap in this
  repo's code", while the skill treated a defect as a third kind and the template counted both. The
  report counts `{flow, repo-skill, repo-code, product}`; a defect in what shipped is `repo-code` and
  lands in a ticket.
- **The promotion filter gates prose only.** It exists because a guide or a rule is loaded on every
  later run; a lint rule or a hook adds nothing to the agent's context, and the filter's first
  question rejected common lint rules worth adding. A mechanical finding goes straight to a check.
- **The environment lens says who reads each category.** `/tm-retro` takes every category whose
  evidence is a file on disk (navigation and information access too), `/tm-session-analyze` the ones
  only a conversation shows, and the report template has a place for each.
- **A retro is a dated file:** `docs/retro/<YYYY-MM-DD>-<scope>.md`. The undated name was overwritten
  by a second run over the same scope, against "never edit an earlier entry".

### Wave C: what a session shows, and how agent documents are written

- **The extract keeps what a tool call ran and cost.** `session-extract.mjs` kept only tool names, so
  a mistake the agent made and repaired itself (a red test, a failed type check) left no trace, and
  a 50k-character read looked like a cheap one. Each call now shows the program a `Bash` call ran
  (`Bash(npm test)`), whether it failed and how many characters came back
  (`[failed, 3120 chars]`); the content of a result and every other argument are still dropped.
  Only the first line of a command is read, with quoted text taken out and nothing past a heredoc
  or a substitution, and only a known runner keeps its subcommand. The Cost by stage table gains
  `Failed calls` and `Result chars`. In Codex these are `not measured`.
- **Error, then retry is a signal.** `session-segment-analyst` reports a failed call the agent then
  repaired as an `automated-checks` signal, the evidence that a check would have caught it, and
  judges tool economy on the size of what came back. `/tm-session-analyze` and `environment.md`
  read it under Automated checks.
- **`writing-for-agents` is a reference skill.** The rules for writing a document an agent loads
  (pointers, the two loads, where each piece sits, completion criteria, the tests for a sentence,
  the positive, leading words) lived in `docs/anatomy/skill-anatomy.md`, which does not ship, so no
  stage running in a project could load them. They are now `skills/writing-for-agents`, open and
  listed in `KNOWLEDGE_SKILLS`, with a `-fires` and a `-near-miss` eval case. `skill-anatomy.md`
  keeps this plugin's mechanics and points at the skill. `guideline-generator`,
  `/tm-generate-stack-guide`, `/tm-generate-test-guide`, `/tm-retro` (when a finding becomes a
  proposed line) and `/tm-session-analyze` load it.
- **`/tm-session-analyze` reads the steering files.** `environment.md` defined the category and no
  stage ran it. A new step reads the repository's `CLAUDE.md` and `AGENTS.md` and the owner's global
  `~/.claude/CLAUDE.md` and runs every instruction through the no-op test and the wrong-home test
  (a mechanical rule becomes a check, a judgement rule moves to the stack guide or the review
  standard), with the session as the evidence of what each line triggered.

- **From the review (#84):**
  - *A Bash label could carry an argument.* After a runner (`git`, `npm`, `docker`...) the extract
    kept any lowercase word that looked like a subcommand, so `git checkout acme-client-payroll`,
    `docker login hunter2pass` and `npx secretpkgname` came through whole, into segments a
    meta-retro quotes. What may follow a runner is now a closed list of known subcommands, and a
    package script is kept only when every part of its name is on it (`test:unit`, not
    `deploy:prod-acme`).
  - *A program behind a blank line, a variable, a wrapper or a shell keyword was lost* (`sudo npm
    test` read as `sudo`, a command after a newline as `opaque`), which weakened the error, then
    retry signal. The label now comes from the first line that names a program, and still stops at
    the first heredoc, substitution or open quote.
  - *The owner's global file was quoted into a project report.* `/tm-session-analyze` step 3c
    cites a line of `~/.claude/CLAUDE.md`, `CLAUDE.local.md` or `~/.codex/AGENTS.md` by file and
    line number, never quoted or paraphrased. It reads the files the session's harness loaded
    (`.claude/CLAUDE.md`, `@path` imports, Codex's `AGENTS.md` chain), and an instruction for a
    task the session never did is listed as not exercised instead of failed as a no-op.
  - A `grep` that found nothing exits non-zero and is marked `failed`: the analyst is told that a
    query's exit status is an answer, not a failure.
  - The near-miss eval for `writing-for-agents` is now a README section written for people. The
    anatomy's "no stray bullets, no empty sections" item became a test over every skill, command
    and agent; the tests of the skill check its headings and rules instead of loose substrings.

### Wave D: re-sending the context less

The retro of 0.7.0 in use measured 11.4B input tokens in Claude Code and 6.1B in Codex against 72M of
output: nearly all of the cost is a context of 200k tokens and more, sent again on every call.

- **Codex waits once.** In Codex, `tm-implement` waited on tests with `write_stdin` and a
  `yield_time_ms` of one second, again and again, and sent a progress message every few calls: about
  30% of Codex's input. Every generated Codex skill now opens by saying a command or an agent is
  waited on once, with a `yield_time_ms` of minutes or one `wait_agent`, and that progress is sent when
  a step finishes. `/tm-implement` carries the rule for both harnesses: one wait per command, progress
  once per SI.
- **A living document is read in part.** The writers were told to read a living document whole before
  amending it; a PRD had reached 1.33 MB and an HLD 878 KB, and 45 reads failed on size. `living.md`
  now says: read the outline, then the sections the effort touches, and search for an id or a term
  before adding it. `scripts/doc-size.mjs` reports a living document over 100 KB or a section over
  25 KB, `/tm-doc-validate` fails it as the new `DS` category, and the writer runs it after amending.
- **The PRD's JSON contract is a file beside it,** `prd.contract.json`. It was 40% of the largest PRD,
  read by every stage that opened the document and needed only by `/tm-doc-validate`. `prd-writer`
  moves an inline `## JSON contract` section out on its next amendment. The scope keeps its own
  inline: it dies with the effort.
- **A stage hands off into a fresh context.** A whole ticket ran in one session, at 204k tokens of
  context per turn. The stages already hand off through files, so the closing line of a stage is now
  `/clear`, then the next command (`/new` in Codex); `/compact` remains for a stage continuing
  itself, the next SI of `/tm-implement`. The rule is in the core of the `asking` skill and in the
  command anatomy, and `/tm-flow` and `/tm-implement` say it.
- **`asking` is a short core.** It was 16 KB, loaded by every command. Sections 1 to 3 stay (resolve
  the id, offer a choice, ask only decisions); the markers and assumption classes (`markers.md`), the
  gate (`gates.md`) and the handoff (`handoff.md`) are read on the branch that needs them, under the
  section numbers other files cite. The 37 commands that restated the skill beside the call that
  loads it now only load it.
- **The acceptance checker is sent to the screen.** At 13M tokens a run it was the most expensive
  subagent, and most of its shell calls were `sed` and `grep`, which suggests it read the source to
  find the screen. `/tm-acceptance` passes each item's route and control; the checker finds controls
  from the browser's snapshot, and returns a **Source read** line naming any source file it opened
  and why, so the next retro can settle it.
- **The review resolves the standard once.** `/tm-review` writes the list of changed files beside the
  diff and resolves the stack guides from the router's table once; `review-standards` reads the
  guides it is handed and the rules a changed hunk touches, where it read the router and every guide
  itself. `review-data` runs only when the diff touches data access, and a diff that changes
  documentation only runs `review-spec`, `review-standards` and `review-docs`.
- **Every fan-out names its agent.** `/tm-flow-report` dispatched "the Agent tool once per project"
  and left the type to the model. It names an exploration agent now.

- **From the review (#85):**
  - *The standards lens stopped reading the non-negotiables.* Once `/tm-review` passed it the stack
    guides, it opened the router only when none matched, and the router's Non-negotiables belong to
    no guide. It reads that section on every review. Its ADR pre-filter searched by feature and
    path, which an ADR never carries: it now takes every ADR whose `scope` is `repo-wide` or the
    layer of the change, then the ones that list the feature.
  - *`/clear` dropped what only the chat held.* A preference or a decision no artifact records is
    written down first, or the closing line names `/tm-handoff` before `/clear`. Six closing lines
    that named the next command without `/clear` (one recommended `/compact`) now name it.
  - *After `/clear`, `/tm-session-analyze` read the session it was started in.* With no id it takes
    the most recent session that did any work and passes over one that only ran the analyzer, in
    both harnesses. The command says a flow ended on `/clear` is one session per stage.
  - *Only two lenses have a surface.* "A lens runs when the diff touches its surface" read as a
    rule for all nine; every lens but `review-ui` and `review-data` runs on every diff. The data
    surface is decided from the hunks, since a file's name hides a `fetch` in a component, and
    "documentation only" is defined: prose a person reads, never a prompt, a template, a config or
    a contract a lens judges against.
  - *Moving the contract out of an old PRD read as a regression.* The writer reports the move, the
    validator accepts a section that stands whole in `prd.contract.json`, an old PRD is compared
    with the section it still holds, and `/tm-docs-migrate` moves it.
  - *The checker's Source read reached nobody.* It is kept in the acceptance record (`source_read`
    and a section), and `retro-measure.mjs` sums it.
  - *`doc-size.mjs` closed a code block on any fence.* A block closes on a fence of the character
    that opened it, at least as long, indented or not, so a heading inside a nested block is not a
    section. A test with accented text now tells bytes from characters, and `--root` with no
    directory says so.
  - In Codex, a wait that returns before the command ends is followed by another long one. Local
    rollouts show waits honoured up to 60 seconds and none asked for beyond that, so "minutes" in
    one wait is unproven.
  - The tests of this wave check that every `asking` §N citation lands in the file that holds §N.

## 0.7.0

Built as a stack, one PR per wave (#60 to #79), released together.

### Wave A: foundation

- **Every command carries the `tm-` prefix.** Claude Code ships `/plan`, `/review` and `/pr`, other
  plugins ship `/implement`, `/retro` and more, and a bare name could be taken by any of them. The
  old names are gone, with no stub. The stage skills keep their names, gain `user-invocable: false`
  and leave the menu: the command is the way in. `scripts/command-names.test.mjs` checks the prefix,
  the flag, and that no file cites a command by its old name.
- **Skill tool calls use the full name** (`thasmorato-skills:asking`), so no other plugin's skill
  answers. In Codex the stages already were `tm-<command>`; the build no longer adds a prefix of its
  own, and a test keeps the names equal in both harnesses.
- **Every agent declares its `effort`:** `high` for the writers, analysts and reviewers, `medium` for
  the generators that transcribe a decided document, `low` for `pattern-scout`, which only collects.
  In Codex it becomes the agent's `model_reasoning_effort`; no agent pins a model, in either harness.
  `/tm-flow` recommends `/effort xhigh` before `/tm-implement`; `max` is not the default.
- **Who wrote it.** Every artifact that records `plugin_version` also records `model` and `harness`,
  and `progress.md` the Codex thread id. `/tm-retro` and `/tm-flow-report` group by model and
  harness too, and read reviews by author × reviewer pair.
- **What the retro measures is written.** `progress.md` has every field from SI-1, including the new
  `failed_deliverables`, one finished value (`completed`; `/tm-retro` still accepts the old `done`),
  and is rewritten at every close-out, the close-out of `/tm-review`'s fixes included. A ticket
  carries `type`, `gear` and `acs` in frontmatter.
- **The next command is a line to type, never an option,** and a stage that authors never runs the
  stage that verifies it: `/tm-tickets` no longer runs the ticket validation in a loop before
  showing the set; it names `/tm-tickets-validate` for the owner.

### Wave E1: living docs, the layout

- **The documents describe the system, one folder per feature.** `docs/product/` (the PRD, the
  design system), `docs/architecture/` (HLD, components, boundaries, the system C4),
  `docs/features/<feature>/` (`fdd.md`, `diagrams/`, `ui/`), with `docs/features/README.md` as the
  feature index. `CONTEXT.md` and `docs/adr/` stay. `scripts/docs-layout.test.mjs` fails on any old
  path outside the migration.
- **What belongs to one effort is temporary:** `/tm-interview` names the effort, and its brief and
  its decomposition live in `.scratch/<effort>/`. `features.md` is split into the living index
  (`templates/features-index.md`) and the effort's cut (`templates/decomposition.md`); `/tm-decompose`
  amends the first and writes the second.
- **`/tm-docs-migrate` (temporary)** moves a project from the old layout: it proposes the map,
  including which feature each per-task FDD belongs to, moves nothing before the owner approves, and
  rewrites the references. `/tm-flow` names it when it finds the old layout.

### Wave E2: living docs, amended

- **The writers amend.** `prd-writer`, `hld-writer`, `component-mapper`, `boundary-architect`,
  `decomposer` and `fdd-writer` have `Edit`: an existing document is changed section by section and
  never rewritten, ids are permanent, the text is in the present tense, and every decision the
  amendment changed comes back for `/tm-adr-identify`. The rules are one file,
  `skills/doc-validate/living.md`, read by the writers, `doc-validate` and `acceptance`.
- **Living documents carry no acceptance criteria and no milestone.** The PRD states the whole system;
  the effort's requirements, first milestone and product criteria go in `.scratch/<effort>/scope.md`
  (`templates/scope.md`). The FDD loses `Acceptance criteria` and gains `Rules`; the effort's criteria
  for a feature go in `.scratch/<effort>/criteria/<feature>.md` (`templates/criteria.md`), and every
  ticket AC names the criterion it comes from. `/tm-tickets`, `tickets-validate`, `review-spec` and
  `review-tests` read the criteria there.
- **`/tm-acceptance` absorbs.** With every item passed, each criterion the ticket finished delivering
  becomes a rule in the feature's `fdd.md`, with the test that proves it, or leaves when the FDD
  already says it (`skills/acceptance/absorb.md`). A change to `docs/` alone does not make the
  acceptance record stale.
- **A front page per feature:** `docs/features/<feature>/README.md` (`templates/feature-readme.md`),
  written by `fdd-writer`; at `Level: feature` the PRD is the feature's, `docs/features/<feature>/prd.md`.
  `fdd-writer` folds the `legacy/` FDDs a migration left.
- **The docs the diff makes false (item 119).** The node map lists the documents to amend, the plan's
  Deliverables list every doc citing a renamed or removed symbol, `/tm-implement`'s refactor step fixes
  them in the same SI (and amends the map when the SI departed from it), and living docs cite symbols,
  never `path:line`. `review-docs` now reads the living docs, through the feature index.
- **`doc-validate`** compares an amended document with its base-branch version (`RG-N`), reports a
  criterion or milestone written into a living document (`LC-N`), checks a feature README against its
  index row, and has a new pair, `scope → criteria`. `adr-analyzer` reads the diff of the living docs
  on a branch: a decision changed there is a candidate.
- **`/tm-docs-migrate`** also moves the PRD's milestone and criteria to the scope and each FDD's
  criteria to the feature's criteria file. `scripts/living-docs.test.mjs` holds all of this.

### Wave E3: ADRs and links

- **`/tm-adr-propose "<decision>"`** triages one decision the owner announces before anything is
  planned on it: already decided, not ADR-worthy, `new`, `amends` or `supersedes`, through
  `adr-analyzer`'s new one-decision mode; it writes the Potential ADR and names `/tm-adr-generate`
  (items 16, 55).
- **The ADR says where it applies and what it binds:** `scope` (repo-wide, backend, frontend,
  cross-layer), `subprojects`, `requirements`, `features`; and when it was found: `retroactive`,
  `discovered`, `formalized` (items 15, 56, 57). It names components, concepts and technologies, never
  a file or a class; the paths stay in the Potential (item 58). `doc-validate` checks the bindings both
  ways (`adr → features`), and `adr-linker` reports a feature row missing its ADR.
- **The FDD has an `Authorization` matrix** (role × action, denials included), required when the
  feature has roles or owned data (item 14).
- **Links:** every reference to another document's id is a relative Markdown link to its file, the id
  as the text (`skills/doc-validate/links.md`); the templates show it, `doc-validate` reports a broken
  one or a wikilink (`LK-N`), and a test holds the plugin's own links to it.
- **Properties:** the living documents and the ADRs start with a frontmatter (`kind`, `status`,
  `level`, `feature`; `state` on a feature's README), for Obsidian's Bases; `Status` and `Level` left
  their Metadata lines.
- **Callouts:** each marker has a callout line above it (`> [!CAUTION]` Needs Input, `> [!WARNING]`
  Assumed, `> [!NOTE]` Decided); the marker line itself is unchanged, so the validators still find it.
- **`/tm-docs-migrate`** adds the callout lines and moves Status and Level into the frontmatter.
  `scripts/adr-links.test.mjs` holds the wave.

- **From the review (#83):**
  - *A legacy ticket in progress counted as finished.* A progress file from before the frontmatter
    was read by the first `**Status:**` line anywhere in it, and every SI has one: a ticket whose own
    line said `In progress` took its first finished SI's `done`. The status is now read above the
    first SI only, in any case, with or without backticks.
  - *A ticket's cost could never be measured.* The retro script gave a Cost by stage row to the
    ticket its Stage cell named, and the extractor never wrote one: it kept the command's name and
    merged every ticket a stage ran on. A row is now a stage on a ticket (`tm-implement 02-export`),
    the ticket kept only in the shape a ticket slug has, so free text typed after a command stays
    out. The test builds its meta-retro from the extractor's own table.
  - *Plan revisions were off by one* (`revision` is 1 when first written), and *versions were sorted
    as text* (`0.10.0` before `0.7.1`).
  - `/tm-flow-report` §3 reads the script table by table instead of keeping its own list of
    measurements, and a test fails when the script prints a section the report does not name.
  - `templates/evolutions.md` no longer offers `defect` as a kind. Three tests that compared a
    constant with itself, or searched the script's source for a line, became tests of what the
    script prints.

### Wave C1a: the plan and its validation

- **Fixed (from wave A):** the rename to `tm-` had also rewritten two artifact paths, so the plan was
  written to `plans/<NN>-<slug>/tm-plan.md` and the PR body to `.scratch/<feature>/tm-pr.md`. Back
  to `plan.md` and `pr.md`; `command-names.test.mjs` pins it.
- **The verdict belongs to one version of the plan** (item 7): `validation.md` records `plan_sha256`
  and `plan_revision`; `/tm-implement` refuses a plan whose hash changed, and `/tm-flow` shows it stale.
- **Re-entry and amendment** (items 8, 101): with a plan in place, a `dirty` validation is revised
  against its findings without asking; a plan in execution freezes its done SIs, and an amendment
  takes the next SI id (`/tm-plan <ticket> amend "<change>"`). The plan checks itself before it is
  handed over and after each amendment, and it is written section by section (item 10).
- **Sliced coarser** (item 100): `ticket-plan` weighs the node map first and slices by how each part
  is verified; `/tm-tickets` estimates SIs at the plan's grain and says the totals at the gate, and
  records the owner's slicing in `request-trace.md`, which `tickets-validate` then treats as
  information.
- **`plan-validate` reads the repository** (items 6, 77, 102, 103): `RC-N` for a consequence of a
  requirement no SI handles (collision, UNIQUE, race, atomicity, partial failure), `VB-N` for a
  criterion that cannot be checked with the ticket and its blockers, `DL` against the repo's own
  scripts and CI, framework behavior and repo data grounded in the installed source, an existing test
  counted as proof only when shown red.
- **The plan declares** each SI's `Contracts changed` and their consumers, whether each test starts red
  or green, and the `Verification prerequisites` an AC check needs (item 78); `/tm-acceptance` has a
  `blocked` verdict for a missing one.
- **The node map** reads the `commit and CI gates` and lists the `Observers` of every name the ticket
  changes, and an analogue's framework behavior is read in the installed source (items 102, 103).
- **Research trigger** (item 11): two plausible ways and no source that chooses stop the plan with a
  `> Needs Input:` that names `/tm-research`. `scripts/plan-loop.test.mjs` holds the wave.

### Wave C1b: what goes into the plan

- **The docs of the installed version** (items 5, 13): one rule, `skills/ticket-design/library-docs.md`,
  read by `ticket-design`, `ticket-plan`, `researcher` and `generate-stack-guide`: the version comes from
  the lockfile, a reference already kept for it is reused, then a documentation tool that takes a
  version, then the installed package's own files. What was read is kept per project and per version
  in `docs/research/libraries/<library>@<version>.md` (`templates/library-reference.md`).
- **`researcher` reads the ADRs and the lockfile before searching** (item 12).
- **The contract between features** (item 76): each `Depends on` edge says what it consumes; every
  consumed item becomes an integration criterion of the consumer; `tickets-validate` reports an edge
  with nothing consumed, or a consumed item no AC checks.
- **`/tm-design` and `pattern-scout`** (item 104): no parallel search or backup wake-up while the
  scout runs; the scout brings the layout technique and the closest sibling rule; every new import is
  a dependency edge checked against the boundaries; a missing component id stops at `/tm-components`;
  inherited behavior is an explicit decision; the gate shows the main artifact's skeleton.
- **Scope drift** (item 105): `request-trace.md` pins the request's `source_sha256` and mtime, and
  `/tm-flow`, `review-spec` and `plan-validate` check it; the trace is walked both ways; `fdd-writer`
  marks a rule the task does not ask for; a `Decided` on an approved document rewrites every mention.
- **`bugfix` means a cause to find** (item 106): visual conformity and QA are behavioral; `ticket-plan`
  stops on a bugfix with no diagnosis; `/tm-flow` picks the gear after `/tm-diagnose`.
- **Findings that come back** (item 107): the plan reads earlier tickets' unresolved findings in the
  files it touches, and `/tm-review` hands the lenses the confirmed, unfixed ones.
  `scripts/plan-inputs.test.mjs` holds the wave.

### Wave C2a: the implement loop

- **`test-runner`** (new agent, effort low; item 1): `/tm-implement` runs every test, type-check, lint
  and build command through it and reads only the summary (counts, each failure with its assertion
  and first project stack line, `new` or `already failing`, the rerun command).
- **A baseline before the first SI** (items 74, 108): the type check and the suites run once,
  their failures go to `progress.md` (`## Baseline`, `baseline_failures`), and they never spend an
  SI's attempts or count as `failed_deliverables`.
- **Preflight** (items 3, 108): the dependencies match the lockfile; the branch is current with its
  base (one named stash when the base touched the same files); what the owner allows this run is
  recorded under `## Workspace`.
- **Each SI** keeps the diff to what it asks and ends only at its close-out, never at a status message
  (item 96); a small adaptation goes on its `Deviation:` line, which `review-spec` reads (item 75); the
  stop suggests the `/compact keep: … drop: …` text (item 4).
- **Escalation** (item 108) classifies the block (`doc`, `SI`, `environment`), names a failing tool or
  MCP server, and does not count a diagnostic probe as an attempt; a wait outside the run has a
  deadline; a message from the owner mid-run gets a one-line answer.
- **Final verification** (items 2, 108) runs every test file the plan names, reruns only what was
  edited since the last green, sends a test green only on the rerun to `diagnose`, and runs a **build
  smoke test** of the built artifact with its runtime files. `scripts/implement-loop.test.mjs` holds the
  wave.

### Wave C2b: handoffs, `/tm-pr` and `asking`

- **`scripts/blocker-state.mjs`** (new; item 113): from git, the disk and `gh`, prints as JSON the
  branch, whether it is a linked worktree, how far it is from the base, and each blocker's state
  (`merged`, `in review` with its PR, `implemented, no PR`, `in progress`, `not started`).
  `/tm-design`, `/tm-plan`, `/tm-implement` and `/tm-pr` run it; without `gh`, it says so and judges
  from the disk.
- **`asking`** (item 113): a round opens with the feature and the ticket; the recommendation never
  widens the request, the minimal variant is always an option, one option per independent choice,
  each says what it creates and what deferring costs; an objecting "Other" is answered first; the
  cheap premises are checked and the question says where it looked; a gate on the stage's own work
  has no recommended "approve", and a blocking decision is never left in prose. A new §7, **Hand off
  to the next stage** (item 109): read the disk first, open a stop report with the AC → state →
  blocker table, repeat an open prerequisite (`## Open prerequisites` in `progress.md`) in every
  report until it is resolved, recommend `/compact` before code when the context carries the design
  and the plan.
- **The third `dirty` run** (item 94) of `/tm-plan-validate`, `/tm-tickets-validate`,
  `/tm-doc-validate` or `/tm-review` hands the decision to the owner instead of another round;
  `run:` is counted in the doc validation and the review too.
- **The gear** (items 109, 112) is its own question, asked again when the work outgrows it; the
  order trim → review → tidy → acceptance holds, and a production change after the review gets a
  second pass or a stated skip. A plan's report names one start.
- **`/tm-pr`** (items 110, 112) gets a Preflight (blockers and branch, signing, host and tracker auth,
  the ticket's new `Tracker:` line, acceptance after the last change, a change after the review, a
  visible `Decided (supersedes …)` in the Direct gear, files the branch did not touch, the repo's
  obligations), a required **Decisions that change the request** section, a Postflight (sibling
  placeholders, tracker fields, the remaining tickets), and one body per ticket at
  `.scratch/<feature>/prs/<NN>-<slug>.md`. Committing, pushing and following CI stay with the owner.
  `/tm-tickets` asks whether to create the tracker issues as its own question.
- **`/tm-trim` and `/tm-tidy` check before proposing** (item 111): the repo's complexity gate, the
  owner's written rules, the schema's nulls, the helper in its proposed form; never a visible output
  change or a function only the tests call; trim considers moving a value down so both sides import
  it. `scripts/handoffs.test.mjs` and `scripts/blocker-state.test.mjs` hold the wave.

### Wave D1: `/tm-acceptance`

- **`acceptance-checker`** (new agent, effort high; item 79): the checks run in a context that did
  not write the code. It has every tool but `Edit` and `NotebookEdit` (`disallowedTools`), so it
  reaches the owner's browser MCP server whatever its name, writes only the evidence, and returns
  the verdicts; `/tm-acceptance` writes the record and absorbs.
- **New verdicts** (items 17, 50, 82, 114): `http` (the request in a reproducible `requests.http`,
  the response saved), `run` (a command and its output; a ticket with no screen gets one real local
  run) and `measured` (a non-functional requirement, with its threshold and the value from a load
  test, log, metric or trace). `browser` means an interactive tool on the real controls; a script
  that only takes a picture is not one.
- **Every browser verdict has a Check** (items 80, 81): `mechanical: <what>` or `⚠️ capture only`,
  counted in `capture_only`. `skills/acceptance/visual-checks.md` asks the page whether the media
  loaded, the element is in the viewport, nothing clips it and it is clickable at its center; an
  element that meets the AC's words but cannot be seen fails, and the AC is proposed for amendment.
  The `ui-audit` technical pass runs the same checks.
- **Items** (items 18, 114): one per variant; `Depends on:` makes an item whose dependency failed
  `blocked`, not failed; the last ticket of a story checks every `covered` row of the request trace;
  a deferred item becomes a linked follow-up.
- **Means** (item 114): migrations and the server first; the repo's own capture recipe; an obstacle
  removable locally (a flag, a migration, a seed, a worker, a server the workspace allows) is
  provided, recorded under `## Means provided` and put back, never a verdict. `mocked` is defined.
- **An optional exploratory pass** (items 19, 52) after the checks only suggests, under
  `## Suggested cases`. The report opens with one line per AC. `scripts/acceptance-verdicts.test.mjs`
  holds the wave.

### Wave D2: the tests

- **A case is trusted once it has failed** (item 116): after green, `/tm-implement` breaks the
  behavior each new case names with `scripts/mutate-once.mjs` (new): the text must occur exactly once,
  the file is put back whatever happens, the run goes to a log, and the exit status is the verdict
  (0 killed, 1 survived, 2 could not run). The SI records it on its `Mutation:` line; a
  characterization case does not close the SI without its kill. The plan names the behavior that
  turns each case red; `tdd` says why a guard, a mode, a count, a type or source text need it most.
- **Mutation testing** (items 62, 63): explained once in `testing/fundamentals.md` (reading a
  survivor, equivalent mutants, never a percentage target); the tool per stack goes in the stack
  guide; `review-tests` runs it on the diff's files and reports each surviving mutant.
- **`/tm-test-audit <path> [report | confirm | full]`** (new command and skill; item 20): what the
  suite lacks and what it carries for nothing, conservative removal with evidence, mutation over the
  scope at `report`, removals one at a time at `confirm`, missing tests test-first at `full`; it
  writes `docs/analysis/test-audit.md`.
- **Worth a test, and not**, and **about three mocks per test** (item 21) in the fundamentals;
  `review-tests` asks that an error test asserts the reason (item 22).
- **The testing guide knows what it came from** (item 23): it ends with `## Provenance`; `/tm-flow`
  flags it when those files changed; the next run updates only those sections; a project with no
  tests reads the decisions already taken.
- **`/tm-diagnose` sweeps for the same defect** (item 24) once the cause is known; the confirmed
  siblings become follow-ups, counted in `siblings`.
- **The end-to-end spec per AC** (items 9, 51): `/tm-plan` writes `e2e.md` (template `e2e-spec.md`)
  when the repo has an E2E runner, and reconciles it on re-plan (`new`, `preserved`, `manual`,
  `updated`, `deleted`); `/tm-implement` writes the tests from it and never edits a `manual` one.
  `scripts/test-quality.test.mjs` and `scripts/mutate-once.test.mjs` hold the wave.

### Wave D3: review and implement

- **The fix question of `/tm-review`** (item 115): a fix that changes what a caller or the user
  observes is its own question before any code; a value no source gives is asked without a
  recommendation; a finding that cites the project's written rule recommends complying; a decision
  that changed after approval defaults to delivering as approved with a follow-up; a pre-existing
  defect that blocks an AC is offered as this ticket's. A new **Fixing what was chosen** phase:
  every finding leaves with an `Outcome:` line, a new AC names its SI, a UI or CSS fix is measured in
  the browser, and the phase closes with a structured question.
- **A visual AC** (item 117): the node map names its layer in the cascade, the plan checks its
  computed style in the browser at the SI's seam, and `/tm-implement` treats a missing browser as an
  `environment` block, never a unit test in its place.
- **Reviewing uncommitted work** (item 118): `/tm-implement` writes `manifest.txt` with the ticket's
  files; `/tm-review <fixed point> --worktree <manifest>` diffs the working tree for exactly those
  files, keeps everyone else's changes out, records `mode:`, and never commits to pass its own
  preflight. `scripts/review-fixes.test.mjs` holds the wave.

### Wave H: parallel sessions

- **A second copy of the project has a page.** `/tm-guidelines` also writes
  `docs/parallel-sessions.md` (new template): the ports each session takes, one database per session,
  an env file per worktree (variable names only, never a value), the automations that must take the
  port or the name, and how `.scratch` reaches a worktree. What the repo does not show is asked, row
  by row. `/tm-implement` in a linked worktree records its port and database from it.
- **`/tm-flow` reads every worktree.** `scripts/worktrees.mjs` lists them with the `progress.md` each
  holds, and tells a `.scratch` linked to the main one (read once) from a copy (read from the copy).
  The ticket matrix gains a worktree column.
- **Worktrees are printed only when the owner asks.** Before an epic's parallel-safe tickets, the
  coordinator asks: print the commands, the owner's own tool, or one at a time. Printing gives the
  `git worktree add -b` line per ticket and the `.scratch` step (none, a link, or a copy to bring back),
  and runs nothing.
- **After a merge that resolved a conflict** (`skills/implement/after-merge.md`): install what the
  other branch brought, regenerate what is generated, rerun the area, and recheck the acceptance of
  every criterion it touched. The implement preflight, the `/tm-pr` preflight and `/tm-flow` cite it.
### Wave I1: retro and reports

- **Three levels, and the looking-back stages stop.** `skills/retro/levels.md` (new): a finding is
  `flow` (the plugin, on any project), `repo-skill` (this repo's skills, guides and `CLAUDE.md`) or
  `repo-code` (its code and configuration); in doubt, the lowest level that resolves it, and a repo
  convention extends the plugin's stage without copying it. `/tm-retro` and `/tm-session-analyze` write
  the report and stop: no more "ask what to act on", `flow` is never applied from inside a project.
  The templates count by level; an old `project` tag is read as one of the two repo levels.
- **A registry of reports** (`scripts/report-registry.mjs`): each retro and meta-retro records itself
  in `~/.thasmorato-skills/reports.json`, one file for both harnesses, with its counts by level. With no
  argument, `/tm-flow-report` reads it; a repo that moved is listed as not found.
- **`scripts/flow-state.mjs`**: the per-ticket matrix from the artifacts' frontmatter, from the worktree
  that holds each ticket, with a stale validation, each feature's state (`awaiting-retro` when every
  ticket completed and no retro covers it) and `resolve` for a loose slug. `/tm-flow`, `/tm-retro` and
  `/tm-flow-report` read it; `/tm-implement` names the retro when the feature's last ticket closes.
- **Precedents:** the review verifier marks a `pre-existing` finding that a confirmed one copies as
  `pre-existing (precedent of <n>)`, counted in `precedents`; `/tm-retro` ranks it first among the debt.
### Wave I2: measuring

- **The extractor keeps what the owner sent mid-turn.** A message queued while the assistant worked
  (`queued_command`, `commandMode: prompt`) was recorded nowhere else and was lost; it is now a
  `queued` owner turn (an `invoked` one when it is a slash command). In Codex, the generic `exec`
  wrapper and `multi_tool_use.parallel` are named with the tools they called inside, or `opaque`;
  no argument is ever kept, which a fixture with a secret pins.
- **Cost by stage, counted by the extractor:** active and idle minutes, tool calls, invocations,
  answers outside the options, clarifications and overruled recommendations, in the index and the
  meta-retro (`cost:` and a new section); wasted calls stay with the analysts. `/tm-retro` sums
  minutes and tool calls per ticket beside the `model` and the new `effort` of `progress.md`.
- **`ci_red_after_open`** in a record beside the PR body (`prs/<NN>-<slug>.record.md`, `kind: pr`),
  `pending` until the owner runs `/tm-pr` again after CI. `/tm-flow-report` gains the cost rows.
### Wave I3: steering and guardrails

- **The guides reach files that do not exist yet.** `/tm-guidelines` also writes a
  `.claude/rules/<tech>.md` per stack guide, scoped with `paths:` to the guide's file patterns, and a
  `CLAUDE.md` and an `AGENTS.md` per subproject, each a pointer, never the rule copied; one the owner
  wrote is never overwritten. `/tm-plan` and `/tm-design` match the planned paths against the
  routing table, so a file still to be created gets its guide.
- **Where a command runs:** the router's commands table gains `Runs in` (host, container, either),
  detected from compose, devcontainer, Makefile and CI; a container-only command is its full call
  from the host, and plans copy it so.
- **`/tm-steering-validate`** (new command and skill): reads every steering file
  (`scripts/steering-files.mjs` finds them and the references that point at nothing) and reports
  contradictions, stale references, duplicates and silent overrides, `clean` or `dirty`, in
  `docs/validation/steering.md`. A repo guide that contradicts a plugin skill is listed apart and
  never makes it dirty: the project's guide wins.
- **`/tm-guardrails`** inventories dead code (`knip`, `vulture`, `deadcode`), cycles (`madge`) and
  warnings as errors, and every dependency-linter rule's message names the fix, not only the boundary.

### Wave I4: the plugin itself

- **`/tm-audit-deps` covers agent extensions.** `scripts/agent-extensions.mjs` lists the MCP servers
  (`.mcp.json`, `.codex/config.toml`), marketplaces, plugins and hooks (`.claude/settings.json`) and
  the skills the repo declares, each with its source and whether it is pinned (exact version, fixed
  image tag or digest, marketplace at a commit). It returns env names, never values, and never reads
  `settings.local.json`. The report gains an `## Agent extensions` section: an unpinned server or
  hook is act-now, and the extension files join `lockfiles`, so the `/tm-flow` stale check covers them.
- **Description evals.** `evals/` holds a `-fires` and a `-near-miss` case for each open skill, run
  isolated by `claude plugin eval`. `scripts/skill-evals.mjs plan` prints one command per model for
  the owner to run (local report, no baseline arm); `summarize` makes the case-by-model table.
- **Testing a skill**, a new section of the skill anatomy: a test passes for the wrong reason when the
  harness context (the tester's `CLAUDE.md`, memory, other plugins, MCP servers) or a file that
  already holds the answer (the plugin's own source, a fixture naming the result) told the model what
  to do. Triggering goes to the evals; a live test runs with `--setting-sources project,local` and
  `--strict-mcp-config`, in a toy repo outside the plugin's source.

### Wave B: content rules

- **Security.** `crypto-failures`: only Argon2id and scrypt are memory-hard, bcrypt truncates at 72
  bytes, and the OWASP minimums. `session-management`: a sealed cookie (Iron Session, a cookie session
  store) has no revocation of its own; refresh rotation consumes atomically, revokes the family on
  reuse, and survives a concurrent refresh (a short grace window or an idempotent refresh,
  single-flight on the client or the BFF). `sensitive-data-exposure`: a one-time link in a `GET` is
  consumed by the mail scanner (read `#token=` and `POST`), and a public build variable (`NEXT_PUBLIC_`,
  `VITE_`) named like a secret ships to every visitor, with `server-only` on the server env module.
  `hardcoded-secrets`: the shell history. `authentication`: a login that skips the verify for an
  unknown user. `broken-access-control`: 404 or 403, and masking is not authorizing.
- **Lenses.** `review-docs` checks that a generated OpenAPI spec has `properties` on every referenced
  schema and every returned status in `responses`; `review-architecture` checks that a new module
  holds its own authority.
- **Smells and data access.** New `Business Rule at the Edge` (guards, interceptors, pipes, filters,
  middleware) and `Apparent Modularization` smells; `Swallowed Error` gains the boundary by kind of
  execution (HTTP, message handler, cron); new `Compensation inside one database` rule.
- **Stack guides** mine runtime assets, the one place the environment is read, and migration
  conventions. **Testing:** the case for starting the app outside `webServer`, what `page.route`
  cannot see behind a BFF, and MSW's E2E mode in the app runtime. **Diagrams:** a Mermaid label with
  `/`, `(`, `[`, `{` or `|` is quoted.

### Wave G: two harnesses

- **A second opinion from the other harness.** `/tm-review` ends with step 8: when it ran in the
  harness that wrote the change (the `harness` of the ticket's `progress.md`), it names
  `--second-opinion` for the owner to run in the other one. The new `scripts/second-opinion.mjs`
  skips it on a diff under 25 changed lines that touches no risk path (auth, billing, migrations,
  infra, `.sql`, and the `Risk paths` section the guidelines router gains). The second opinion writes
  `reviews/<NN>-<slug>.second-opinion.md`, unprimed by the first review, and counts `not_in_first`:
  the confirmed findings the first did not have. `flow-state.mjs` reads it as `second_opinion`,
  `/tm-flow` shows it, and `/tm-retro` and `/tm-flow-report` read it per author × reviewer pair.
- **A read-only review session in Codex.** Codex ignores a subagent's `sandbox_mode`, so `tm-setup`
  now installs `~/.codex/tm-review.config.toml` beside the agents (owned, never over a file the
  owner wrote): read-only, every write asked for, the review's effort, no model. The validators and
  `tm-review` run with `codex -p tm-review`.
- **The instruction sentinel.** `/tm-guidelines` runs `scripts/instructions-sentinel.mjs write`,
  which adds one harmless line to the root `CLAUDE.md` and `AGENTS.md` that exist (never creating
  one) with a value only that file gives. The 20 measured artifacts gain an `instructions` field
  listing the values the loaded instructions give, never looked up. `/tm-retro` and
  `/tm-flow-report` run `check` and report per harness which file each stage followed, and which
  stages ran without the project's rules.
- Left for 0.7.x: the division of stages between the harnesses (item 90, with the rest of 69) and
  the UI wave.

### Wave J: the decision map

- **`/tm-decision-map <effort>`**, new, for an effort too big for one session whose path is not clear
  yet. It keeps `.scratch/<effort>/decision-map.md`: the destination, agreed before any decision; the
  decisions taken, each pointing at the document it lives in, a revision dated with what it
  replaced; the open decisions with their type (conversation, prototype, research, someone outside,
  owner task, as-is), each naming the stage that resolves it; the fog; out of scope; the next step.
  One decision per session. Every session first records what came back, sweeps the decisions taken
  elsewhere and reviews every fog item. It never writes code and never becomes the plan: closed, it
  points at `/tm-prd`, and cutting the work is `/tm-decompose`'s. With no fog, it offers to skip
  straight to `/tm-interview`.
- **`scripts/decision-map.mjs`**: `frontier` (the open decisions nothing open blocks) and
  `elsewhere` (the `Open questions` and `> Needs Input:` still open in the effort's documents and
  `docs/`, with file and line). The map lists them and never copies them.
- **`/tm-flow`** lists the map, reports the frontier of an open one, and offers the map before
  `/tm-interview` when the effort's path is unclear.

### Wave K: seeds and descriptions

- **Seeds, resets and test accounts in the router.** `docs/guidelines.md` gains the `Seed` and
  `Reset the data` rows in its commands table and a test accounts table (handle, role, where the
  password comes from, never its value). The `guideline-generator` fills them from the repo's seed
  tasks and fixtures; `/tm-guidelines` asks the owner for the rows marked `to be established`.
  `/tm-acceptance` (and the `acceptance-checker` it dispatches) and `/tm-implement` read them there
  before searching, so a run no longer rediscovers how this project gets to a known state.
- **Four descriptions that fire.** `architecture`, `clean-code`, `data-access` and `security` almost
  never loaded on their own: on a familiar problem the model answered alone. Their descriptions now
  open with the trigger in the asker's words and ask to be loaded even when the problem looks
  familiar. Measured with `claude plugin eval` (3 runs each, before → after): Sonnet 0/3 → 3/3 on
  all four but `security` (1/3 → 3/3); Haiku 0/3 → 3/3 on `architecture` and `clean-code`, 2/3 on
  `data-access`, and still 0/3 on `security`, which it answers alone. Every near miss stayed quiet.
  The anatomy's description rule records how; `scripts/skill-descriptions.test.mjs` keeps it.

### Wave L1: reading a pull request

- **`/tm-pr-map <pull request | base..head>`**, new: the map a reviewer needs before reading a line,
  for any pull request, a colleague's included. What it changes and why; the review attention
  (`close`, `normal` or `light`) from the door, the blast radius and the guidelines' `Risk paths`;
  every changed file once, grouped by role (contract, domain, adapters and callers, entry or UI,
  tests), with the skimmed ones marked; the links between the changed files as a Mermaid flowchart;
  a numbered reading order; what CI proved (`gh pr checks`) and what nothing proves; and when a full
  review pays. It fetches the pull request as a ref and reads the files from git: it never checks the
  branch out, posts, comments or approves. An HTML page, plus a record (`kind: pr-map`) written into
  `.scratch/pr-maps/` only when the repo ignores `.scratch/`.
- **`scripts/change-map.mjs`** draws the list, the links and the order from two refs: each file once
  with its kind (lockfiles, generated files and pure renames only skimmed), the import lines that
  name another changed file (JavaScript and TypeScript, Python, Go, and the import forms of most
  languages), and each file after the files it depends on. `change-map.test.mjs` fails when a
  changed file is left off the map.
- **`/tm-pr` and `/tm-walkthrough` carry the same reading map**: the PR body in a `<details>` under
  the summary, the lesson as its "Where it lives". `visuals` makes it the one view that shows every
  file.
- **The PR body.** One sentence of why before what changed. The merge danger gains the review
  attention (a one-way door, or a radius of `data`, `privacy`, `security` or `money`, is always
  `close`; never a reason to skip the owner's review), recorded with the door and the radius in the
  `.record.md` so `/tm-retro` sets it beside `ci_red_after_open`. A change that starts storing what a
  user writes is a one-way door. A pull request already open gets its body updated with
  `gh pr edit`, never a second one; a defect seen while writing the body is listed as `found while
  writing, not reviewed`.
- **`data-access`** gains the foreign key with no referential action (a delete that starts failing,
  or a cascade nobody chose).
- **Descriptions with no dead triggers.** The 29 stage skills closed to the model lose the
  `on "..."` phrases that could never fire; `skill-descriptions.test.mjs` keeps them out.

**Migration.** Type the new command names (the table below); move the documents with `/tm-docs-migrate`.

| Before | Now |
|---|---|
| `/acceptance` | `/tm-acceptance` |
| `/adr-generate` | `/tm-adr-generate` |
| `/adr-identify` | `/tm-adr-identify` |
| `/adr-link` | `/tm-adr-link` |
| `/analyze` | `/tm-analyze` |
| `/audit-deps` | `/tm-audit-deps` |
| `/boundaries` | `/tm-boundaries` |
| `/c4-generate` | `/tm-c4-generate` |
| `/components` | `/tm-components` |
| `/decompose` | `/tm-decompose` |
| `/design` | `/tm-design` |
| `/diagnose` | `/tm-diagnose` |
| `/doc-validate` | `/tm-doc-validate` |
| `/fdd` | `/tm-fdd` |
| `/flow` | `/tm-flow` |
| `/flow-report` | `/tm-flow-report` |
| `/generate-stack-guide` | `/tm-generate-stack-guide` |
| `/generate-test-guide` | `/tm-generate-test-guide` |
| `/guardrails` | `/tm-guardrails` |
| `/guidelines` | `/tm-guidelines` |
| `/handoff` | `/tm-handoff` |
| `/hld` | `/tm-hld` |
| `/implement` | `/tm-implement` |
| `/interview` | `/tm-interview` |
| `/mermaid-generate` | `/tm-mermaid-generate` |
| `/plan` | `/tm-plan` |
| `/plan-validate` | `/tm-plan-validate` |
| `/pr` | `/tm-pr` |
| `/prd` | `/tm-prd` |
| `/prototype` | `/tm-prototype` |
| `/questionnaire` | `/tm-questionnaire` |
| `/reconcile` | `/tm-reconcile` |
| `/research` | `/tm-research` |
| `/retro` | `/tm-retro` |
| `/review` | `/tm-review` |
| `/session-analyze` | `/tm-session-analyze` |
| `/teach` | `/tm-teach` |
| `/tickets` | `/tm-tickets` |
| `/tickets-validate` | `/tm-tickets-validate` |
| `/tidy` | `/tm-tidy` |
| `/trim` | `/tm-trim` |
| `/ui-audit` | `/tm-ui-audit` |
| `/ui-design` | `/tm-ui-design` |
| `/wait-what` | `/tm-wait-what` |
| `/walkthrough` | `/tm-walkthrough` |
| `/writing-beats` | `/tm-writing-beats` |
| `/writing-fragments` | `/tm-writing-fragments` |
| `/writing-shape` | `/tm-writing-shape` |

## 0.6.7 (beta)

The flow runs in Codex too, and a stage never starts another, in either harness. Same commands, same
documents.

- **The stop rule.** A stage ends at its postflight and names the next command for the owner; it never
  runs it. Text alone did not hold (an agent ran `/plan` and `/plan-validate` in a loop until the plan
  passed), so it is enforced: all 48 commands and the 28 stage skills carry
  `disable-model-invocation: true`. A command reads its stage skill by path
  (`Read ${CLAUDE_PLUGIN_ROOT}/skills/<name>/SKILL.md and follow it`), since the flag refuses the
  Skill tool, and each stage skill opens with a line saying where its paths start. The reference skills
  (`KNOWLEDGE_SKILLS` in `scripts/skill-kinds.mjs`) stay open. `/flow` proposes the next stage and no
  longer runs it; `/plan-validate` names both `/implement` modes and stops. A side effect: the stage
  skills' descriptions no longer load into every session.
- **`scripts/skill-invocation.test.mjs`**: every command and every stage skill is closed, every closed
  skill is read by path somewhere and anchors its paths, and no sentence runs a stage instead of naming
  it for the owner. A chained "then with `x`" must still follow a tool call.

- **`codex/`: the Codex package, generated.** `scripts/build-codex.mjs` translates the source. Each
  command becomes a skill `tm-<command>` (`$thasmorato-skills:tm-plan`), closed to implicit invocation.
  What it loads through the Skill tool, and every template and script it cites, is copied under its
  `references/`, because Codex copies only the package and resolves no `${CLAUDE_PLUGIN_ROOT}`. The
  Agent tool becomes `spawn_agent` (at most six running together), `$ARGUMENTS` the text after the
  skill name, `/<command>` its `$thasmorato-skills:tm-<command>`. A phrase the table does not know
  stops the build. The reference skills are exposed as they are, open to the model.
- **Subagents through `$thasmorato-skills:tm-setup`.** Codex loads agents only from
  `~/.codex/agents/`, so the setup installs the 31 agents there as TOML (`tm-<agent>`), replaces only
  files it wrote, and records the version every spawning stage checks first. An agent reads the
  reference skills where the package exposes them (`skills/<name>/SKILL.md`), and only the templates
  and stage skills it needs are copied for it (`agent-references/`); those name the root
  `<plugin root>`, which each agent's instructions define, since the install rewrites only the agent files.
- **`/session-analyze` reads Codex sessions.** `scripts/session-extract.mjs --harness codex` finds the
  most recent Codex rollout of the directory (in `sessions/` and `archived_sessions/`, through
  symlinks, skipping subagent sessions) and writes the same segment files. It keeps what the owner
  typed, the `$thasmorato-skills:tm-*` stages they invoked, the assistant's text and its tool names,
  and drops the context Codex injects as user messages. Not yet: denied approvals and structured
  answers. The Codex package passes the flag, and the build now ships a script's local imports.
- **`.agents/plugins/marketplace.json`** points Codex at `codex/`; the `.claude-plugin/` manifests are
  unchanged.
- **`scripts/codex-build.test.mjs`**: the committed package matches the build, no Claude Code mechanism
  survives, every command has a locked entry, every cited reference and spawned agent exists, agent files
  carry only the keys Codex accepts, no reference skill is copied for the agents, and every file an agent
  reads after a real install resolves its paths. **`scripts/codex-install-agents.test.mjs`**: the installer never
  touches an agent it did not write.

## 0.6.6 (beta)

The same collision as 0.6.5, for `/plan`: its command calls the Skill tool with the bare name `plan`,
which resolves to Claude Code's built-in `/plan` command, so the skill was never reached.

- **The `plan` skill is now `ticket-plan`.** The `/plan` command keeps its name and calls
  `ticket-plan`; the plan it writes is unchanged.
- **`scripts/skill-invocation.test.mjs`**: the built-in list now covers Claude Code's built-in commands
  too (`plan`, `review`, `context`, `memory` and others), not only its skills. No other skill collides.

## 0.6.5 (beta)

0.6.4 made the wrapped skills invocable, but `/design` still could not run its skill. The command calls
the Skill tool with the bare name `design`, and a bare name resolves to Claude Code's own built-in
`design` skill first, which refuses model invocation. The namespaced name is no way out: it is the
command's own name.

- **The `design` skill is now `ticket-design`.** The `/design` command keeps its name and calls
  `ticket-design`; the node map it writes is unchanged.
- **`scripts/skill-invocation.test.mjs`**: no skill may be named like a Claude Code built-in skill
  (`design`, `init`, `loop`, `schedule`, `simplify`, `run`, `code-review`, `security-review`). Add a
  name there when Claude Code ships a new built-in.

## 0.6.4 (beta)

Every command that hands off to a skill of its own name (`/design`, `/plan`, `/implement`,
`/acceptance` and 21 more) was unreachable. Each skill carried `disable-model-invocation: true`, which
refuses every Skill tool call, the command's included, and typing the shared name reaches the command,
not the skill. So the command could not run its skill, and the user could not run it either.

- **The 25 skills a command calls drop `disable-model-invocation`.** Their descriptions now load in
  every session (about 8.6k characters), the price of a skill a command has to reach.
- **`scripts/skill-invocation.test.mjs`**: a skill called through the Skill tool must not carry the
  flag, so a new wrapper over a flagged skill fails the build.
- **Skill anatomy**: the flag is never on a skill a command calls.

## 0.6.3 (beta)

0.6.2 sorted affordances green, yellow and red but left out their pair: the **signifiers**, the cues
that say an action exists and how inviting it is. Sorting an action by risk does nothing if the
destructive one still looks like the primary button.

- **Design**: after sorting, each color gets its cue. Green the strongest (the default, the shortest
  name, the first example in the docs and `--help`); yellow an explicit, risk-naming option and a
  confirmation; red removed or behind a separate call whose name warns.
- **`ui` → `signal-mismatch`**: a cue stronger than the action's safety allows (a destructive action
  styled as the primary one, a risky default, the dangerous action in the safe one's slot, a label
  naming the mechanism instead of the consequence). `review-ui` reads it.
- **`/ui-audit`, `ui-critic`**: a *Signals match risk* check in the design assessment; a destructive
  action that looks primary is at least P1.

## 0.6.2 (beta)

The flow wrote requirements but not the story they came from, so a requirement could reach the PRD
tied to no user's path and nothing noticed. From Drew Hoskins, *The Product-Minded Engineer*: one set
of **guiding scenarios** now runs through every stage, renamed at each one. Beta: kept off 0.7.0
until it has been used on real work.

- **Brief**: `/interview` elicits one to three guiding scenarios (`GS-N`: a specific persona, their
  motivation, the simulated steps), shoe-shifts each step with the owner and checks the persona
  against five strawman users (`skills/interview/scenarios.md`, shared with the stages below). Two
  new required sections, **Guiding scenarios** and **Antithesis** (why it might fail, and what the
  persona uses today), the latter inheritable for a feature inside a product; nonpersonas under
  Users. The Simplifier generalizes only on three scenarios. `scripts/brief-gate.test.mjs` fails
  when `/interview`'s gate and the template's required sections disagree.
- **PRD**: Design principles and the guiding scenarios at the top; each RF written from the user's
  side with its "so that" and tagged with the step it slices (`GS-1.3`), `edge` and its milestone;
  each RNF names the step it protects; a required **First milestone** that completes one scenario end
  to end; the links in the JSON contract. `/doc-validate` gains `SN-N` (a step with no requirement, a
  requirement on no step, a milestone that does not complete its scenario, an RNF that protects
  nothing).
- **Decompose**: a Milestone column; the `M1` features must carry the persona from the first step to
  the goal; the walking skeleton as the natural falsifying epic. Risk still orders the epics.
- **HLD**: each RNF answered at the step it protects and observed from the user's side; consistency
  as the user sees it (read your writes, others' writes, system writes) per flow with shared writes.
- **Acceptance**: when a ticket completes a scenario, the whole scenario is one item, walked as its
  persona; hesitations go to a new **Friction** section (`friction` in the frontmatter, counted by
  `/retro`).
- **Testing**: the scenario test, one per guiding scenario, the declared exception to single-act
  (`review-tests` knows it).
- **Errors**: `code-smells` → `unactionable-error` (what happened and what to do, in the product's
  terms; five categories; raised at the edge) and `ui` → `late-error` (shift the error left:
  static, early, let them try, confirm).
- **Design**: affordances sorted green, yellow, red, with green the default; generalize on three
  scenarios. **Questionnaire**: when the recipient is a user, ask for concrete past situations and
  steer as little as possible.

## 0.6.1

The flow could copy a design (a capture, a site, a Figma file) but had nothing for creating or
improving one. Two new stages, written from nine sources read in full (credited in the README).

- **`/ui-audit`**: evaluates a screen as it runs. The scope names the surface mode (operate,
  read, persuade, experience). Two assessments run in isolation: the new `ui-critic` agent
  scores Nielsen's ten heuristics 0 to 4, runs a cognitive-load checklist, walks the task as two
  or three personas chosen by screen type and judges design specificity; the technical pass
  checks design-system drift, responsiveness, integrity, missing states and omissions, and
  renders the screen with worst-case real data (limits from the schema; 320px, 200% zoom, dark,
  RTL; a symptom, cause and fix table), fed through the project's own data layer. Findings
  `UA-N`, P0 to P3, rated after the evaluation, with the strengths; `audit.md` plus the HTML
  report.
- **`/ui-design`**: classifies what is already true (extending a surface, a new screen in an
  established world, a redesign, no visual authority); writes the brief in rounds (job, content
  with min, typical and max, states, boundaries); proposes three directions of equal weight,
  each with a short contract, plus the category standard done well, built in the project's
  stack (brownfield) or as standalone HTML (greenfield); takes the chosen one through every
  state and width, verified in at most two batched rounds of captures with `ui-critic` as the
  reviewer; writes the screen spec to `docs/ui/<screen>.md` (`templates/ui-spec.md`).
- `principles.md` (hierarchy, layout, type, color, states, copy, motion, app screens),
  decided where the sources disagree: one entrance moment at most and none on app screens,
  interface motion up to 300ms, the project's own case convention, WCAG 2, containers as
  legitimate grouping, no fixed option count, a deliberate pause allowed but never fake
  progress.
- The design system is inventoried into `docs/design-system.md`
  (`templates/design-system.md`) **only when the project already has one**.
- Wired in: `/flow` sends a screen with nothing to copy to `/ui-design` (a redesign to
  `/ui-audit` first); `/design` builds from the spec; `/acceptance` checks its states and
  widths; `review-ui` reads the design system for token drift.

## 0.6.0

Nineteen epics, landed one per PR onto a single v0.6 branch. Epics 1 to 17 (#29 to #45)
come from a second reading of the suite's main model, `mattpocock/skills`, 212 commits after
the July baseline; epics 18 and 19 from the first session retros run on 0.5.0, across three
repositories. Everything taken was rewritten inside the suite; nothing points outside it.
New stages: `/guardrails`, `/pr`, `/walkthrough`, `/prototype`, `/questionnaire`, `/teach`,
`/wait-what`, `/handoff`, `/writing-fragments`, `/writing-beats`, `/writing-shape`, `/flow-report`,
`/acceptance`. New reference skill: `visuals`. Seven new test files (44 to 85 tests).

### Writing for agents (epic 1)
- `skill-anatomy` gains: a completion criterion on every step (clarity and demand), write
  the positive, the no-op test, the environment as source of truth, one trigger per branch,
  disclose by branch and co-locate, leading words, typography, and an **Invocation** section
  (context load against cognitive load).
- Skills and agents are reached by naming the tool: "Call the Skill tool with `x`", "Call
  the Agent tool with `x`", across every skill, agent and command.
  `scripts/skill-invocation.test.mjs` fails on a softer phrasing, an unknown name, or an
  agent that calls the Skill tool without having it.

### `/diagnose`, tighter (epic 2)
- Secrets are redacted in everything shown. Step 1 ends on **one command, already run, red
  on the owner's exact symptom**, deterministic, fast and unattended; intermittent bugs
  raise the reproduction rate; a human-only step uses `hitl-loop.template.sh`.
- Hypotheses state a prediction and are shown ranked; debug logs carry a unique prefix;
  performance regressions are measured against a baseline; a level with no seam that
  carries the bug is a **seam gap** (an architecture finding); a cleanup step; the
  hypothesis that held goes in the commit.
- `plan` and `plan-validate` re-run the diagnosis `loop` in final verification.

### `/retro` reads the environment, on two tracks (epic 3)
- `retro/environment.md`: tactical cost and strategic change for each finding; navigation,
  automated checks, guardrail, coding standards, steering files, tool economy, information
  access. A **mechanical** standard becomes a check (lint, hook, CI), a **judgement** one a
  line the review reads. A repo with no guardrail is a finding.
- `/session-analyze` reports environment signals from tool-call names.

### `/guardrails` (epic 4)
- Inventories the repo's own check commands, hook manager, CI and Claude Code hooks;
  proposes only what is missing; installs; **proves each item fires both ways**; writes
  `docs/guardrails.md`.
- `git-guard.sh`: a PreToolUse hook that blocks destructive git commands, ignores quoted
  text, and works with jq, python3, node, or only bash and sed (20 tests).

### Interview rounds, `/questionnaire`, gates as briefs (epic 5)
- The interview asks the **frontier** of open decisions in numbered rounds, each with its aim
  and a recommendation; facts are found, never asked.
- `asking`: rounds as the general rule; a gate is a brief, pushed as late as possible.
- `/questionnaire` writes questions for someone outside the conversation and folds the
  answers back as `Decided` markers.

### Visual reporting (epic 6)
- New reference skill `visuals`: the smallest view (pseudocode, call/component/file tree,
  Mermaid, diff sketch), gains in project terms, a strength per proposal (Strong, Worth
  exploring, Speculative), and a self-contained HTML report with before/after cards.
- Offered by `/tidy <path>` and `/analyze`; `/tidy` and `/trim` rate every proposal.

### `/pr` (epic 7)
- The PR body from the artifacts: a summary drawn as the smallest view, before/after
  evidence (and everything not verified), and the merge danger (one-way or two-way door,
  blast radius). Opens the PR only when asked.

### Deep modules (epic 8)
- `architecture/rules/deep-modules.md`: module, interface, depth, seam, adapter, leverage,
  locality; the deletion test; one adapter is a hypothetical seam, two make it real; the
  interface is the test surface. Used by `/trim` (footprint), `tdd` and `visuals`.

### Declined proposals are remembered (epic 9)
- `docs/declined.md` (append-only): a proposal the owner turned down for a lasting reason
  is not proposed again by `/tidy`, `/trim` or any review lens until its "revisit when"
  happens.
- `scripts/references.test.mjs`: every `${CLAUDE_PLUGIN_ROOT}` path exists and every
  template is indexed (five were not).

### `/prototype` (epic 10)
- One design question answered with throwaway code: a clickable HTML demo of a state model,
  or structurally different UI variants on the real page. The answer becomes a `Decided`
  marker; the code never merges.

### Grounding (epic 11)
- `doc-validate/grounding.md`: no concept is used before the reader has it. The PRD, HLD and
  FDD writers follow it, and `/doc-validate` reports `UG-N`.

### `/teach` (epic 12)
- A teaching workspace (mission, trusted sources, learning records, glossary) and short
  HTML lessons with recall practice, in the zone of proximal development.

### `/walkthrough` (epic 13)
- Before a change merges, an HTML lesson over its diff with a recall quiz; what stays
  unclear after a re-explanation is a finding about the code. `/retro` sums the results.

### `/wait-what` and `/handoff` (epic 14)
- Re-pitch the last answer in simplified technical English; write what only the
  conversation knows into a handoff for a fresh session.

### Writing (epic 15)
- `/writing-fragments` (explore), `/writing-beats` and `/writing-shape` (exploit), the last
  two on the same grounding rule.
- **Fix:** `/guardrails`, `/pr` and `/walkthrough` had an unquoted `: ` in their description,
  so a strict YAML parser did not load them. `scripts/frontmatter.test.mjs` now checks
  every skill, command and agent.

### The flow reports on itself (epic 17)
- **`/session-analyze` owns the environment lens** (navigation, tool economy, missing
  information, instructions that did not hold): the conversation is where they show.
  `/retro` keeps only what its artifacts prove (the guardrail, mechanical standards the review
  kept catching) and cites the meta-retros for the rest.
- **Every measured artifact records `plugin_version`** (node map, plan, progress, the three
  validations, review, trim, tidy, diagnosis, walkthrough, meta-retro);
  `scripts/plugin-version.test.mjs` keeps it so. `/retro` measures per version.
- **`/retro` tags every process change `flow` or `project`**, as `/session-analyze` already did,
  and gains frontmatter (`kind: retro`, `plugin_versions`, finding counts).
- **New `/flow-report`**: reads several projects' retros and meta-retros, groups the `flow`
  findings by the plugin file they would change (repeated across projects first), and puts
  the flow measurements side by side per plugin version: the input for the next version.
- `/retro`'s negative rules rewritten in the positive.

### No em dash (epic 16)
- 1,378 em dashes became a comma, colon, semicolon, parentheses or full stop by meaning.
  The separator inside a marker with a value (`> Decided: <value> — <who>, <date>`) stays.
  `scripts/no-em-dash.test.mjs` keeps it that way.

### Coarse slicing, and the owner's slicing stays decided (epic 18)
From the first session retros run on 0.5.0 (three repositories): the owner merged the
proposed SIs 16 times, and `/plan-validate` re-flagged the merge.
- `/plan` starts coarse: SIs on the same file, function, node or screen, verified by the
  same check, or with a single consumer are merged before presenting; 1 to 3 SIs at small
  gear; every SI changes production code. The coarsest slicing is the recommended answer,
  and combinable merges are a multi-select.
- The approved slicing is recorded in the plan's `## Slicing` as a `> Decided:` marker.
  `/plan-validate` writes what `SZ` and `DS` would say against it under `## Notes`, without
  blocking; `DS` does not run at small gear.
- A clean plan revised after the owner's approval shows what changed before the hand-off,
  and inside `/flow` starting `/implement` is asked, with "stop here" as an option.

### What the session retros asked for (epic 19)
- **`/acceptance`**: after the last change to production code, every AC and every part of
  the request is checked in the running software (browser, with a screenshot), by a named
  test, or named as not verified. It searches for a browser tool and the dev server before
  concluding there is none, retries a failed navigation once and then asks the owner to
  start the server, and uses real data before mocks. The record is valid at its
  `verified_at`; `/pr` and `/flow` call it stale after a production change.
- **The request trace**: `/tickets` (and the Small gear) write `request-trace.md`, each part
  of the owner's request quoted with the ticket and AC covering it. Dropping, deferring or
  widening a part needs the owner's `> Decided:`; owner-supplied copy is `Decided`, never
  `Assumed`. `tickets-validate` gains `RQ`, and `review-spec` reads the request first.
- **Tickets**: a ticket is not a test point; a sibling feature's grouping is the default;
  follow-ups go to `follow-ups.md`, outside the set; the gate shows the count in words and
  the estimated SIs.
- **Questions** (`asking`): finding ids turned into options carry their words; copy and
  screenshots go inline or by absolute path; the cause before the consequence; multi-select
  when options combine; an "Other" that is a question gets an answer and a stop; premises
  checked before asking, each option says what it rests on, and an absence offers
  "investigate further"; a gate says exactly what its approval covers. `/fdd`, `/prd` and
  `/hld` now load `asking`.
- **`/review` closes with a severity cut**: critical, high and medium, docs included, as the
  recommended answer; lows separate.
- **A test that is green only alone is not green**: it stops the run and goes to `/diagnose`.
- **The session extractor** keeps the slash commands the owner ran, with their arguments,
  and the options each structured question offered, so an overruled recommendation is read
  rather than inferred.

## 0.5.0

Eleven epics, landed one per PR (#17–#28) onto a single v0.5 branch. The owner's
global `~/.claude` was emptied: collections gathered from other skill repos were
archived, and this plugin is now the only suite loaded, so what it does not cover,
nothing covers. Each epic absorbs something those collections did better, rewritten
inside the suite. New stages: `/diagnose`. New lenses: `review-docs`, `review-ui`. New
agent: `pattern-scout`. New reference skill: `ui`. New ticket type: `bugfix`.

### Review lenses for contracts, docs and UI (epic 3B)

The seven lenses were all written for server code, and none of them read the
documentation or asked whether a published contract still held.

- **Contract compatibility**, a new `architecture` rule read by `review-architecture`: a
  published API, event, public interface or CLI changes only compatibly — removals and
  renames, type changes, new required inputs, error shapes and observable behavior (Hyrum's
  Law) break consumers. The fix is expand / migrate / contract, and the removal ticket
  carries an AC of **zero remaining consumers** with its evidence (`/tickets`). This check
  runs even without `docs/boundaries.md`.
- **New `review-docs` lens**: documentation the diff made false — a README step, a required
  env var missing from `.env.example`, a removed flag, a described default. Every finding
  cites the doc line and the code line. The flow's own design docs stay with `review-spec`.
- **New `ui` reference skill** (keyboard access, focus management, accessible names,
  contrast, loading / empty / error states, layout shift and slow interactions) and a
  **conditional `review-ui` lens**, dispatched only when the diff touches UI code and
  recorded in `lenses_skipped` otherwise. It checks what the component library already
  provides before flagging, and for shift and latency flags the pattern and says how to
  measure.
- `lenses_run` and `by_lens` gain `docs` and `ui`, so the retro measures both.

### The interview aims, counts convergence, and challenges once (epic 6)

The interview's gate said when to stop (every required section filled), not where to aim
next or whether the conversation was converging.

- **Every question names the weakest required section** of the brief it targets, and why.
- **Convergence is counted in the glossary**: each answer reports how many `CONTEXT.md`
  terms it created and renamed. Two answers in a row that change no load-bearing term,
  plus the gate, is the signal. No weighted "ambiguity score": that would be a number the
  model judges, dressed as a measurement.
- **Two challenges, once each**: the Contrarian (*what if the opposite were true?*) once
  the problem and goals are drafted, and the Simplifier (*the smallest version worth
  having*) before scope, which feeds the gear. Two answers that move no section trigger
  the ontological question (*what is this, really?*). Recorded in a new **Assumptions
  challenged** table.
- **Early exit is recorded**: `Status: early-exit`, the gaps in Open questions, and the
  `prd-writer` turns them into `> Needs Input:` instead of filling them.

### Debt the reviews saw, gathered (epic 9)

Technical debt was detected in four places and gathered in none. The clearest case: a
review finding the verifier marks `pre-existing` is real, but in code the diff did not
change, so nobody owns it and it vanishes after the review.

- **`/retro` collects the `pre-existing` findings** across the scope, groups them by
  component (or directory), and calls an area a **hotspot** when two or more tickets ran
  into it. It proposes **at most 3 structural tickets**, ranked by benefit (severity ×
  tickets that hit it) against cost (what the fix touches), each citing the findings it
  closes; the rest are listed. The owner decides; nothing is created.
- `templates/retro.md` gets a **Debt hotspots** section and a pre-existing count in
  Measurements.

### A stage for bugs — `/diagnose` (epic 1)

The flow had no stage, gear or ticket type for a bug. A bug of unknown cause fell into
the Direct gear, and the `/implement` fix loop capped attempts at three without any
method, so the three were often spent on one guess.

- **New `diagnose` skill and `/diagnose` command.** Reproduce and write down what is seen
  before any theory; name **three hypotheses of different kinds** (the code, the
  environment or data, the measurement itself); weigh evidence for and against by
  strength, from a failing test down to intuition; try to refute the leader; run **one
  discriminating probe** at a time (`git bisect` included); reduce. It ends with the cause
  at `file:line` and the pinned and flipped tests at every level the bug crosses, with the
  expected behavior taken from the spec, not from the intended fix. It does not fix.
- **Sealed tests.** Once written and seen failing, the flipped tests are not edited until
  the fix is green; correcting a wrong test is a separate step with its reason.
- **`Type: bugfix`** on tickets and plans. Its Source is a diagnosis with
  `status: cause-found`; its first SI writes the pinned and flipped tests per level.
  `plan-validate` checks the diagnosis, every level (`UT`), and that no SI edits a flipped
  test (`IC`).
- **`/implement` uses the method from the second failed attempt**: each attempt names its
  hypothesis and kind, three in a row of the same kind stop the loop, and the escalation
  report takes the diagnosis's shape.
- The retro reports bugs: bugfix tickets by gear, diagnoses found vs unresolved.
- `/flow`: a bug of unknown cause starts at `/diagnose`, never at a fix.

### `/analyze` checks what it delivered (epic 7)

- **The fan-out is checked on disk.** After the per-component deep dives, `/analyze`
  compares the components chosen with the files written, re-dispatches the missing ones
  once, and lists what is still missing, with the components not analyzed by choice and
  every `coverage: partial`. An agent that failed used to leave a silent gap.
- **New `templates/component-analysis.md`**, which the `component-analyzer` fills
  (it had no template). Business rules carry a **confidence**: `explicit` in code,
  `tested` by a cited test, or `inferred`; a FDD built on an inferred rule knows to
  confirm it. Plus exposed contracts, the tests that exercise the component wherever
  they live (and the contract each fake assumes), and countable frontmatter.
- **`dependency-auditor` measures blast radius**: for each item to act on or plan, how
  many files import it and whether one adapter encapsulates it or the use is spread —
  which decides between a one-adapter change and an expand / migrate / contract sequence.

### Altitude in `/tidy`, and `/tidy` on a path (epic 8)

- **New smell `mixed-altitude`**: a body that interleaves intent, domain calls and raw
  mechanics. Tag each line by band; extract a mechanics block into a leaf named for what
  it does — and never extract lines already at the caller's altitude (that is a lazy
  layer, not a fix). `clean-code`'s Stepdown line points at it.
- **`/tidy` reads with it.** Rule 2 walks each function in scope with the altitude lens;
  rule 3 collapses the whole duplicated unit, not the easy half, and the two are separate
  checks; rule 4 removes guards an extraction left dead. A touched function is read whole.
- **An extracted helper is re-read** under rules 2 and 3 before the suite runs; a helper
  that is itself mixed moves the mess down a level.
- **"Why it is structural" names four checks**: order, errors and side effects,
  observability (logs, metrics, spans), type breadth.
- **`/tidy <path>`**: existing code with no ticket, when tests cover it. The covering tests
  are named and run green first; code with none cannot be tidied. Output goes to
  `.scratch/standalone/tidy/`. `/flow`'s Direct gear points at it for a cleanup.
- The `tidy` description no longer summarizes its workflow (epic 10's anatomy rule) and
  names its exclusion.

### How the repo already does it, before the design (epic 2)

`/design` read the repository with a grep in the same context that was designing, which
finds what the designer expected. The only structured source of existing primitives,
`docs/analysis/components/*.md`, exists only in brownfield after `/analyze`.

- **New `pattern-scout` agent**, dispatched first by `/design`. In an isolated context it
  returns at least three **analogues** (or what was searched), the **conventions to
  mirror** per category (naming, errors, validation, data access, logging, config,
  tests) and the **integration points** where new code gets wired in, each at `path:line`
  with the real code. It documents what exists and judges nothing.
- The node map gets **Analogues**, **Conventions to mirror** and **Integration points**
  sections. A `new` node that departs from a convention says why.
- **`Mirror:` per SI** in the plan, a pointer to a Conventions row (no snippet, so it does
  not go stale). `/implement` opens it before writing; `plan-validate` flags a `Mirror:`
  that is not in the map as `DM`.
- **Consumers:** `/trim`'s reuse criterion starts from the analogues and conventions, and
  `review-standards` flags a hunk that departs from a convention with no recorded reason.

### A filter before a finding becomes a skill or a guide (epic 11)

`/session-analyze` tags findings `project` (they become a skill or guide in the project),
and `/retro` moves repeated findings into stack guides and rules. Nothing filtered what
deserved it; a generic lesson became a generic skill, loaded on every run and competing
with the good ones.

- **New `skills/retro/promotion-filter.md`**, read by `/retro` and `/session-analyze`. Three
  questions, all must pass: not findable in five minutes, specific to this codebase, cost
  real effort. A vague trigger fails too. A finding that fails stays in the report, marked
  with the question it failed; it is just not proposed as a skill or guide. The owner still
  decides what is written.
- `templates/meta-retro.md` gets a **Filter** column on project findings and a `promotable`
  count; `templates/retro.md` applies the filter before proposing a guide or rule.

### Review rules for the failures nobody sees (epic 3A)

- **`code-smells` — three new rules.** `swallowed-error` (empty catch, log and continue,
  silent default, retries that give up quietly, over-broad catch, an unhandled promise,
  and the question to ask of every catch: *what would this hide?*); `unenforced-invariant`
  (a rule the domain relies on that the type lets be broken); `comment-contradicts-code`.
  `review-quality` reads them through the catalog; `clean-code` points at the first.
- **`review-tests` checks error paths.** Every error branch the diff adds is driven by a
  test; an untested catch is where a swallowed error hides.
- **`security` — third-party integrations.** Four rules: unverified webhooks (signature
  over raw bytes, constant-time compare, timestamp and replay), OAuth/OIDC flows (`state`,
  PKCE, exact `redirect_uri`, ID-token checks), JWT validation (server-fixed algorithm,
  `exp`, `iss`, `aud`), and third-party scripts without subresource integrity.
- **`/tidy` reviews its own diff.** It runs after `/review`, so nothing else read the
  tidying commit, and it approved itself on green tests. Now `review-spec` (told the change
  claims to be structural) and `review-quality` read the tidying diff alone; a kept finding
  reverts the tidying. Counted as `review_findings`; the retro sums it.
- **`scripts/skill-rules.test.mjs`.** In every router skill (`code-smells`, `security`,
  `architecture`, `data-access`), each `rules/*.md` a row cites must exist, and each rule
  file must be cited by a row; a missing or orphaned rule used to fail silently.

### Plans are read from the outside, and decisions are weighed (epic 4)

- **`PM-N` — pre-mortem in `/plan-validate`.** Assume the plan shipped exactly as
  written and failed; name the concrete input, state or sequence no SI handles (the
  empty list, the retry after a partial write, two requests at once). Only inside the
  ticket's scope, and **at most 3 per run**, ranked — a pre-mortem asked for failures
  will always find some, and past three it invents them. Counted in `fired`.
- **`AMB-N` quotes the text and states both readings.** Vague but with one sensible
  build is not an ambiguity.
- **Lowering a lens's severity in `/review` synthesis needs `Mitigated by:`** — the
  guard, constraint or caller that contains it. Data loss, security and money are never
  lowered there; only the verifier's code check refutes them.
- **ADRs weigh at least two options**, each with pros and cons (now required, the
  chosen option's cons included). With one, the ADR stays `proposed` and asks for the
  rejected alternative. A hybrid nobody proposed is a question to the owner, not an
  option. The same floor applies to inline ADRs from `/interview`.

### The implement loop keeps what it learns, and says what it did not check (epic 5)

- **`## Learned` in `progress.md`.** When an SI finds out something about the codebase
  that the next SI would otherwise rediscover (the command that really runs the tests,
  a fixture that must be reset), it adds one line. The resume check reads it, since a
  context fresh from `/compact` has no other way to know.
- **Type-check per SI**, next to the SI's tests, instead of only at the end. A type
  error found five SIs later is far from the change that caused it.
- **No suppression to get green.** New `eslint-disable`, `@ts-ignore`, `# noqa`,
  `rubocop:disable`, skipped or focused tests are a bypass, like a weakened test. One
  that is genuinely right needs the user's OK and a reason in the SI's notes.
- **`## Not verified`** at the final verification: every AC or deliverable that no
  command in the run checked, with what would. Counted as `unverified` in the
  frontmatter; the retro reports it per ticket.
- **`tdd` no longer contradicts `implement`.** It said refactoring belongs to the review
  stage; it now says refactor only on green, which is what `implement` does per SI.

### Testing and skill-anatomy material the plugin was missing (epic 10)

Two global documents outside the plugin were still loaded in every session: a testing
guide with backend and frontend pattern files, and a skill anatomy. The plugin's own
`testing` skill covered the core, but not the recipes; its anatomy disagreed on five
rules. The global ones can go now.

- **`testing/fundamentals.md`** — controlling time (a fixed date, the real clock
  always restored); anti-patterns: conditional logic in a test, testing the framework,
  magic values; scenario grouping.
- **`testing/backend-patterns.md`** — wire unit tests by hand, no DI container; fakes
  mirror the real contract, including not-found; factory defaults are valid and each
  call independent; void success asserts the side effect; new sections on service
  fakes (stateful, no-op, literal), domain event subscribers (poll, never sleep), and
  database isolation for integration/E2E (a schema per suite, dropped at the end).
- **`testing/frontend-patterns.md`** — the static layer of the Trophy; full mount over
  shallow, with what to test and what not to; asserting absence with `query*`;
  `userEvent` over `fireEvent`; network handlers reset after each test; the three
  states of anything that loads; no side effect inside a retrying wait; new sections on
  hooks, stores, pages and routes, automated accessibility checks, anti-patterns.
- **`testing/playwright.md`** — visual comparisons.
- **New `testing/contract.md`** — consumer-driven contract testing, which the plugin did
  not mention anywhere: how it works, when it pays off, and its rules.
- **`tdd` — bugs: pin, then flip.** Tests green because of the bug, then tests red with
  the correct behavior, at every level the bug crosses; the pinned tests are removed
  only after the owner has seen them.
- **`docs/anatomy/skill-anatomy.md`** — a description does not summarize the workflow,
  and names its exclusion; token-conscious; inline under ~50 lines, a sibling file over
  ~100; a process skill has an observable exit. The folder path now matches the repo
  (`skills/<name>/`).
- Not copied: the global guide's non-deterministic faker defaults, which contradicted
  its own determinism rule.

## 0.4.1

### A stage that makes the change smaller — `/trim`

Nothing in the loop asked whether a change **needed to be this big**. `/implement`
makes the ticket work, `/review` judges whether it is right, `/tidy` shapes the code by
the rules of Simple Design. A working diff still carries a drive-by rename, a helper
the repo already had, a new file where an edit would do, one behavior threaded
through five files, and the review then spends its lenses on all of it.

- **New `/trim`**, after `/implement` and **before `/review`**, so the review reads the
  smaller diff. It reads every file the diff created or modified against the ticket's
  ACs and the plan's SIs, and proposes cuts by four criteria, in order: **trace**
  (incidental hunks no SI or AC answers for), **reuse** (new code re-implementing a
  primitive the repo has, cited at `file:line`), **footprint** (a file, layer or
  interface the change did not need), **locality** (one behavior spread over more
  files than it needs).
- **Behavior does not change.** Every cut is structural, existing tests are not
  modified, and a cut that needs a test change or turns the suite red is reverted. It
  may rewrite code to make it smaller but never adds an abstraction.
- Behavior no AC asked for is scope, not size: `/trim` records it as an
  **unrequested behavior** note, and `/review` hands the notes to `review-spec` as leads.
- Cuts are applied only if the user picks them, one at a time.
- `.scratch/<feature>/trim/<NN>-<slug>.md` records the diff's size `before` and
  `after`, and the retro sums it.
- Runs in every gear that has a review.

## 0.4.0

Nine epics, landed one per PR (#7–#15) onto a single v0.4 branch. The flow ran, and it
went wrong in ways only use shows. Tickets were cut too fine and too coarse, a review
missed an N+1, the owner had to repeat corrections across compactions. Every epic here
traces to one of those, or to measuring whether the fix worked. The v0.3 baseline
(26 tickets, two projects) was taken before any of it landed.

### Measurement (epic 7)

The flow could not say whether a change to it helped. Every count a retro would need
was on disk only as prose — and a snapshot of 26 tickets across two projects found
it written five different ways. `progress.md` had no frontmatter at all (its format
lived only in the body), so each run invented one: `sis_done: 5/5`, `si_done: 4`,
`completed: 6`, `done: [SI-1, …]`, or nothing. Plan rounds were recorded as `run:`,
as `revision:`, or not at all. Review findings named their lens in three formats,
or not at all in more than half of them. Three validations numbered findings with
no category (`PV-1`), which drops them out of every per-category count.

- **`gear` is recorded.** A `Gear` field on the ticket, copied into the plan's
  frontmatter. Until now only `/flow` knew the gear, so no stage below it could act
  on it, and nothing could be measured per gear. Absent means `full`.
- **Fixed, countable frontmatter** on every phase-2 artifact:
  - `plan.md` — `gear`, `sis_planned`, `revision`;
  - `progress.md` — `status`, `sis_done`, `sis_total`, `escalations` (an SI that
    hits the 3-attempt limit is now marked `escalated` and counted);
  - `validation.md` — `run`, and `fired`: every id ever raised, by prefix;
  - the review — `by_severity`, `by_lens`, and one `Lenses:` line per finding.
- **No uncategorised findings.** `/plan-validate` ids must use a prefix from its
  checks table.
- **`## Measurements` in the retro.** Numbers only, only from frontmatter, compared
  with the previous retro's. The comparison is the point: one retro is a snapshot.
  Artifacts that predate the fields are listed as not measured rather than
  reconstructed from prose.

### Generated guides reach the stages that need them (epic 5)

The plugin generates a guidelines router, stack guides and a project testing guide,
and the code stages already load them. But three places that need them had no path
to them at all — and in one case the rule said to read the guide while the agent
applying the rule was never told to.

- **`review-architecture`** now loads the stack guide. The `architecture` skill it
  applies says *"read the repo's stack guide before asserting that something should
  be its own component"*; the agent had no instruction to read any guide.
- **`component-mapper` and `boundary-architect`** load the stack guide too — they
  are the two stages that decide what a component *is* in this ecosystem. The system
  profile they already read describes what the code does today, which in a repo
  that packages things wrong confirms the mistake. Without a guide, each says so in
  its output.
- **`/tickets`** loads the guides, because every ticket declares a `Test seam` and
  what a seam can be is decided by the stack and the testing guide.
- **The `testing` skill** points at `testing-guide-<project>`, and says the project
  guide wins where they disagree.
- **The guides are generated earlier.** `/flow` ran `/guidelines` last in phase 1,
  after `/components` and `/boundaries` — so in the default order, the two stages
  that draw the structure could never see a guide. Now: right after `/analyze` in
  brownfield, right after `/hld` in greenfield (where the stack is decided). The
  generator reads the HLD for the stack when there is no code yet, and marks
  commands and conventions `to be established` instead of inventing them.

Phase 1's policy stages (`hld-writer`, `fdd-writer`) deliberately do not load stack
guides: policy should not be shaped by the detail.

### Marked assumptions — `AS-N` (epic 9)

A value derived from a source and a value completed from the most likely pattern read
identically: same fluency, same confidence. Asking the model to notice when it is
inferring does not help, because that answer is generated the same way. v0.3.2 solved
the factual half of this with checkable evidence (`Grounding:` + `GR-N`); this is the
other half — the decisions the repository can never answer.

- **Three markers, defined once in the `asking` skill.** `> Needs Input:` — no value is
  defensible, **blocks** the gate (unchanged). `> Assumed:` — a defensible value the
  sources do not give, with what changes if it is wrong; **listed** at the gate, not
  blocking. `> Decided:` — an `Assumed` the owner confirmed or corrected, which later
  validators treat as a source.
- **Recognise by category, not by introspection.** `asking` §6 lists the classes no
  repository answers — business thresholds, conflicting priorities, authority, external
  contract semantics, failure tolerance, domain names, future intent — and the
  **ceiling**: mark only when a different value would change a contract, schema,
  boundary or slice. A detector that fires on everything becomes an interrogation.
- **`AS-N`** in `doc-validate` and `plan-validate`: an unmarked value in one of those
  classes, above the ceiling. (`/tickets-validate` gets it when epic 1 creates it.)
- **Every gate lists the `Assumed` markers** as one grouped question. Confirming
  rewrites the marker in place; correcting goes through whoever owns the document.
- **Writers choose the weight.** `prd-writer`, `hld-writer`, `fdd-writer` write
  `Assumed` for a defensible default and `Needs Input` only when there is none;
  `component-mapper`, `decomposer` and `boundary-architect`, which choose a reading and
  proceed, now mark it `Assumed` instead of blocking.
- **The 11 templates that carry decisions** say so in their header, which is the one
  channel that reaches the isolated agents filling them. The node map's `Open
  decisions` and the plan's rules use the same markers.

Per the gear matrix, in the Small gear this reaches only `/design` and `/plan` — the
two stages that produce documents there.

### Ticket and SI size has a floor — `/tickets-validate` (epic 1)

Granularity broke in both directions: a large task cut into five tickets, and a
simple one cut into seven, one of them "write a test" and another "change a value".
Two causes. The ticket set was the **only artifact with no validator**: `doc-validate`
stops at the FDD, `plan-validate` starts at one ticket. And **every size rule was a
ceiling**, which cannot stop over-splitting, because anything small fits under it.
The one relative check, "compare side by side", lets a whole set drift together.
The v0.3 baseline shows it: in the Small gear plans ran at about one SI per
acceptance criterion (≈0.4 in the Feature gear), and one plan had 28 SIs for 16 ACs
and passed validation.

- **New `/tickets-validate`** (skill + command), run as the postflight of `/tickets`
  before the gate: `SC` coverage against the FDD, `IV` invention, `SZ` oversized
  (two seams), **`UZ` undersized**, **`SM` several tickets on one seam**, `DG` blocking
  graph, **`DS` dispersion** (max/min ACs above 3×), `AS` unmarked assumption. Writes
  `.scratch/<feature>/tickets-validation.md` with `tickets`, `seams` and `dispersion`.
- **The anchor: tickets ≈ seams.** Seven tickets over two seams means five are slicing
  inside a seam, which is the plan's job. It is a count, not a judgment.
- **The floor, as two rejection tests** at both levels: something observable changes
  through the seam (rules out "write a test"), and it traces to an acceptance
  criterion (rules out "change a value"). Structural work passes by keeping tests green
  and naming what it enables.
- **`plan-validate` gains `UZ`, `IV` and `DS` for SIs**, and points at the fastest
  signal: a plan with more SIs than the ticket has ACs.
- **`/tickets` writes local files first, always**, then validates, then asks; a tracker
  publish happens after approval. The cycle and coverage checks it did by hand are now
  the validator's `DG` and `SC`.
- The retro's Measurements report tickets, seams and dispersion per feature.

In the Small gear there is no `/tickets`, so the size gate there is `plan-validate`'s.

### Findings are verified against the code (epic 4)

`/review`'s synthesis step filters findings by what they say about themselves: a named
rule, a failure scenario. A wrong finding that is well argued passes that filter. The
lenses were never checked against the repository, which is the same gap this suite
keeps finding between stages.

- **New `review-verifier` agent**, run inside `/review` after synthesis and before the
  user sees anything. It opens every cited location and returns one verdict per
  finding, **each backed by cited code**: `confirmed`, `wrong location`, `rule does not
  apply`, `impossible scenario`, `already handled`, `duplicate`, `pre-existing` (real,
  but in code the diff did not change).
- **When in doubt, keep it.** The verdict annotates and orders; it never deletes. If
  the verifier cannot cite the code that refutes a finding, it is `confirmed`. A false
  positive costs a minute of reading; a false negative ships.
- **One verifier, not one per finding**, because `duplicate` needs the whole set.
- It stays read-only like the lenses: it returns verdicts and `/review`, which owns the
  file, writes them in, with `verdicts` and `refuted_by_lens` in the frontmatter.
- `/review` now reports by verdict, then severity. Refuted findings stay visible, at
  the end.
- The retro reads `refuted_by_lens` as each lens's **precision**. This is the first
  measure of review quality the suite has.
- `/flow` reads the review file for the review column instead of asking; the file has
  existed since v0.3.1 and the scan never used it.

### Review recall — a data lens, and one hop outside the diff (epic 2)

An N+1 query passed the whole review. Verification (epic 4) improves precision; this
was a finding that never existed, which is recall, and it had two causes. **A catalog
gap:** none of the six lenses asks what a line costs against real data, and the only
database material in the suite was about dependency direction, with performance
explicitly out of scope. **Diff scope:** the loop was in the diff and the query was in
a repository that did not change, so a lens confined to the diff could not see it by
construction.

- **New `data-access` skill**: a stack-neutral catalog with eight rules, each with its
  tell, a failure scenario stated as a data size, and the fix. The rules: N+1, query in
  a loop, chatty I/O, unbounded result, missing index, over- and under-fetching, wide
  transaction, cache invalidation. The ORM-specific spelling comes from the repo's
  stack guide.
- **New `review-data` lens**, the seventh in `/review`'s fan-out. It checks every loop,
  new query, transaction and cached write in the diff. "This could be slow" is not a
  finding; "2,000 invoices issue 2,001 queries" is.
- **Every lens may follow the call one hop.** Each lens may open the definition of a
  function the changed code calls, one level deep. This is not only for data:
  `architecture` sees a cycle that closes through an untouched file, and `security`
  follows a tainted value to its sink. A hop finding cites both locations and must be
  about this change; one that is not is the verifier's `pre-existing`.
- `lenses_run` and `by_lens` include `data`.

The hop multiplies reading by seven lenses. Measure it on first use; if it weighs,
narrow it to the patterns each lens names.

### Dependency audits go stale, and `/flow` notices (epic 8)

`/audit-deps` had no recurrence at all. The report also carried no date, so a
three-month-old audit read as current. Dependencies drift even when the code does not:
a new advisory lands against a lockfile nobody touched.

- **The audit records itself**: `audited_at`, `audited_commit` and `lockfiles` in the
  frontmatter of `docs/analysis/dependencies.md`.
- **`/flow` detects staleness and asks**, in the Full and Feature gears only. It fires
  on either of two signals: a listed lockfile changed since `audited_commit`, or the
  audit is more than 30 days old. It never re-runs anything on its own.
- The detection lives in a new "Checks that go stale on their own" section of `/flow`,
  where structural reconciliation (epic 6) will join it.

### Structural reconciliation, and a tidy stage (epic 6)

Component architecture and the dependency graph are always moving, through the agent's
own changes and the team's. Cycles were checked well **at the moment of a change**,
but nothing re-read the whole structure afterwards. `/components` re-ran only when the
HLD changed, `review-architecture` saw only its own diff, and a teammate could merge a
cycle that nothing in the flow noticed. Re-running `/components` rewrote the vocabulary
every FDD uses, with no ids and no history. And the architecture rules were only ever
used to **judge** a structure, never to **find** one.

- **One way to measure the graph.** `architecture/import-graph.md` is the method
  `/analyze`, `/reconcile` and `review-architecture` all use: the ecosystem's native
  tool when installed (`go list`, `madge`, `pydeps`, `jdeps`, …), otherwise a
  per-language grep recipe. Ruby and Rails autoloading is covered by constant
  references, flagged `approximate`. Edges are counted by file references, and the
  method is recorded per language.
- **The graph gets its own file**, `docs/analysis/dependency-graph.md`, with
  `measured_commit`, so it can be re-measured without rewriting the system profile.
- **New `/reconcile`** (`reconciler` agent). It re-measures, then reports the drift:
  new edges the contract does not allow, new cycles, unassigned files, empty or
  split components. Each item comes with the commits behind it, and the report says
  which stage should amend. It never edits `components.md` or `boundaries.md`; those
  stages apply the amendments with their own protocols.
- **Latent-component detection**, run with the reconciliation because the graph is
  already measured. A set of modules is proposed as a component only when **two of
  the three** principles agree, each by measurement: CCP by co-change in `git log`,
  CRP by co-import, REP by existing packaging. At most **3 proposals** per run,
  ranked; the rest are reported as a count. It never applies anything.
- **`components.md` gets permanent ids and `Retired` rows**, the same protocol
  `/decompose` has had since v0.3.1. Re-runs amend instead of rewrite.
- **`/flow` offers `/reconcile`** when a commit by someone else landed after
  `measured_commit`, in the Full and Feature gears only, and only once a component map
  exists.
- **New `/tidy`**, after `/review`, scoped to the ticket's diff. It applies Beck's four
  rules of Simple Design in order: rule 1 (tests) is already guaranteed by
  `/implement`, so it starts at expression, then duplication, then size, never size
  first. Each tidying is proposed with evidence and applied only if the user picks it,
  one at a time, as a structural change. Existing tests are not modified; a tidying
  that needs a test change, or turns the suite red, is reverted. It is named `/tidy`
  (Beck's *tidy after*) so it does not collide with Claude Code's built-in `/simplify`.
- The retro reads `tidy/*.md`. Many reverted tidyings means the proposals were not
  really structural.

### Reading the whole session — `/session-analyze` (epic 3)

`/retro` reads what the work left on disk. It cannot see what only the conversation
holds: the owner correcting a proposal, rejecting a question, saying "this got too
big", asking for the same thing twice. Both symptoms that opened this version were
noticed that way, not by a gate. `/compact` deletes nothing from the transcript; one
measured session was 208 MB, of which 2.5 MB was conversation, across 15 compaction
segments.

- **`scripts/session-extract.mjs`**: the plugin's first script. It uses the Node
  standard library only and streams the JSONL. It resolves the transcript from the
  working directory (the most recent session, or `--session <id>`) and writes one file
  per compaction segment to `.scratch/session-analyze/<id>/`, plus an index. It keeps
  what the owner **said**, **answered** in structured questions (with notes) and
  **rejected** (the text given with a refused tool call), and the assistant's text with
  only the **names** of its tools. It drops file snapshots, tool results and arguments
  (where file contents and secrets live), thinking, subagent turns, compaction
  summaries, injected reminders and harness notifications. Its 28 tests cover all of
  that; the 208 MB session extracts in about a second.
- **New `session-segment-analyst` agent**, one per segment, all in parallel. A segment
  fits one agent whole, so it reads the original conversation, not a summary.
- **The evidence rule is stricter than `/retro`'s.** A finding exists only on an owner
  turn that corrects, rejects or repeats, cited by uuid and timestamp with the owner's
  own words. The assistant criticizing itself is not evidence, and neither is accepting
  a recommendation.
- **Repetition across segments comes first** in the report: the owner said it once,
  the flow did not learn, and they said it again.
- **Every finding is tagged `flow` or `project`.** A flow finding becomes an
  improvement to the plugin; a project finding becomes a skill or guide in that project.
  Acting on the tags comes after 0.4, but the tag is set now, because re-classifying
  later means re-reading everything.
- Report: `docs/meta-retro/<date>-<session>.md`, from `templates/meta-retro.md`.
  Copilot transcripts are out of scope.

### Fix — three v0.4 skills were never registered

`tickets-validate` (epic 1), `data-access` (epic 2) and `tidy` (epic 6) were added on
disk but not to `plugin.json → skills`, which lists skills explicitly. They would not
have loaded, and nothing would have said so. They are registered now, and
**`scripts/plugin-manifest.test.mjs`** fails whenever a skill folder and the manifest
disagree. Run `node --test scripts/*.test.mjs` before shipping a skill.

## 0.3.6

0.3.5 quoted the frontmatter the plugin ships. This closes the same trap in the
frontmatter the plugin **generates** — which is where it actually bit: a guide
produced by `/generate-test-guide` failed to load, and the only signal was a
startup warning.

- `generate-test-guide` and `generate-stack-guide` now require the generated
  `description` to be quoted. These two write the exact shape that breaks strict
  YAML: a description that names trigger phrases carries double quotes and a
  `Triggers:` label, and the unquoted colon-space reads as a nested mapping.
  Single quotes, since the trigger phrases use double ones.
- `docs/anatomy/skill-anatomy.md` states the rule and quotes `description` in its
  own example — the unquoted example is what propagated the pattern.

The failure mode is worth naming: a skill whose frontmatter does not parse **does
not load at all**, and nothing says so at the point of use. It also fails loudly
under a strict parser and silently under a lenient one, so "it works on my host"
is not evidence that the file is correct.

## 0.3.5

Command frontmatter is strict YAML, and two `argument-hint` values were not valid
YAML at all. They loaded under a lenient parser and failed under a strict one — and
a command that fails to parse is simply **absent**, with no error at the point of use.

- `commands/generate-test-guide.md` — `<project folder> (default: current directory)`
  reads as a nested mapping because of the colon-space, aborting the parse.
- `commands/interview.md` — `[feature or project name]` parses as a **list**, so the
  field is rejected as the wrong type.
- **All 26 `argument-hint` values are now quoted**, not only the two that broke. A rule
  applied to the failures alone does not prevent the next one; the field attracts both
  traps because it is written as prose. Single quotes where the text contains double
  quotes.
- `docs/anatomy/command-anatomy.md` states the rule and names both traps — and its own
  example, which showed an unquoted `[feature]`, was the thing propagating the bug.

## 0.3.4

Auto-discovered directories have no ignore convention: every `.md` under `agents/`
and `commands/` is loaded as an artifact, so the directory READMEs were shipping as
a malformed agent and as a real `/README` command. Under a host that treats commands
as description-matched skills, that stray entry also competed for auto-invocation
with a description that describes nothing.

- **`agents/README.md` and `commands/README.md` removed.** Their content — the agent
  inventory, why the `review-*` lenses are narrow, why commands stay thin, why
  `/flow` keeps no state file — moved into `docs/anatomy/agent-anatomy.md` and
  `docs/anatomy/command-anatomy.md`, which already owned "how to write one". One
  place per concept instead of two.
- Both anatomy docs now state the loading rule outright, so the next person does not
  re-add a README to a scanned directory.
- `skills/README.md` and `templates/README.md` stay: skills are discovered as
  `skills/<name>/SKILL.md` and `templates/` is not scanned, so neither is loaded.

## 0.3.3

Two rules about how a stage talks to the user, in one shared `asking` skill loaded
by every command that reports, gates, or asks.

- **An id is an address, not a message.** `CV-3`, `RF-007`, ticket `04`, `ADR 0012`
  — cited alone, each one sends the reader hunting through documents for a row the
  asker already had open. Every identifier now gets resolved where it is spoken:
  the id **plus** the shortest phrase that makes it recognisable, preferably quoted
  from the original so it can be searched for. This holds for findings, gate
  reports, progress summaries, questions, and the `> Needs Input` markers isolated
  agents write — those now say to name the thing rather than cite its id.
- **Offer a choice when the answer is a closed set.** A structured option list
  beats an open question the user has to compose an answer to: recommendation
  first, labelled by outcome rather than mechanism, each with what it costs. Free
  text stays for genuinely open answers. Twelve findings do not become twelve
  prompts — ask about what blocks, report the rest.

The skill also carries two principles the suite already held in one place each and
now states once: **ask only what is a decision** (facts are yours to discover —
lifted from the `interview` skill, where it was a local rule), and **make the
default visible** when proceeding under an assumption, so a wrong one costs a
one-word correction instead of being discovered three stages later.

## 0.3.2

From running the flow on a small task and watching it manufacture scope. The
agent's own post-mortem named the mechanism: *"o fluxo amplificou em vez de
checar. Cada estágio tomou o anterior como dado. O `/plan-validate` confere o
plano contra o node map — mas ninguém conferiu o node map contra o repositório.
O portão que existia para pegar excesso foi justamente o que o introduziu."*

**The structural cause.** Every artifact in the chain is derived from the
previous artifact, and every check the suite performs is internal consistency —
`/doc-validate` compares document to document, `/plan-validate` compares plan to
ticket and node map, `/review` compares diff to spec. Nothing consults the
repository. So a wrong assumption made early passes every gate, because it is
perfectly consistent all the way down, and each stage elaborates it instead of
questioning it. This is the failure the overloading principle already named for
documents, one level up: the second representation has to be one the first did
not produce, and the only independent source in the chain is the code itself.

- **`/design` reads the repository before drawing.** A new section, before the
  map is built: grep the domain nouns, the likely symbols, the neighbouring
  feature that already does this. The node map's `Reuses` field becomes
  **`Grounding`**, and `new` is only accepted with the search recorded — what was
  searched for, where, and what was found. A claim that something must be built
  is falsifiable by one grep, and that asymmetry is what makes the discipline
  cheap. A new `Grounding summary` table collects the claims.
- **`/plan-validate` gains `GR-N`** — a node called `new` with no recorded search,
  or with a search a grep contradicts. It is the only check in the suite that
  leaves the documents, and the validator runs the searches itself rather than
  trusting the map. A node that turns out to already exist is the highest-value
  finding the stage can produce: everything below it was about to be built twice.
- **`/design` says so when the search shrinks the ticket**, and offers to amend it
  before planning. That outcome is the stage working, not the ticket failing.
- **`/tickets` codebase exploration is no longer optional** when code exists. The
  amplification in this incident began one stage earlier than the post-mortem
  found: the ticket already said "build" for something that was already built.

**Gears.** The flow had one speed and applied it to everything. Running the full
chain on a two-hour change does not merely cost more — it manufactures scope,
because every template is a completeness contract and a completeness contract
applied to small work gets filled with invented content. `/flow` now sizes the
work before proposing anything and picks the shortest path that fits: **full**,
**feature**, **small** (straight to the dev loop, no FDD), or **direct** (no stage
at all — say so and let the user just do it). The choice is stated and confirmed,
and it is recorded in the ticket's `Source`, so a later scan can tell a deliberate
skip from a missing document and stops offering to generate what was declined.

## 0.3.1

Hardening of `/decompose`, from a review that compared its output against a
hand-built backlog corrected across seventeen shipped tickets. The comparison
found four structural gaps and one live hazard; all are fixed here.

- **Ids are permanent addresses.** A re-run may never renumber — `docs/fdd/<slug>.md`
  paths and the `.scratch/<slug>/issues/` directories `/tickets` published are keyed
  on these ids, so inserting a feature and renumbering silently invalidated artifacts
  that already existed. New items take a suffix (`F3a`); retired ids are never reused.
- **Re-runs amend instead of rewriting.** A removed, merged or split feature is struck
  through in a `Retired` section with its reason and where its scope went. Previously a
  re-run overwrote the file and the earlier cut survived only in git, which left a reader
  unable to tell a deliberate removal from an oversight.
- **Cross-feature dependencies have somewhere to live.** `/tickets` reads one FDD at a
  time, so its blocking graph — authoritative at ticket level — is necessarily
  per-feature, and an edge between two features had nowhere to be written down. The
  Features table gains a `Depends on` column, declared coarse and advisory so two graphs
  don't get maintained as rivals, plus a product-wide cycle check in the decomposer's
  workflow and a `DG-N` category in `/doc-validate`.
- **Epics are ordered by risk, not only by parallel safety.** Component overlap says what
  may run *together*; nothing said what should run *first*. An epic that exists to
  **falsify** a structural decision now names it, by ADR id or HLD section, and belongs at
  the front — the cheapest moment to be wrong about a decision is before anything is built
  on it. A soft `Adopted by` edge covers the epic that should precede its consumers but
  must never block them.
- **Partial coverage is not coverage.** A requirement naming two things, of which a feature
  delivers one, is listed as `partial` rather than ticked. Half a proof credited as a proof
  is how a requirement gets marked done by a release that does not meet it. `/doc-validate`
  gains `PC-N` for it.
- **A negative scope bound per feature.** `Not delivering` records the boundary with the
  neighbouring features — a scope decision knowable at decomposition time — and `/fdd` now
  carries it into `Scope and exclusions` instead of inferring it, differently, per run.
- **A third disposition for untraced findings.** Besides "scope creep" and "missing
  requirement", a finding that traces to neither the PRD nor an ADR goes to
  `docs/evolutions.md` — which keeps it without turning the decomposition into a junk drawer.
- **ADRs traced where they exist.** A `Constrained by` column, populated from formal ADRs or
  from the candidates the HLD flagged, explicitly left empty rather than guessed: most ADRs
  are formalized after this stage runs.
- **A guardrail against unearned evidence.** The decomposer has no shell and no repository to
  measure against, so every cell it fills is a decision or a reading of a document, never a
  measurement. A sentence that sounds like evidence and isn't is worse than none.

### `/retro` — the learning loop

The suite had no stage that writes back. Every other one writes forward, the documents freeze at
approval, and what the work taught lived in progress notes nobody reopened and in a conversation that
is gone at the next `/compact`. The out-of-scope observations `/implement` collects were "reported as
follow-ups" — into a chat window.

`/retro <epic | feature | cycle>` reads what finished work left on disk — tickets, node maps, plans,
`validation.md` (including its `Resolved` history, the closest thing the suite has to a record of which
mistakes this project actually makes), `progress.md`, and the review files — and sorts what it finds by
subject: **process** findings to `docs/retro/<scope>.md`, **product** findings appended to
`docs/evolutions.md`. A defect is neither, and goes back as a ticket.

It runs over a set of tickets, never one: repetition is most of the value, and a finding that recurs
across tickets is a standard that should move into a stack guide or a rule — a conclusion no single
review can reach.

Two constraints make it trustworthy rather than plausible. **Every claim cites the artifact it came
from**: it may not say the work was hard or a decision was debated, because none of that is on disk;
what is on disk is a fix loop that hit three attempts and a validation that took four rounds. And a
required section names **what the artifacts couldn't tell it**, so the document doesn't imply coverage
it doesn't have. Both outputs are append-only logs — nothing derives current state from them, which is
why they don't violate `/flow`'s refusal of maintained state files.

**`/review` now persists its findings** to `.scratch/<slug>/reviews/<NN>-<slug>.md`. Without that, a
review's output lived only in the conversation, and the retro's best input would have been an empty
directory.

Deliberately not adopted: a Task rung between epic and feature (its only datum is a cascade
of its children's edges); a per-feature mutable state column (the disk already answers it, and
`/flow` refuses maintained state files); and a fixed cap on slices per item — the review
records that rule being violated four times without its remedy ever being chosen, which is the
signature of a rule naming the wrong subject. Relative sizing against a declared seam stays.

## 0.3.0

A stage-by-stage audit of the whole suite, then the fixes. Two findings shaped everything below.

**The code phase was better engineered than the doc phase.** It separated authoring from verification (`plan` → `plan-validate`), emitted a machine-readable verdict, checked coverage in the omission direction, recorded traceability in the artifact, and discovered the environment's real commands. The doc phase had authoring and a human gate and nothing between them. Most of this release ports mechanisms that already worked one floor up.

**The dominant failure was "the ruler exists and nothing connects the wire".** `Status`, `Level`, the JSON contract, `Main components`, the `(required)` markers, the FDD's test seams — all present in the templates, with neither a writer nor a reader. Repeatedly, the work was wiring rather than inventing.

### New stages

- **`/components`** — the system component map, between the HLD and the FDDs. The HLD was already required to list components and nothing turned that list into a shared map, so each FDD invented its own carve-up and no one owned the cross-feature picture. Responsibilities are stated twice — owns and does not own — because gaps and overlaps only show up against the negative half. In brownfield it computes `I`/`A`/`D` and reports every dependency cycle.
- **`/decompose`** — epics and features. `Level: module (EPIC)` lived in the PRD template with no stage producing it, which left the 1:N coverage check without a denominator and let feature-size drift set the ticket-size drift beneath it. Each epic carries a parallel-safe set derived from component overlap, so worktree-per-epic becomes a lookup.
- **`/boundaries`** — the dependency contract, after the FDDs, because that is when the axes of change become knowable. An exhaustive allow-list of edges, policy versus detail, inversions flagged as ADR candidates, and a YAML manifest saying the same thing as a graph so prose and rule can contradict each other detectably.
- **`/doc-validate`** — the `plan-validate` the doc phase never had. Same shape: ID'd categories, a `clean | dirty` verdict in frontmatter, never auto-fixes. It carries the check nothing else performed — coverage in the **omission** direction, plus the 1:N set-coverage form where an entire unspecced feature used to hide.
- **`/design`** — existed in the flow diagram and in `tickets.md`, and not in `commands/`. Now a real command with preflight and postflight, and the node map is **written to a file**. It called itself the authoritative design contract while living only in the conversation: dying at `/compact`, invisible to the flow scan, unreachable by review, uncheckable by validation.
- **`/generate-stack-guide`** — per-technology guides in the router + rules shape, source-agnostic.

### New references

- **`architecture`** (20 rules) — the rung between SOLID and a system: the six component principles, the Main Sequence with its two zones, how to compute the metrics from an import graph, the Dependency Rule, boundaries and partial boundaries, plugin architecture, the level graph, and why the database, the web and the framework are details.
- **`security`** (23 rules) — OWASP as the taxonomy for grouping, CWE-level weaknesses as the scannable unit, including the LLM pair. Every finding owes a rule, a concrete failure scenario, and a fix.

### Changed

- **`/flow`** now **scans first**: it reads the artifacts on disk, reports where the project stands and what is awaiting approval, and only then proposes the next stage. That behaviour was the most common way the command was used and was nowhere in the file — it worked by the model's good sense, which means it varied between runs. State stays derived: no status file, so no subcommand owes an update to a document that isn't its own. Phase 2 is documented as a matrix per ticket rather than as a stage.
- **`/guidelines`** produces a **150-line router** instead of the 1,000–1,500 lines it previously mandated — a document four stages loaded whole to use twenty lines of. Its routing table maps file patterns to stack guides, which makes guide resolution deterministic rather than dependent on the model remembering to look.
- **`/review`** fans out into six narrow agents over a diff computed once, with synthesis as a required step. `code-smells` and `clean-code` stay in one agent: the split with the highest duplicate rate and the lowest recall gain. Adds the security and architecture lenses.
- **`/analyze`** splits by audience — `system-profile.md` (facts the stages consume, including the import graph as data) and `architecture.md` (analysis a human reads) — works global-first, declares its coverage so a sampled analysis stops reading like a complete one, and chains the deep dives over the components it discovered.
- **`/audit-deps`** runs the ecosystem's own `outdated`/`audit` commands as the primary path. Vulnerabilities require an advisory id, maintenance health drops "a year without commits" for signals that mean something, license risk needs the project's distribution model, and output ranks by required action with the catalog as an appendix.
- **`/tickets`** sizes by the FDD's declared test seam — observable, comparable, already written down — replacing "fits one fresh context window", which the SI refactor had made obsolete. Adds relative sizing, a side-by-side comparability check, mechanical cycle detection on the blocking graph, numbered acceptance criteria, and a `Status` that records readiness instead of presuming the executor.
- **`/interview`** loads both of its skills explicitly, gates on a count of required sections, inherits from the PRD instead of re-eliciting, and asks what cannot change in brownfield.
- **`/research`** allows labelled secondary sources, uses Context7 when available, records the version rather than the date, reports conflicts between sources instead of resolving them silently, and can fan out the deep read.
- **`/prd`**, **`/hld`**, **`/fdd`** honour `Level`, record origins, answer every RNF, name components from the map, and number their criteria.
- **ADRs** — Potentials lose their numbers so `adr-generator` owns one sequence; `potential/` gains a lifecycle so re-runs stop re-proposing; the sweep reconsiders the brief's recorded decisions; and `--brownfield` finally says *how* to mine git history.
- **`/plan`** requires the node map and refuses to design inline, restoring the design gate to its own stage. **`/plan-validate`** gains the FDD as a source, a design-divergence category, and a category for the oversized SI the single-act rule already forbade.
- **`/implement`** resolves the project's stack guides through the router instead of remembering to look, and handles structural tickets — no red step, existing tests unmodified and green.

### New templates

`ticket.md` (the artifact phase 2 runs on, and the only one that had none), `components.md`, `boundaries.md`, `features.md`, `system-profile.md`.

### Removed

- `agents/reviewer.md` — replaced by the six `review-*` lenses.
- The self-contained constraint on `docs/guidelines.md`. It was decided before per-technology guides existed; referencing them is now the point. Generated project artifacts still reference nothing outside the project, and the plugin as shipped remains self-contained.

## 0.2.0

Rebuilt the code phase as a validated, test-first loop: `/tickets → /design → /plan → /plan-validate → /implement → /review`. Vendored the testing and code-quality references so the plugin ships self-contained.

## 0.1.0

Initial release — the Doc-Dev flow, interview through documentation to development.
