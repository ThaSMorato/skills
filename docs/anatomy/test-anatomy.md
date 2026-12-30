# Test Anatomy

> How to write a test that reads the plugin's own text: a stage, an agent, a template. A test of what a script does is an ordinary test, and the `testing` skill is its standard.

## Three names

A test that reads text is one of three things, told apart by **who reads the text it fixes**.

| Name | What it fixes | Who reads that text | Fate |
|---|---|---|---|
| **Contract pin** | A token one file writes and another reads: a frontmatter field, a heading or a labelled line of an artifact, a finding code, the path of an artifact, the flags of a script, a section another document cites by name | A script, a template, another stage, the harness, or the same stage opening the artifact in a later session | Stays |
| **Writing rule** | A property of every document of a kind (every command, every stage skill, every agent), with no sentence of one of them quoted | The test itself | Stays |
| **Phrase pin** | The wording of a passage only the model reads: a sentence, the label of a step, a heading of the instructions, a keyword | Nobody | Deleted |

**The reader decides.** Search for whoever reads the text. When no file and no script reads it, the test is a phrase pin, whatever its name says it protects.

- **An artifact's format is a contract.** A stage writes `progress.md`, `validation.md`, a review file, and they outlive the session: a later run, another stage, the retro's scripts read them. The field `baseline_failures:` and the heading `## Sources checked` are contracts. The sentence that tells the model to fill them is not.
- **A pointer is a contract at its two ends only.** A document names a file, an agent or a script: the name resolves, and the target is reached from somewhere (`scripts/references.test.mjs`, `scripts/skill-invocation.test.mjs`). That one given stage carries the pointer is a phrase pin.
- **A script's command line is a contract with the script.** The flags and the subcommand a stage writes are the ones the script parses.
- **The command line of an outside program is a contract only when this repository holds its other end.** `git config core.hooksPath .githooks` names a folder of the repository, and `codex -p tm-review` a profile a script installs. A flag of `claude` or of `gh` written in a stage has no second end here: a phrase pin.
- **A ban over every folder is a rule.** `no document says X`, run over every folder, fails only when the wording comes back, never when a stage is edited. The same ban on one document, or on a typed list, is a phrase pin.
- **A cited title is held from the title's side.** The section exists, and some other document, found by listing, cites it by that name.
- **A test that mixes the two keeps the contract.** The assertions on wording go; the ones on tokens stay.

## A new test

A new test of text is born a contract pin or a writing rule, never a phrase pin.

- A contract pin says who the reader is, in its name or in a comment, and fixes the token, not the sentence around it: `/^baseline_failures: /m`, never the words that follow.
- A writing rule runs over every document of the kind, found by listing the folder. A list of file names typed into the test is a phrase pin on each of them.
- A behavior that came out of a bug and lives only in wording gets no pin. Its record is the changelog entry of the fix, and the retro is what notices it coming back.

## Checklist
- [ ] The reader of the fixed text was found by search, and the test names it.
- [ ] The assertion matches a token (a field, a heading, a path, a flag), not a sentence.
- [ ] A rule covers every document of its kind, with none named.
