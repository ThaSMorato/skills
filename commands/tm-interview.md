---
name: tm-interview
description: Open the Doc-Dev flow with the requirements interview, producing the brief, glossary, and ADRs.
argument-hint: "[feature or project name]"
disable-model-invocation: true
---

Read `${CLAUDE_PLUGIN_ROOT}/skills/interview/SKILL.md` and follow it (the elicitation discipline: rounds of questions, the PRD checklist, the gate), then call the Skill tool with `thasmorato-skills:domain-model` (the glossary and the inline ADRs). They compose: `thasmorato-skills:interview` drives the conversation, `thasmorato-skills:domain-model` sharpens the vocabulary as it goes. Loading only one silently drops half the stage.

Elicit requirements for: $ARGUMENTS

> Call the Skill tool with `thasmorato-skills:asking` before you report or ask.

## Before the first question
- Read `docs/analysis/system-profile.md` if it exists. Its **Inherited constraints** section is the input a greenfield interview never needs and a brownfield one cannot do without: the immovable, as opposed to the desired. Confirm each with the user rather than assuming it still binds.
- Read `docs/product/prd.md` and `docs/architecture/hld.md` if they exist. When the argument names a **feature inside an existing product**, the problem, the users and the goals are already settled upstream: **inherit them and say so**, then elicit only what is new. Re-eliciting produces a brief that contradicts the document above it.

## The gate
The template marks eight sections `(required)`: Problem, Users and jobs-to-be-done, Guiding scenarios, Antithesis, Goals and value, Success metrics, Scope, Open questions. The gate is **countable**: every required section filled, and everything still unsettled written down in Open questions. Then the user confirms the shared understanding. Along the way, each question names the weakest required section it targets, and each round reports what it did to the glossary (terms created / renamed); two rounds in a row that change no load-bearing term is the convergence signal. A decision held by someone outside the conversation goes to `Open questions` with its holder, and `/tm-questionnaire` can send it. If the user stops early, persist anyway with `Status: early-exit`.

## Name the effort
Before persisting, ask the owner for the effort's slug once (a short kebab name for this work, e.g. `checkout-v2`; offer one built from the argument): it is the folder under `.scratch/` that holds what dies with the effort, the brief and the decomposition. The living documents (`docs/product/`, `docs/features/`) are the system's and outlive it.

## Persist
Once the gate passes, write the artifacts the `/tm-prd` agent will consume (its isolated context cannot see this conversation):

- `.scratch/<effort>/brief.md`: fill `${CLAUDE_PLUGIN_ROOT}/templates/requirements-brief.md`, pruning and renumbering the optional sections that don't apply. Set `Status: aligned`, or `early-exit` when the user stopped before the gate.
- `CONTEXT.md`: the glossary, including the two-axis definitions for load-bearing terms.
- `docs/adr/NNNN-*.md`: any ADRs emitted inline during the interview. Allocate numbers per the rule in `/tm-adr-generate`: the next free number across both `docs/adr/*.md` and `docs/adr/potential/`, four digits.

Do NOT write the PRD here; that is the `/tm-prd` step. When the interview listed drift (the code saying a word the glossary avoids), the closing offers `/tm-tidy <path>` over it before `/tm-prd`. When the interview graduated to the map, the closing is `/tm-decision-map <effort>`.
