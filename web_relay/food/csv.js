// Generated from webapp/src/engine/csv.ts by tool/food_db/sync_matcher.mjs: edit that file.
/**
 * Parses comma-separated text with a header row. Quoted cells may contain
 * commas, line breaks and doubled quotes, as spreadsheet programs write them.
 */
export function parseCsv(text        )           {
  const rows             = []
  let row           = []
  let cell = ''
  let quoted = false
  const source = text.startsWith('\uFEFF') ? text.slice(1) : text
  const endRow = () => {
    row.push(cell)
    cell = ''
    if (row.some((value) => value !== '')) rows.push(row)
    row = []
  }
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char !== '"') cell += char
      else if (source[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = false
    } else if (char === '"') quoted = true
    else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++
      endRow()
    } else cell += char
  }
  if (cell !== '' || row.length > 0) endRow()
  const [head, ...body] = rows
  if (!head) return []
  const header = head.map((name) => name.trim())
  return body.map((values) =>
    Object.fromEntries(header.map((name, column) => [name, (values[column] ?? '').trim()])),
  )
}

/** Null when empty; throws on anything that is not a number of at least 0. */
export function csvNumber(value                    )                {
  const text = (value ?? '').trim()
  if (text === '') return null
  const number = Number(text)
  if (!Number.isFinite(number) || number < 0) throw new Error(`Invalid number in the food data: ${text}`)
  return number
}
