/** The troops of Conquerors of Wraeclast, as the data workflow reads them (data/troops.ts). */
import type { Trait } from '../types.ts'
export type { Element, Kind, Trait, Troop } from '../types.ts'
/** What a troop can do. The key is the app's name for it, the pattern the game's text. */
export const TRAITS: Record<Trait, RegExp> = {
  fire: /^Deals 100% more Damage to Troops Vulnerable to Fire\. Deals 50% less Damage to Troops Resistant to Fire$/,
  cold: /^Deals 100% more Damage to Troops Vulnerable to Cold\. Deals 50% less Damage to Troops Resistant to Cold$/,
  lightning: /^Deals 100% more Damage to Troops Vulnerable to Lightning\. Deals 50% less Damage to Troops Resistant to Lightning$/,
  vsHuman: /^Deals 100% more Damage to Humans$/, vsBeast: /^Deals 100% more Damage to Beasts$/, vsUndead: /^Deals 100% more Damage to Undead$/,
  vsGargantuan: /^Deals 100% more Damage to Gargantuan$/, vsLightweight: /^Deals 100% more Damage to Lightweight$/,
  twice: /^Deals Damage twice$/,
  shield: /^75% less Damage taken from Enemy Ranged Damage$/, noShields: /^Adjacent Enemy Troops cannot Block Damage$/,
  sturdy: /^50% less Physical Damage Taken$/, intangible: /^90% less Physical Damage Taken$/, frontIntangible: /^Allied Troops in front are Intangible$/,
  endurance: /^Adjacent Allied Troops have Endurance$/, inspires: /^Aligned Allied Troops are Inspired$/, invigorates: /^Allied Troops in front are Invigorated$/, siphons: /^Aligned Enemy Troops are Siphoned$/,
  givesFire: /^Empowers Adjacent Melee Troops with Fire Damage$/, givesLightning: /^Empowers Adjacent Melee Troops with Lightning Damage$/,
  dazesClose: /^Dazes close Enemy Troops, preventing them from taking actions$/, dazesFar: /^Dazes distant Enemy Troops, preventing them from taking actions$/, noDaze: /^Cannot be Dazed$/,
  unholy: /^Uses Unholy Magic$/, noUnholy: /^Takes no damage from Unholy Magic$/,
  vampiric: /^20% more Damage and Life for each other Vampiric army placement$/, alone: /^100% more Damage and Life if there are no Adjacent Allied Troops$/,
  farFirst: /^Targets distant Enemy Troops$/, shortThrow: /^Limited range but counts as Melee$/,
  stays: /^Not removed from army on death$/, leaves: /^Dies at the end of battle$/,
  heals: /^(?:Heals|Regenerates|Adjacent Allied Troops (?:Regenerate|are Healed|recover)).*$/, reborn: /^Adjacent Allied Troops (?:are|will be) Reborn.*$/i,
}
