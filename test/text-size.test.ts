import './tr.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LEAST, TEXT_SIZES, boxFor, isTextSize, nearestSize, scaleOf, stepSize } from '../src/core/text-size.ts'

const area = { x: 0, y: 0, width: 1920, height: 1040 }

test('yazı boyutu: bir adım büyür ya da küçülür, uçlarda durur, sıfırlayınca normale döner', () => {
  assert.equal(stepSize('normal', 1), 'large'); assert.equal(stepSize('larger', 1), 'larger')
  assert.equal(stepSize('normal', -1), 'small'); assert.equal(stepSize('small', -1), 'small')
  assert.equal(stepSize('larger', 0), 'normal')
  assert.deepEqual(TEXT_SIZES().map(([s]) => scaleOf(s)), [0.9, 1, 1.2, 1.4])
  assert.ok(isTextSize('large')); for (const x of ['huge', 'toString', 1, null, undefined]) assert.ok(!isTextSize(x), String(x))
})

test('yazı boyutu: ayar yokken Ctrl ve artı ile büyütülmüş pencere en yakın boyutu alır', () => {
  assert.equal(nearestSize(1), 'normal'); assert.equal(nearestSize(1.2), 'large'); assert.equal(nearestSize(1.44), 'larger'); assert.equal(nearestSize(0.83), 'small'); assert.equal(nearestSize(3), 'larger')
})

test('yazı boyutu: pencere yazıyla birlikte genişler, yakın olduğu ekran kenarında durur ve geri dönünce eski haline gelir', () => {
  const b = { x: 1420, y: 40, width: 480, height: 960 }, big = boxFor(b, area, 1, 1.4)
  assert.deepEqual(big, { x: 1228, y: 40, width: 672, height: 960 })
  assert.deepEqual(boxFor(big, area, 1.4, 1), b)
  assert.deepEqual(boxFor({ ...b, x: 20 }, area, 1, 1.2), { x: 20, y: 40, width: 576, height: 960 })
})

test('yazı boyutu: pencere ekrandan taşmaz, okunmayacak kadar daralmaz; ikinci ekranda da yerinde kalır', () => {
  const small = { x: 1500, y: 700, width: 400, height: 420 }, wide = { x: 0, y: 0, width: 1800, height: 1040 }
  const big = boxFor(small, area, 1, 1.4)
  assert.ok(big.width >= LEAST.width * 1.4 && big.height >= LEAST.height * 1.4 - 1); assert.ok(big.y + big.height <= area.height)
  assert.equal(boxFor(wide, area, 1, 1.4).width, 1920)
  const left = { x: -1920, y: 0, width: 1920, height: 1040 }, there = boxFor({ x: -500, y: 40, width: 480, height: 900 }, left, 1, 1.2)
  assert.deepEqual(there, { x: -596, y: 40, width: 576, height: 900 })
})
