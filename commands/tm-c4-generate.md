---
name: tm-c4-generate
description: Generate C4 diagrams (PlantUML); C1/C2 from the HLD, the system C3 from the component map, C3/C4 per feature from the FDD.
argument-hint: "(optional) feature name for the feature-level diagrams; omit for the system levels"
disable-model-invocation: true
---

Call the Agent tool with `c4-generator` to generate C4 PlantUML diagrams: the system's into `docs/architecture/c4/`, a feature's into `docs/features/<feature>/diagrams/`:

- **System levels** from `docs/architecture/hld.md` (C1, C2) and `docs/architecture/components.md` (C3).
- **Feature levels** for $ARGUMENTS from `docs/features/<feature>/fdd.md` (C3, and C4 where code-level detail exists).

If neither the HLD nor an FDD exists, tell the user to run `/tm-hld` or `/tm-fdd` first. If the HLD exists but `docs/architecture/components.md` does not, note that the system C3 will be skipped and that `/tm-components` produces its source.

After the agent returns, show which C4 levels were generated and which were skipped (with the reason), and the output paths.
