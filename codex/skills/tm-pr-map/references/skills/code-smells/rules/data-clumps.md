> Part of the `code-smells` skill (see `../SKILL.md`).

# Data Clumps

**Tell:** the same few values travel together in two or more places: `(street, city, postalCode)` in three parameter lists; `{ amount: number; currency: string }` written inline in four signatures; `startDate` and `endDate` passed side by side through every layer. **The test:** delete one of them. If the others stop making sense alone, they are one thing with no name.

**Why it hurts:** the group is a concept the code never named, so every place that holds it repeats its rules (the currency must match, the end comes after the start) or forgets them. Adding a field means finding every list it rides in, and two of the values swapped in a call still type-check.

**Fix:** name the group. **Introduce Parameter Object** when it only travels (`DateRange`, `Money`), then move onto it the behavior that was repeated around it (`range.contains(day)`); **Extract Class** when it lives as fields of a larger class. One place is not a clump: wait for the second. Related: `primitive-obsession.md` (one raw value standing in for a concept; a clump is several).
