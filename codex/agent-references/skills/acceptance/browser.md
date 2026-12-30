> Part of the `acceptance` skill (see `<plugin root>/agent-references/skills/acceptance/index.md`). Read when an item needs a screen; the `ui-audit` and `ui-design` skills find and close a browser by it too.

# The browser: find it, name its session, close it

## 1. Find it
In this order, and a missing browser is a reason only after the three:

1. **The project's record.** The **Data sources** table of `docs/guidelines.md` names the browser tool this project uses.
2. **A browser CLI on the PATH:** `command -v playwright-cli agent-browser`.
3. **The harness's own tools:** a browser among the tools and the MCP servers this session lists, by "playwright" and "browser" where the harness can search its tools.

Take whichever is there: the plugin prefers none, and the choice belongs to whoever installed it. One found outside the record is worth a line in the report, for `$thasmorato-skills:tm-guidelines` to record.

## 2. One session per run
A CLI keeps its browser alive between commands, by session. Name one for this run, `tm-<NN-slug>`, and pass it on every command, so two runs at once never drive the same page.

| | `playwright-cli` | `agent-browser` |
|---|---|---|
| Session | `-s=<name>`, before the command | `--session <name>` |
| Open | `open <url>` | `open <url>` |
| Snapshot | `snapshot` | `snapshot` |
| Screenshot | `screenshot` | `screenshot <path>` |
| Script | `eval "<function>"`: a function of no argument, `() => (<the check>)("<selector>")` | `eval "<expression>"`: the call itself, `(<the check>)("<selector>")` |
| Close | `close` | `close` |
| What is open | `list` | `session list` |

The unnamed session of `agent-browser` is shared by every run on the machine: never use it. For any other command, read the tool's `--help`.

## 3. Close it when the checks end
Whatever the tool, close the browser as soon as the last check ran, before reporting: one left open holds memory until the tool's idle timeout, and a headed one never closes by itself. Record under `## Means provided` the tool, the session's name, and that the tool's own listing shows it closed.
