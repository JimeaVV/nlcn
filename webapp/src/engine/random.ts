const MASK32 = 0xffffffffn
const MASK64 = 0xffffffffffffffffn
const POW32 = 0x100000000
const A = 0xffffda61n

/** Thomas Wang's 64-bit mix, as the Dart SDK seeds its generator. */
function mix64(seed: bigint): bigint {
  let n = BigInt.asUintN(64, seed)
  n = ((~n & MASK64) + (n << 21n)) & MASK64
  n ^= n >> 24n
  n = (n * 265n) & MASK64
  n ^= n >> 14n
  n = (n * 21n) & MASK64
  n ^= n >> 28n
  n = (n + (n << 31n)) & MASK64
  return n
}

/**
 * dart:math's seeded Random, bit for bit, so a plan's seed reproduces the
 * same plan here and in the Android app.
 */
export class DartRandom {
  #state: bigint

  constructor(seed: number) {
    this.#state = mix64(BigInt(seed)) || 0x5a17n
    for (let i = 0; i < 4; i++) this.#next()
  }

  #next(): number {
    this.#state = (A * (this.#state & MASK32) + (this.#state >> 32n)) & MASK64
    return Number(this.#state & MASK32)
  }

  nextInt(max: number): number {
    if (!Number.isInteger(max) || max <= 0 || max > POW32) throw new RangeError('max out of range')
    if (Number.isInteger(Math.log2(max))) return this.#next() % max
    for (;;) {
      const value = this.#next()
      const result = value % max
      if (value - result + max <= POW32) return result
    }
  }

  /** Dart's List.shuffle(random), in place. */
  shuffle<T>(list: T[]): T[] {
    for (let length = list.length; length > 1; ) {
      const pos = this.nextInt(length)
      length--
      const last = list[length]!
      list[length] = list[pos]!
      list[pos] = last
    }
    return list
  }
}
