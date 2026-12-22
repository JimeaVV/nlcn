/**
 * Rounds the exact binary value to decimal digits, ties to even, as Python's
 * round() and the Dart engine do (lib/engine/number_utils.dart).
 */
export function roundLikePython(value: number, digits = 2): number {
  if (!Number.isFinite(value)) throw new RangeError('value must be finite')
  if (value === 0 || digits >= 324) return value
  if (digits < -308) return value < 0 ? -0 : 0

  const view = new DataView(new ArrayBuffer(8))
  view.setFloat64(0, value)
  const high = view.getUint32(0)
  const low = view.getUint32(4)
  const exponentBits = (high >>> 20) & 0x7ff
  let significand = (BigInt(high & 0xfffff) << 32n) | BigInt(low)
  if (exponentBits !== 0) significand |= 1n << 52n
  const exponent = exponentBits === 0 ? -1074 : exponentBits - 1023 - 52
  let numerator = exponent >= 0 ? significand << BigInt(exponent) : significand
  let denominator = exponent >= 0 ? 1n : 1n << BigInt(-exponent)
  const scale = 10n ** BigInt(Math.abs(digits))
  if (digits >= 0) numerator *= scale
  else denominator *= scale

  let rounded = numerator / denominator
  const twice = (numerator % denominator) * 2n
  if (twice > denominator || (twice === denominator && rounded % 2n === 1n)) rounded += 1n
  const result = Number(`${value < 0 ? '-' : ''}${rounded}e${-digits}`)
  if (!Number.isFinite(result)) throw new RangeError('The rounded result is not finite.')
  return result
}

/** Dart's double.round(): half away from zero. */
export const roundHalfAway = (value: number) => Math.sign(value) * Math.round(Math.abs(value))

/** Dart's double.tryParse for the plain decimals found in our data. */
export function tryParseNumber(value: unknown): number | null {
  if (typeof value === 'number') return value
  const text = String(value ?? '').trim()
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(text)) return null
  return Number(text)
}

/** Dart's String.compareTo: by UTF-16 code unit, never by locale. */
export const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
