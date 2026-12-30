// Reads the first table of a markdown section by its column names, so a column added or moved in a
// template does not change what a script reads from the others.

const SEPARATOR_ROW = /^\|\s*:?-+/

const cellsOf = (row) => row.split('|').slice(1, -1).map((cell) => cell.trim())

/** The rows of the table as objects keyed by column name; an absent table has no rows. */
export function readTable(sectionText) {
  const [header, ...rows] = sectionText.split('\n').filter((line) => line.startsWith('|') && !SEPARATOR_ROW.test(line)).map(cellsOf)
  if (!header) return { columns: [], rows: [] }
  return { columns: header, rows: rows.map((cells) => Object.fromEntries(header.map((column, index) => [column, cells[index] ?? '']))) }
}

/** The section under a level-two heading, without the heading line; empty when the document has none. */
export function sectionUnder(text, heading) {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => line === heading || line.startsWith(`${heading} `))
  if (start === -1) return ''
  const length = lines.slice(start + 1).findIndex((line) => line.startsWith('## '))
  return lines.slice(start + 1, length === -1 ? undefined : start + 1 + length).join('\n')
}
