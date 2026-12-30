> Part of the `plan-validate` skill (see `references/skills/plan-validate/index.md`), read before the verdict is written.

# The plan against the guides
A validator opens the rules file and still lets the rule pass: it reads the plan the way its author wrote it. A reader with no stake in the plan, holding only the rules, does not. It is the lens that finds these defects in the review, after the code is written; here it runs before.

Call the `spawn_agent` tool with `agent_type = "tm-review-standards"`, once, passing:

- the plan's path, and on a delta (`references/skills/plan-validate/delta.md`) the SIs judged again, by id: only those are read;
- the node map's path;
- the stack guides whose routing rows match the files the SIs create or touch, by path;
- that it was dispatched by `$thasmorato-skills:tm-plan-validate`, so there is no diff: the plan is the change.

Each rule it reports is an `IC` finding here, its **Where** the SI and the rule's file and line as the lens cited them. A finding the lens could not tie to a line of a rule is dropped as a finding; when it carries `No written standard`, list the rule it wanted in the report, under the findings, as a rule no guide has yet: it breaks nothing, and does not make the plan `dirty`. The rules it applied go into `## Sources checked`.

Skip the pass, and say so in the report, when the repository has no `docs/guidelines.md`, or when the delta holds no SI.
