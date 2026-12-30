---
name: tm-adr-generate
description: Write a formal ADR (MADR) from a confirmed Potential ADR.
argument-hint: "<potential ADR file or slug>"
disable-model-invocation: true
---

Call the Agent tool with `adr-generator` to write a formal ADR into `docs/adr/` from the confirmed Potential ADR: $ARGUMENTS

If no Potential ADR was given, list what's in `docs/adr/potential/` **whose `state` is `proposed`** and ask which to formalize. If none are pending, tell the user to run `/tm-adr-identify` first.

After the agent returns, show the new ADR's number, title, status, and any relationships set, and confirm the Potential was marked `formalized`. Then suggest running `/tm-adr-link` to update the graph.
