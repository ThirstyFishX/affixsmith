/**
 * Filters of the trade site for lines that aren't a prefix or suffix: what a socketed rune adds, implicits and enchants, and the skills an
 * item grants. Only what is listed here is asked for, because the site refuses a whole search over one filter it doesn't know.
 * One line: the stat number in base 36, "-" if the site keeps the value with the opposite sign, 1 rune + 2 implicit + 4 enchant, the text.
 * Source: Exiled Exchange 2 (MIT), 2026-12-17.
 */
const LINES = `
100963m2 culling strike against unique enemies
108u1vu1 ¤% of armour also applies to chaos damage while on full energy shield
10abh9x-2 ¤% reduced critical hit chance for attacks
10abh9x2 ¤% increased critical hit chance for attacks
10dzxdt4 mana flasks gain ¤ charges per second
10e5vx81 ¤% of armour also applies to lightning damage
10fq4r3-1 ¤% reduced skill speed for each corrupted item equipped
10fq4r31 ¤% increased skill speed for each corrupted item equipped
10knnru1 if you would gain a frenzy charge, allies in your presence gain that charge instead
10p7n8j2 adds an otherworldy breach to a map ¤ use remaining
10p7n8j2 adds an otherworldy breach to a map ¤ uses remaining
10r15ze-2 ¤% reduced mana recovery from flasks
10r15ze2 ¤% increased mana recovery from flasks
10rx5o15 adds ¤ to ¤ chaos damage
10wdf7z-2 ¤% reduced lightning damage
10wdf7z2 ¤% increased lightning damage
10wivh21 a random skill that requires glory generates ¤% of its maximum glory when your marks activate
10xswva1 bonded: ¤% increased cold damage
112qlrg1 energy shield recharge starts after spending a total of ¤ mana, no more than once every ¤ seconds
1148k9a1 treat cold damage as though it was physical for determining impale magnitude
115ge5e1 bonded: ¤% increased maximum life
115tdi2-1 ¤% reduced spirit for each corrupted item equipped
115tdi21 ¤% increased spirit for each corrupted item equipped
117wqyl-7 ¤% reduced movement speed
117wqyl7 ¤% increased movement speed
117zx3q2 grenade skills have ¤ cooldown use
117zx3q2 grenade skills have ¤ cooldown uses
118cq0j2 ¤ to level of all corrupted skill gems
11a9c6e4 ¤ to level of all cold spell skills
11g3pjt2 ¤ metre to melee strike range
11g3pjt2 ¤ metres to melee strike range
11j9t6e1 bonded: gain ¤% of maximum life as extra maximum runic ward
11prky31 bonded: ¤ to maximum life
11w1ox11 bonded: every five rage also grants you ¤% increased movement speed
11x9bw21 increases and reductions to minion attack speed also affect you
11yzgeg1 ¤ to level of all plant skill gems
1222ii24 ¤% chance to blind enemies on hit
124im7a1 ¤ to level of all strike skill gems
124xn7j-4 ¤% reduced rarity of items found
124xn7j-4 ¤% reduced rarity of items found in map
124xn7j4 ¤% increased rarity of items found
124xn7j4 ¤% increased rarity of items found in map
127r7q2-1 ¤% reduced life and mana recovery from flasks
127r7q21 ¤% increased life and mana recovery from flasks
12dywra6 ¤% surpassing chance to pierce a target
12iamfv1 ¤% chance to create an additional remnant
12msugb1 bonded: ¤% increased mana cost efficiency
12n7nyy1 ¤ to level of all totem skill gems
12p14q7-3 ¤% reduced energy shield recharge rate
12p14q73 ¤% increased energy shield recharge rate
12p34ms1 bonded: ¤ to maximum endurance charges
12qmcnb1 bonded: companions in your presence have ¤% to chaos resistance
12wfg381 bonded: ¤% increased mana recovery rate while your companion is in your presence
12x9awv-5 ¤% reduced curse magnitudes
12x9awv5 ¤% increased curse magnitudes
13380o0-1 ¤% reduced speed of recoup effects
13380o01 ¤% increased speed of recoup effects
136oxh62 adds abysses to a map ¤ use remaining
136oxh62 adds abysses to a map ¤ uses remaining
13iykuz1 when socketed, transforms all fire and lightning modifiers to equivalent cold modifiers
13kag44-3 ¤% reduced runic ward regeneration rate
13kag443 ¤% increased runic ward regeneration rate
13vb3m91 bonded: ¤% increased life regeneration rate while shapeshifted
13y16hh2 your strikes are holyflame boosted once every ¤ seconds
13zti9v1 bonded: ¤% increased projectile damage
140zi4a1 bonded: regenerate ¤ runic ward per second
14588nj2 parried lasts for an additional ¤ second
14588nj2 parried lasts for an additional ¤ seconds
1479rt01 bonded: ¤% increased magnitude of shock you inflict
14bwedt1 aggravate bleeding on targets you critically hit with attacks
14bwedt1 ¤% chance to aggravate bleeding on targets you critically hit with attacks
14cpkcu2 fissures branch an additional time
14cpkcu2 ¤% surpassing chance for fissures to branch an additional time
14dssge-1 ¤% reduced runic ward regeneration rate while sprinting
14dssge1 ¤% increased runic ward regeneration rate while sprinting
14eins51 gain ¤ guard for ¤ seconds per combo expended when using skills
14esipo2 ignites you inflict deal damage ¤% faster
14fobnq1 gain maximum energy shield equal to ¤% of total strength requirements of equipped armour items
14hupg31 ¤% of damage taken bypasses energy shield
14ji2dd-4 ¤% reduced armour and evasion
14ji2dd4 ¤% increased armour and evasion
14kuu9u1 bonded: ¤% increased crossbow reload speed
14qjkkl3 bow attacks have ¤% surpassing chance to fire an additional projectile
150tom73 skill mana costs converted to life costs
150tom73 ¤% of skill mana costs converted to life costs
151c0dq-5 ¤% reduced block chance
151c0dq5 ¤% increased block chance
15285bh-4 ¤% reduced maximum energy shield
15285bh4 ¤% increased maximum energy shield
154vl3m-3 ¤% reduced magnitude of poison you inflict
154vl3m3 ¤% increased magnitude of poison you inflict
15dxf2t1 bonded: ¤% increased fire damage
15fxsxh1 gain ¤% of damage as extra cold damage
15j43vc-1 ¤% reduced stun recovery
15j43vc1 ¤% increased stun recovery
15lwshl2 fangs of agnar inflicts bleeding
15qa89f2 ¤% chance to double projectiles of merging skills
15qvj431 culling strike
15sx3k5-7 ¤% reduced magnitude of shock you inflict
15sx3k57 ¤% increased magnitude of shock you inflict
15uruca1 bonded: ¤% increased skill effect duration for plant skills
162yboe2 skills which create fissures have a ¤% chance to create an additional fissure
163xwxg1 bonded: ¤% increased duration of elemental ailments on enemies
164gelr1 can roll decay modifiers
1662b4k1 bonded: regenerate ¤% of maximum life per second while surrounded
16ay34d4 leech ¤% of physical attack damage as life
16dbp5m1 bonded: ¤% of skill mana costs converted to life costs
16fusr91 bonded: ¤% to fire resistance
16jyzgr1 bonded: ¤ to armour
16o1t3t1 runic ward regeneration rate is doubled
16rq7s8-1 archon recovery period expires ¤% slower
16rq7s81 archon recovery period expires ¤% faster
16tlw261 bonded: ¤% increased lightning damage
16uhrwe-3 ¤% reduced movement speed penalty from using skills while moving
16uhrwe3 ¤% increased movement speed penalty from using skills while moving
1757hzk1 attacks break armour equal to ¤% of maximum runic ward
179vods1 on hitting an enemy, gains maximum added cold damage equal to the enemy's power for ¤ seconds, up to a total of ¤
17cjm9n1 gain ¤% of damage as fire damage per ¤% chance to block
17l56wm1 base critical hit chance for attacks with weapons is ¤%
17reyj02 inflict abyssal wasting on hit
17twchs3 ¤% life recovery from flasks also applies to runic ward
17uupp31 bonded: ¤% increased critical hit chance
17v60ul1 companions in your presence gain ¤ rage on hit
17w3gzr-4 your hits treat fire resistance as ¤% higher than actual value
17w3gzr4 damage penetrates ¤% fire resistance
181p15n-1 ¤% reduced total power counted by warcries
181p15n1 ¤% increased total power counted by warcries
18879e02 gain ¤ reckoning when hit by an enemy
18crjsh1 plants have a ¤% chance to immediately overgrow when they enter your presence for the first time
18insdk1 bonded: damage of enemies hitting you is unlucky if your runic ward has been damaged recently
18k844f7 ¤% to critical damage bonus
18kqssj-1 ¤% reduced global evasion rating when on low life
18kqssj1 ¤% increased global evasion rating when on low life
18ogaqq1 bonded: ¤% increased deflection rating
18psn9p1 ¤% increased movement speed per ¤ spirit, up to a maximum of ¤% other modifiers to movement speed except for sprinting do not apply
18q0xk91 ¤ to spirit
18t35je1 gain ¤ rage on melee hit
18wjyfv1 ¤% to thorns critical hit chance
19036xb1 bonded: skills which empower an attack have ¤% chance to not count that attack
194fmma2 skills gain ¤% of damage as extra lightning damage per ¤ runic ward cost
194spma1 bonded: ¤% increased reservation efficiency of companion skills
1959705-2 banner skills have ¤% reduced aura magnitudes
19597052 banner skills have ¤% increased aura magnitudes
197q9nq2 this item gains bonuses from socketed items as though it was boots
19ghfym-3 ¤% reduced maximum mana
19ghfym3 ¤% increased maximum mana
19p9vys6 maim on hit
19p9vys6 ¤% chance to maim on hit
19yc1cu2 used when you are affected by a slow
1a28pc81 ¤ to maximum life per ¤ armour on equipped helmet
1a7oa9d2 ¤% surpassing chance for empowered slams to cause an aftershock
1a9u88t-3 lose ¤ life per enemy hit with attacks
1a9u88t3 gain ¤ life per enemy hit with attacks
1adu9mz1 bonded: buffs on you expire ¤% faster
1aswexn-1 ¤% reduced armour, evasion and energy shield while your companion is in your presence
1aswexn1 ¤% increased armour, evasion and energy shield while your companion is in your presence
1ay2qb8-1 ¤ to stun threshold per ¤ maximum runic ward
1ay2qb81 ¤ to stun threshold per ¤ maximum runic ward
1b4ahy81 bonded: ¤% reduced damage taken from projectile hits
1b7n8o01 allies in your presence deal ¤ to ¤ added attack lightning damage
1b7wgq31 bonded: ¤% increased evasion rating
1bbtoha1 bonded: ¤% reduced freeze duration on you
1bct29f1 bonded: ¤% increased energy shield recharge rate
1bek2mk-4 ¤% reduced armour
1bek2mk4 ¤% increased armour
1bjtwqf1 damage blocked is recouped as mana
1bjtwqf1 ¤% of damage blocked is recouped as mana
1bksqh9-1 ¤% reduced mana cost efficiency if you haven't dodge rolled recently
1bksqh91 ¤% increased mana cost efficiency if you haven't dodge rolled recently
1bn1p2p2 final strikes can be performed twice in succession
1bng8d81 ¤ to ¤ physical thorns damage
1bo2sr11 companions deal ¤% more damage for each different type of dead companion you have
1bs211o1 targets that are blinded, maimed, and bleeding cannot evade your hits
1btc42y-7 ¤% reduced cast speed
1btc42y7 ¤% increased cast speed
1bv2uzf1 bonded: ¤% increased presence area of effect
1bvozkg1 maim on critical hit
1bx1mea1 ¤ to all attributes
1bzrnb27 ¤% to all elemental resistances
1c1kj1v1 bonded: recover ¤% of maximum mana when you collect a remnant
1c1v9zu1 you take ¤% of damage from blocked hits
1c2uge9-1 poisons you inflict deal damage ¤% slower
1c2uge91 poisons you inflict deal damage ¤% faster
1c4zpys3 ¤% chance for spell skills to fire ¤ additional projectiles
1c6bz0e1 convert ¤% of requirements to intelligence
1c83r0a2 ¤% to fire and cold resistances
1c8mgge1 gain an additional frenzy charge when you gain a frenzy charge
1c8mgge1 ¤% chance when you gain a frenzy charge to gain an additional frenzy charge
1cb2j5v-2 ¤% reduced duration of curses on you
1cb2j5v2 ¤% increased duration of curses on you
1cckgfn7 ¤% to chaos resistance
1ce2yph1 bonded: ¤ to maximum mana
1ciqijt2 dazes on hit
1ciqijt2 ¤% chance to daze on hit
1cnuoxf1 skills have ¤% chance to not remove charges but still count as consuming them
1cusz2e4 allocates a debt to darkness
1cusz2e4 allocates a thirst for more
1cusz2e4 allocates abasement
1cusz2e4 allocates acceleration
1cusz2e4 allocates adaptable assault
1cusz2e4 allocates adaptive skin
1cusz2e4 allocates admonisher
1cusz2e4 allocates adrenaline rush
1cusz2e4 allocates advanced munitions
1cusz2e4 allocates adverse growth
1cusz2e4 allocates afterimage
1cusz2e4 allocates aftershocks
1cusz2e4 allocates against the elements
1cusz2e4 allocates aggravation
1cusz2e4 allocates agile sprinter
1cusz2e4 allocates agile succession
1cusz2e4 allocates agonising calamity
1cusz2e4 allocates alchemical oil
1cusz2e4 allocates all for one
1cusz2e4 allocates all natural
1cusz2e4 allocates altered brain chemistry
1cusz2e4 allocates alternating current
1cusz2e4 allocates among the hordes
1cusz2e4 allocates ancestral alacrity
1cusz2e4 allocates ancestral artifice
1cusz2e4 allocates ancestral blockade
1cusz2e4 allocates ancestral boon
1cusz2e4 allocates ancient aegis
1cusz2e4 allocates anticipation
1cusz2e4 allocates apocalypse
1cusz2e4 allocates apostle of decay
1cusz2e4 allocates arcane alchemy
1cusz2e4 allocates arcane blossom
1cusz2e4 allocates arcane intensity
1cusz2e4 allocates arcane mixtures
1cusz2e4 allocates arcane nature
1cusz2e4 allocates arcane remnants
1cusz2e4 allocates archon of the blizzard
1cusz2e4 allocates archon of the storm
1cusz2e4 allocates archon of undeath
1cusz2e4 allocates armed force
1cusz2e4 allocates arohongui's crescent
1cusz2e4 allocates arsonist
1cusz2e4 allocates artillery strike
1cusz2e4 allocates asceticism
1cusz2e4 allocates aspiring genius
1cusz2e4 allocates at your command
1cusz2e4 allocates augmented flesh
1cusz2e4 allocates authority
1cusz2e4 allocates autumn forest
1cusz2e4 allocates avalanche
1cusz2e4 allocates avoiding deflection
1cusz2e4 allocates back in action
1cusz2e4 allocates backup plan
1cusz2e4 allocates bannerman
1cusz2e4 allocates barbaric strength
1cusz2e4 allocates barbed head
1cusz2e4 allocates barrier of venarius
1cusz2e4 allocates bashing beast
1cusz2e4 allocates bastion of light
1cusz2e4 allocates battle dance
1cusz2e4 allocates battle fever
1cusz2e4 allocates battle trance
1cusz2e4 allocates bear's roar
1cusz2e4 allocates beastial skin
1cusz2e4 allocates beef
1cusz2e4 allocates behemoth
1cusz2e4 allocates bestial rage
1cusz2e4 allocates bhatair's storm
1cusz2e4 allocates biting frost
1cusz2e4 allocates blackfire brew
1cusz2e4 allocates blade capacitor
1cusz2e4 allocates blade catcher
1cusz2e4 allocates blade flurry
1cusz2e4 allocates blade transistor
1cusz2e4 allocates bladekeeper
1cusz2e4 allocates blademaster
1cusz2e4 allocates blazing arms
1cusz2e4 allocates bleeding out
1cusz2e4 allocates blessing of the moon
1cusz2e4 allocates blighted barbs
1cusz2e4 allocates blighted blade
1cusz2e4 allocates blinding strike
1cusz2e4 allocates blistering sandstorm
1cusz2e4 allocates blood of rage
1cusz2e4 allocates blood of the wolf
1cusz2e4 allocates blood rush
1cusz2e4 allocates blood transfusion
1cusz2e4 allocates bloodletting
1cusz2e4 allocates bloodthirsty
1cusz2e4 allocates blurred motion
1cusz2e4 allocates bolstering yell
1cusz2e4 allocates bond of the ape
1cusz2e4 allocates bond of the cat
1cusz2e4 allocates bond of the mamba
1cusz2e4 allocates bond of the owl
1cusz2e4 allocates bond of the viper
1cusz2e4 allocates bond of the wolf
1cusz2e4 allocates bone armour
1cusz2e4 allocates bone spike
1cusz2e4 allocates boon of the beast
1cusz2e4 allocates boundless growth
1cusz2e4 allocates bounty hunter
1cusz2e4 allocates brain freeze
1cusz2e4 allocates brain storm
1cusz2e4 allocates branching bolts
1cusz2e4 allocates bravado
1cusz2e4 allocates breakage
1cusz2e4 allocates breaking blows
1cusz2e4 allocates breaking point
1cusz2e4 allocates breath of fire
1cusz2e4 allocates breath of ice
1cusz2e4 allocates breath of lightning
1cusz2e4 allocates brinerot ferocity
1cusz2e4 allocates bringer of order
1cusz2e4 allocates briny carapace
1cusz2e4 allocates brother in arms
1cusz2e4 allocates brush off
1cusz2e4 allocates brute strength
1cusz2e4 allocates building toxins
1cusz2e4 allocates burn away
1cusz2e4 allocates burning nature
1cusz2e4 allocates burning strikes
1cusz2e4 allocates burnout
1cusz2e4 allocates cacophony
1cusz2e4 allocates captivating companionship
1cusz2e4 allocates careful aim
1cusz2e4 allocates careful consideration
1cusz2e4 allocates careful planning
1cusz2e4 allocates casting cascade
1cusz2e4 allocates cataclysm
1cusz2e4 allocates catalysis
1cusz2e4 allocates catalytic trigger
1cusz2e4 allocates catapult
1cusz2e4 allocates celestial concoction
1cusz2e4 allocates chakra of breathing
1cusz2e4 allocates chakra of elements
1cusz2e4 allocates chakra of impact
1cusz2e4 allocates chakra of life
1cusz2e4 allocates chakra of rhythm
1cusz2e4 allocates chakra of sight
1cusz2e4 allocates chakra of stability
1cusz2e4 allocates chakra of thought
1cusz2e4 allocates champion of sarn
1cusz2e4 allocates champion of theopolis
1cusz2e4 allocates channelled heritage
1cusz2e4 allocates chilled to the bone
1cusz2e4 allocates chillproof
1cusz2e4 allocates chronomancy
1cusz2e4 allocates cirel of tarth's light
1cusz2e4 allocates clawed hammer
1cusz2e4 allocates clever construction
1cusz2e4 allocates climate change
1cusz2e4 allocates close confines
1cusz2e4 allocates cluster bombs
1cusz2e4 allocates coagulation
1cusz2e4 allocates coated arms
1cusz2e4 allocates cold coat
1cusz2e4 allocates cold nature
1cusz2e4 allocates colossal shield
1cusz2e4 allocates colossal weapon
1cusz2e4 allocates combat prowess
1cusz2e4 allocates coming calamity
1cusz2e4 allocates commanding rage
1cusz2e4 allocates conall the hunted
1cusz2e4 allocates concussive attack
1cusz2e4 allocates conductive embrace
1cusz2e4 allocates congelation
1cusz2e4 allocates conjurer's catalyst
1cusz2e4 allocates conjurer's cocktail
1cusz2e4 allocates conservative casting
1cusz2e4 allocates consistent intake
1cusz2e4 allocates constricting
1cusz2e4 allocates convalescence
1cusz2e4 allocates cooked
1cusz2e4 allocates core of the guardian
1cusz2e4 allocates counterstancing
1cusz2e4 allocates coursing energy
1cusz2e4 allocates cranial impact
1cusz2e4 allocates craving slaughter
1cusz2e4 allocates cremating cries
1cusz2e4 allocates cremation
1cusz2e4 allocates crippling toxins
1cusz2e4 allocates cross strike
1cusz2e4 allocates cruel methods
1cusz2e4 allocates crushing fear
1cusz2e4 allocates crushing judgement
1cusz2e4 allocates crushing verdict
1cusz2e4 allocates crypt acolyte
1cusz2e4 allocates crypt keeper
1cusz2e4 allocates crystal elixir
1cusz2e4 allocates crystalline flesh
1cusz2e4 allocates crystalline resistance
1cusz2e4 allocates crystallised immunities
1cusz2e4 allocates cull the hordes
1cusz2e4 allocates curved weapon
1cusz2e4 allocates cut to the bone
1cusz2e4 allocates danger close
1cusz2e4 allocates dangerous blossom
1cusz2e4 allocates dark entries
1cusz2e4 allocates dark entropy
1cusz2e4 allocates dead can dance
1cusz2e4 allocates deadly flourish
1cusz2e4 allocates deadly invocations
1cusz2e4 allocates deafening cries
1cusz2e4 allocates death from afar
1cusz2e4 allocates deceptive coin
1cusz2e4 allocates decisive retreat
1cusz2e4 allocates decrepifying curse
1cusz2e4 allocates deep chalice
1cusz2e4 allocates deep freeze
1cusz2e4 allocates deep trance
1cusz2e4 allocates defensive reflexes
1cusz2e4 allocates defensive stance
1cusz2e4 allocates defiance
1cusz2e4 allocates dekhara swiftness
1cusz2e4 allocates delayed danger
1cusz2e4 allocates demolitionist
1cusz2e4 allocates dependable ward
1cusz2e4 allocates desensitisation
1cusz2e4 allocates desert's scorn
1cusz2e4 allocates desperate times
1cusz2e4 allocates despoliation
1cusz2e4 allocates deterioration
1cusz2e4 allocates devastating devices
1cusz2e4 allocates devastation
1cusz2e4 allocates dimensional weakspot
1cusz2e4 allocates direct approach
1cusz2e4 allocates disciplined training
1cusz2e4 allocates disorientation
1cusz2e4 allocates dispatch foes
1cusz2e4 allocates dissimulation
1cusz2e4 allocates distant dreamer
1cusz2e4 allocates distilled power
1cusz2e4 allocates distracted target
1cusz2e4 allocates dizzying hits
1cusz2e4 allocates dizzying sweep
1cusz2e4 allocates dominion
1cusz2e4 allocates dominus' providence
1cusz2e4 allocates doomsayer
1cusz2e4 allocates draiocht cleansing
1cusz2e4 allocates dread engineer's concoction
1cusz2e4 allocates dreamcatcher
1cusz2e4 allocates drenched
1cusz2e4 allocates dynamism
1cusz2e4 allocates easy going
1cusz2e4 allocates easy target
1cusz2e4 allocates echoing flames
1cusz2e4 allocates echoing frost
1cusz2e4 allocates echoing pulse
1cusz2e4 allocates echoing thunder
1cusz2e4 allocates effervescent
1cusz2e4 allocates efficient alchemy
1cusz2e4 allocates efficient casting
1cusz2e4 allocates efficient contraptions
1cusz2e4 allocates efficient inscriptions
1cusz2e4 allocates efficient killing
1cusz2e4 allocates efficient loading
1cusz2e4 allocates eldritch will
1cusz2e4 allocates electric amplification
1cusz2e4 allocates electric blood
1cusz2e4 allocates electrified claw
1cusz2e4 allocates electrifying daze
1cusz2e4 allocates electrifying nature
1cusz2e4 allocates electrocuting exposure
1cusz2e4 allocates electrocution
1cusz2e4 allocates electrotherapy
1cusz2e4 allocates embodiment of death
1cusz2e4 allocates embodiment of frost
1cusz2e4 allocates embodiment of lightning
1cusz2e4 allocates emboldened avatar
1cusz2e4 allocates emboldening casts
1cusz2e4 allocates emboldening lead
1cusz2e4 allocates embracing frost
1cusz2e4 allocates emergency cork
1cusz2e4 allocates empowering infusions
1cusz2e4 allocates empowering remains
1cusz2e4 allocates empowering remnants
1cusz2e4 allocates encompassing domain
1cusz2e4 allocates endless blizzard
1cusz2e4 allocates endless circuit
1cusz2e4 allocates endless dance
1cusz2e4 allocates endurance
1cusz2e4 allocates endured suffering
1cusz2e4 allocates enduring archon
1cusz2e4 allocates enduring deflection
1cusz2e4 allocates energise
1cusz2e4 allocates energising archon
1cusz2e4 allocates energising deflection
1cusz2e4 allocates engineered blaze
1cusz2e4 allocates engineering enigma
1cusz2e4 allocates enhanced barrier
1cusz2e4 allocates enhanced reflexes
1cusz2e4 allocates enhancing attacks
1cusz2e4 allocates entropic incarnation
1cusz2e4 allocates enveloping presence
1cusz2e4 allocates equilibrium
1cusz2e4 allocates erraticism
1cusz2e4 allocates escalating mayhem
1cusz2e4 allocates escalating toxins
1cusz2e4 allocates escalation
1cusz2e4 allocates escape strategy
1cusz2e4 allocates escape velocity
1cusz2e4 allocates essence infusion
1cusz2e4 allocates eternal agony
1cusz2e4 allocates ether flow
1cusz2e4 allocates event horizon
1cusz2e4 allocates everlasting glory
1cusz2e4 allocates everlasting infusions
1cusz2e4 allocates evocational practitioner
1cusz2e4 allocates excruciation
1cusz2e4 allocates expendable army
1cusz2e4 allocates exploit
1cusz2e4 allocates exploit the elements
1cusz2e4 allocates explosive empowerment
1cusz2e4 allocates explosive impact
1cusz2e4 allocates exposed to the cosmos
1cusz2e4 allocates exposed to the inferno
1cusz2e4 allocates exposed to the storm
1cusz2e4 allocates extinguishing exhalation
1cusz2e4 allocates eye for trouble
1cusz2e4 allocates falcon technique
1cusz2e4 allocates fan the flames
1cusz2e4 allocates far sighted
1cusz2e4 allocates fast acting toxins
1cusz2e4 allocates fate finding
1cusz2e4 allocates fated end
1cusz2e4 allocates favourable odds
1cusz2e4 allocates fearful paralysis
1cusz2e4 allocates feathered fletching
1cusz2e4 allocates feel the earth
1cusz2e4 allocates fervour
1cusz2e4 allocates festering wounds
1cusz2e4 allocates final barrage
1cusz2e4 allocates finality
1cusz2e4 allocates finesse
1cusz2e4 allocates finish the job
1cusz2e4 allocates finish them
1cusz2e4 allocates firestarter
1cusz2e4 allocates first approach
1cusz2e4 allocates first principle of the hollow
1cusz2e4 allocates first teachings of the keeper
1cusz2e4 allocates flamekeeper
1cusz2e4 allocates flamewalker
1cusz2e4 allocates flare
1cusz2e4 allocates flash storm
1cusz2e4 allocates flashy parrying
1cusz2e4 allocates fleshcrafting
1cusz2e4 allocates flip the script
1cusz2e4 allocates flow of life
1cusz2e4 allocates flow of time
1cusz2e4 allocates flurry
1cusz2e4 allocates focused channel
1cusz2e4 allocates focused thrust
1cusz2e4 allocates for battle
1cusz2e4 allocates for honour
1cusz2e4 allocates for justice
1cusz2e4 allocates forager
1cusz2e4 allocates forces of nature
1cusz2e4 allocates forcewave
1cusz2e4 allocates forthcoming
1cusz2e4 allocates fortified aegis
1cusz2e4 allocates fortified flask
1cusz2e4 allocates fortified location
1cusz2e4 allocates fortifying blood
1cusz2e4 allocates frantic fighter
1cusz2e4 allocates frantic reach
1cusz2e4 allocates frantic swings
1cusz2e4 allocates frazzled
1cusz2e4 allocates freedom of movement
1cusz2e4 allocates frenetic
1cusz2e4 allocates frostwalker
1cusz2e4 allocates frozen claw
1cusz2e4 allocates frozen limit
1cusz2e4 allocates fuel the fight
1cusz2e4 allocates full counter
1cusz2e4 allocates full recovery
1cusz2e4 allocates full salvo
1cusz2e4 allocates fulmination
1cusz2e4 allocates gelid fangs
1cusz2e4 allocates gem enthusiast
1cusz2e4 allocates general electric
1cusz2e4 allocates general's bindings
1cusz2e4 allocates giants bellow
1cusz2e4 allocates giantslayer
1cusz2e4 allocates gigantic following
1cusz2e4 allocates glaciated
1cusz2e4 allocates glaciation
1cusz2e4 allocates glancing deflection
1cusz2e4 allocates glazed flesh
1cusz2e4 allocates glorious anticipation
1cusz2e4 allocates goring
1cusz2e4 allocates grace of the ancestors
1cusz2e4 allocates grandstanding
1cusz2e4 allocates gravedigger
1cusz2e4 allocates greatest defence
1cusz2e4 allocates greatsword
1cusz2e4 allocates grenadier
1cusz2e4 allocates grip of evil
1cusz2e4 allocates grit
1cusz2e4 allocates groundbreaking
1cusz2e4 allocates grounded chalice
1cusz2e4 allocates growing peril
1cusz2e4 allocates growing swarm
1cusz2e4 allocates guided hand
1cusz2e4 allocates guts
1cusz2e4 allocates guttural roar
1cusz2e4 allocates hail
1cusz2e4 allocates hale heart
1cusz2e4 allocates hale traveller
1cusz2e4 allocates hallowed
1cusz2e4 allocates harmonic generator
1cusz2e4 allocates harness the elements
1cusz2e4 allocates harsh winter
1cusz2e4 allocates hastening barrier
1cusz2e4 allocates headshot
1cusz2e4 allocates heart of the brave
1cusz2e4 allocates heart tissue
1cusz2e4 allocates heartstopping presence
1cusz2e4 allocates heatproof
1cusz2e4 allocates heavy ammunition
1cusz2e4 allocates heavy armour
1cusz2e4 allocates heavy blade
1cusz2e4 allocates heavy buffer
1cusz2e4 allocates heavy contact
1cusz2e4 allocates heavy drinker
1cusz2e4 allocates heavy frost
1cusz2e4 allocates heavy weaponry
1cusz2e4 allocates hefty unit
1cusz2e4 allocates hidden hand
1cusz2e4 allocates hide of the bear
1cusz2e4 allocates high alert
1cusz2e4 allocates hindered capabilities
1cusz2e4 allocates hindering obstacles
1cusz2e4 allocates hinekora's fury
1cusz2e4 allocates hinekora's protection
1cusz2e4 allocates hoarfrost
1cusz2e4 allocates holy protector
1cusz2e4 allocates honed blade
1cusz2e4 allocates honourless
1cusz2e4 allocates hulking smash
1cusz2e4 allocates hunker down
1cusz2e4 allocates hunter
1cusz2e4 allocates hunter's talisman
1cusz2e4 allocates hunting companion
1cusz2e4 allocates ice storm
1cusz2e4 allocates ice walls
1cusz2e4 allocates icebreaker
1cusz2e4 allocates ichlotl's inferno
1cusz2e4 allocates ignore pain
1cusz2e4 allocates ikiaho's teachings
1cusz2e4 allocates illuminated crown
1cusz2e4 allocates imbibed power
1cusz2e4 allocates immaterial
1cusz2e4 allocates immolation
1cusz2e4 allocates immortal infamy
1cusz2e4 allocates immortal thirst
1cusz2e4 allocates impact area
1cusz2e4 allocates impact force
1cusz2e4 allocates impair
1cusz2e4 allocates impending doom
1cusz2e4 allocates impenetrable shell
1cusz2e4 allocates in the thick of it
1cusz2e4 allocates in your face
1cusz2e4 allocates incendiary
1cusz2e4 allocates inescapable cold
1cusz2e4 allocates infernal limit
1cusz2e4 allocates infused edge
1cusz2e4 allocates infused flesh
1cusz2e4 allocates infused limits
1cusz2e4 allocates infusing power
1cusz2e4 allocates infusion of power
1cusz2e4 allocates ingenuity
1cusz2e4 allocates inherited strength
1cusz2e4 allocates initiative
1cusz2e4 allocates inner faith
1cusz2e4 allocates insightfulness
1cusz2e4 allocates inspiring ally
1cusz2e4 allocates inspiring leader
1cusz2e4 allocates instilled venom
1cusz2e4 allocates insulated treads
1cusz2e4 allocates insulating hide
1cusz2e4 allocates intense dose
1cusz2e4 allocates intense flames
1cusz2e4 allocates investing energies
1cusz2e4 allocates invigorating archon
1cusz2e4 allocates invigorating hate
1cusz2e4 allocates invocated echoes
1cusz2e4 allocates invocated efficiency
1cusz2e4 allocates invocated limit
1cusz2e4 allocates iron slippers
1cusz2e4 allocates irreparable
1cusz2e4 allocates jack of all trades
1cusz2e4 allocates javelin
1cusz2e4 allocates kaom's blessing
1cusz2e4 allocates kaom's roar
1cusz2e4 allocates kept at bay
1cusz2e4 allocates killer instinct
1cusz2e4 allocates kitava's voracity
1cusz2e4 allocates kite runner
1cusz2e4 allocates knight of chitus
1cusz2e4 allocates knight of izaro
1cusz2e4 allocates knight of tarcus
1cusz2e4 allocates last stand
1cusz2e4 allocates lasting anguish
1cusz2e4 allocates lasting boons
1cusz2e4 allocates lasting incantations
1cusz2e4 allocates lasting toxins
1cusz2e4 allocates lasting trauma
1cusz2e4 allocates lavianga's brew
1cusz2e4 allocates lay siege
1cusz2e4 allocates lead by example
1cusz2e4 allocates leather bound gauntlets
1cusz2e4 allocates leeching toxins
1cusz2e4 allocates left hand of darkness
1cusz2e4 allocates left ventricle
1cusz2e4 allocates licking wounds
1cusz2e4 allocates lifelong friend
1cusz2e4 allocates light on your feet
1cusz2e4 allocates lightning quick
1cusz2e4 allocates lightning rod
1cusz2e4 allocates lightning storm
1cusz2e4 allocates lingering horror
1cusz2e4 allocates lingering whispers
1cusz2e4 allocates living death
1cusz2e4 allocates lockdown
1cusz2e4 allocates locked on
1cusz2e4 allocates lone warrior
1cusz2e4 allocates long distance relationship
1cusz2e4 allocates loose flesh
1cusz2e4 allocates lord of horrors
1cusz2e4 allocates lord of the squall
1cusz2e4 allocates low tolerance
1cusz2e4 allocates lucidity
1cusz2e4 allocates lucky rabbit foot
1cusz2e4 allocates lunaris' despair
1cusz2e4 allocates lust for power
1cusz2e4 allocates lust for sacrifice
1cusz2e4 allocates made to last
1cusz2e4 allocates madness in the bones
1cusz2e4 allocates magnum opus
1cusz2e4 allocates maiming strike
1cusz2e4 allocates marathon runner
1cusz2e4 allocates marked agility
1cusz2e4 allocates marked for death
1cusz2e4 allocates marked for sickness
1cusz2e4 allocates martial artistry
1cusz2e4 allocates mass hysteria
1cusz2e4 allocates mass rejuvenation
1cusz2e4 allocates master fletching
1cusz2e4 allocates master of hexes
1cusz2e4 allocates material solidification
1cusz2e4 allocates mauling stuns
1cusz2e4 allocates meat recycling
1cusz2e4 allocates mechanical genius
1cusz2e4 allocates melding
1cusz2e4 allocates melting flames
1cusz2e4 allocates mending deflection
1cusz2e4 allocates mental alacrity
1cusz2e4 allocates mental perseverance
1cusz2e4 allocates mental toughness
1cusz2e4 allocates might of the ossuary
1cusz2e4 allocates mighty tower
1cusz2e4 allocates mind eraser
1cusz2e4 allocates molten being
1cusz2e4 allocates molten carapace
1cusz2e4 allocates molten claw
1cusz2e4 allocates moment of truth
1cusz2e4 allocates momentum
1cusz2e4 allocates morgana, the storm seer
1cusz2e4 allocates multi shot
1cusz2e4 allocates multitasking
1cusz2e4 allocates mutewind agility
1cusz2e4 allocates mystic avalanche
1cusz2e4 allocates mystical rage
1cusz2e4 allocates natural immunity
1cusz2e4 allocates nature's bite
1cusz2e4 allocates near at hand
1cusz2e4 allocates near sighted
1cusz2e4 allocates necrolyte
1cusz2e4 allocates necromantic ward
1cusz2e4 allocates necrosectomy
1cusz2e4 allocates necrotic touch
1cusz2e4 allocates necrotised flesh
1cusz2e4 allocates ngamahu's scorching
1cusz2e4 allocates nimble strength
1cusz2e4 allocates non lethal
1cusz2e4 allocates nourishing ally
1cusz2e4 allocates nurturing guardian
1cusz2e4 allocates oath of the brotherhood
1cusz2e4 allocates off-balancing retort
1cusz2e4 allocates one for all
1cusz2e4 allocates one with flame
1cusz2e4 allocates one with the river
1cusz2e4 allocates one with the storm
1cusz2e4 allocates ossification
1cusz2e4 allocates overexposure
1cusz2e4 allocates overflowing power
1cusz2e4 allocates overheating blow
1cusz2e4 allocates overload
1cusz2e4 allocates overwhelm
1cusz2e4 allocates overwhelming strike
1cusz2e4 allocates overzealous
1cusz2e4 allocates pack encouragement
1cusz2e4 allocates paragon
1cusz2e4 allocates paranoia
1cusz2e4 allocates passthrough rounds
1cusz2e4 allocates patient barrier
1cusz2e4 allocates pefected priming
1cusz2e4 allocates perandus heirloom
1cusz2e4 allocates perfect opportunity
1cusz2e4 allocates perfectly placed knife
1cusz2e4 allocates perforation
1cusz2e4 allocates perpetual freeze
1cusz2e4 allocates perpetual motion
1cusz2e4 allocates personal touch
1cusz2e4 allocates pierce the heart
1cusz2e4 allocates piercing claw
1cusz2e4 allocates piercing ice
1cusz2e4 allocates piercing shot
1cusz2e4 allocates pile on
1cusz2e4 allocates pin and run
1cusz2e4 allocates pin their motivation
1cusz2e4 allocates planned departure
1cusz2e4 allocates pliable flesh
1cusz2e4 allocates pocket sand
1cusz2e4 allocates polished iron
1cusz2e4 allocates polymathy
1cusz2e4 allocates potent incantation
1cusz2e4 allocates potent port
1cusz2e4 allocates power conduction
1cusz2e4 allocates power shots
1cusz2e4 allocates practised hunter
1cusz2e4 allocates precise point
1cusz2e4 allocates precision salvo
1cusz2e4 allocates preemptive strike
1cusz2e4 allocates presence present
1cusz2e4 allocates preservation
1cusz2e4 allocates press the advantage
1cusz2e4 allocates price of freedom
1cusz2e4 allocates primal growth
1cusz2e4 allocates primal protection
1cusz2e4 allocates primal rage
1cusz2e4 allocates primal sundering
1cusz2e4 allocates primed to explode
1cusz2e4 allocates prism guard
1cusz2e4 allocates profane commander
1cusz2e4 allocates proficiency
1cusz2e4 allocates projectile bulwark
1cusz2e4 allocates proliferating weeds
1cusz2e4 allocates prolonged assault
1cusz2e4 allocates prolonged fury
1cusz2e4 allocates prospero's due
1cusz2e4 allocates prospero's pact
1cusz2e4 allocates protraction
1cusz2e4 allocates psychic fragmentation
1cusz2e4 allocates punctured lung
1cusz2e4 allocates pure chaos
1cusz2e4 allocates pure power
1cusz2e4 allocates pyromancer
1cusz2e4 allocates quick fingers
1cusz2e4 allocates quick recovery
1cusz2e4 allocates quick sand
1cusz2e4 allocates rallying form
1cusz2e4 allocates rallying icon
1cusz2e4 allocates ramako's solstice
1cusz2e4 allocates rapid reload
1cusz2e4 allocates rapid strike
1cusz2e4 allocates rapier
1cusz2e4 allocates rattled
1cusz2e4 allocates raw mana
1cusz2e4 allocates reaching strike
1cusz2e4 allocates readied recovery
1cusz2e4 allocates ready to strike
1cusz2e4 allocates reaving
1cusz2e4 allocates redblade discipline
1cusz2e4 allocates refills
1cusz2e4 allocates refocus
1cusz2e4 allocates regenerative flesh
1cusz2e4 allocates reinforced rallying
1cusz2e4 allocates reinvigoration
1cusz2e4 allocates relentless fallen
1cusz2e4 allocates remnant attraction
1cusz2e4 allocates repeating explosives
1cusz2e4 allocates replenishing horde
1cusz2e4 allocates reprisal
1cusz2e4 allocates repulsion
1cusz2e4 allocates resolute reach
1cusz2e4 allocates resolute reprisal
1cusz2e4 allocates resolution
1cusz2e4 allocates restless dead
1cusz2e4 allocates resurging archon
1cusz2e4 allocates retaliation
1cusz2e4 allocates return to nature
1cusz2e4 allocates reusable ammunition
1cusz2e4 allocates revenge
1cusz2e4 allocates reverberating parry
1cusz2e4 allocates reverberation
1cusz2e4 allocates rhythm of fire
1cusz2e4 allocates rhythm of ice
1cusz2e4 allocates right hand of darkness
1cusz2e4 allocates ripping blade
1cusz2e4 allocates rivers of blood
1cusz2e4 allocates roaring cries
1cusz2e4 allocates roil
1cusz2e4 allocates roll and strike
1cusz2e4 allocates rongokurai's grace
1cusz2e4 allocates ruin
1cusz2e4 allocates ruination
1cusz2e4 allocates ruinic helm
1cusz2e4 allocates run and gun
1cusz2e4 allocates sacrificial blood
1cusz2e4 allocates sand in the eyes
1cusz2e4 allocates sanguimantic rituals
1cusz2e4 allocates sanguine rite
1cusz2e4 allocates sanguinic corruption
1cusz2e4 allocates saqawal's guidance
1cusz2e4 allocates saqawal's hide
1cusz2e4 allocates saqawal's talon
1cusz2e4 allocates savagery
1cusz2e4 allocates savoured blood
1cusz2e4 allocates savouring
1cusz2e4 allocates scales of the wyvern
1cusz2e4 allocates searing heat
1cusz2e4 allocates secrets of the orb
1cusz2e4 allocates seeing stars
1cusz2e4 allocates self immolation
1cusz2e4 allocates self mortification
1cusz2e4 allocates shadow dancing
1cusz2e4 allocates shapeshifted damage
1cusz2e4 allocates sharpened claw
1cusz2e4 allocates sharpened storm
1cusz2e4 allocates shatter palm
1cusz2e4 allocates shattered crystal
1cusz2e4 allocates shattering
1cusz2e4 allocates shattering blow
1cusz2e4 allocates shattering claws
1cusz2e4 allocates shattering daze
1cusz2e4 allocates shedding skin
1cusz2e4 allocates shield expertise
1cusz2e4 allocates shimmering
1cusz2e4 allocates shimmering mirage
1cusz2e4 allocates shocking limit
1cusz2e4 allocates shockproof
1cusz2e4 allocates shockwaves
1cusz2e4 allocates short shot
1cusz2e4 allocates short temper
1cusz2e4 allocates shrapnel
1cusz2e4 allocates shredding force
1cusz2e4 allocates shuriken
1cusz2e4 allocates sic 'em
1cusz2e4 allocates sigil of fire
1cusz2e4 allocates sigil of ice
1cusz2e4 allocates sigil of lightning
1cusz2e4 allocates silent guardian
1cusz2e4 allocates silent steps
1cusz2e4 allocates singular purpose
1cusz2e4 allocates siphon
1cusz2e4 allocates sitting duck
1cusz2e4 allocates skullcrusher
1cusz2e4 allocates slicing stance
1cusz2e4 allocates sling shots
1cusz2e4 allocates slippery ice
1cusz2e4 allocates slow burn
1cusz2e4 allocates smoke inhalation
1cusz2e4 allocates sniper
1cusz2e4 allocates solaris' wrath
1cusz2e4 allocates soul bloom
1cusz2e4 allocates spaghettification
1cusz2e4 allocates specialised shots
1cusz2e4 allocates specialty sapper
1cusz2e4 allocates spectral ward
1cusz2e4 allocates spell haste
1cusz2e4 allocates spellblade
1cusz2e4 allocates spike pit
1cusz2e4 allocates spiked armour
1cusz2e4 allocates spiked shield
1cusz2e4 allocates spiral into depression
1cusz2e4 allocates spiral into insanity
1cusz2e4 allocates spiral into mania
1cusz2e4 allocates spirit of daresso
1cusz2e4 allocates spirit of the bear
1cusz2e4 allocates spirit of the wolf
1cusz2e4 allocates spirit of the wyvern
1cusz2e4 allocates splinters
1cusz2e4 allocates split shot
1cusz2e4 allocates split the earth
1cusz2e4 allocates splitting ground
1cusz2e4 allocates spray and pray
1cusz2e4 allocates spreading shocks
1cusz2e4 allocates spring forest
1cusz2e4 allocates spring well
1cusz2e4 allocates stacking toxins
1cusz2e4 allocates staggering palm
1cusz2e4 allocates staggering wounds
1cusz2e4 allocates stand and deliver
1cusz2e4 allocates stand ground
1cusz2e4 allocates staunch deflection
1cusz2e4 allocates staunching
1cusz2e4 allocates steadfast resolve
1cusz2e4 allocates stigmata
1cusz2e4 allocates stimulants
1cusz2e4 allocates stomped
1cusz2e4 allocates stopping power
1cusz2e4 allocates storm driven
1cusz2e4 allocates storm surge
1cusz2e4 allocates storm swell
1cusz2e4 allocates storm's rebuke
1cusz2e4 allocates stormbreaker
1cusz2e4 allocates stormcharged
1cusz2e4 allocates stormkeeper
1cusz2e4 allocates stormwalker
1cusz2e4 allocates straight shot
1cusz2e4 allocates strike fast
1cusz2e4 allocates strike true
1cusz2e4 allocates stripped defences
1cusz2e4 allocates strong brew
1cusz2e4 allocates strong chin
1cusz2e4 allocates stupefy
1cusz2e4 allocates sturdy ally
1cusz2e4 allocates stylebender
1cusz2e4 allocates substitution
1cusz2e4 allocates subterfuge mask
1cusz2e4 allocates succour
1cusz2e4 allocates sudden escalation
1cusz2e4 allocates sudden infuriation
1cusz2e4 allocates sundering
1cusz2e4 allocates surging beast
1cusz2e4 allocates surging currents
1cusz2e4 allocates sweeping flame
1cusz2e4 allocates swift blocking
1cusz2e4 allocates swift claw
1cusz2e4 allocates swift flight
1cusz2e4 allocates swift interruption
1cusz2e4 allocates symbol of defiance
1cusz2e4 allocates tactical retreat
1cusz2e4 allocates tainted strike
1cusz2e4 allocates tasalio's torrent
1cusz2e4 allocates taste for blood
1cusz2e4 allocates taut flesh
1cusz2e4 allocates tawhoa's cultivation
1cusz2e4 allocates tawhoa's overgrowth
1cusz2e4 allocates tempered chalice
1cusz2e4 allocates tempered defences
1cusz2e4 allocates tempered mind
1cusz2e4 allocates temporal mastery
1cusz2e4 allocates tenfold attacks
1cusz2e4 allocates thaumaturgic generator
1cusz2e4 allocates the fabled stag
1cusz2e4 allocates the frenzied bear
1cusz2e4 allocates the great boar
1cusz2e4 allocates the howling primate
1cusz2e4 allocates the molten one's gift
1cusz2e4 allocates the noble wolf
1cusz2e4 allocates the power within
1cusz2e4 allocates the quick fox
1cusz2e4 allocates the raging ox
1cusz2e4 allocates the soul meridian
1cusz2e4 allocates the spring hare
1cusz2e4 allocates the wild cat
1cusz2e4 allocates the winter owl
1cusz2e4 allocates thickened arteries
1cusz2e4 allocates thicket warding
1cusz2e4 allocates thin ice
1cusz2e4 allocates thirst for endurance
1cusz2e4 allocates thirst for power
1cusz2e4 allocates thornhide
1cusz2e4 allocates thrill of battle
1cusz2e4 allocates thrill of the fight
1cusz2e4 allocates thrill of the hunt
1cusz2e4 allocates throatseeker
1cusz2e4 allocates throne of blades
1cusz2e4 allocates thunderstruck
1cusz2e4 allocates tides of change
1cusz2e4 allocates time manipulation
1cusz2e4 allocates titanic
1cusz2e4 allocates tolerant equipment
1cusz2e4 allocates torturer's thrill
1cusz2e4 allocates total incineration
1cusz2e4 allocates touch of the grave
1cusz2e4 allocates touch the arcane
1cusz2e4 allocates towering shield
1cusz2e4 allocates toxic sludge
1cusz2e4 allocates toxic tolerance
1cusz2e4 allocates trained deflection
1cusz2e4 allocates trained turrets
1cusz2e4 allocates tribal fury
1cusz2e4 allocates trick shot
1cusz2e4 allocates tukohama's brew
1cusz2e4 allocates tukohama's fury
1cusz2e4 allocates turn the clock back
1cusz2e4 allocates turn the clock forward
1cusz2e4 allocates unbending
1cusz2e4 allocates unbothering cold
1cusz2e4 allocates unbound forces
1cusz2e4 allocates unbreakable
1cusz2e4 allocates unerring impact
1cusz2e4 allocates unexpected finesse
1cusz2e4 allocates unfettered
1cusz2e4 allocates unforgiving
1cusz2e4 allocates unhindered
1cusz2e4 allocates unimpeded
1cusz2e4 allocates unleash fire
1cusz2e4 allocates unnatural resilience
1cusz2e4 allocates unsight
1cusz2e4 allocates unspoken bond
1cusz2e4 allocates unstoppable barrier
1cusz2e4 allocates unyielding
1cusz2e4 allocates urgent call
1cusz2e4 allocates utility ordnance
1cusz2e4 allocates utmost offering
1cusz2e4 allocates valako's tempest
1cusz2e4 allocates vale shelter
1cusz2e4 allocates vampiric embrace
1cusz2e4 allocates vampiric transfusion
1cusz2e4 allocates vastiri storm
1cusz2e4 allocates veil beyond death
1cusz2e4 allocates vengeance
1cusz2e4 allocates vengeful fury
1cusz2e4 allocates versatile arms
1cusz2e4 allocates vial of blood
1cusz2e4 allocates viciousness
1cusz2e4 allocates vigilance
1cusz2e4 allocates vigorous remnants
1cusz2e4 allocates vile mending
1cusz2e4 allocates viridi's will
1cusz2e4 allocates vivisection
1cusz2e4 allocates vocal empowerment
1cusz2e4 allocates void
1cusz2e4 allocates volatile grenades
1cusz2e4 allocates volcanic skin
1cusz2e4 allocates voll's protection
1cusz2e4 allocates voracious
1cusz2e4 allocates vulgar methods
1cusz2e4 allocates waning hindrances
1cusz2e4 allocates warding fetish
1cusz2e4 allocates warding potions
1cusz2e4 allocates warlord berserker
1cusz2e4 allocates warlord leader
1cusz2e4 allocates warm the heart
1cusz2e4 allocates wary dodging
1cusz2e4 allocates wasting
1cusz2e4 allocates wasting casts
1cusz2e4 allocates waters of life
1cusz2e4 allocates weary traveller
1cusz2e4 allocates well of power
1cusz2e4 allocates wellspring
1cusz2e4 allocates whirling assault
1cusz2e4 allocates whispers from the dark
1cusz2e4 allocates wide barrier
1cusz2e4 allocates wild storm
1cusz2e4 allocates wither away
1cusz2e4 allocates wolf's claw
1cusz2e4 allocates woodland aspect
1cusz2e4 allocates wrapped quiver
1cusz2e4 allocates wyvern's breath
1cusz2e4 allocates zarokh's gift
1cusz2e4 allocates zone of control
1cwoxbo-1 chance to block attack damage is unlucky
1cwoxbo1 chance to block damage is lucky
1cy1ihk1 bonded: ¤% increased evasion rating if you've consumed a frenzy charge recently
1d3dc1h-7 ¤% reduced flammability magnitude
1d3dc1h7 ¤% increased flammability magnitude
1d6w2yl-5 ¤% reduced spell damage
1d6w2yl5 ¤% increased spell damage
1de604z1 bonded: ¤% increased duration of damaging ailments on enemies
1dh0dr22 area contains ¤% increased number of remnants
1dipmn72 used when you take cold damage from a hit
1djjxp12 ¤% chance to sunder fully broken armour on hit
1djoump1 every rage also grants ¤% increased armour
1do8c2o2 projectiles have ¤% chance for an additional projectile when forking
1dvg9551 gain ¤% of damage as extra fire damage
1e5ixy83 adds ¤ to ¤ physical damage to attacks
1e5zoq13 gain deflection rating equal to ¤% of evasion rating
1e780ue2 adds vaal beacons to a map ¤ use remaining
1e780ue2 adds vaal beacons to a map ¤ uses remaining
1e7jell1 attacks spend ¤% of your maximum runic ward if possible to gain that much added physical damage
1e8b24n1 bonded: ¤% increased elemental damage
1e8d3dt1 bonded: ¤% increased armour if you've consumed an endurance charge recently
1e999c21 bonded: ¤% increased stun buildup
1eaa009-1 ¤% reduced deflection rating
1eaa0091 ¤% increased deflection rating
1egs0zn-2 ¤% reduced number of expedition explosives
1egs0zn2 ¤% increased number of expedition explosives
1ek2dv9-5 allies in your presence have ¤% reduced critical damage bonus
1ek2dv95 allies in your presence have ¤% increased critical damage bonus
1f1xv4z-1 ¤% reduced block chance while your companion is in your presence
1f1xv4z1 ¤% increased block chance while your companion is in your presence
1f4n98o-1 minions have ¤% reduced attack and cast speed
1f4n98o1 minions have ¤% increased attack and cast speed
1f9yz8q2 ¤% to all resistances for each corrupted item equipped
1fb7nhv1 add ¤% of maximum energy shield to your stun threshold
1fe8yod-1 ¤% reduced movement speed while sprinting
1fe8yod1 ¤% increased movement speed while sprinting
1fhcxca2 ¤% chance for lightning skills to chain an additional time
1fpikpw1 bonded: ¤% increased parry range
1fqsh0n1 your speed is unaffected by slows while sprinting
1ft48lw1 can roll chronomancy modifiers
1fud9ek1 bonded: regenerate ¤% of maximum energy shield per second
1fwk82a-4 ¤% reduced tablets found in area
1fwk82a4 ¤% increased quantity of tablets found
1fwk82a4 ¤% increased tablets found in area
1fxeq7q4 when stealing ¤, instead gain a random abyss modifier for ¤ seconds
1fzt38l-1 ¤% reduced glory generation
1fzt38l1 ¤% increased glory generation
1g0e15n1 bonded: ¤% increased magnitude of bleeding on you
1g0xce91 mana recovery from regeneration is also applied to runic ward
1g2askb1 ¤ to level of all nova skill gems
1g4cvqk-1 ¤% reduced damage per each different companion in your presence
1g4cvqk1 ¤% increased damage per each different companion in your presence
1g6k7lz1 bonded: ¤ to level of all minion skills
1gcyf2k2 adds ritual altars to a map ¤ use remaining
1gcyf2k2 adds ritual altars to a map ¤ uses remaining
1gdiwkk-3 ¤% reduced magnitude of bleeding you inflict
1gdiwkk3 ¤% increased magnitude of bleeding you inflict
1gi4uvi-1 ¤% reduced energy shield from equipped focus
1gi4uvi1 ¤% increased energy shield from equipped focus
1gierxl-5 ¤% reduced quantity of gold dropped by slain enemies
1gierxl5 ¤% increased quantity of gold dropped by slain enemies
1gjlua61 other idols socketed in this item gain the benefits of their bonded modifiers
1gmwm1c2 ¤ prefix modifier allowed
1gmwm1c2 ¤ prefix modifiers allowed
1gn10102 repeatable attacks have ¤% chance to repeat an additional time
1gs4hkh-2 offering skills have ¤% reduced buff effect
1gs4hkh2 offering skills have ¤% increased buff effect
1gvnw4-1 ¤% reduced evasion rating when on full life
1gvnw41 ¤% increased evasion rating when on full life
1gw3r191 raven-touched
1gzhpuy-1 ¤% reduced attack speed if you have blocked recently
1gzhpuy1 ¤% increased attack speed if you have blocked recently
1hdk8hs1 bonded: remnants you create have ¤% increased effect
1hh79i3-4 ¤% reduced weapon swap speed
1hh79i34 ¤% increased weapon swap speed
1hkzzsn2 excavated chests have a ¤% chance to contain twice as many items
1hl9yz1 adds ¤ to ¤ lightning damage against shocked enemies
1hvgup81 when you generate an endurance charge, allies in your presence generate that charge instead
1hxzq0y7 ¤ to dexterity
1i0quwj1 bonded: ¤% increased thorns damage
1i1um341 ¤ to level of all grenade skill gems
1i7puje1 gain ¤% of damage as extra lightning damage
1iceget1 bonded: storm skills have ¤ to limit
1ieoftm-2 ¤% reduced expedition explosive radius
1ieoftm2 ¤% increased expedition explosive radius
1ieoftm2 ¤% increased expedition explosive radius in map
1ifx7lm1 bonded: ¤% chance for charms you use to not consume charges
1ige7i91 gain ¤ rage when hit by an enemy
1ihf6ek1 bonded: ¤% to lightning resistance
1ikcggz7 ¤ to maximum life
1ipl5ay1 bonded: adds ¤ to ¤ fire damage to attacks
1ir5h382 used when you take chaos damage from a hit
1irnpkz1 bonded: ¤% increased critical hit chance while shapeshifted
1it3reu2 ignites you inflict spread to other enemies that stay within ¤ metres for ¤ seconds
1ixm1dh-4 ¤% reduced armour and energy shield
1ixm1dh4 ¤% increased armour and energy shield
1iz407b2 your sand disks deal ¤% more damage against frozen enemies
1j057rm3 ¤ life regeneration per second
1j0q1cq2 every second, gain a verisium infusion
1j0q1cq2 every ¤ seconds, gain a verisium infusion
1j2arhk1 allies in your presence share charges with you
1j3c73n1 bonded: ¤% increased amount of life leeched
1j6b08x2 ¤ to maximum runic ward
1j6p5265 adds ¤ to ¤ lightning damage
1jf5eyo1 bonded: ¤% to chaos resistance
1jgq57j1 when you generate a frenzy charge, allies in your presence generate that charge instead
1jm4qxn3 ¤% of armour also applies to elemental damage
1jqggo0-1 enemies you critically hit get ¤% reduced life regeneration rate for ¤ seconds
1jqggo01 enemies you critically hit get ¤% increased life regeneration rate for ¤ seconds
1jr22cn4 unique monsters have ¤ additional rare modifier
1jr22cn4 unique monsters have ¤ additional rare modifiers
1jr22cn4 unique monsters in your maps have ¤ additional rare modifier
1jr22cn4 unique monsters in your maps have ¤ additional rare modifiers
1jrwwd37 ¤% to fire resistance
1js97ka1 bonded: remnants can be collected from ¤% further away
1jt21vz1 bonded: ¤% increased ignite duration on enemies
1ju5vpm2 empowers the map boss of a map ¤ use remaining
1ju5vpm2 empowers the map boss of a map ¤ uses remaining
1jv3v4y-5 ¤% reduced skill effect duration
1jv3v4y5 ¤% increased skill effect duration
1jvk1uf1 bonded: ¤% increased exposure effect
1k4fhrv-1 ¤% reduced movement speed when on full life
1k4fhrv1 ¤% increased movement speed when on full life
1k557mb2 trap rearm time is ¤ second
1k557mb2 trap rearm time is ¤ seconds
1k6q23d2 gains ¤ to ¤ added chaos damage per rage
1k7bjtd-2 ¤% reduced projectile range
1k7bjtd2 ¤% increased projectile range
1k7jtkn5 gain ¤% of damage as extra chaos damage
1kcy1f1-1 ¤% reduced effect of curses on you
1kcy1f11 ¤% increased effect of curses on you
1kdeanm2 runic ward recovery can overflow maximum runic ward
1kfsa411 bonded: ¤% increased damage while shapeshifted
1kh2y0d1 bonded: ¤% increased attack speed
1kitf5h-4 your hits treat cold resistance as ¤% higher than actual value
1kitf5h4 damage penetrates ¤% cold resistance
1kkxtmc2 hits have ¤% chance to refresh bleeding duration
1kpac01 bonded: ¤% increased damage for each type of elemental ailment on enemy
1kpvbme4 immune to maim
1kq5in51 off-hand hits inflict runefather's challenge
1ktnl9n1 bonded: ¤% increased spirit reservation efficiency
1kwzbx62 ¤% to fire and lightning resistances
1kx2jdx1 ¤ physical damage taken from attack hits
1kyuqd21 gain ¤ druidic prowess when you heavy stun a rare or unique enemy
1l1823m1 bonded: ¤% to cold resistance
1l1qql01 bonded: minions have ¤% increased area of effect
1l963e62 snares targets hit
1lfz7pt1 lose ¤% of maximum life per second while sprinting
1lhha0f1 bonded: damage blocked is recouped as mana
1ljyixi-2 charms applied to you have ¤% reduced effect
1ljyixi2 charms applied to you have ¤% increased effect
1llabzv1 remnants can be collected from ¤% further away
1lmoaxp1 ¤ to armour
1lp1v41 bonded: ¤% increased bleeding duration
1lpq50y3 ¤ to maximum energy shield
1lry5gi1 bonded: sword skills used from ready stance have ¤% chance to be echoed
1lsdgjq1 bonded: ¤% increased thorns critical damage bonus
1m4vie91 recover ¤% of maximum runic ward when one of your reviving minions is killed
1ma0pxt-1 ¤% reduced armour, evasion and energy shield
1ma0pxt1 ¤% increased armour, evasion and energy shield
1mfhv131 bonded: ¤ to evasion rating
1mifibs1 gain an additional power charge when you gain a power charge
1mifibs1 ¤% chance when you gain a power charge to gain an additional power charge
1miz8hh1 on hitting an enemy, gains maximum added lightning damage equal to the enemy's power for ¤ seconds, up to a total of ¤
1mlgmde1 bonded: ¤ to spirit
1mm1b7l2 ¤% of spell mana cost converted to life cost
1mmhdjs-3 ¤% reduced elemental ailment threshold
1mmhdjs3 ¤% increased elemental ailment threshold
1mquldz3 prevent ¤% of damage from deflected hits
1mquldz3 ¤% to amount of damage prevented by deflection
1mtn3o7-4 ¤% reduced critical damage bonus
1mtn3o74 ¤% increased critical damage bonus
1muaogw1 gain ¤% of damage as extra damage of a random element per rune socketed in equipped items
1mxf9a1 pain attunement
1n1y2af1 increases and reductions to life regeneration rate also apply to mana regeneration rate
1naqee7-3 ¤% reduced charm charges gained
1naqee73 ¤% increased charm charges gained
1nc0mp12 physical damage with hits is lucky
1nhgyn9-2 ready stance has ¤% less movement speed penalty
1nhgyn92 ready stance has ¤% more movement speed penalty
1ntouhp1 ¤% to maximum block chance if you've blocked a hit with a blocking skill recently
1ntv7vw1 gain ¤% of damage as extra damage of a random element
1nzgbsc2 ¤% of lightning damage converted to cold damage
1o3umyp1 bonded: ¤% increased maximum runic ward
1o6qams-4 ¤% reduced attribute requirements
1o6qams4 ¤% increased attribute requirements
1o6t3hf-1 ¤% reduced movement speed while sprinting per persistent minion
1o6t3hf1 ¤% increased movement speed while sprinting per persistent minion
1oaqc0j2 intimidate enemies in your presence on kill
1oaqc0j2 ¤% chance to intimidate enemies in your presence on kill
1odpfvv-4 debuffs you inflict have ¤% reduced slow magnitude
1odpfvv4 debuffs you inflict have ¤% increased slow magnitude
1ogjtz81 ¤% to quality of all skills
1ol6mc32 cannot load or fire ammunition
1on74wl-1 ¤% reduced experience gain
1on74wl1 ¤% increased experience gain
1onm7f-5 ¤% reduced presence area of effect
1onm7f5 ¤% increased presence area of effect
1os6ftp3 strikes deal splash damage
1osogxp7 ¤% to maximum cold resistance
1osx0kc2 used when you start bleeding
1ouaf0t1 attacks with this weapon have ¤% chance to inflict exposure
1ouaf0t1 attacks with this weapon inflict exposure
1oz55e31 stun threshold is doubled while blocking
1p1wojd-2 ¤% reduced damage taken
1p1wojd2 ¤% increased damage taken
1p4frw0-7 lose ¤ life per enemy killed
1p4frw07 gain ¤ life per enemy killed
1p6jxhk2 used when you become shocked
1pkevu2-2 ammunition skills load ¤% reduced number of bolts
1pkevu22 ammunition skills load ¤% increased number of bolts
1plr27i1 bonded: ¤% increased area of effect for attacks
1pqgjiv4 rare monsters have a ¤% surpassing chance to have an additional modifier
1pqgjiv4 rare monsters in map have a ¤% surpassing chance to have an additional modifier
1pqgjiv4 rare monsters in your maps have a ¤% surpassing chance to have an additional modifier
1pqsdk1 rolls only the minimum or maximum damage value for physical damage
1prib0j1 adds ¤ to ¤ cold damage against chilled enemies
1ptlfs1 bonded: ¤% more runic ward regeneration rate per ¤% of maximum runic ward lost from hits recently, up to ¤% more
1ptq6rt1 bonded: adds ¤ to ¤ physical damage to attacks
1pvv11 bonded: add ¤% of maximum energy shield to your ailment threshold
1pwelur-1 minions deal ¤% reduced damage with command skills
1pwelur1 minions deal ¤% increased damage with command skills
1pxxoa11 bonded: ¤% increased maximum energy shield if you've consumed a power charge recently
1q6emr8-1 ¤% reduced projectile speed
1q6emr81 ¤% increased projectile speed
1qdgonf4 ¤% additional physical damage reduction
1qg502t2 bejewelled
1qiwbpi-4 ¤% reduced freeze threshold
1qiwbpi4 ¤% increased freeze threshold
1qnnuxb1 bonded: ¤% to maximum lightning resistance
1qplkd9-7 ¤% reduced ignite magnitude
1qplkd97 ¤% increased ignite magnitude
1qq9pvl1 bonded: plants have a ¤% chance to immediately overgrow when they enter your presence for the first time
1qqch6y4 map has ¤% increased number of rare monsters
1qqch6y4 ¤% increased rare monsters
1qv22lr-1 ¤% reduced effect of shock on you
1qv22lr1 ¤% increased effect of shock on you
1r2tged1 all damage taken bypasses runic ward
1r42onh1 bonded: gain ¤ rage on melee hit
1r8bb5z1 bonded: ¤% increased damage against immobilised enemies
1r8xkz5-1 ¤% reduced curse duration
1r8xkz51 ¤% increased curse duration
1rajsjr1 bonded: gain ¤% of damage as extra chaos damage
1rbbd6q2 bleeding you inflict deals damage ¤% faster
1rfm04u1 bonded: ¤% increased damage while your companion is in your presence
1rg6lul-4 ¤% reduced stack size of simulacrum splinters found in area
1rg6lul-4 ¤% reduced stack size of simulacrum splinters found in map
1rg6lul-4 ¤% reduced stack size of simulacrum splinters found in your maps
1rg6lul4 ¤% increased stack size of simulacrum splinters found in area
1rg6lul4 ¤% increased stack size of simulacrum splinters found in map
1rg6lul4 ¤% increased stack size of simulacrum splinters found in your maps
1rgl33g1 bonded: ¤% increased attack speed while missing runic ward
1rgvdov1 minions have ¤% to chaos resistance
1rjuvlb1 bonded: ¤% increased movement speed while sprinting
1rn105d1 physical damage from hits also contributes to shock chance
1rok0u11 allies in your presence have ¤% to all elemental resistances
1rqrq461 bonded: ¤% increased area of effect of curses
1rr3xdr2 used when you take fire damage from a hit
1rr6dqt-3 hits against you have ¤% increased critical damage bonus
1rr6dqt3 hits against you have ¤% reduced critical damage bonus
1rw44fi2 gain ¤ tailwind when you enter stealth
1rwc4ja1 gain guard equal to ¤% of maximum life for ¤ seconds on taking savage hit
1rz51uv2 damage of ambushing hits with this weapon is lucky
1s2axmo4 map has ¤% increased magic monsters
1s2axmo4 ¤% increased magic monsters
1s5goa92 adds a mirror of delirium to a map ¤ use remaining
1s5goa92 adds a mirror of delirium to a map ¤ uses remaining
1s99puc7 bow attacks fire an additional arrow
1s99puc7 bow attacks fire ¤ additional arrows
1s9en2p5 always poison on hit with this weapon
1s9en2p5 ¤% chance to poison on hit with this weapon
1sczt7a1 bonded: ¤% increased magnitude of non-damaging ailments you inflict
1sgo26f1 ¤% of armour also applies to fire damage
1sh5xrg1 bonded: ¤% increased quantity of gold dropped by slain enemies
1sk1rwf1 gain armour equal to ¤% of life lost from hits in the past ¤ seconds
1snqde11 bonded: ¤% chance when collecting an elemental infusion to gain an additional elemental infusion of the same type
1ssddyu-7 ¤% reduced rarity of items found
1ssddyu7 ¤% increased rarity of items found
1tc6jsf2 your strikes are vampirically boosted once every ¤ seconds
1tejpnl2 always poison on hit with attacks
1tejpnl2 ¤% chance to poison on hit with attacks
1tj1dci-1 ¤% reduced fire damage
1tj1dci1 ¤% increased fire damage
1tnh1hv1 bonded: warcry skills have ¤% increased area of effect
1toynpi1 ¤% of armour also applies to chaos damage
1tpso8x-1 ¤% reduced withered magnitude
1tpso8x1 ¤% increased withered magnitude
1tubt1k7 ¤ to spirit
1twhi66-5 ¤% reduced spirit
1twhi665 ¤% increased spirit
1tx2ytg-1 ¤% reduced pin duration
1tx2ytg1 ¤% increased pin duration
1txl16g1 bonded: ¤ to maximum frenzy charges
1u65kzu2 skills which throw traps have ¤ cooldown use
1u65kzu2 skills which throw traps have ¤ cooldown uses
1u7vusi-2 ¤% reduced chaos damage for each corrupted item equipped
1u7vusi2 ¤% increased chaos damage for each corrupted item equipped
1ubnj552 used when you kill a rare or unique enemy
1ubuqx21 allies in your presence regenerate ¤ life per second
1ud7s1b1 bonded: banner skills have ¤% increased aura magnitudes
1uesp0y-4 ¤% reduced energy shield
1uesp0y4 ¤% increased energy shield
1ugy9m01 bonded: damage penetrates ¤% lightning resistance
1uncsxp4 when stealing ¤, instead become possessed by a random azmerian spirit for ¤ seconds
1uueybg2 adds irradiated to a map ¤ use remaining
1uueybg2 adds irradiated to a map ¤ uses remaining
1uuse2n1 bonded: ¤% to maximum cold resistance
1v0h84t1 ¤ to maximum energy shield
1v4cv1u1 bonded: invocated spells have ¤% chance to consume half as much energy
1v4fmzq1 you have no critical damage bonus
1v7fwew-1 ¤% reduced spell damage while your companion is in your presence
1v7fwew1 ¤% increased spell damage while your companion is in your presence
1v7u4bv1 attacks with this weapon penetrate ¤% elemental resistances
1v8rggo-1 ¤% reduced skill effect duration for plant skills
1v8rggo1 ¤% increased skill effect duration for plant skills
1vfuc9k2 has ¤ socket
1vfuc9k2 has ¤ sockets
1vhdj6c7 ¤ to strength
1viab3v5 projectiles have ¤% chance to chain an additional time from terrain
1vqggh55 ¤% to maximum fire resistance
1vqorth1 bonded: minions have ¤% increased maximum life
1vrdh8u2 ¤ to maximum number of elemental infusions
1vx6i841 bonded: ¤% increased movement speed
1vy1xab1 bonded: ¤% of damage from hits is taken from your damageable companion's life before you
1vzo9j11 bonded: ¤ to level of all lightning skills
1w00z7r1 enemies which are on full life cannot evade your hits
1w8n0nk2 always hits
1wa9tfk1 bonded: ¤% increased elemental ailment threshold
1watg1x1 bonded: ¤% increased endurance, frenzy and power charge duration
1wooqko1 bonded: gain ¤% of damage as extra cold damage
1wsybm32 area contains ¤ additional chest marker
1wsybm32 area contains ¤ additional chest markers
1wsybm32 expedition encounters in your maps contain ¤ additional chest marker
1wsybm32 expedition encounters in your maps contain ¤ additional chest markers
1wxtfng1 bonded: ¤% increased life and mana recovery from flasks
1wydcu7-3 ¤% reduced maximum life for each corrupted item equipped
1wydcu73 ¤% increased maximum life for each corrupted item equipped
1x84c0e1 after spending ¤ mana your next plant skill will be overgrown
1xei3q92 rallies for ¤% of weapon damage
1xfld92 immune to curses
1xgu6ha1 companions in your presence gain ¤% of damage as extra damage of a random element
1xqynme1 ¤% of chaos damage from hits taken as damage of a random element
1xs8bei-2 ¤% reduced quantity of artifacts dropped by monsters
1xs8bei-2 ¤% reduced quantity of artifacts dropped by monsters in your maps
1xs8bei-2 ¤% reduced quantity of expedition artifacts dropped by monsters in map
1xs8bei2 ¤% increased quantity of artifacts dropped by monsters
1xs8bei2 ¤% increased quantity of artifacts dropped by monsters in your maps
1xs8bei2 ¤% increased quantity of expedition artifacts dropped by monsters in map
1xshudw7 ¤% to cold resistance
1xt5uk81 bonded: ¤% increased critical damage bonus
1xvbk051 bonded: ¤% increased endurance charge duration
1xw4kt11 if you would gain a power charge, allies in your presence gain that charge instead
1xw5wka4 ¤ to level of all chaos spell skills
1y2cbhe-5 meta skills gain ¤% reduced energy
1y2cbhe5 meta skills gain ¤% increased energy
1yceang1 ¤% chance to block
1ycqlwx1 bonded: meta skills have ¤% increased reservation efficiency
1yfci651 deal ¤% increased damage with hits to rare or unique enemies for each second they've ever been in your presence, up to a maximum of ¤%
1yfeyb21 build an additional combo on hit
1yfeyb21 ¤% chance to build an additional combo on hit
1yiy7e02 skills generate ¤ glory when you warcry
1ykmrsz1 bonded: ¤% increased effects of rage
1ymgdoy2 breaks ¤ armour on critical hit
1yobcye-2 ¤% reduced maximum runic ward
1yobcye2 ¤% increased maximum runic ward
1yqw09a2 ¤% to cold and lightning resistances
1ytz6gh1 increases and reductions to movement speed also apply to energy shield recharge rate
1yu8a914 ¤ to level of all skills
1z1sp71 banners also grant ¤% of life regenerated per second to affected targets
21wkqe1 ¤ to level of all spell skills
22c5tk-4 ¤% reduced evasion rating
22c5tk4 ¤% increased evasion rating
259pif1 bonded: minions have ¤% additional physical damage reduction
25c0ks2 can roll ring modifiers
2adu0f1 ¤% to chaos resistance for each corrupted item equipped
2aeld23 traps have ¤% surpassing chance to rearm
2e2log1 bonded: ¤% increased skill speed while shapeshifted
2ff534 ¤ to maximum frenzy charges
2jjzl9-1 ¤% reduced area of effect of curses
2jjzl91 ¤% increased area of effect of curses
2kpym01 bonded: ¤% increased glory generation
2ogzso1 ¤% increased energy shield recharge rate per ¤ maximum runic ward
2qoits1 bonded: ¤% increased slowing potency of debuffs on you
31fq5l1 ¤ to stun and ailment threshold
32hmlp5 charms gain ¤ charge per second
32hmlp5 charms gain ¤ charges per second
3bpdr01 bonded: ¤% increased archon buff duration
3bv9iw1 can roll marksman modifiers
3h2h83-5 ¤% reduced attack speed
3h2h835 ¤% increased attack speed
3lkz6j1 bonded: ¤% increased curse magnitudes
3r5e131 companions gain onslaught for ¤ second on hitting your marked targets
3r5e131 companions gain onslaught for ¤ seconds on hitting your marked targets
3rdfa5-1 ¤% reduced movement speed penalty while readied
3rdfa51 ¤% increased movement speed penalty while readied
3rgdzy1 bonded: ¤% increased chaos damage
3rgm3j5 ¤ to maximum power charges
3uazib1 bonded: ¤% increased cooldown recovery rate
3vhsgk-1 companions deal ¤% reduced damage
3vhsgk1 companions deal ¤% increased damage
3yigvt-2 ¤% reduced stun buildup
3yigvt2 ¤% increased stun buildup
40v2a21 bonded: ¤ to level of all attack skills
47sive2 catalysts can be applied to this item
49oeew1 ¤ metre to dodge roll distance
49oeew1 ¤ metres to dodge roll distance
4a6bf7-1 alternating every ¤ seconds: take ¤% less damage from hits take ¤% less damage over time
4a6bf71 alternating every ¤ seconds: take ¤% more damage from hits take ¤% more damage over time
4cjulq1 allies in your presence deal ¤ to ¤ added attack chaos damage
4cvm76-1 ¤% reduced cost efficiency
4cvm761 ¤% increased cost efficiency
4dmisg1 bonded: ¤% of damage taken recouped as life
4fakwp1 spell damage penetrates ¤% of enemy elemental resistances while on low runic ward
4k0waw3 maximum quality is ¤%
4n01l51 ¤ to maximum mana per ¤ item energy shield on equipped helmet
4n51t6-5 ¤% reduced area of effect
4n51t65 ¤% increased area of effect
4ohh4s-1 ¤ to deflection rating per ¤ maximum runic ward
4ohh4s1 ¤ to deflection rating per ¤ maximum runic ward
4s44ps2 breaks ¤ armour on hit
4s50se-5 allies in your presence have ¤% reduced cast speed
4s50se5 allies in your presence have ¤% increased cast speed
4utoqn-5 ¤% reduced chance to shock
4utoqn5 ¤% increased chance to shock
4uxutr1 when you stop sprinting, gain guard equal to ¤% of maximum life per second spent sprinting, up to a maximum of ¤%, for ¤ seconds
554nab-1 ¤% reduced life cost efficiency
554nab1 ¤% increased life cost efficiency
580i54-1 aura skills have ¤% reduced magnitudes
580i541 aura skills have ¤% increased magnitudes
5eo09j1 iron reflexes
5flsjx7 ¤ to intelligence
5gsf6p-1 ¤% reduced immobilisation buildup
5gsf6p1 ¤% increased immobilisation buildup
5gx444 ¤ to level of all melee skills
5hi5la1 cannot be ignited
5ryxb82 rain skills fire an additional projectile
5ryxb82 rain skills fire ¤ additional projectiles
5tljgg1 every rage also grants ¤% increased stun threshold
671t3s2 impaling hits with this weapon impale ¤ time
671t3s2 impaling hits with this weapon impale ¤ times
693y21 bonded: ¤ to maximum rage
6e8r561 gain ¤% of maximum life as extra maximum runic ward
6eo6ik-5 ¤% reduced elemental damage with attacks
6eo6ik5 ¤% increased elemental damage with attacks
6k2gr1 warcries explode corpses dealing ¤% of their life as physical damage
6r3c3w1 bonded: ¤% to maximum fire resistance
6tki4b-1 ¤% less attack damage
6tki4b1 ¤% more attack damage
71r3ts1 each runic inscription from your curse skills causes you to regenerate mana per second equal to ¤% of that skill's mana cost
77gu2x2 ambushing hits with this weapon are corrupting
77gu2x2 ambushing hits with this weapon inflict corrupted blood on hit equal to ¤% of damage dealt
7dj8r31 regenerate ¤% of maximum life per second if you have used a command skill recently
7go2gv1 bonded: ¤ to maximum number of elemental infusions
7ko5fi1 bonded: ¤% increased global armour, evasion and energy shield
7kxxhh3 ¤% of damage is taken from mana before life
7n35rk2 ¤% of flask recovery applied instantly
7pvvys1 bonded: ¤% increased stun threshold
7tbrbg4 ¤% of damage taken recouped as mana
7tv8s3-7 ¤% reduced freeze buildup
7tv8s37 ¤% increased freeze buildup
7wb8bt1 bonded: ¤% increased block chance
7y954q4 ¤% to maximum block chance
8bn8hm1 bonded: add ¤% of maximum energy shield to your stun threshold
8eg6tw4 when stealing ¤, instead gain a random runic modifier for ¤ seconds
8j3rmj2 strikes are ancestrally boosted, no more than once every ¤ seconds
8kkt981 ¤% to critical hit chance
8kr4xn2 gain ¤ tailwind after expending a total of ¤ combo
8rlthz-2 skills used while readied have ¤% reduced area of effect
8rlthz2 skills used while readied have ¤% increased area of effect
8t9u4c1 bonded: ¤% increased mana cost efficiency while on low mana
8unkgb-2 ¤% reduced projectile speed with this weapon
8unkgb2 ¤% increased projectile speed with this weapon
8ww8g91 grenades activate a second time
8ww8g91 grenades have ¤% chance to activate a second time
8xwyvm1 minions in your presence have onslaught while you are on low runic ward
8yu5g51 bonded: ¤% increased warcry cooldown recovery rate
92dsxe-6 ¤% reduced melee strike range with this weapon
92dsxe6 ¤% increased melee strike range with this weapon
9593qz-1 ¤% reduced mana cost efficiency of command skills
9593qz1 ¤% increased mana cost efficiency of command skills
96dfcc1 ¤ charm slot
96dfcc1 ¤ charm slots
9d179h1 attacks with this weapon have added cold damage equal to ¤% to ¤% of maximum mana
9ey2kz2 ¤% to all maximum resistances
9odauo2 used when you become ignited
9pepj9-2 ¤% less ignite duration
9pepj92 ¤% more ignite duration
9pqp6j-1 ¤% reduced critical hit chance
9pqp6j1 ¤% increased critical hit chance
9qu3zr1 bonded: curse zones erupt after ¤% increased delay
9rxfxg4 ¤ to level of all fire spell skills
9tz7qe1 remove a damaging ailment when you use a command skill
9vose71 bonded: ¤% increased stun buildup while shapeshifted
9ymcaw1 transforms all cold and lightning modifiers on the item into equivalent fire modifiers
a3imkh1 ¤ to spirit per ¤ levels
ac2xzn-3 ¤% reduced accuracy rating
ac2xzn3 ¤% increased accuracy rating
acl6xu1 bonded: ¤% increased block chance per ¤ total item armour on equipped armour items
acll2i-2 bow rain skills fire ¤% reduced number of projectiles
acll2i2 bow rain skills fire ¤% increased number of projectiles
adi2501 adds ¤ to ¤ fire damage to attacks against ignited enemies
agpvym1 allies in your presence have ¤% increased movement speed
aidqdk1 bonded: gain ¤% of damage as extra physical damage
anoxts-2 ¤% reduced flask charges used
anoxts2 ¤% increased flask charges used
aqeuzv-1 ¤% reduced movement speed when on low life
aqeuzv1 ¤% increased movement speed when on low life
aszqkq1 ¤ to level of all wind skill gems
b0kcgk-1 companions have ¤% reduced attack speed
b0kcgk1 companions have ¤% increased attack speed
b2chmx3 leeches ¤% of physical damage as mana
b5d6sk1 bonded: ¤% increased attack damage while shapeshifted
b82pfi1 bonded: ¤% increased blind effect
b8w7yb-6 ¤% reduced stun threshold
b8w7yb6 ¤% increased stun threshold
b9nb67-3 ¤% reduced attack speed
b9nb673 ¤% increased attack speed
bd450v1 ¤ to accuracy rating per ¤ item evasion rating on equipped helmet
bfyiii1 ¤ to accuracy rating
bndxmr-1 ¤% reduced effect of socketed runes
bndxmr1 ¤% increased effect of socketed runes
bp79tq4 leech ¤% of physical attack damage as mana
bps22l1 bonded: ¤% increased global physical damage
bqf86u5 adds ¤ to ¤ fire damage
bs8isx-2 ¤% reduced effect of your mark skills
bs8isx2 ¤% increased effect of your mark skills
bvuwz13 ¤ suffix modifier allowed
bvuwz13 ¤ suffix modifiers allowed
bx9um64 you cannot be hindered
c0u8ha2 cold damage also contributes to bleeding magnitude
c3giqk1 gain ¤% of damage as extra damage of all elements
c3oluk3 flasks gain ¤ charges per second
c6rrkn-2 ¤% reduced chaos damage
c6rrkn2 ¤% increased chaos damage
c6rzce1 bonded: companions deal ¤% increased damage
c7bxxu-5 ¤% reduced critical hit chance for spells
c7bxxu5 ¤% increased critical hit chance for spells
cesskc1 bonded: companions have ¤% increased maximum life
cforv5-1 ¤% reduced stun threshold if you've been stunned recently
cforv51 ¤% increased stun threshold if you've been stunned recently
ciq7sh1 ¤ to ¤ lightning thorns damage
cm16hh-4 lose ¤ life when you block
cm16hh4 ¤ life gained when you block
cm4m7n-1 ¤% less mana regeneration rate
cm4m7n1 ¤% more mana regeneration rate
cmjpqy1 bonded: ¤% increased charm charges gained
cppm8y1 bonded: ¤% increased effect of consecrated ground you create
cpx44z1 causes double stun buildup
cq976u1 bonded: ¤ maximum life per level
cqqrjc1 bonded: loads an additional bolt
cqu6st-1 minions have ¤% reduced maximum life
cqu6st1 minions have ¤% increased maximum life
csus363 ¤ to maximum runic ward
cu6j7g1 ¤ to level of all herald skill gems
cxpx79-1 ¤% reduced magnitude of non-damaging ailments you inflict
cxpx791 ¤% increased magnitude of non-damaging ailments you inflict
d1tj9w-7 ¤% reduced mana regeneration rate
d1tj9w7 ¤% increased mana regeneration rate
d3hrnd-7 causes ¤% reduced stun buildup
d3hrnd7 causes ¤% increased stun buildup
daivxb7 ¤ to accuracy rating
dbgcgw1 ¤ to level of all curse skills
dch3c51 bonded: every rage also grants ¤% increased spell damage
ddslak2 ¤ to armour
dhtblv2 aimed shot
djh9q9-4 your hits treat lightning resistance as ¤% higher than actual value
djh9q94 damage penetrates ¤% lightning resistance
djjdoa-3 ¤% reduced parried debuff magnitude
djjdoa3 ¤% increased parried debuff magnitude
dkrkwh-1 lose ¤ mana per enemy hit with attacks
dkrkwh1 gain ¤ mana per enemy hit with attacks
dky1rb-2 ¤% reduced life recovery from flasks
dky1rb2 ¤% increased life recovery from flasks
dmupes2 purifies on killing blow
dmupes2 ¤% chance to purify on killing blow
do6qfv1 bonded: ¤% of armour also applies to elemental damage while shapeshifted
doiog91 bonded: ¤ to maximum energy shield
dq98e1-1 ¤% reduced runic ward
dq98e11 ¤% increased runic ward
dr37pd1 bonded: ¤% increased guard gained
dskrj31 bonded: minions have ¤% increased movement speed
duagfv7 regenerate ¤% of maximum life per second
dvqq9v1 bonded: minions revive ¤% faster
e2aao72 bolts pierce ¤ additional target
e2aao72 bolts pierce ¤ additional targets
e2y2c91 bonded: ¤% increased armour if you haven't dodge rolled recently
e7dyga1 bonded: allies in your presence gain ¤% of damage as extra chaos damage
e7h6tx1 bonded: attacks have ¤% to critical hit chance
e7p1gw1 bonded: ¤% to maximum block chance
eaowvp1 bonded: temporary minion skills have ¤ to limit of minions summoned
ei1jma1 cannot be frozen
epm7ag1 minions take ¤% of physical damage as lightning damage
epqqf92 ¤% of blood loss on enemies leeched as life on killing blow
ewfpu91 bonded: minions have ¤% to all elemental resistances
ewmrjn1 gain ¤ endurance charge on reaching low life, only once every ¤ seconds
f4xatw-1 ¤% reduced thorns critical hit chance
f4xatw1 ¤% increased thorns critical hit chance
f584i21 ¤ to stun threshold
f8qz541 bonded: ¤ to maximum power charges
fa9ydj-7 ¤% reduced slowing potency of debuffs on you
fa9ydj7 ¤% increased slowing potency of debuffs on you
fcoob1 enemies have no critical damage bonus for ¤ seconds after you blind them
fgzerj-1 critical hit chance is unlucky against parried enemies
fgzerj1 critical hit chance is lucky against parried enemies
fjjvkm1 recover ¤% of maximum life for each endurance charge consumed
fln47m1 bonded: ¤ to strength
frebxk1 bonded: ¤% to all elemental resistances
fsy2eg2 maintain ready stance when you parry
fus6ob2 grants ¤ additional skill slot
fus6ob2 grants ¤ additional skill slots
fwyg1h2 ¤ to maximum sockets
fzthvd-1 ¤% to amount of damage prevented by deflection if you haven't deflected a hit recently
fzthvd1 prevent ¤% of damage from deflected hits if you've deflected no hits recently
g1lrop1 bonded: ¤% increased impale magnitude
g1n1ag-5 ¤% reduced skill speed
g1n1ag5 ¤% increased skill speed
g52t8s1 bonded: archon recovery period expires ¤% faster
g9p61o-3 ¤% reduced maximum life
g9p61o3 ¤% increased maximum life
gbgc1d1 bonded: ¤% increased life recovery from flasks
gdxlsf1 every rage also grants ¤ life regeneration per second
ggf95n1 ¤ to maximum mana per ¤ item armour on equipped helmet
gilv3h1 runic influx
gjtbcr2 cannot be light stunned
glrg2u-7 ¤% reduced cooldown recovery rate
glrg2u7 ¤% increased cooldown recovery rate
gnq6yv1 bonded: ¤% increased mana regeneration rate
gpcr1r2 ¤ to trap limit
gqdj7f5 ¤% to maximum lightning resistance
gvueqp-1 ¤% less maximum life
gvueqp1 ¤% more maximum life
h0eavy2 projectile attacks chain an additional time
h0eavy2 projectile attacks have ¤% chance to chain
h1brnu-1 lose ¤% of maximum mana on kill
h1brnu1 recover ¤% of maximum mana on kill
h1lqi94 when stealing ¤, instead gain a random rare monster modifier for ¤ seconds
h5insd5 adds ¤ to ¤ cold damage
h6vwp21 bonded: ¤% increased effect of fully broken armour
hd7eje7 ¤ to maximum mana
hdo31e2 has no accuracy penalty from range
hign9n2 temporary minion skills have ¤ to limit of minions summoned
hkefp71 ¤ to level of all storm skill gems
hketa4-4 ¤% reduced armour
hketa44 ¤% increased armour
hrc9rr1 ¤ to spirit per idol socketed in your equipment
hu31y72 ¤ to level of all cold skills
hu5i1m1 ¤ to level of all hazard skill gems
hx3mmv1 bonded: break ¤% increased armour
i2qina1 ¤% of melee physical damage taken reflected to attacker
i8jia34 life flasks gain ¤ charges per second
i8rx52 you can apply an additional curse
i8rx52 you can apply one fewer curse
i8rx52 you can apply ¤ additional curses
iej0ed1 bonded: ¤% increased immobilisation buildup
ik56ic1 bonded: ¤ to maximum runic ward
iql3oc2 you are immune to bleeding
iro3ne1 bonded: ¤% to quality of all skills
it110d2 unblockable
izazq21 ¤ to level of all lightning skills
j0vucf1 ¤% of damage from hits is taken from your damageable companion's life before you
j4qyss2 parried debuff lasts for an additional ¤ second
j4qyss2 parried debuff lasts for an additional ¤ seconds
jjfobu3 ¤ to maximum rage
jrnuig1 ¤% increased energy shield from equipped body armour
jsz3p32 buried blades are ancestrally boosted
jt1fiu1 ¤ to armour per ¤ spirit
jyy2wj-2 ¤% reduced arrow speed
jyy2wj2 ¤% increased arrow speed
kbix3m1 gain an additional endurance charge when you gain an endurance charge
kbix3m1 ¤% chance when you gain an endurance charge to gain an additional endurance charge
kfzuom1 bonded: ¤% increased effect of archon buffs on you
kh7i9l-1 debuffs on you expire ¤% slower
kh7i9l1 debuffs on you expire ¤% faster
kon43q-1 allies in your presence have ¤% reduced critical hit chance
kon43q1 allies in your presence have ¤% increased critical hit chance
ksaq6x1 bonded: hits against you have ¤% reduced critical damage bonus
kv1rtg1 bonded: ¤ to dexterity
kw7wac4 when stealing ¤, instead gain a random shrine buff for ¤ seconds
l27p4o1 gain ¤ druidic prowess for every ¤ total rage spent
l5nt561 bonded: ¤% increased effect of non-damaging ailments on you
lcpggh1 ¤ to armour per strength
lhhnag1 bonded: ¤% increased reservation efficiency of herald skills
lom33g3 ¤% of damage taken from hits bypasses energy shield if energy shield is below half
loysba2 ignore all movement penalties from armour
lrcyfs-4 ¤% reduced thorns damage
lrcyfs4 ¤% increased thorns damage
lroezi-4 ¤% reduced warcry speed
lroezi4 ¤% increased warcry speed
lw3ipn1 when you generate a power charge, allies in your presence generate that charge instead
lw78351 bonded: ¤% increased attack damage against maimed enemies
m2dja51 bonded: ¤% increased arrow speed
m63u9e1 bonded: ¤% increased accuracy rating
m78c211 bonded: ¤% increased reservation efficiency of minion skills
mbtrzx1 bonded: ¤% faster curse activation
mdr4jt2 ambushing strikes are lunaris boosted
meabsv1 bonded: gain ¤ life per enemy killed
mmmssj-7 lose ¤ mana per enemy killed
mmmssj7 gain ¤ mana per enemy killed
mqfmko1 ¤% of physical damage prevented recouped as life
msaa1b1 bonded: gain finality for ¤ seconds per combo expended when using skills
mt9kzg3 ¤ to all attributes
muhshi-1 ¤% reduced magnitude of damaging ailments you inflict
muhshi1 ¤% increased magnitude of damaging ailments you inflict
mvabch-1 ¤% reduced deflection rating while moving
mvabch1 ¤% increased deflection rating while moving
mxcb0d1 bonded: ¤ to ¤ physical thorns damage
mzf9ck-2 ¤% reduced charm effect duration
mzf9ck2 ¤% increased charm effect duration
n0tstj-1 ¤% reduced armour and evasion rating while on low runic ward
n0tstj1 ¤% increased armour and evasion rating while on low runic ward
n35dgm1 bonded: ¤% increased runic ward regeneration rate if you've dealt a critical hit recently
n8etky1 bonded: ¤% to all maximum elemental resistances while on full runic ward
nd2p0v2 used when you become poisoned
nepe432 grants ¤% of this item's armour to allies in your presence
nf82o02 has ¤ charm slot
nf82o02 has ¤ charm slots
nfahwy-3 ¤% reduced spirit
nfahwy3 ¤% increased spirit
npmdc91 minions gain ¤% of their physical damage as extra lightning damage
nppdq71 transforms all fire and cold modifiers on the item into equivalent lightning modifiers
nq6y4p2 warcries empower an additional attack
nq6y4p2 warcries empower ¤ additional attacks
nr4k9v4 cannot be blinded
nu86b41 bonded: ¤% reduced shock duration on you
nv5sac-2 ¤% increased enemy stun threshold
nv5sac2 ¤% reduced enemy stun threshold
nw1vax7 ¤% of damage taken recouped as life
o05hfh2 bifurcates critical hits
o1hkl22 mark skills have ¤ to limit
o3n9kr1 bonded: ¤% surpassing chance for slam skills you use yourself to cause an aftershock
o49d232 this item gains bonuses from socketed items as though it was a helmet
o4ublx-2 ¤% reduced bleeding duration
o4ublx2 ¤% increased bleeding duration
o98u0x1 gain ¤ rage when critically hit by an enemy
ognkon1 bonded: ¤% of damage is taken from mana before life
ohkaji1 one of your persistent minions revives when an offering expires
oiigw91 bonded: fissure skills have ¤ to limit
or4c8e1 convert ¤% of requirements to dexterity
ouxniq2 crushes enemies on hit
oyhzf8-5 ¤% reduced physical damage
oyhzf85 no physical damage
oyhzf85 ¤% increased physical damage
ozfuhd2 attacks always maim on hit
ozfuhd2 attacks have ¤% chance to maim on hit
p0d0mb1 bonded: knocks enemies back on hit
p12fmi-1 ¤% reduced damage while on low life
p12fmi1 ¤% increased damage while on low life
p2dswn4 ¤ to maximum endurance charges
p4nm8r-1 ¤% reduced effect of non-damaging ailments on you
p4nm8r1 ¤% increased effect of non-damaging ailments on you
p4qn3r7 ¤% chance to inflict bleeding on hit
p7ui221 bonded: ¤% increased damage per ¤ strength
p9qmld1 bonded: projectiles have ¤% chance for an additional projectile when forking
pbnftw2 warcries grant ¤ rage per ¤ power of enemies in range
pgi05r-2 ¤% reduced expedition explosive placement range
pgi05r-2 ¤% reduced expedition explosive placement range in map
pgi05r2 ¤% increased expedition explosive placement range
pgi05r2 ¤% increased expedition explosive placement range in map
pgl0i21 companions in your presence have ¤% to all elemental resistances
ph10a81 flammability magnitude is doubled
ph39492 extracts an additional impale on hit
ph39492 extracts up to ¤ additional impales on hit
pi0c5r2 causes enemies to explode on critical kill, for ¤% of their life as physical damage
pjpv59-2 ¤% reduced cooldown recovery rate for grenade skills
pjpv592 ¤% increased cooldown recovery rate for grenade skills
pkd3x54 ¤ to level of all lightning spell skills
pkt4062 gain ¤% of evasion rating as extra armour
pmem5f1 projectiles fork
pmem5f1 projectiles have ¤% chance to fork
pnve8b1 bonded: ¤% increased decay inflicted
pp8s041 bonded: ¤ life regeneration per second
ppy5a01 gain an additional charge when you gain a charge
ppy5a01 ¤% chance when you gain a charge to gain an additional charge
pqh5cc1 convert ¤% of requirements to strength
psqtpu2 causes daze buildup equal to ¤% of damage dealt
pxw32z1 bonded: charms gain ¤ charge per second
py1vi4-2 lose ¤ runic ward when you block
py1vi42 recover ¤ runic ward when you block
pz727j-2 ¤% reduced charm charges used
pz727j2 ¤% increased charm charges used
pz9vog1 bonded: gain ¤% of physical damage as extra chaos damage
q0lngs3 adds ¤ to ¤ fire damage to attacks
q1fohz2 culling strike
q1gxx51 allies in your presence deal ¤ to ¤ added attack physical damage
q7f9kr1 bonded: leeches ¤% of maximum life when you cast a spell
q8726c1 sacrifice ¤% of maximum life to gain that much guard when you dodge roll
q8swx21 bonded: ¤% increased maximum mana
qalgcn-2 minions deal ¤% reduced damage
qalgcn2 minions deal ¤% increased damage
qf20df1 bonded: prevent ¤% of damage from deflected hits
qh0pmx4 ¤ to level of all physical spell skills
qnno2i1 bonded: minions have ¤% increased cooldown recovery rate for command skills
qrx8r-5 ¤% reduced life regeneration rate
qrx8r5 ¤% increased life regeneration rate
qvdtgm1 transforms all fire, cold and lightning modifiers on the item into equivalent chaos modifiers
qzmwgu1 bonded: ¤% increased projectile speed
r4zkyy-2 area contains ¤% reduced number of runic monster markers
r4zkyy-2 map contains ¤% reduced number of runic monster markers
r4zkyy-2 ¤% reduced number of runic monster markers
r4zkyy2 area contains ¤% increased number of runic monster markers
r4zkyy2 map contains ¤% increased number of runic monster markers
r4zkyy2 ¤% increased number of runic monster markers
rb0gel1 bonded: triggered spells deal ¤% increased spell damage
rffdmg4 corrupted blood cannot be inflicted on you
rn3e8r7 ¤% to lightning resistance
rqevab1 can roll destruction modifiers
rrj6vr1 recover ¤ life when you block
rucxj41 unwavering stance
rzahnm2 used when you become frozen
s09x751 gain ¤% of damage as extra physical damage per ten percent missing mana
s5fy8h3 ¤% to block chance
s5wwql2 generate ¤ glory when you kill an enemy
sbe5bt1 bonded: ¤% chance to gain an additional random charge when you gain a charge
sd00jg2 adds a kalguuran expedition to a map ¤ use remaining
sd00jg2 adds a kalguuran expedition to a map ¤ uses remaining
sdj7gk4 players in area are ¤% delirious
sjgt6j6 grants ¤ rage on hit
sl5r9o1 bonded: minions deal ¤% increased damage
slhsg01 bonded: enemies in your presence are hindered
svhtup-2 ¤% increased elemental ailment duration on you
svhtup2 ¤% reduced elemental ailment duration on you
syy89n1 bonded: ¤% increased runic ward cost efficiency
t0juus2 adds ¤ to ¤ lightning damage to attacks
t1238q3 targets can be affected by ¤ of your poisons at the same time
t1zhm61 bonded: ¤% increased stun recovery
t9v6zq1 can roll berserking modifiers
tbk0zm1 enemies you curse have ¤% to chaos resistance
tbtxio1 bonded: invocated skills have ¤% increased maximum energy
tdmnub-4 break ¤% reduced armour
tdmnub4 break ¤% increased armour
tej3sk1 bonded: ¤% increased attack speed while your companion is in your presence
tfbrfa-1 ¤% reduced mana recovery rate while your companion is in your presence
tfbrfa1 ¤% increased mana recovery rate while your companion is in your presence
th0ape-7 ¤% slower start of energy shield recharge
th0ape7 ¤% faster start of energy shield recharge
tkf8nq1 bonded: ¤% increased flask mana recovery rate
tqmwnw-5 allies in your presence deal ¤% reduced damage
tqmwnw5 allies in your presence deal ¤% increased damage
traca01 bonded: allies in your presence regenerate ¤% of your maximum life per second
tril112 freeze you inflict can be consumed ¤ times before being removed
trxjmr1 hits against you have no critical damage bonus while on consecrated ground
ttn5ii-2 ¤% reduced bolt speed
ttn5ii2 ¤% increased bolt speed
turbp6-1 companions have ¤% reduced maximum life
turbp61 companions have ¤% increased maximum life
tv0zmb-1 ¤% reduced reservation efficiency of minion skills
tv0zmb1 ¤% increased reservation efficiency of minion skills
txwxal2 used when you become stunned
tynqas2 ambushing hits with this weapon have ¤% chance to inflict bleeding
tynqas2 ambushing hits with this weapon inflict bleeding
tysykq1 gain onslaught for ¤ seconds when your marks activate
u1bqqt1 bonded: companions have ¤% increased area of effect
u1tqoe1 bonded: ¤% increased freeze buildup
u5xfdn2 ¤ to ballista totem limit
u5xshl1 bonded: recover ¤% of maximum life when one of your minions is revived
u74op1 your speed is unaffected by slows
udicfn-2 ¤% reduced flask charges gained
udicfn2 ¤% increased flask charges gained
uf2wq31 ¤ to level of all slam skill gems
ug2ppb-2 ¤% reduced area of effect for attacks
ug2ppb2 ¤% increased area of effect for attacks
uk8tr52 generate ¤ glory when hit by an enemy
upd6ky2 this item gains bonuses from socketed items as though it was gloves
uppfey1 bonded: ¤% increased ignite magnitude
utcdo1 bonded: ¤% increased armour and evasion rating when on low life
uxu7dq2 gain accuracy rating equal to your intelligence
uybcvw1 thorns damage is lucky against targets with fully broken armour
uyfa5l2 remnants have ¤% chance to have an additional suffix modifier
uyfa5l2 remnants in your maps have ¤% chance to have an additional suffix modifier
v2txa83 ¤% increased effect of fully broken armour
v4338v1 if you would gain an endurance charge, allies in your presence gain that charge instead
v8hta01 bonded: adds ¤ to ¤ physical damage
vck9o11 every ¤ rage also grants ¤% of damage taken recouped as life
vkxtk1 ¤ to evasion rating
vllv9g1 all damage with this weapon causes electrocution buildup
vltg0b1 allies in your presence regenerate ¤% of your maximum life per second
vo14u61 recover ¤% of maximum life over ¤ seconds when you use a command skill
voqap8-2 area contains ¤% reduced number of monster markers
voqap82 area contains ¤% increased number of monster markers
vqtqny1 your energy shield recharge starts when your minions are revived by the timer
vrdm9i1 bonded: ¤% increased armour while shapeshifted
vvkbkz1 can roll soul modifiers
vz9cfw1 destroys all augment sockets on the item to create a jewel socket
w111b71 gain ¤% of physical damage as extra fire damage
w1fa3h1 you recoup ¤% of damage taken by your offerings as life
w3jhlj1 adds ¤ to ¤ physical damage
w6pbj82 ¤% chance for slam skills to create jagged ground
w7898q1 ¤% of armour also applies to cold damage
wb099b2 ¤ to maximum darkness
wg192n2 cannot use projectile attacks
wgyfuh1 can have ¤ additional crafted modifier
wgyfuh1 can have ¤ additional crafted modifiers
wh2je41 every ¤ seconds, gain guard equal to ¤% of maximum runic ward for ¤ seconds
whta0v2 ambushing hits with this weapon break ¤ armour
wj4qyl6 loads an additional bolt
wj4qyl6 loads ¤ additional bolts
wq6ogx7 ¤% to all maximum elemental resistances
wq6yhk2 impales inflicted with this weapon are electrified
wrbh692 grenade skills fire an additional projectile
wrbh692 grenade skills fire ¤ additional projectiles
wro4eq1 bonded: regenerate ¤% of maximum life per second
wtenrn1 enemies you curse take ¤% increased damage
wtff3p1 bonded: ¤% increased withered magnitude
wy3l3z1 ¤ to level of all mark skills
wz06u21 deal ¤% of overkill damage to enemies within ¤ metres of the enemy killed
wzz62f1 gain maximum runic ward equal to ¤% of this weapon's maximum damage
x24gr2-5 allies in your presence have ¤% reduced attack speed
x24gr25 allies in your presence have ¤% increased attack speed
x27y3k-4 ¤% reduced evasion and energy shield
x27y3k4 ¤% increased evasion and energy shield
x2p0zq-1 remnants you create have ¤% reduced effect
x2p0zq1 remnants you create have ¤% increased effect
x9mfb3 leeches ¤% of physical damage as life
x9os85-1 ¤% reduced poison duration
x9os851 ¤% increased poison duration
xa1koe1 bonded: ¤% increased spirit
xctyyo2 used when you take lightning damage from a hit
xd9xsp-4 ¤% reduced pack size
xd9xsp4 ¤% increased pack size
xd9xsp4 ¤% increased pack size in map
xd9xsp4 ¤% reduced pack size in map
xgi7xo-1 lose ¤% of maximum life on kill
xgi7xo1 recover ¤% of maximum life on kill
xod4ql1 hits with this weapon have ¤ to ¤ added physical damage per ¤% block chance
xqgh3s2 ¤% to maximum quality
xrk1ff3 physical damage is pinning
xu3sj51 ¤% surpassing chance for slam skills you use yourself to cause an aftershock
xxmkne1 bonded: ¤% increased life regeneration rate
y02hxb2 attacks cannot inflict bleeding
y02hxb2 attacks have ¤% chance to inflict bleeding
y02hxb2 attacks inflict bleeding
ybblkt-1 ¤% reduced exposure effect
ybblkt1 ¤% increased exposure effect
ycyie3-1 ¤% reduced attack damage against rare or unique
ycyie31 ¤% increased attack damage against rare or unique enemies
ylapeu1 inflicts bleeding on hit
yqfmj21 bonded: ¤% of maximum life converted to energy shield
ysgjdy-3 ¤% reduced effect of arcane surge on you
ysgjdy3 ¤% increased effect of arcane surge on you
yu2q1u-4 ¤% reduced evasion rating
yu2q1u4 ¤% increased evasion rating
yzja54-2 ¤% reduced broken stance magnitude
yzja542 ¤% increased broken stance magnitude
z3gban1 bonded: ¤% increased life recovery rate while your companion is in your presence
z3hqzm-4 lose ¤ mana when you block
z3hqzm4 ¤ mana gained when you block
zb1cfg1 bonded: ¤% chance for damage of enemies hitting you to be unlucky
ze0cz11 corrupting will always result in change
zjgiyd1 ¤ to level of all warcry skill gems
zm22jn3 ¤ intelligence requirement
zmkza8-4 ¤% reduced damage
zmkza84 ¤% increased damage
zpe3o41 ¤% surpassing chance to extract an additional impale
zr992k4 ¤ to level of all minion skills
zs5k4n2 intimidate enemies for ¤ seconds when they hit you
zs5k4n2 intimidate enemies when they hit you
zydiw91 always inflict bleeding
zydiw91 ¤% chance to inflict bleeding
zyma9z1 bonded: ¤% reduced chill duration on you
`
const BITS = { rune: 1, implicit: 2, enchant: 4 }
let table: Map<string, { hash: number; bits: number }[]> | null = null
/** The stat numbers of a line, by its pattern; a negative number means the opposite sign. */
export function lineStats(pattern: string, kind: keyof typeof BITS): number[] {
  if (!table) { table = new Map(); for (const l of LINES.trim().split('\n')) { const m = /^(\w+)(-?)(\d) (.+)$/.exec(l)!, e = { hash: parseInt(m[1]!, 36) * (m[2] ? -1 : 1), bits: Number(m[3]) }, have = table.get(m[4]!); if (have) have.push(e); else table.set(m[4]!, [e]) } }
  return (table.get(pattern) ?? []).filter((x) => x.bits & BITS[kind]).map((x) => x.hash)
}

/** Lines with a number that is part of the words on the site: "... for 60 seconds". They can only be there or not. */
const WORDS = new Set(`
abyssal wasting you inflict also gives targets ¤% chance to explode on death, dealing a tenth of their life as physical damage
after spending ¤ mana your next plant skill will be overgrown
chaos resistance of enemies in your presence is ¤
convert ¤% of maximum energy shield to maximum divinity
create a fragment of divinity in your presence every ¤ seconds
curses you inflict spread to enemies within ¤ metres when cursed enemy dies
defend with ¤% of armour
defend with ¤% of armour during effect
drop shocked ground while moving, lasting ¤ seconds
enemies in your presence gain ¤ gruelling madness each second
energy shield recharge starts after spending a total of ¤ mana, no more than once every ¤ seconds
every ¤ seconds, gain a random non-damaging shrine buff for ¤ seconds
every ¤ seconds, recover ¤ life for every ¤ life recovery per second from regeneration
expeditions contain ¤ additional boss encased in ice in map
expeditions contain ¤ additional verisium sentry in map
expeditions contain ¤ buried strongbox in map
expeditions contain ¤ vaal relic in map
gain onslaught for ¤ seconds when a minion dies
gain overencumbrance for ¤ seconds when you dodge roll
gain ¤ dark whisper every second there is a cursed enemy in your presence
gain ¤ druidic prowess for every ¤ total rage spent
gain ¤ endurance charge on reaching low life, only once every ¤ seconds
gain ¤ fear incarnate when you cull a target
gain ¤ magic barrier when you inflict parried
gain ¤ runefather's boast per power of targets affected by runefather's challenge you kill
gain ¤ runic binding on hit with spells, no more than once every ¤ seconds lose all runic bindings when you shapeshift to gain that much unbound potential
grants ¤ additional skill slot
has ¤ socket
ignites inflicted with this weapon spread to other enemies that stay within ¤ metres for ¤ seconds
ignites you inflict spread to other enemies that stay within ¤ metres for ¤ seconds
inflict elemental exposure to enemies ¤ metres in front of you for ¤ seconds, every ¤ seconds while raised
inherent rage loss starts ¤ second later
intimidate enemies for ¤ seconds on hit
maximum base critical hit chance for spells is ¤%
maximum chance to evade is ¤%
maximum honour is ¤
maximum physical damage reduction is ¤%
players and their minions deal no damage for ¤ out of every ¤ seconds
skills reserve ¤% less spirit
skills to retain ¤% of glory on use
slaying rare monsters in area pauses the delirium mirror timer for ¤ second
slaying rare monsters in map pauses the delirium mirror timer for ¤ second
slaying rare monsters in your maps pauses the delirium mirror timer for ¤ second
spear skills inflict a bloodstone lance on hit, up to a maximum of ¤ on each target
spells inflict withered for ¤ seconds on hit
trigger decompose every ¤ metres travelled
when you kill a rare monster, you gain its modifiers for ¤ seconds
your critical damage bonus is ¤%
your hits can penetrate elemental resistances down to a minimum of ¤%
¤ to armour per strength
¤% to maximum cold resistance per blue support gem socketed
¤% to maximum fire resistance per red support gem socketed
¤% to maximum lightning resistance per green support gem socketed
`.trim().split('\n'))
export const onlyWords = (pattern: string): boolean => WORDS.has(pattern)

/** Lines with several numbers where the site asks for only some of them: which ones, counted from 0. "#% increased Attack Speed per 20 Dexterity" -> 0. */
const ASKED = new Map(`
0 abyssal monsters have ¤% increased effectiveness for each closed pit, up to ¤%
0 convert ¤% of maximum life to twice as much armour per ¤% chaos resistance above ¤%
0 deal ¤% increased damage with hits to rare or unique enemies for each second they've ever been in your presence, up to a maximum of ¤%
0 deal ¤% of overkill damage to enemies within ¤ metres of the enemy killed
0 defend against hits as though you had ¤% more armour per ¤% current energy shield
0 enemies killed with this weapon explode, dealing ¤% of their maximum life as physical damage per impale on them to targets within ¤ metres
0 gain guard equal to ¤% of missing energy shield for ¤ seconds when you dodge roll
0 gain ¤ guard for ¤ seconds per combo expended when using skills
0 gain ¤ rage when any life flask effect ends if you have at least ¤ strength
0 gain ¤% of cold damage as extra fire damage per ¤% chill magnitude on enemy
0 gain ¤% of damage as fire damage per ¤% chance to block
0 hits with this weapon have ¤% chance to trigger molten shower per ¤ strength
0 ice crystals have ¤% increased maximum life per ¤% cold resistance you have
0 immobilise enemies at ¤% buildup instead of ¤%
0 inflicts runefather's challenge on enemies ¤ metres in front of you when raised, no more than once every ¤ seconds
0 minions deal ¤% increased damage per ¤ of your maximum life
0 minions have ¤% increased critical hit chance per ¤ of your maximum life
0 non-channelling skills deal ¤% increased spell damage per ¤ maximum life
0 non-channelling skills deal ¤% increased spell damage per ¤ maximum mana
0 non-channelling skills have ¤% increased spell critical hit chance per ¤ maximum life
0 non-channelling skills have ¤% increased spell critical hit chance per ¤ maximum mana
0 non-channelling spells have ¤% increased magnitude of ailments per ¤ maximum life
0 projectiles deal ¤% increased damage with hits against enemies further than ¤m
0 projectiles deal ¤% increased damage with hits against enemies within ¤m
0 projectiles have ¤% increased critical damage bonus against enemies within ¤m
0 projectiles have ¤% increased critical hit chance against enemies further than ¤m
0 recover energy shield equal to ¤% of armour over ¤ seconds when you block
0 recover ¤% of maximum life per maximum rage over ¤ seconds when you warcry while at maximum rage
0 recover ¤% of maximum life when you expend at least ¤ combo
0 recover ¤% of maximum mana when you expend at least ¤ combo
0 regenerate ¤ life per second for every ¤ intelligence
0 regenerate ¤ life per second per ¤ corrupted blood removed by your hits recently
0 skills gain ¤% of damage as chaos damage per ¤ life cost
0 skills have ¤% chance to not remove elemental infusions but still count as consuming them if you've lost an archon buff in the past ¤ seconds
0 skills which require glory generate ¤ glory every ¤ seconds
0 spells have a ¤% chance to inflict withered for ¤ seconds on hit
0 undead minions deal ¤% less damage per ¤% of maximum life they have missing
0 using a mana flask grants guard equal to ¤% of flask's recovery amount for ¤ seconds
0 ¤ maximum rage if you've used a skill that requires glory in the past ¤ seconds
0 ¤ to deflection rating per ¤ missing energy shield
0 ¤ to spirit while you have at least ¤ dexterity
0 ¤ to spirit while you have at least ¤ intelligence
0 ¤ to spirit while you have at least ¤ strength
0 ¤% chance for skills to retain ¤% of glory on use
0 ¤% chance for spell skills to fire ¤ additional projectiles
0 ¤% chance for spell skills to fire ¤ additional projectiles in a circle
0 ¤% chance if you were to lose all your honour to have ¤ honour instead
0 ¤% chance to intimidate enemies for ¤ seconds on hit
0 ¤% chance when you reload an empty clip for that crossbow skill to not expend ammunition for ¤ seconds
0 ¤% increased area of effect for attacks per ¤ intelligence
0 ¤% increased attack speed per ¤ dexterity
0 ¤% increased attack speed per ¤ spirit
0 ¤% increased block chance per ¤ total item armour on equipped armour items
0 ¤% increased cast speed per ¤ spirit
0 ¤% increased cold damage if you've collected a cold infusion in the past ¤ seconds
0 ¤% increased cost of skills for each ¤ total mana spent recently
0 ¤% increased damage over time per ¤ maximum life
0 ¤% increased damage while at least ¤ buried blades are in your presence
0 ¤% increased decay inflicted per ¤ maximum life
0 ¤% increased duration. ¤% to this value when used
0 ¤% increased energy shield recharge rate per ¤ strength
0 ¤% increased fire damage if you've collected a fire infusion in the past ¤ seconds
0 ¤% increased lightning damage if you've collected a lightning infusion in the past ¤ seconds
0 ¤% increased mana regeneration rate per ¤ reserved spirit
0 ¤% increased minion damage per different command skill used in the past ¤ seconds
0 ¤% increased spell damage for each ¤ total mana you have spent recently
0 ¤% increased spell damage per ¤ intelligence
0 ¤% increased spell damage per ¤ maximum life
0 ¤% increased spell damage per ¤ maximum mana
0 ¤% increased spell damage per ¤ spirit
0 ¤% increased spell damage per ¤ unreserved spirit
0 ¤% increased spirit reservation efficiency of buff skills per ¤ maximum life
0 ¤% increased weapon damage per ¤ strength
0 ¤% less movement and skill speed per dodge roll in the past ¤ seconds
0 ¤% of armour also applies to elemental damage per ¤% chance to deflect that hit
0 ¤% reduced experience gained per ¤ player levels
0 ¤% to block chance per ¤% of maximum mana you have
0,1 adds ¤ to ¤ lightning damage to attacks per ¤ intelligence
0,1 hits with this weapon have ¤ to ¤ added physical damage per ¤ spirit
0,1 hits with this weapon have ¤ to ¤ added physical damage per ¤% block chance
0,1 ¤ to ¤ added attack fire damage per ¤ strength
0,1 ¤ to ¤ fire thorns damage per ¤ maximum life
1 consume all power charges every ¤ seconds to cause mana flasks to gain ¤ flask charges per power charge consumed
1 consume ¤ crushing pressure to trigger mountain's wake every ¤ seconds while moving
1 creates ignited ground for ¤ seconds when used, igniting enemies as though dealing fire damage equal to ¤% of your maximum life
1 drop ignited ground while moving, which lasts ¤ seconds and ignites as though dealing fire damage equal to ¤% of your maximum life
1 every ¤ rage also grants ¤% of damage taken recouped as life
1 every ¤ seconds during effect, deal ¤% of mana spent in those seconds as chaos damage to enemies within ¤ metres
1 every ¤ seconds, consume a nearby corpse to recover ¤% of maximum life
1 gain ¤ crushing pressure every ¤ seconds while stationary, up to a maximum of ¤
1 gain ¤ entropic wasting every ¤ seconds if you haven't perfectly timed a skill recently
1 gain ¤ frenzy charge every ¤ second while at maximum sacrificial flame
1 gain ¤ leviathan scale every ¤ seconds
1 gain ¤% to ¤% increased movement speed at random when hit, until hit again
1 lose all rage when you use a warcry to empower ¤ additional attack per ¤ rage lost
1 your totems ignite enemies within a radius of ¤ metres as though dealing base fire damage equal to ¤% of their maximum life
1 ¤ to maximum spirit per ¤ maximum life
1 ¤% more unarmed damage per ¤ strength
`.trim().split('\n').map((l) => { const i = l.indexOf(' '); return [l.slice(i + 1), l.slice(0, i).split(',').map(Number)] as const }))
export const askedNumbers = (pattern: string): readonly number[] | undefined => ASKED.get(pattern)

const SLUGS = new Set("Abyssal Pact|Alchemist's Boon|Anchor Drop|Arcane Parry|Archmage|Arctic Cyclone|Arctic Tomb|Attrition|Barkskin|Barrier Invocation|Bastion of Light|Batwing Brume|Beetle Swarm|Berserk|Blazing Glare|Blazing Vortex|Blessing of Lunaris|Blood Sacrifice|Bone Blast|Bonespear Field|Briarpatch|Bunkerbuster|Cast on Block|Cast on Charm Use|Cast on Dodge|Cast on Elemental Ailment|Cast on Minion Death|Charge Regulation|Chayula's Grasp|Cloak of Darkness|Coiling Bolts|Combat Frenzy|Consecrate|Convalescence|Crackling Palm|Crushing Earth|Crushing Fear|Curtain Call|Dancing Mirages|Discipline|Elemental Conflux|Elemental Invocation|Enervating Nova|Eternal Rage|Eternal Screams|Fangs of Agnar|Feast of Flesh|Feral Invocation|Fireball|Firebolt|Flamewalker|Freezing Shards|Fulmination|Fungal Terrain|Galvanic Field|Gemini Surge|Geyser|Ghost Dance|Grim Bargain|Harbinger of Madness|Heart of Ice|Herald of Ash|Herald of Blood|Herald of Ice|Herald of Plague|Herald of Thunder|His Foul Emergence|His Winnowing Flame|Holyflame Link|Icestorm|Idle Hands|Impurity|Infernal Step|Iron Ward|Jagged Edge|Life Remnants|Lightless Stalker|Lightning Bolt|Lingering Illusion|Magma Barrier|Malice|Mana Drain|Mana Remnants|Mana Tempest|Mirror of Refraction|Molten Crash|Oaksworn Flame|Overwhelming Presence|Parry|Perfect Draw|Perfect Squall|Phantasmal Arrow|Pinnacle of Power|Plague Bearer|Power Leylines|Power Siphon|Purity of Fire|Purity of Ice|Purity of Lightning|Radiance|Raging Spirits|Raise Husk|Ravenous Swarm|Reap|Reaper's Invocation|Release Toxins|Rend|Righteous Descent|Runic Tempering|Sacrifice|Sand Blink|Sanguine Revelry|Savage Fury|Scavenged Plating|Seething Metal|Self Sacrifice|Serpent Bearer|Shadow Illusion|Shadowstep|Shard Scavenger|Shard of Winter|Shattering Spite|Shred|Siege of Sands|Sigil of Power|Siphon Elements|Siren's Scales|Solar Orb|Soulrend|Spirits of Solerai|Starborn Onslaught|Stone Ward|Suspend in Time|Tasalio's Charge|Tear Through Reality|The Stars Answer|Time of Need|Trail of Caltrops|Transience|Trinity|Unleash|Valako's Charge|Volatile Dead|Warmth|Werewolf Pack|Wind Dancer|Withering Presence|Wolf Pack".split('|'))
/** Skills whose id isn't simply their name. */
const ODD: Record<string, string> = {"Accelerated Growth":"triggered_explosive_growth_spell_on_drench","Arctic Armour":"new_new_arctic_armour","Arohongui's Bloodmoon":"arohongui_blood_moon","Azmerian Swarms":"azmerian_swarm","Azmerian Wolf":"summon_azmerian_wolf","Black Powder Blitz":"black_powder_blitz_reservation","Blink":"blink_reservation","Blood Nova":"triggered_blood_nova_from_life_flask","Blood Pool":"triggered_sand_disk_blood_ground","Bloodmoon Crystals":"triggered_blood_moon_crystal","Burning Effigy":"flame_effigy","Bursting Fen Toad":"exploding_poison_toad","Cackling Companions":"hyena_cackle","Candlemaker's Incinerate":"candlemakers_incinerate_player","Cast on Critical":"cast_on_critical_strike","Chaos Bolt":"chaosbolt","Chaotic Surge":"chaos_surge","Compose Requiem":"requiem_ammo","Conduit":"trap_lightning_beam","Crater":"triggered_crater_from_endurance_charge","DNT Poison Coating":"poison_coating","Decompose":"corpse_cloud","Defiance Banner":"defiance_banner_reservation","Dread Banner":"dread_banner_reservation","Elemental Discharge":"triggered_elemental_discharge_on_consume_ignite","Ember Fusillade":"unique_dusk_vigil_triggered_blazing_cluster","Empower Medallion":"empowered_medallion","Enduring Legacy":"enduring_legacy_reservation","Feasting Blade":"blood_harvest_reservation","Flesh Chunks":"triggered_flesh_chunks_on_kill","Frostflame":"frostflame_reservation","Future-Past":"future_past","Grasp of Darkness":"engulfed_in_darkness","Guillotine":"guillotine_drop","Herald of the Royal Queen":"atziri_herald","His Grave Command":"grave_command","His Scattering Calamity":"scattering_calamity","His Vile Intrusion":"vile_disruption","Ice Fragments":"triggered_ice_fragments_attack_on_hit","Impaling Blade":"triggered_impaling_blade_on_stun","Living Bomb":"living_bomb_player","Load Graven Stakes":"graven_stakes_ammo","Maul":"bear_maul","Midnight Zenith":"midnight_star","Mist Raven":"summon_mist_raven","Molten Shower":"triggered_molten_shower","Moonbeam":"triggered_empowered_moonbeam_from_power_charge","Mountain's Wake":"triggered_mountains_wake","Poison Pustule":"triggered_toxic_pustule_on_poison","Projected Mirage":"mirage_archer","Raise Shield":"shield_block","Rhoa Mount":"summon_rhoa_mount","Rite of Restoration":"sigil_of_life","Scrap Collector":"parts_scavenger","Skeletal Warrior Minion":"summon_skeleton_warrior","Skittering Stone":"triggered_hatching_elementals_on_slam","Soaring Midnight":"nightfall_soaring_midnight","Spark":"unique_earthbound_triggered_spark","Spellslinger":"spellslinger_invocation","Spiralling Conspiracy":"summon_spiraling_conspiracy","Spirit Vessel":"spirit_vessel_companion","Spirits of Ngamahu":"summon_spirit_of_ngamahu","Storm Caster":"byrnabas_tornado_lightning","Thundergod's Wrath":"cast_lightning_spell_on_hit","Thunderous Impact":"triggered_thunderous_impact","Untether":"abyssal_living_bomb","War Banner":"war_banner_reservation","Wildwood's Gifts":"ancient_gifts"}
/** "Unleash" -> "skill.unleash"; null if the site has no filter for it. */
export const skillStat = (name: string): string | null => (ODD[name] ? `skill.${ODD[name]}` : SLUGS.has(name) ? `skill.${name.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ /g, '_')}` : null)
