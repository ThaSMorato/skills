---
name: ticket-design
description: Design the node map for a piece of work before coding (deep modules behind small interfaces at clean seams) and persist it as the design contract. Use before implementing a ticket, or when designing/improving a module's interface.
disable-model-invocation: true
user-invocable: false
---

Before writing code, build the **node map** (the design contract) and write it down.

## 1. Inputs
Read, in this order:
- **The ticket** (`.scratch/<feature-slug>/issues/<NN>-<slug>.md`): what is being built, its acceptance criteria, its exclusions, its seam. One ticket per fresh context, so it will not already be in view.
- **The FDD** it names: the public contracts, the declared test seams, the error and concurrency behavior.
- `docs/analysis/components/*.md` (if present): the existing primitives in the components this work touches. This is the file that answers "what already exists" before you design something new.
- `docs/architecture/boundaries.md` (if present): which components this work may touch and which dependency edges are legal.
- `docs/adr/*.md` and `docs/guidelines.md`: binding in the area you're touching; load the stack guide the router names for the files involved, the files it will create included. A guide's routing table sends you to a rules file by path or by what the code does (returns a failure, keeps state, adds a route): match the planned paths and what each node does against the routing table, since no rule fires for a file that does not exist yet, and read each rules file a row names.
- `.scratch/<feature-slug>/prototypes/*.md` (if any): what a prototype of this effort answered. The record's **Pitfalls** and what it decided along the way bind the nodes they touch: cite it there.
- `CONTEXT.md`: the vocabulary.
- `docs/features/<feature>/ui/<screen>.md` (if the ticket builds a screen that has one): the screen spec `$thasmorato-skills:tm-ui-design` wrote. Its states, copy, widths and components are decided: the UI nodes implement them, and a node that needs something the spec does not say is an open decision for the owner, not a value to fill in.

## 2. Read the repository before drawing anything
Everything above this line is a **document derived from another document**. The chain from the brief down to this map never touches the code, so a wrong assumption made early is elaborated by each stage rather than caught, and every gate downstream checks consistency, which a wrong-but-consistent map passes perfectly.

The repository is the only independent source in the chain. Consult it here, while a correction still costs a paragraph.

**First, call the `spawn_agent` tool with `agent_type = "tm-pattern-scout"`**, passing the ticket path. While it runs, read only the ticket, the FDD and the screen spec; do not search the repository in parallel, and do not schedule a wake-up to check on it: the harness returns its result. When it returns, search only the gaps it reports (a category with no analogue, a convention not found). It searches in an isolated context and returns how the repository already does this kind of work: at least three **analogues**, the **conventions to mirror** per category (errors, validation, data access, logging, config, tests), and the **integration points** where new code gets wired in, each at `path:line` with the real code. It documents what exists and judges nothing. Read what it returns before drawing a node: an analogue is the first candidate for `reuses` or `extends`, and a convention is how a `new` node should look. When an analogue you mirror leans on framework or library behavior (a lifecycle hook, a default, a middleware order), read that behavior in the installed version, by `<plugin root>/agent-references/skills/ticket-design/library-docs.md`, not from memory: the mirror copies what the analogue does, and only the framework's code says why it works.

Then, for each capability the ticket needs, **search before you assume it must be built**:
- grep the domain nouns and verbs from the ticket and the glossary;
- grep the likely file and symbol names;
- read `docs/analysis/components/*.md` for the components involved;
- look at how a neighbouring feature already does the same kind of thing.

**A claim that something is new is falsifiable, and refuting it is cheap.** That asymmetry is the whole point: "this must be built" is disproved by one grep, so the search is worth more than the assumption it replaces.

## 3. Build the map
- **Classify** what's being built. Map the nodes: the modules, their interfaces, and the seams. A **module** is anything with an interface + implementation (function, class, package, slice).
- Design **deep modules**: a lot of behavior behind a **small interface**, placed at a clean **seam** (a place where you can change behavior without editing in place, and test through the interface). Avoid **shallow** modules (interface nearly as complex as the implementation).
- The **interface** is everything a caller must know: signature, invariants, ordering, error modes, required config, performance, not just the type.
- **Discover existing primitives and patterns first**: reuse before adding.
- **Sort what the interface affords, then signal it** when it is one people call (an API, a CLI, a component, a screen). Every way it can be used, on purpose or not, is green (safe, the intended path), yellow (legitimate, needs care) or red (harmful or unintended). The **signifiers** (the cues that say an action exists and how to use it) then follow the color:
  - **green** gets the strongest cue: the default, the shortest name, the first example in the docs and the `--help`, the primary button;
  - **yellow** asks for intent: an explicit option whose name states the risk (`--force`, `allowPartial`), a secondary style, a confirmation;
  - **red** is removed, or put behind a separate call whose name warns (`dangerouslySetInnerHTML`), never offered on the main path.

  Choose safe, predictable defaults, or no default when no value is safe. On a screen, the mismatches are `ui` → `signal-mismatch`.
- **Generalize on three scenarios.** Build the extensible version only when three distinct, concrete, near-term scenarios need it, and write a test for each. With fewer, build the specific one the ticket's scenario needs, and leave the seam where the general one would go.
- Place each node in a **component**, and check that every dependency it introduces is an allowed edge in the boundary contract. **Every new import** a node needs is a row under `New dependency edges`, checked against `docs/architecture/boundaries.md`. A node that needs a component id the component map does not have stops here: name `$thasmorato-skills:tm-components` for the owner, rather than inventing the component.
- **Behavior the node inherits is a decision.** A redirect after a form, a reload, a cache, a default sort the framework or the analogue brings along: write it under Open decisions, kept or changed, never left implicit.
- **A departure is a decision.** A node that departs from a guide rule, an ADR or the ticket's Exclusions records it under Open decisions as a `> Decided:` citing the rule's file and line, or asks the owner. A node that copies a sibling which departs has departed too.
- **A visual AC names its layer in the cascade.** The node that owns an AC about how something looks says where the rule lives: the design token, the component's styles, a utility class, a theme override, the page. The layer decides which change can satisfy the AC without breaking a sibling that reads the same rule.
- **A UI node names its parts exactly**: the icon, the design-system component, by the name the code uses; one you could not find by name is `> Assumed:`. An illegal edge found here costs a rethink; found in review it costs a rewrite.

## 4. Check completeness against the ticket
The map is complete when **every acceptance criterion in the ticket has a node that satisfies it**. Walk the ACs by id and name the node for each. An AC with no node is the gap this check exists to find; a node serving no AC is either scope creep or a missing AC.

## 5. Confirm, then persist
A node whose interface three or more callers will use, or one the owner marks, is designed twice first: `<plugin root>/agent-references/skills/ticket-design/design-twice.md`.

Present the map and **confirm uncertain decisions with the user** before coding. When a decision cannot be settled on paper (whether a state model holds up, what a screen should look like), offer `$thasmorato-skills:tm-prototype` for it; its answer comes back as a `> Decided:` citing the prototype file. When the owner settles a structural decision here that no ADR records ("use a queue for this"), name `$thasmorato-skills:tm-adr-propose` for it before the plan builds on it.

Then write it to `.scratch/<feature-slug>/design/<NN>-<slug>.md`:

```markdown
---
kind: node-map
plugin_version: 0.7.3
model: <the model id your harness reports for this session; `unknown` when it does not say>
harness: <claude-code | codex>
instructions: [<every value the project instructions already in your context ask this field to list, exactly as written; [] when none does; never open a file to find one>]
slug: <NN>-<slug>
ticket: .scratch/<feature-slug>/issues/<NN>-<slug>.md
---

# Node map: <NN> <Ticket title>

## Nodes
### <node name>
- **Kind:** function | class | module | package | slice
- **Component:** <from docs/architecture/components.md>
- **Interface:** <signature, invariants, ordering, error modes, config, performance>
- **Depth:** <what it hides>
- **Grounding:** `reuses <path:line>` · `extends <path:line>` · `new: searched <terms> in <paths>; found nothing`

## Analogues
> From `pattern-scout`: the closest existing implementations of this kind of work. Fewer than three is
> recorded with the terms searched, not padded.

| Analogue | Where | Why it is analogous |
|---|---|---|

## Conventions to mirror
> From `pattern-scout`, one row per category this ticket touches. The plan's SIs point here (`Mirror:`),
> `$thasmorato-skills:tm-trim`'s reuse criterion and `review-standards` read it. A `new` node that departs from a row says
> why under Open decisions.

| Category | Mirror | Pattern |
|---|---|---|
| commit and CI gates | <the hook and CI files> | <what they run on a change like this one: lint of the changed lines or all, the paths excluded, type-check, build, the test command> |

## Observers
> The specs and checks that assert on what this ticket changes: a route, a URL, an event name, a
> message text, a schema. Grep each changed name across the tests (E2E included) and the CI config.
> Each observer is updated by the SI that changes what it observes, or it breaks a later SI.

| Changed | Observed by |
|---|---|

## Integration points
| To make it reachable | Change | Example |
|---|---|---|

## Documents to amend
> The living documents this ticket changes, and the ones its renames would make false: the feature's
> `fdd.md` (which contract, flow or rule), the glossary, a README, a sibling FDD that cites a symbol
> this ticket renames. The docs live on the same branch as the code, so they are part of the work:
> the plan turns each into a deliverable (`<plugin root>/agent-references/skills/doc-validate/living.md`).

| Document | Section or symbol | Change |
|---|---|---|

## Grounding summary
> Every node marked `new`, and the search that justifies it. A `new` without a recorded search is an
> assumption wearing the costume of a decision, and it is the assumption that the stages below will
> elaborate into schemas, plans and code before anybody looks at the repository.

| Node | Searched for | Where | Found |
|---|---|---|---|

## Seams
<where tests attach, and which FDD seam each corresponds to>

## New dependency edges
| From | To | Allowed by boundaries.md |
|---|---|---|

## AC coverage
| Ticket AC | Node that satisfies it |
|---|---|

## Open decisions
<anything confirmed with the user (`> Decided:`), and anything still uncertain (`> Assumed:` or `> Needs Input:`, per the `asking` skill §4)>
```

The node map is the authoritative contract between design and code; every implementation decision traces back to it. **That is only true if it exists as a file.** Left in the conversation it dies at the next `/compact`, it is invisible to `$thasmorato-skills:tm-flow`'s scan, `$thasmorato-skills:tm-plan-validate` cannot check the plan against it, and `$thasmorato-skills:tm-review` can only reach the design decisions the plan happened to capture.

## When the map shrinks the ticket
The search will sometimes show that most of what the ticket asked for already exists. **That is the best possible outcome of this stage, not a problem with the ticket.** Say so plainly, restate what the work actually is (usually wiring what exists plus one genuinely new piece) and let the user decide whether to amend the ticket before planning. A ticket that grew because nobody looked is cheaper to shrink here than anywhere downstream.
