import { parseValue } from './parse-value'

it.each([
  ['Tr', { value: 0, noData: false }],
  ['(Tr)', { value: 0, noData: false }],
  ['(3.2)', { value: 3.2, noData: false }],
  ['(0)', { value: 0, noData: false }],
  ['-', { value: 0, noData: true }],
  ['12.5', { value: 12.5, noData: false }],
  [12.5, { value: 12.5, noData: false }],
  ['', { value: 0, noData: true }],
  [undefined, { value: 0, noData: true }],
])('parseValue(%j) -> %j', (input, expected) => {
  expect(parseValue(input)).toEqual(expected)
})

it('throws on an unknown notation instead of silently producing NaN or 0', () => {
  expect(() => parseValue('abc')).toThrow()
})
