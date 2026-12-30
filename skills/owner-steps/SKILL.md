---
name: owner-steps
description: 'Walk the owner through the steps only a person can do (a login on a third party''s dashboard, a key shown once, a CI secret, a one-off migration): rule out what an API or a CLI does, write the walk with the source of each step and how it is known done, hand the owner one command for a terminal of their own, then check each step without reading what they pasted. Use for an SI a plan marks `Done by: owner`, or an owner task of a decision map.'
disable-model-invocation: true
user-invocable: false
---

> Read by path, not loaded: `${CLAUDE_PLUGIN_ROOT}` in this file is the plugin root, the folder that holds the `skills/` this file is in.

A secret pasted into a conversation passes through the agent and through the model's provider. Here it never does: the owner types it into a script in their own terminal, the script writes it to the env file, and this stage learns only that it is there, that it has the right shape and that a real call accepts it.

**Three things this stage never does:** read, print or search the env file; ask for a value in the conversation; run the walk itself (the script refuses a shell that is not a terminal).

## 1. What is being walked
- **`<NN-slug> SI-<n>`**: the SI of `.scratch/<feature-slug>/plans/<NN>-<slug>/plan.md` marked `Done by: owner`. Its walk is `walks/SI-<n>.json`, in the plan's folder.
- **An owner task of the decision map,** or a setup described in the argument: the walk is `.scratch/<effort>/walks/<slug>.json`.

A walk already on disk is not rewritten: go to step 5 and read where it stands.

**Done when** the walk's path is named and what it has to leave behind is listed: each variable the project reads, each setting a third party holds.

## 2. Only what needs a person
For each item of that list, look first for a tool that does it: the commands table and the **Data sources** of `docs/guidelines.md`, then the provider's CLI and API (`gh secret set`, a provider's `env` command, its Terraform resource). What a tool does, you do, here, and it leaves the walk.

What stays is a person's: a login with a second factor, an identity or billing prompt, a value a dashboard shows once, an account only they hold.

**Done when** every step that stays says why no tool does it. With none left there is no walk: do the work, report it, and stop.

## 3. Write the walk
Read the provider's page for each step now. A step is never written from memory: where the page is silent or could not be read, `source_gap` says what you filled in and from where.

```json
{
  "walk": "<what this sets up>",
  "env_file": "<the env file the project loads locally, ignored by git>",
  "steps": [
    {
      "title": "<one action>",
      "source": "<the URL of the provider's page that describes it>",
      "source_gap": "<what that page omits; leave out when nothing>",
      "open": "<the URL where the owner does it>",
      "do": ["<the path through the screen, click by click>"],
      "capture": [{ "name": "<VARIABLE>", "secret": true, "format": "<the documented shape, as a regular expression>" }],
      "done_when": "<how it is known done, by someone who cannot see the value>",
      "check": "<a real call that reads the variable from its environment and prints a status>",
      "expect": "<what that call prints when the step is done>"
    }
  ]
}
```

- `title`, `source` and `done_when` are required; the rest is there when the step has it.
- One action per step, in the order the provider requires. A step that bills, sends or cannot be undone says so in its first `do` line.
- `secret: true` on anything that grants access: it is typed hidden. `format` is the provider's documented shape, with the test-mode prefix when there is one, so a live key pasted by mistake is refused.
- `check` proves the step with a real call and prints a status only (`curl -s -o /dev/null -w '%{http_code}' …`), never the variable. With no `expect`, it passes when it exits zero.
- A step with no `capture` and no `check` is one only the owner can vouch for: keep those few.

Show the owner the steps as a numbered list (the action, its source, what it writes) and let them drop, add or reorder.

**Done when** `node "${CLAUDE_PLUGIN_ROOT}/scripts/owner-walk.mjs" check <walk>` reads the file with no error, every step `waiting`, and the owner agreed to the list.

## 4. Hand it over
Give the owner one line to paste in another terminal, at the project's root, with both paths absolute:

```
node "<the absolute path of ${CLAUDE_PLUGIN_ROOT}/scripts/owner-walk.mjs>" run "<the absolute path of the walk>"
```

Say how many steps it has and which answers are typed hidden. Then end the turn: nothing else is done until the owner says it ran.

## 5. Check without reading
Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/owner-walk.mjs" check <walk>` and save what it prints beside the walk, as `<walk name>.check.json`. Each step comes back:

| `status` and `by` | It means |
|---|---|
| `done` by `check` | every variable is there with the right shape, and the real call matched |
| `done` by `owner` | nothing could be checked: the owner confirmed it during the walk |
| `waiting` | a variable is missing or has the wrong shape, the call answered something else, or the owner did not confirm |

A call that failed comes with its `output`, where every captured value and every other value of the env file of 8 characters or more reads `***`; a shorter value the walk did not capture is shown, so capture what must stay hidden. While a captured variable is missing or has the wrong shape, or a line of the env file is not one plain value (a comment after it, a `$`, two quoted pieces, a `declare`), the call comes with `output_withheld` and the names and lines instead: a value the script did not read as a shell does cannot be hidden. Tell the owner which line to rewrite as `NAME=value` or `NAME='value'`.

For a step that waits, say which and what the check saw. When the step itself was wrong (the screen changed, the shape was mistaken), fix the walk and hand the same line again: an empty answer skips what is already written.

**Done when** the check says `done: true`, or the owner chose to stop with the waiting steps named.

## 6. Record it
- **An SI:** ask the owner, as one structured choice, whether to record it done. On yes, write its block in the plan's `progress.md`: `Status: done`, and **Evidence:** the path of the `.check.json`. With no `progress.md` yet, `/tm-implement` has not started: say that it will find the walk checked.
- **An owner task of the decision map:** report it done with the same path; the map is updated by `/tm-decision-map`.

Keep the walk file: it holds no value, and it is the record of how the setup was done. Close on the next command: `/tm-implement <NN-slug>` for an SI, `/tm-decision-map` for a task of the map.
