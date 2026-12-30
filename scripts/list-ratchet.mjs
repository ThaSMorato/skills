// The lists of exceptions only go down: the documents over the size target (doc-ceiling.json) and the
// lines copied on purpose (copied-lines.json). A number higher than at the base branch, or an entry the
// base does not have, passes only with a reason written for that very number in list-raises.json, where
// the review of the change reads it.

import { execFileSync } from 'node:child_process'

export const RATCHETED_LISTS = ['scripts/doc-ceiling.json', 'scripts/copied-lines.json']
export const REASONS_FILE = 'scripts/list-raises.json'

const NOT_LISTED = 'not listed'
const DEFAULT_BASES = ['origin/main', 'main']

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()

function exists(cwd, ...args) {
  try {
    git(cwd, ...args)
    return true
  } catch {
    // git exits non-zero when the ref or the file is not there: that is the answer asked for.
    return false
  }
}

function problemOf(reason, number) {
  if (!reason) return 'no reason written'
  if (reason.to !== number) return `its reason is for ${reason.to}, not for this number`
  return reason.why?.trim() ? undefined : 'its reason says nothing'
}

/** The entries that went up, or are new, since the base, and carry no reason for the number they have now. */
export function unexplainedRaises({ base, current, reasons }) {
  const raised = Object.entries(current).filter(([entry, number]) => !Object.hasOwn(base, entry) || number > base[entry])
  return raised.flatMap(([entry, number]) => {
    const problem = problemOf(reasons[entry], number)
    return problem ? [{ entry, from: base[entry] ?? NOT_LISTED, to: number, problem }] : []
  })
}

/** The commit this branch left its base at: the branch a pull request targets, or main. */
export function baseCommit({ cwd, env }) {
  const candidates = env.GITHUB_BASE_REF ? [`origin/${env.GITHUB_BASE_REF}`, env.GITHUB_BASE_REF] : DEFAULT_BASES
  const base = candidates.find((ref) => exists(cwd, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`))
  if (!base) throw new Error(`There is no base to compare the lists with: none of ${candidates.join(', ')} is a branch here. Fetch the base branch with its history.`)
  return git(cwd, 'merge-base', 'HEAD', base)
}

/** A list as the commit had it; an empty one when the commit does not have the file yet. */
export function listAt({ cwd, commit, path }) {
  return exists(cwd, 'cat-file', '-e', `${commit}:${path}`) ? JSON.parse(git(cwd, 'show', `${commit}:${path}`)) : {}
}
