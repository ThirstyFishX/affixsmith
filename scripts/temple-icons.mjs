#!/usr/bin/env node
/**
 * Builds data/temple-icons.json: the small icons of the rooms in Atziri's Temple, as the game draws them on its own board (59 pixels wide). They belong to
 * Grinding Gear Games; see THIRD-PARTY-NOTICES.md. Run it when the game gets a new room, after its line was added here and in src/core/temple/rooms.ts:
 *
 *   npm run temple
 *
 * Only what isn't in .cache yet is downloaded from poe2db, one file at a time.
 */
import fs from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..'), cache = path.join(root, '.cache', 'temple'), HEAD = { 'User-Agent': 'affixsmith-data (+https://github.com/ThirstyFishX/affixsmith)' }, ART = 'https://cdn.poe2db.tw/image/Art/2DArt/UIImages/InGame/Incursion2/RoomIcons/'
const ICONS = {
  garrison: 'Garrison', commander: 'Commander', armoury: 'Armoury', smithy: 'Smithy', golem: 'GolemWorks', generator: 'Generator', thaumaturge: 'Thaumaturge', alchemy: 'AlchemyLab', corruption: 'Corruption', sacrificial: 'SacrificialChamber',
  spymaster: 'ViperSpymaster', synthflesh: 'Synthflesh', surgeon: 'FleshSurgeon', vault: 'Vault', legion: 'ViperLegionBarracks', transcendent: 'TranscendentBarracks', architect: 'Architect', key: 'AccessChamber', atziri: 'Atziri',
  currency: 'RewardCurrency', gem: 'RewardGem', augment: 'RewardSocketable', tablet: 'RewardTablet', unique: 'RewardUnique', extract: 'RewardExtract',
  water: 'BiomeWater', mountain: 'BiomeMountain', grass: 'BiomeGrass', forest: 'BiomeForest', swamp: 'BiomeSwamp', desert: 'BiomeDesert',
}
fs.mkdirSync(cache, { recursive: true })
const out = {}
for (const [id, name] of Object.entries(ICONS)) {
  const f = path.join(cache, `${name}.webp`)
  if (!fs.existsSync(f)) {
    const r = await fetch(`${ART}Icon${name}.webp`, { headers: HEAD, signal: AbortSignal.timeout(60_000) })
    if (!r.ok) throw new Error(`${name}: ${r.status}`)
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()))
    await new Promise((ok) => setTimeout(ok, 1000))
  }
  const b = fs.readFileSync(f)
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.length > 6000) throw new Error(`${name}: not a small webp`)
  out[id] = b.toString('base64')
}
fs.writeFileSync(path.join(root, 'data', 'temple-icons.json'), `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}\n`)
console.log(`${Object.keys(out).length} icons, ${(fs.statSync(path.join(root, 'data', 'temple-icons.json')).size / 1024).toFixed(0)} KB`)
