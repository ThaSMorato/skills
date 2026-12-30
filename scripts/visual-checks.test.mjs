import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

// The acceptance stage asks the page what the user can see, with one function it evaluates in the
// browser. The function lives in the document the checker reads, so it is run here from that document.
// A ring painted in the token of the background behind it passed its item for months: the color was
// the token the criterion named, and nobody could see it.

const pluginRoot = join(dirname(new URL(import.meta.url).pathname), '..')
const document = readFileSync(join(pluginRoot, 'skills/acceptance/visual-checks.md'), 'utf8')
const [, source] = document.match(/```js\n([\s\S]*?)```/)

const WHITE = 'rgb(255, 255, 255)'
const SLATE = 'rgb(15, 23, 42)'
const NO_BORDER = Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].flatMap((side) => [[`border${side}Width`, '0px'], [`border${side}Color`, 'rgb(0, 0, 0)']]))
const NOT_PAINTED = { overflow: 'visible', backgroundColor: 'rgba(0, 0, 0, 0)', ...NO_BORDER, outlineStyle: 'none', outlineWidth: '0px', outlineColor: 'rgb(0, 0, 0)', boxShadow: 'none' }

function anElement({ style = {}, inside } = {}) {
  const element = { tagName: 'DIV', parentElement: inside, style: { ...NOT_PAINTED, ...style }, getBoundingClientRect: () => ({ left: 10, top: 10, right: 110, bottom: 50, width: 100, height: 40 }), contains: (other) => other === element }
  return element
}

function checksOf(target) {
  const page = { querySelector: () => target, elementFromPoint: () => target }
  const check = new Function('document', 'window', 'getComputedStyle', 'HTMLImageElement', 'HTMLVideoElement', `return (${source})`)(page, { innerWidth: 1280, innerHeight: 800 }, (element) => element.style, class {}, class {})
  return check('.target')
}

describe('the visual checks, run from the document that holds them', () => {
  const onWhite = () => anElement({ style: { backgroundColor: WHITE } })

  test('an element painted in other colors than its surface is seen, and passes the older checks', () => {
    const sut = checksOf(anElement({ style: { borderTopWidth: '1px', borderTopColor: SLATE }, inside: onWhite() }))

    assert.deepEqual(sut, { found: true, mediaLoaded: null, inViewport: true, clippedBy: null, clickableAtCenter: true, sameAsSurface: [] })
  })

  test('a ring in the color of the surface under it is not seen', () => {
    const sut = checksOf(anElement({ style: { boxShadow: `rgba(0, 0, 0, 0) 0px 0px 0px 0px, ${WHITE} 0px 0px 0px 2px` }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, ['ring'])
  })

  test('the surface is the nearest ancestor that paints a background, however far up', () => {
    const sut = checksOf(anElement({ style: { borderTopWidth: '1px', borderTopColor: SLATE }, inside: anElement({ inside: anElement({ style: { backgroundColor: SLATE } }) }) }))

    assert.deepEqual(sut.sameAsSurface, ['border'])
  })

  test('an ancestor farther up than the surface does not count', () => {
    const sut = checksOf(anElement({ style: { borderTopWidth: '1px', borderTopColor: SLATE }, inside: anElement({ style: { backgroundColor: WHITE }, inside: anElement({ style: { backgroundColor: SLATE } }) }) }))

    assert.deepEqual(sut.sameAsSurface, [])
  })

  test('a ring of another color is seen, even beside an empty shadow in the color of the surface', () => {
    const sut = checksOf(anElement({ style: { boxShadow: `${WHITE} 0px 0px 0px 0px, ${SLATE} 0px 0px 0px 2px` }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, [])
  })

  // The check failed the paint it was written for: the usual ring has a layer in the surface color
  // under the visible one (its offset), and that layer alone named the ring unseen.
  test('BUG: a visible ring over an offset in the color of the surface is named unseen', { skip: 'pinned the bug the next tests flip' }, () => {
    const sut = checksOf(anElement({ style: { boxShadow: `${WHITE} 0px 0px 0px 2px, ${SLATE} 0px 0px 0px 4px` }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, ['ring'])
  })

  test('BUG: a border in the color of the surface goes unnamed when it is not the top one', { skip: 'pinned the bug the next tests flip' }, () => {
    const sut = checksOf(anElement({ style: { borderBottomWidth: '2px', borderBottomColor: WHITE }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, [])
  })

  test('a visible ring over an offset in the color of the surface is seen', () => {
    const sut = checksOf(anElement({ style: { boxShadow: `${WHITE} 0px 0px 0px 2px, ${SLATE} 0px 0px 0px 4px` }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, [])
  })

  // The fix above judged every layer with a size, so a drop shadow beside the ring made the ring seen.
  test('BUG: a ring in the color of the surface beside a drop shadow is named seen', { skip: 'pinned the bug the next tests flip' }, () => {
    const sut = checksOf(anElement({ style: { boxShadow: `${WHITE} 0px 0px 0px 2px, rgba(0, 0, 0, 0.1) 0px 1px 3px 0px` }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, [])
  })

  test('a ring in the color of the surface is not seen, whatever shadow the element drops beside it', () => {
    const sut = checksOf(anElement({ style: { boxShadow: `${WHITE} 0px 0px 0px 2px, rgba(0, 0, 0, 0.1) 0px 1px 3px 0px` }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, ['ring'])
  })

  test('a glow of another color around the element is seen, over an offset in the color of the surface', () => {
    const sut = checksOf(anElement({ style: { boxShadow: `${WHITE} 0px 0px 0px 2px, ${SLATE} 0px 0px 6px 0px` }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, [])
  })

  test('a shadow with no ring beside it is judged by its own color', () => {
    const sut = checksOf(anElement({ style: { boxShadow: `${WHITE} 0px 1px 3px 0px` }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, ['ring'])
  })

  test('a ring whose every layer with a size is in the color of the surface is not seen', () => {
    const sut = checksOf(anElement({ style: { boxShadow: `${WHITE} 0px 0px 0px 2px, ${WHITE} 0px 0px 0px 4px, ${SLATE} 0px 0px 0px 0px` }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, ['ring'])
  })

  for (const side of ['Right', 'Bottom', 'Left']) {
    test(`a border in the color of the surface is not seen, on whichever side it is: ${side}`, () => {
      const sut = checksOf(anElement({ style: { [`border${side}Width`]: '2px', [`border${side}Color`]: WHITE }, inside: onWhite() }))

      assert.deepEqual(sut.sameAsSurface, ['border'])
    })
  }

  test('a border with one side in another color than the surface is seen', () => {
    const sut = checksOf(anElement({ style: { borderTopWidth: '1px', borderTopColor: WHITE, borderBottomWidth: '2px', borderBottomColor: SLATE }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, [])
  })

  test('a fill and an outline in the color of the surface are each named', () => {
    const sut = checksOf(anElement({ style: { backgroundColor: WHITE, outlineStyle: 'solid', outlineWidth: '2px', outlineColor: WHITE }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, ['fill', 'outline'])
  })

  test('a border with no width, an outline with no style and a shadow with no size paint nothing', () => {
    const sut = checksOf(anElement({ style: { borderTopColor: WHITE, outlineColor: WHITE, outlineWidth: '2px', boxShadow: `${WHITE} 0px 0px 0px 0px` }, inside: onWhite() }))

    assert.deepEqual(sut.sameAsSurface, [])
  })

  test('with no ancestor painting a background, the surface is the white of the canvas', () => {
    const sut = checksOf(anElement({ style: { borderTopWidth: '1px', borderTopColor: WHITE }, inside: anElement() }))

    assert.deepEqual(sut.sameAsSurface, ['border'])
  })

  test('every key the function returns is a check the table explains', () => {
    const keys = Object.keys(checksOf(anElement({ inside: onWhite() }))).filter((key) => key !== 'found')
    const rows = document.split('\n').filter((line) => /^\| \*\*/.test(line))

    assert.deepEqual({ keys: keys.length, rows: rows.length }, { keys: 5, rows: 5 })
  })
})
