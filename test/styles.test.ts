import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

/**
 * Bütün ekranlar tek bir stil dosyasını paylaşır. 0.35.0'da fiyat listesine gelen `.rates` ordu kutusunun `.rates` satırını da üç sütuna böldü.
 * Oyunun üstünde duran kutunun içindeki bir sınıf, başka bir ekranın kendi başına yazdığı bir sınıf olamaz.
 */
const css = fs.readFileSync('src/ui/styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), selectors = [...css.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1]!.split(',').map((x) => x.trim()))
test('stil: ordu kutusunun sınıfları başka bir ekranın sınıfıyla çakışmaz', () => {
  const box = new Set(selectors.filter((x) => x.startsWith('.pricetag')).flatMap((x) => [...x.replace(/^\.pricetag\S*/, '').matchAll(/\.([\w-]+)/g)].map((m) => m[1]!)))
  // Her yerde aynı görünen küçük parçalar: bilerek ortak
  const shared = new Set(['title', 'ico', 'sum', 'cost', 'coin'])
  assert.ok(box.has('odds') && box.has('powers')); assert.deepEqual([...new Set(selectors.filter((x) => /^\.[\w-]+$/.test(x)).map((x) => x.slice(1)).filter((x) => box.has(x) && !shared.has(x)))], [])
  const used = new Set([...fs.readFileSync('src/ui/army.tsx', 'utf8').matchAll(/class="([\w -]+)"/g)].flatMap((m) => m[1]!.split(' ')))
  assert.ok(used.has('odds') && !used.has('rates') && !used.has('orb-rates')); assert.match(fs.readFileSync('src/ui/prices.tsx', 'utf8'), /class="orb-rates"/)
})
