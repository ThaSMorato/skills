> Part of the `prototype` skill (see `references/skills/prototype/index.md`).

# Breadboard branch: the flow, with no screen

For a question about a flow that talking did not close and that does not need a screen yet: which places exist, what the user can do in each, and where each action leads. It is text, written in minutes, and thrown away like any prototype.

## The three parts
- **Places**: where the user can be: a page, a dialog, a step of a wizard, an email. Name a place by what the user is doing there, never by a component.
- **Affordances**: what the user can do or read in a place: a field, a button, a list, a message. No layout, and no wording beyond a label.
- **Connections**: where an affordance leads: another place, or the same place changed.

## 1. Write it
One block per place, its affordances under it, each connection as an arrow:

```text
Cart
  - list of items
  - "Checkout" -> Sign in (guest) | Payment (member)
Sign in
  - email, password
  - "Continue as guest" -> Payment
Payment
  - card form
  - "Pay" -> Receipt | Payment (card refused, with the reason)
```

Start from the steps of the guiding scenario when the brief has one. Write every way out of a place, the unhappy ones included: a place with no arrow out is the end, or a hole.

## 2. Walk it with the owner
Read it as the persona, one scenario at a time. What it shows: a place nobody needs, an affordance that leads nowhere, two paths to one goal, a step with no way back.

**Done when** the owner states the answer, or says the question needs a screen. Only then climb to [`references/skills/prototype/ui.md`](ui.md) or [`references/skills/prototype/logic.md`](logic.md).

## What it leaves
The record of the skill's step 3, with the breadboard itself as the decision-bearing snippet. There is no code to remove.
