import './tr.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOOLS, readBar, switchTool } from '../src/core/bar.ts'

test('üst çubuk: boş başlar, eklenen sona gelir, yeniden basınca kalkar; bozuk kayıt ve bilinmeyen ad alınmaz', () => {
  assert.deepEqual([null, '', 'x', '{}', '5', 'null', '[]'].map(readBar), [[], [], [], [], [], [], []])
  const two = switchTool(switchTool([], 'stash'), 'market'); assert.deepEqual(two, ['stash', 'market']); assert.deepEqual(switchTool(two, 'stash'), ['market'])
  assert.deepEqual(readBar(JSON.stringify([...two, 'stash', 'advice', 3, null])), two); assert.deepEqual(readBar(JSON.stringify(TOOLS)), [...TOOLS])
})
