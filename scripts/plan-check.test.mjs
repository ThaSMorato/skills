import { test, describe, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkPlan } from './plan-check.mjs'

// Nine in ten first validations came back dirty, and a third of the rounds for something a script can
// see: a request that moved after the tickets were cut, a deliverable that names a script the repository
// does not have, an SI that edits its own ticket. /tm-plan runs this before it hands the plan over.

let repo
const put = (path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true })
  writeFileSync(join(repo, path), text)
}
const sha256 = (text) => createHash('sha256').update(text).digest('hex')

const PLAN = '.scratch/ledger/plans/01-export/plan.md'
const TICKET = '.scratch/ledger/issues/01-export.md'
const DESIGN = '.scratch/ledger/design/01-export.md'
const REQUEST = 'task.md'

const si = ({ id, actions = 'Write the exporter behind the read model.', dependencies = 'none', criteria = '(AC-1)', extra = '' }) =>
  `### SI-${id}: slice ${id}\n- **Description:** a slice\n- **Technical actions:** ${actions}\n- **Tests:** the exporter's public function\n${extra}- **Dependencies:** ${dependencies}\n- **Acceptance criteria:** the month exports ${criteria}\n`

const aPlan = ({ sis = [si({ id: 1, criteria: '(AC-1) (AC-2)' })], planned = sis.length, deliverables = ['`npm test` passes'], coverage = [] } = {}) =>
  `---\nkind: plan\nslug: 01-export\nticket: ${TICKET}\ndesign: ${DESIGN}\nsis_planned: ${planned}\nrevision: 1\n---\n\n# Plan: 01 Export\n\n## Step Implementations\n\n${sis.join('\n')}\n## AC coverage\n| Ticket AC | Owned by |\n|---|---|\n${coverage.map((row) => `| ${row} |`).join('\n')}\n\n## Deliverables\n${deliverables.map((line) => `- [ ] ${line}`).join('\n')}\n`

function aTicketReadyToPlan() {
  put(TICKET, '# 01: Export\n\n## Acceptance criteria\n- [ ] **AC-1** the month exports\n- [ ] **AC-2** an empty month exports a header\n')
  put(DESIGN, '# Node map\n')
  put('package.json', JSON.stringify({ scripts: { test: 'node --test', lint: 'eslint .' } }))
  put('src/ledger.js', 'one\ntwo\nthree\n')
}

const codesFor = (plan) => {
  put(PLAN, plan)
  return checkPlan({ root: repo, planPath: PLAN }).findings.map(({ code }) => code)
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'plan-check-'))
  aTicketReadyToPlan()
})

afterEach(() => rmSync(repo, { recursive: true, force: true }))

describe('checkPlan', () => {
  test('a plan with nothing mechanical wrong has no finding', () => {
    assert.deepEqual(codesFor(aPlan()), [])
  })

  describe('the request trace', () => {
    const traceOf = (hash) => put('.scratch/ledger/request-trace.md', `---\nsource: ${REQUEST}\nsource_sha256: ${hash}\n---\n\n## Request\n`)

    test('a request that moved after the tickets were cut is found', () => {
      put(REQUEST, 'Export the ledger as CSV and as PDF.\n')
      traceOf(sha256('Export the ledger as CSV.\n'))

      assert.deepEqual(codesFor(aPlan()), ['trace-stale'])
    })

    test('a request as it was traced passes', () => {
      put(REQUEST, 'Export the ledger as CSV.\n')
      traceOf(sha256('Export the ledger as CSV.\n'))

      assert.deepEqual(codesFor(aPlan()), [])
    })

    test('a source that is no file on disk has nothing to compare', () => {
      put('.scratch/ledger/request-trace.md', '---\nsource: docs/ui/export.md (section "Second pass")\nsource_sha256: abc\n---\n')

      assert.deepEqual(codesFor(aPlan()), [])
    })

    test('a request typed in the conversation has no file to compare', () => {
      put('.scratch/ledger/request-trace.md', '---\nsource: message\nsource_sha256: abc\n---\n')

      assert.deepEqual(codesFor(aPlan()), [])
    })
  })

  describe('the deliverables', () => {
    const codesForDeliverables = (...deliverables) => codesFor(aPlan({ deliverables }))

    test('a script the manifest does not have is found', () => {
      assert.deepEqual(codesForDeliverables('`npm run typecheck` passes'), ['command-missing'])
    })

    test('a script the manifest has passes, under any of the package managers', () => {
      assert.deepEqual(codesForDeliverables('`npm run lint` passes', '`pnpm lint` passes', '`yarn test` passes'), [])
    })

    test('a script is looked up in the folder the command enters', () => {
      put('web/package.json', JSON.stringify({ scripts: { build: 'vite build' } }))

      put(PLAN, aPlan({ deliverables: ['`cd web && npm run build` passes', '`cd web && npm run lint` passes'] }))

      const sut = checkPlan({ root: repo, planPath: PLAN }).findings.map(({ where }) => where)

      assert.deepEqual(sut, ['cd web && npm run lint'])
    })

    test('a make target the Makefile does not have is found', () => {
      put('Makefile', 'test:\n\tgo test ./...\n')

      assert.deepEqual(codesForDeliverables('`make test` passes', '`make lint` passes'), ['command-missing'])
    })

    test('a binary the package manager runs from the installed packages is not a missing script', () => {
      put('node_modules/.bin/jest', '')

      assert.deepEqual(codesForDeliverables('`yarn jest src/ledger.test.js` passes', '`pnpm vitest run` passes'), ['command-missing'])
    })

    test('with nothing installed, a name that is no script cannot be judged', () => {
      put(PLAN, aPlan({ deliverables: ['`yarn jest src/ledger.test.js` passes'] }))

      const sut = checkPlan({ root: repo, planPath: PLAN })

      assert.deepEqual({ findings: sut.findings, notJudged: sut.not_judged }, { findings: [], notJudged: ['yarn jest src/ledger.test.js'] })
    })

    test('npm runs only what the manifest names', () => {
      put('node_modules/.bin/jest', '')

      assert.deepEqual(codesForDeliverables('`npm run jest` passes'), ['command-missing'])
    })

    test('a command this script cannot judge is listed as not judged, never as a finding', () => {
      put(PLAN, aPlan({ deliverables: ['`pytest -q` passes'] }))

      const sut = checkPlan({ root: repo, planPath: PLAN })

      assert.deepEqual({ findings: sut.findings, notJudged: sut.not_judged }, { findings: [], notJudged: ['pytest -q'] })
    })

    // A repository that is not Node got nothing from this check: every command came back not judged.
    const judgedAs = (...deliverables) => {
      put(PLAN, aPlan({ deliverables }))
      const sut = checkPlan({ root: repo, planPath: PLAN })
      return { missing: sut.findings.map(({ where }) => where), notJudged: sut.not_judged }
    }

    test('a command that runs a file of the repository is judged by the file', () => {
      put('bin/rails', '#!/usr/bin/env ruby\n')

      assert.deepEqual(judgedAs('`bin/rails test` passes', '`bin/rubocop` passes', '`./scripts/check.sh --fast` passes'), { missing: ['bin/rubocop', './scripts/check.sh --fast'], notJudged: [] })
    })

    test('a file outside the repository is not judged', () => {
      assert.deepEqual(judgedAs('`/usr/local/bin/tool check` passes', '`~/bin/tool` passes', '`$HOME/bin/tool` passes'), { missing: [], notJudged: ['/usr/local/bin/tool check', '~/bin/tool', '$HOME/bin/tool'] })
    })

    for (const [command, manifest] of [['bundle exec rspec', 'Gemfile'], ['go test ./...', 'go.mod'], ['cargo test', 'Cargo.toml'], ['mix test', 'mix.exs'], ['rake spec', 'Rakefile'], ['mvn test', 'pom.xml'], ['composer test', 'composer.json'], ['poetry run pytest', 'pyproject.toml']]) {
      test(`a runner is judged by its manifest: ${command} with a ${manifest}`, () => {
        put(manifest, '')

        assert.deepEqual(judgedAs(`\`${command}\` passes`), { missing: [], notJudged: [] })
      })

      test(`a runner is judged by its manifest: ${command} with no ${manifest}`, () => {
        assert.deepEqual(judgedAs(`\`${command}\` passes`), { missing: [command], notJudged: [] })
      })
    }

    // The first fix read every code span with a slash as a file to run, and looked for a manifest at the
    // root alone.
    test('BUG: a path or a media type a deliverable names is reported as a missing command', { skip: 'pinned the bug the next tests flip' }, () => {
      assert.deepEqual(judgedAs('`src/export/exporter.ts` exports the month', 'The response is `text/csv`').missing, ['src/export/exporter.ts', 'text/csv'])
    })

    test('BUG: a runner whose manifest sits in a subfolder is reported as missing', { skip: 'pinned the bug the next tests flip' }, () => {
      put('api/go.mod', '')
      put('backend/pom.xml', '')

      assert.deepEqual(judgedAs('`go test ./api/...` passes', '`mvn -f backend/pom.xml test` passes').missing, ['go test ./api/...', 'mvn -f backend/pom.xml test'])
    })

    test('a path that is not written as something to run is not judged', () => {
      assert.deepEqual(judgedAs('`src/export/exporter.ts` exports the month', 'The response is `text/csv`', '`ledger/export` renders'), { missing: [], notJudged: ['src/export/exporter.ts', 'text/csv', 'ledger/export'] })
    })

    test('a runner is held by a manifest anywhere in the repository, when the command enters no folder', () => {
      put('api/go.mod', '')
      put('services/backend/pom.xml', '')

      assert.deepEqual(judgedAs('`go test ./api/...` passes', '`mvn -f services/backend/pom.xml test` passes'), { missing: [], notJudged: [] })
    })

    test('a manifest inside the installed dependencies holds no runner', () => {
      put('node_modules/some-package/go.mod', '')
      put('vendor/bundle/Gemfile', '')

      assert.deepEqual(judgedAs('`go test ./...` passes', '`bundle exec rspec` passes').missing, ['go test ./...', 'bundle exec rspec'])
    })

    test('a runner that works with no manifest is not judged', () => {
      assert.deepEqual(judgedAs('`uv run pytest` passes'), { missing: [], notJudged: ['uv run pytest'] })
    })

    test('the manifest of a runner is looked up in the folder the command enters', () => {
      put('api/go.mod', '')

      assert.deepEqual(judgedAs('`cd api && go test ./...` passes', '`cd web && go test ./...` passes'), { missing: ['cd web && go test ./...'], notJudged: [] })
    })

    test('a file is looked up in the folder the command enters', () => {
      put('api/bin/test', '')

      assert.deepEqual(judgedAs('`cd api && bin/test` passes', '`cd web && bin/test` passes'), { missing: ['cd web && bin/test'], notJudged: [] })
    })

    test('a line that only sets variables runs nothing to judge', () => {
      assert.deepEqual(judgedAs('`CI=1` is set'), { missing: [], notJudged: ['CI=1'] })
    })

    test('a variable set before the command is not the command', () => {
      put('bin/rails', '')

      assert.deepEqual(judgedAs('`RAILS_ENV=test bin/rails test` passes', '`CI=1 npm run lint` passes', '`CI=1 npm run build` passes'), { missing: ['CI=1 npm run build'], notJudged: [] })
    })

    test('a command no rule here knows is the project\'s when its guidelines list it', () => {
      put('docs/guidelines.md', '## 5. Commands (required)\n| Purpose | Command | Runs in | Symptom |\n|---|---|---|---|\n| Test | `pytest -q` | host | |\n')

      assert.deepEqual(judgedAs('`pytest -q` passes', '`pytest -q tests/unit` passes'), { missing: [], notJudged: ['pytest -q tests/unit'] })
    })
  })

  describe('the step implementations', () => {
    test('an SI that names its own ticket file among its actions is found', () => {
      const editsTheTicket = si({ id: 1, criteria: '(AC-1) (AC-2)', actions: `Mark AC-1 as done in \`${TICKET}\`.` })

      assert.deepEqual(codesFor(aPlan({ sis: [editsTheTicket] })), ['si-edits-ticket'])
    })

    test('a ticket criterion no SI owns is found', () => {
      assert.deepEqual(codesFor(aPlan({ sis: [si({ id: 1, criteria: '(AC-1)' })] })), ['ac-unowned'])
    })

    test('a criterion the coverage table accounts for is owned, whatever the row says of it', () => {
      const plan = aPlan({ sis: [si({ id: 1, criteria: '(AC-1)' })], coverage: ['AC-1 | SI-1', 'AC-2 | none: moved to ticket 02, the pull request says so'] })

      assert.deepEqual(codesFor(plan), [])
    })

    test('a coverage row that names its criterion with a few words still accounts for it', () => {
      const plan = aPlan({ sis: [si({ id: 1, criteria: '(AC-1)' })], coverage: ['AC-1 the month | SI-1', '**AC-2** empty month | none: not applicable'] })

      assert.deepEqual(codesFor(plan), [])
    })

    test('a range of criteria accounts for every criterion inside it', () => {
      put(TICKET, '# 01: Export\n\n## Acceptance criteria\n- [ ] **AC-1** a\n- [ ] **AC-2** b\n- [ ] **AC-3** c\n- [ ] **AC-4** d\n')

      assert.deepEqual(codesFor(aPlan({ sis: [si({ id: 1, criteria: '(AC-1 to AC-3)' })] })), ['ac-unowned'])
    })

    test('a range written with a dash is a range too', () => {
      put(TICKET, '# 01: Export\n\n## Acceptance criteria\n- [ ] **AC-1** a\n- [ ] **AC-2** b\n- [ ] **AC-3** c\n')

      assert.deepEqual(codesFor(aPlan({ sis: [si({ id: 1, criteria: '(AC-1\u2013AC-3)' })] })), [])
    })

    test('an SI added by an amendment, with a letter in its id, is an SI like any other', () => {
      const sis = [si({ id: 1 }), si({ id: '1a', dependencies: 'SI-1', criteria: '(AC-2)' }), si({ id: 2, dependencies: 'SI-1, SI-1a', criteria: '(AC-2)' })]

      assert.deepEqual(codesFor(aPlan({ sis })), [])
    })

    test('an SI named in the reason after the list is not a dependency', () => {
      const sis = [si({ id: 1, dependencies: 'none. SI-1 and SI-2 touch different parts of the picker' }), si({ id: 2, dependencies: 'SI-1 (one commit for SI-2 to SI-4)', criteria: '(AC-2)' })]

      assert.deepEqual(codesFor(aPlan({ sis })), [])
    })

    test('a dependency on an SI the plan does not have is found', () => {
      assert.deepEqual(codesFor(aPlan({ sis: [si({ id: 1, criteria: '(AC-1) (AC-2)', dependencies: 'SI-4' })] })), ['dependency-unknown'])
    })

    test('two SIs that wait on each other are found', () => {
      const sis = [si({ id: 1, dependencies: 'SI-2' }), si({ id: 2, dependencies: 'SI-1', criteria: '(AC-2)' })]

      assert.deepEqual(codesFor(aPlan({ sis })), ['dependency-cycle'])
    })

    test('a count of SIs that the frontmatter gets wrong is found', () => {
      assert.deepEqual(codesFor(aPlan({ planned: 3 })), ['sis-miscounted'])
    })

    test('an SI done by someone the format does not name is found', () => {
      const sis = [si({ id: 1, criteria: '(AC-1) (AC-2)', extra: '- **Done by:** the team, later\n' })]

      assert.deepEqual(codesFor(aPlan({ sis })), ['done-by-unknown'])
    })

    test('an SI the owner does, with the evidence it leaves, passes', () => {
      const sis = [si({ id: 1, criteria: '(AC-1) (AC-2)', extra: '- **Done by:** owner (signs in to the dashboard; evidence: `.scratch/ledger/evidence/refund.png`)\n' })]

      assert.deepEqual(codesFor(aPlan({ sis })), [])
    })
  })

  test('a plan whose ticket or node map is not on disk is found', () => {
    rmSync(join(repo, DESIGN))

    assert.deepEqual(codesFor(aPlan()), ['path-missing'])
  })

  test('a plan that names no ticket is checked for what does not need one', () => {
    assert.deepEqual(codesFor(aPlan({ planned: 2 }).replace(/^ticket: .*\n/m, '')), ['sis-miscounted'])
  })

  test('every finding carries the prefix the validator files it under', () => {
    put(PLAN, aPlan({ planned: 3, deliverables: ['`npm run typecheck` passes'], sis: [si({ id: 1, dependencies: 'SI-9' })] }))

    const sut = checkPlan({ root: repo, planPath: PLAN }).findings.map(({ code, prefix }) => `${prefix} ${code}`)

    assert.deepEqual(sut.sort(), ['CV ac-unowned', 'DG dependency-unknown', 'DL command-missing', 'IC sis-miscounted'])
  })
})

// The script reads a plan field by its label, and the plan format is where a planner learns the label.
test('every field the script reads from an SI is a field the plan format writes', () => {
  const here = dirname(fileURLToPath(import.meta.url))
  const format = readFileSync(join(here, '..', 'skills/ticket-plan/PLAN-FORMAT.md'), 'utf8')
  const fieldsRead = [...readFileSync(join(here, 'plan-check.mjs'), 'utf8').matchAll(/siField\(block, '([^']+)'\)/g)].map(([, name]) => name)

  assert.deepEqual({ some: fieldsRead.length > 0, unwritten: fieldsRead.filter((name) => !format.includes(`- **${name}:**`)) }, { some: true, unwritten: [] })
})
