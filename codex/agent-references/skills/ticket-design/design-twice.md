> Part of the `ticket-design` skill (see `<plugin root>/agent-references/skills/ticket-design/index.md`). Read when a node's interface will have many callers, or the owner marks a node.

# Design it twice

The first interface that comes to mind is rarely the best, and an interface with many callers is the dearest thing in the map to change later. For such a node the map is drawn from a choice between designs.

## When
- A new or changed node whose interface **three or more** nodes or existing modules will call.
- A node the owner marks, whatever its callers.

Every other node is designed once: comparing designs for a private helper is ceremony.

## 1. Two or three briefs
Each brief carries the same facts (the ticket's criteria for this node, its callers by `file:line`, the conventions to mirror) and one different pull:

| Brief | Its pull |
|---|---|
| the smallest interface | the fewest things a caller must know; everything else stays behind it |
| the most flexible | the variation the callers and the FDD show is real today, expressed in the interface |
| the common caller | the call the most frequent caller makes is one line, with no setup |

Call the `spawn_agent` tool once per brief, all at once (at most 6 running together; wait for every one). Each agent only reads, and returns the interface (signatures, invariants, error modes), one real call site rewritten against it, and what it hides from the caller.

## 2. Side by side
Show the proposals in one table, in the words of the `architecture` skill's `rules/deep-modules.md`:

| | Smallest | Most flexible | Common caller |
|---|---|---|---|
| Interface | | | |
| Depth | <how much behavior per thing the caller learns> | | |
| Locality | <what a change to the node touches> | | |
| Leverage | <how many call sites it serves as it is> | | |
| It costs | | | |

Give your recommendation and what it would take from the others. The owner chooses: one, or a mix.

## 3. Record it
The chosen interface is the node's in the map. The choice goes under Open decisions: `> Decided: <node>: <the design chosen> over <the others>, because <why>`. The designs not chosen are not kept.

**Done when** the node carries the chosen interface and the decision is recorded.
