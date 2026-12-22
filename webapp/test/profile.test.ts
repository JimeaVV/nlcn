import { beforeAll, describe, expect, test, vi } from 'vitest'
import type { Form } from '../src/screens/profile/form'

// app/preferences reads the system's motion setting when it loads.
let form: typeof import('../src/screens/profile/form')
let core: typeof import('../src/screens/profile/Core')
beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  form = await import('../src/screens/profile/form')
  core = await import('../src/screens/profile/Core')
})
const base = (): Form => form.toForm(form.sample, 'vi')

describe('reading typed numbers', () => {
  test.each([
    ['weight', '68,4', 68.4], ['weight', '68.4', 68.4], ['weight', ' 70 ', 70], ['weight', '500', 500],
    ['age', '18', 18], ['age', '100', 100], ['height', '172,5', 172.5],
    ['calories', '2.500', 2500], ['calories', '2,500', 2500], ['calories', '2 500', 2500], ['calories', '2350,5', 2350.5], ['calories', '10.000', 10000],
    ['protein', '0,5', 0.5],
  ] as const)('%s "%s" is %d', (key, text, value) => expect(form.readNumber(key, text)).toEqual({ value })) // prettier-ignore

  test.each([
    ['age', '', 'empty'], ['age', 'hai', 'number'], ['age', '21,5', 'whole'], ['age', '17', 'range'], ['age', '101', 'range'],
    ['height', '1,72', 'metres'], ['height', '0', 'range'], ['height', '301', 'range'],
    ['weight', '68,4kg', 'number'], ['weight', '-1', 'range'], ['weight', '500,1', 'range'],
    ['calories', '999', 'range'], ['calories', '10001', 'range'], ['protein', '0', 'range'], ['protein', '501', 'range'],
  ] as const)('%s "%s" is refused: %s', (key, text, issue) => expect(form.readNumber(key, text)).toEqual({ issue })) // prettier-ignore
})

describe('the form as a whole', () => {
  test('gives the targets of the example in the specification', () => {
    const lose = form.readForm({ ...base(), goal: 'lose' })
    expect(lose.targets).toMatchObject({ bmr: 1694, tdee: 2625, target_calories: 2363, protein_target: 126 })
    expect(form.readForm({ ...base(), goal: 'gain' }).targets?.target_calories).toBe(2888)
  })
  test('lists every wrong field, and ignores numbers behind a switch that is off', () => {
    const reading = form.readForm({ ...base(), age: '', weight: 'x', calories: 'x' })
    expect(reading).toMatchObject({ profile: null, targets: null, issues: { age: 'empty', weight: 'number' } })
    expect(reading.issues.calories).toBeUndefined()
  })
  test('says why fields that are fine alone give no target', () => {
    const issue = (change: Partial<Form>) => form.readForm({ ...base(), ...change }).targetIssue
    expect(issue({ customCalories: true, calories: '1000', customProtein: true, protein: '400' })).toBe('proteinExceedsCalories')
    expect(issue({ weight: '20', height: '100', activityLevel: 1.2 })).toBe('calorieRange')
    expect(issue({ weight: '300', activityLevel: 1.9 })).toBe('proteinRange')
    expect(issue({ weight: '1', height: '4' })).toBe('calorieRange')
  })
  test('estimates ignore what is set by hand', () => {
    expect(form.estimateOf({ ...base(), customCalories: true, calories: 'x' })).toEqual({ calories: 2625, protein: 126 })
  })
  test('survives a round trip in both languages', () => {
    const profile = { ...form.sample, weight: 68.45, calorieOverride: 2350.5, proteinOverride: 120 }
    for (const language of ['vi', 'en'] as const) expect(form.readForm(form.toForm(profile, language)).profile).toEqual(profile)
  })
})

test('only real changes count as unsaved', () => {
  const saved = { ...base(), weight: '68,4' }
  expect(form.changes(saved, { weight: '68.4', age: '21', goal: 'maintain' })).toEqual({})
  expect(form.changes(saved, { calories: '2000' })).toEqual({})
  expect(form.changes(saved, { weight: '68,', customCalories: true, calories: '2000' })).toEqual({ weight: '68,', customCalories: true, calories: '2000' })
})

test('a measured target stays inside the accepted range', () => {
  expect(form.targetFrom(2480.4, 0.9)).toBe(2232)
  expect(form.targetFrom(1050, 0.9)).toBe(1000)
})

test('a missing decimal point is noticed, a normal change is not', () => {
  expect(form.looksLikeSlip(684, 68.4)).toBe(true)
  expect(form.looksLikeSlip(66.9, 68.4)).toBe(false)
  expect(form.looksLikeSlip(684, undefined)).toBe(false)
})

test('labels are moved apart, in order and inside the drawing', () => {
  expect(core.spread([10, 100, 200], 30, 0, 300)).toEqual([10, 100, 200])
  expect(core.spread([20, 18, 60], 30, 0, 300)).toEqual([48, 18, 78])
  expect(core.spread([280, 290, 299], 30, 0, 300)).toEqual([240, 270, 300])
})
