> Part of the `prototype` skill (see `references/skills/prototype/index.md`).

# Integration branch: a spike against the real service

For a question only the service can answer: whether its API does what the design assumes, in the order and within the limits the design needs. A stub answers what it was told to; the service answers what is true.

## 1. The checks, before any code
List what has to be true, one observable check each, from the ticket's acceptance criteria or the open decision that asked for the spike: *"a refund of part of a charge returns the remaining balance"*, *"the webhook arrives signed within 30 seconds"*. A spike without its list finds what it was looking for.

**Done when** each check says what will be observed and what makes it pass.

## 2. Test mode, and the owner's keys
Run against the service's **test or sandbox mode only**, with test credentials: never a live key, never production data, never a call that bills, reaches a real person or cannot be undone. A check that needs one of those stays `not run`, with the reason.

A credential the project does not have yet is the owner's step: `$thasmorato-skills:tm-owner-steps` writes the walk, and the key is typed in their terminal, never in the conversation.

## 3. The spike
The shortest script that makes each call: no abstraction, and no error handling beyond printing what came back. Keep it in a folder named `prototype-<slug>/`, outside the source tree, reading its credentials from the env file. Keep what the service answered to each check (the status, the fields that matter, the timing), with every secret and every personal value removed.

## 4. One verdict per check
| Check | Result | Evidence |
|---|---|---|
| <what had to be true> | pass \| fail \| not run | <the call and what came back, or why it was not run> |

A `fail` is an answer, and it is what the spike was for: never adjust a check until it passes.

**Done when** every check has its verdict and its evidence, and the table is in the record's `## Checks`. What the service did that its documentation does not say goes under **Pitfalls**.

## What it leaves
The spike is deleted or kept on its throwaway branch, as the skill's step 3 says. What it created in the test account (customers, webhooks, keys) is removed, or listed in the record.
