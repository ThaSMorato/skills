<!--
TEMPLATE: standing answers (what the owner decided once for this repo, so no stage asks it again)
Read by every stage before it opens a gate; appended to when the owner says an answer holds from now on.
One entry per gate. To change an answer, edit its entry and its date; to withdraw one, set `Status: withdrawn`.

WHAT GOES IN: a decision the owner gives the same way on every run. A gate always answered alike ("fix
every confirmed critical, high and medium"), an instruction typed as an argument every time ("open the
pull request, then follow CI"), a preflight stop with one way out ("`db/schema.rb` is always dirty here:
leave it and go on").
WHAT STAYS OUT: a fact about the project (a command, a data source, a port), which is discovered and
belongs to `docs/guidelines.md`; an answer that depends on the ticket; removing a pinned test, which the
owner decides each time, after reading the fix.

NAMED GATES: `review: cut`, `review: close`, `pr: open`, `pr: after-open`, `implement: dirty-tree`, `implement: pause`, `acceptance: simple-fix`.
A gate asked on every run has a name in its stage, written `<stage>: <gate>`: its entry carries the two
halves in **Stage** and **Gate**. Any other gate is recorded with the question in the stage's words.
-->

# Standing answers

## S-<NNN>: <the question, as the stage asks it>
- **Stage:** <review | pr | implement | the stage that asks>
- **Gate:** <the gate's name when the stage gives it one (`cut`), or the question in the stage's words>
- **Answer:** <what the owner decided, in their words>
- **Applies when:** <what narrows it (these files, this kind of ticket), or `always`>
- **Decided:** <owner>, <YYYY-MM-DD>
- **Status:** standing
