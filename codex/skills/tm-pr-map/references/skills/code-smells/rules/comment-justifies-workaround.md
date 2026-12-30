> Part of the `code-smells` skill (see `../SKILL.md`).

# Comment Justifies a Workaround

**Tell:** a comment explains why the code goes around something instead of through it: `// workaround: the serializer drops nulls, so we send ""`; `// HACK: retry twice because the first call always fails`; `// temporary until the upstream fix`; `// eslint-disable-next-line` with an excuse beside it.

**Why it hurts:** the comment is honest, and that is the signal: the change met an obstacle and took the short way. The cause stays where it was, the next caller meets it again, and the workaround becomes the precedent that is copied. "Temporary" has no date and no owner.

**Fix:** resolve the cause when it is in reach: fix the serializer, find why the first call fails. When the constraint is real and outside this code (a provider's limit, a platform bug with an issue number), keep the comment and say which it is and how to tell when it is gone; when it shapes more than this file, it is a decision: record it with `$thasmorato-skills:tm-adr-propose`. A comment that says why a choice was made, with no obstacle behind it, is not this smell. Related: `comment-repeats-code.md`, `comment-contradicts-code.md`.
