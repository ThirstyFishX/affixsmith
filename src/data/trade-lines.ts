/**
 * Filters of the trade site for lines that aren't a prefix or suffix: what a socketed rune adds, implicits and enchants, the skills an item
 * grants, and the lines of a Unique the game data has no number for (tablets and Waystones, for example). scripts/site-lines.mjs writes it. Only what is listed here is asked for, because the site refuses a whole search over one filter it doesn't know.
 * One line: the stat number in base 36, "-" if the site keeps the value with the opposite sign and "+" if not, 1 rune + 2 implicit + 4 enchant +
 * 8 explicit, the text.
 * Source: Exiled Exchange 2 (MIT), 2026-12-19.
 */
const LINES = `
100963m+2 culling strike against unique enemies
107bg5a+8 projectiles fork if you've dealt a melee hit in the past eight seconds
107btb8+8 ¤% increased maximum divinity per corrupted item equipped
108u1vu+1 ¤% of armour also applies to chaos damage while on full energy shield
10abh9x+2 ¤% increased critical hit chance for attacks
10abh9x-10 ¤% reduced critical hit chance for attacks
10dzxdt+4 mana flasks gain ¤ charges per second
10e5vx8+1 ¤% of armour also applies to lightning damage
10fq4r3+1 ¤% increased skill speed for each corrupted item equipped
10fq4r3-1 ¤% reduced skill speed for each corrupted item equipped
10knnru+1 if you would gain a frenzy charge, allies in your presence gain that charge instead
10o901t+8 notable passive skills in radius also grant ¤% to maximum lightning resistance
10p7n8j+2 adds an otherworldy breach to a map ¤ use remaining
10p7n8j+2 adds an otherworldy breach to a map ¤ uses remaining
10qnyuh+8 blind enemies on hit
10r15ze+2 ¤% increased mana recovery from flasks
10r15ze-10 ¤% reduced mana recovery from flasks
10rx5o1+5 adds ¤ to ¤ chaos damage
10s543f+8 breaches in area contain ¤ additional clasped hand
10s543f+8 breaches in area contain ¤ additional clasped hands
10s543f+8 breaches in map contain ¤ additional clasped hand
10s543f+8 breaches in map contain ¤ additional clasped hands
10s543f+8 breaches in your maps contain ¤ additional clasped hand
10s543f+8 breaches in your maps contain ¤ additional clasped hands
10s70o4+8 every second slam skill you use while shapeshifted is ancestrally boosted every second strike skill you use while shapeshifted is ancestrally boosted
10wdf7z+2 ¤% increased lightning damage
10wdf7z-10 ¤% reduced lightning damage
10wivh2+1 a random skill that requires glory generates ¤% of its maximum glory when your marks activate
10xswva+1 bonded: ¤% increased cold damage
112qlrg+1 energy shield recharge starts after spending a total of ¤ mana, no more than once every ¤ seconds
1148k9a+1 treat cold damage as though it was physical for determining impale magnitude
115ge5e+1 bonded: ¤% increased maximum life
115tdi2+1 ¤% increased spirit for each corrupted item equipped
115tdi2-1 ¤% reduced spirit for each corrupted item equipped
117wqyl+7 ¤% increased movement speed
117wqyl-7 ¤% reduced movement speed
117zx3q+2 grenade skills have ¤ cooldown use
117zx3q+2 grenade skills have ¤ cooldown uses
118cq0j+2 ¤ to level of all corrupted skill gems
11a9c6e+4 ¤ to level of all cold spell skills
11dku45+8 freezes enemies that are on full life
11ep9ur+8 ¤% increased rarity of items found your other modifiers to rarity of items found do not apply
11ep9ur-8 ¤% reduced rarity of items found your other modifiers to rarity of items found do not apply
11es918+8 every ¤ seconds, recover ¤ life for every ¤ life recovery per second from regeneration
11g2jgv+8 small passive skills in radius also grant ¤% to chaos resistance
11g3pjt+2 ¤ metre to melee strike range
11g3pjt+2 ¤ metres to melee strike range
11i1rpx+8 require ¤ additional enemies to be surrounded
11j9t6e+1 bonded: gain ¤% of maximum life as extra maximum runic ward
11m5v4e+8 gain combo from all attack hits
11prky3+1 bonded: ¤ to maximum life
11pv9ne+8 apply ¤ critical weakness to enemies when consuming a mark on them
11qob62+8 rerolling favours at ritual altars costs ¤% increased tribute
11qob62+8 rerolling favours at ritual altars in area costs ¤% increased tribute
11qob62+8 rerolling favours at ritual altars in map costs ¤% increased tribute
11qob62-8 rerolling favours at ritual altars costs ¤% reduced tribute
11qob62-8 rerolling favours at ritual altars in area costs ¤% reduced tribute
11uhix0-8 ¤% reduced movement speed while in stealth
11w1ox1+1 bonded: every five rage also grants you ¤% increased movement speed
11x9bw2+1 increases and reductions to minion attack speed also affect you
11yzgeg+1 ¤ to level of all plant skill gems
1222ii2+4 ¤% chance to blind enemies on hit
122dtbf-8 ¤% reduced damage against enemies with fully broken armour
124im7a+1 ¤ to level of all strike skill gems
124xn7j+4 ¤% increased rarity of items found
124xn7j+4 ¤% increased rarity of items found in map
124xn7j-12 ¤% reduced rarity of items found
124xn7j-12 ¤% reduced rarity of items found in map
1258sep+8 ¤% increased monster movement speed
1258sep-8 ¤% reduced monster movement speed
125a75w+8 repeatable attacks with this bow repeat ¤ time if no enemies are in your presence
125he8l+8 you cannot be chilled for ¤ second after being chilled
126i0hv-8 ¤% reduced reservation efficiency of skills which create undead minions
127r7q2+1 ¤% increased life and mana recovery from flasks
127r7q2-9 ¤% reduced life and mana recovery from flasks
12dywra+6 ¤% surpassing chance to pierce a target
12fipud+8 slaying rare monsters in area pauses the delirium mirror timer for ¤ second
12fipud+8 slaying rare monsters in area pauses the delirium mirror timer for ¤ seconds
12fipud+8 slaying rare monsters in map pauses the delirium mirror timer for ¤ second
12fipud+8 slaying rare monsters in your maps pauses the delirium mirror timer for ¤ second
12fipud+8 slaying rare monsters in your maps pauses the delirium mirror timer for ¤ seconds
12gyl6d+8 players are cursed with temporal chains
12iamfv+1 ¤% chance to create an additional remnant
12msugb+1 bonded: ¤% increased mana cost efficiency
12n7nyy+1 ¤ to level of all totem skill gems
12nkcko-8 minions deal ¤% reduced damage if you've hit recently
12ol5ws+8 ¤ to level of all skills with a strength requirement
12p14q7+3 ¤% increased energy shield recharge rate
12p14q7-3 ¤% reduced energy shield recharge rate
12p34ms+1 bonded: ¤ to maximum endurance charges
12qmcnb+1 bonded: companions in your presence have ¤% to chaos resistance
12qxbo1+8 ¤% of current energy shield also grants elemental damage reduction
12ucq5l+8 spells inflict withered for ¤ seconds on hit
12wfg38+1 bonded: ¤% increased mana recovery rate while your companion is in your presence
12x9awv+5 ¤% increased curse magnitudes
12x9awv-13 ¤% reduced curse magnitudes
12zw1tn-8 ¤% reduced totem duration
13380o0+1 ¤% increased speed of recoup effects
13380o0-9 ¤% reduced speed of recoup effects
136oxh6+2 adds abysses to a map ¤ use remaining
136oxh6+2 adds abysses to a map ¤ uses remaining
136qi5t-8 ¤% reduced cost efficiency of skills if you've consumed a power charge recently
137p2xe+8 if map was not previously irradiated, completing map adds irradiation instead
13a7aaf-8 ¤% reduced critical hit chance
13bu6pz-8 curse skills have ¤% reduced cast speed
13dh57x+8 hits with this weapon impale frozen enemies
13ib7d8+8 area has ¤% chance to contain a strongbox
13ib7d8+8 your maps have ¤% chance to contain a strongbox
13iykuz+1 when socketed, transforms all fire and lightning modifiers to equivalent cold modifiers
13jcojy+8 ¤% increased quantity of items found
13jcojy+8 ¤% increased quantity of items found in map
13jcojy-8 ¤% reduced quantity of items found
13jcojy-8 ¤% reduced quantity of items found in map
13kag44+3 ¤% increased runic ward regeneration rate
13kag44-11 ¤% reduced runic ward regeneration rate
13kx1wj+8 ¤% increased explicit critical modifier magnitudes
13kx1wj-8 ¤% reduced explicit critical modifier magnitudes
13my0dw+8 area contains an additional magic chest
13my0dw+8 area contains ¤ additional magic chests
13psutb-8 ¤% reduced shade duration
13ttqax-8 ¤% reduced energy shield recharge rate per ¤ strength
13u8vx0-8 ¤% reduced critical damage bonus while shocked
13vb3m9+1 bonded: ¤% increased life regeneration rate while shapeshifted
13y16hh+2 your strikes are holyflame boosted once every ¤ seconds
13y4hs6+8 avoid physical damage from hits
13yt7r3-8 ¤% reduced rage cost efficiency
13zti9v+1 bonded: ¤% increased projectile damage
140zi4a+1 bonded: regenerate ¤ runic ward per second
142f258+8 passives in radius of ancestral bond can be allocated without being connected to your tree
142f258+8 passives in radius of arcane archery can be allocated without being connected to your tree
142f258+8 passives in radius of avatar of fire can be allocated without being connected to your tree
142f258+8 passives in radius of blackflame covenant can be allocated without being connected to your tree
142f258+8 passives in radius of blood magic can be allocated without being connected to your tree
142f258+8 passives in radius of bulwark can be allocated without being connected to your tree
142f258+8 passives in radius of chaos inoculation can be allocated without being connected to your tree
142f258+8 passives in radius of conduit can be allocated without being connected to your tree
142f258+8 passives in radius of crimson assault can be allocated without being connected to your tree
142f258+8 passives in radius of eldritch battery can be allocated without being connected to your tree
142f258+8 passives in radius of elemental equilibrium can be allocated without being connected to your tree
142f258+8 passives in radius of embrace the night can be allocated without being connected to your tree
142f258+8 passives in radius of emergency aid can be allocated without being connected to your tree
142f258+8 passives in radius of eternal youth can be allocated without being connected to your tree
142f258+8 passives in radius of giant's blood can be allocated without being connected to your tree
142f258+8 passives in radius of glancing blows can be allocated without being connected to your tree
142f258+8 passives in radius of heartstopper can be allocated without being connected to your tree
142f258+8 passives in radius of hollow palm technique can be allocated without being connected to your tree
142f258+8 passives in radius of indomitable will can be allocated without being connected to your tree
142f258+8 passives in radius of iron reflexes can be allocated without being connected to your tree
142f258+8 passives in radius of lord of the wilds can be allocated without being connected to your tree
142f258+8 passives in radius of mind over matter can be allocated without being connected to your tree
142f258+8 passives in radius of necromantic talisman can be allocated without being connected to your tree
142f258+8 passives in radius of oasis can be allocated without being connected to your tree
142f258+8 passives in radius of pain attunement can be allocated without being connected to your tree
142f258+8 passives in radius of primal hunger can be allocated without being connected to your tree
142f258+8 passives in radius of resolute technique can be allocated without being connected to your tree
142f258+8 passives in radius of resonance can be allocated without being connected to your tree
142f258+8 passives in radius of ritual cadence can be allocated without being connected to your tree
142f258+8 passives in radius of scarred faith can be allocated without being connected to your tree
142f258+8 passives in radius of trarthan ingenuity can be allocated without being connected to your tree
142f258+8 passives in radius of trusted kinship can be allocated without being connected to your tree
142f258+8 passives in radius of unwavering stance can be allocated without being connected to your tree
142f258+8 passives in radius of vaal pact can be allocated without being connected to your tree
142f258+8 passives in radius of whispers of doom can be allocated without being connected to your tree
142f258+8 passives in radius of wildsurge incantation can be allocated without being connected to your tree
142f258+8 passives in radius of withering disintegration can be allocated without being connected to your tree
142f258+8 passives in radius of zealot's oath can be allocated without being connected to your tree
142qm9k+8 ¤% more minimum physical attack damage
143a8v7+8 physical damage of enemies hitting you is lucky
14588nj+2 parried lasts for an additional ¤ second
14588nj+2 parried lasts for an additional ¤ seconds
1479rt0+1 bonded: ¤% increased magnitude of shock you inflict
148szgy+8 unstable breaches have ¤% increased chance to contain vruun, marshal of xesht
149p3z+8 ¤% more damage taken if you have not been hit recently
14bwedt+1 aggravate bleeding on targets you critically hit with attacks
14bwedt+9 ¤% chance to aggravate bleeding on targets you critically hit with attacks
14cpkcu+10 ¤% surpassing chance for fissures to branch an additional time
14cpkcu+2 fissures branch an additional time
14cr8fr-8 ¤% reduced damage while shapeshifted
14cvcvu+8 areas which contain breaches contain three additional breaches
14cvcvu+8 areas which contain breaches have ¤% chance to contain three additional breaches
14cvcvu+8 map contains three additional breaches
14cvcvu+8 map has ¤% chance to contain three additional breaches
14cvcvu+8 your maps which contain breaches contain three additional breaches
14cvcvu+8 your maps which contain breaches have ¤% chance to contain three additional breaches
14dssge+1 ¤% increased runic ward regeneration rate while sprinting
14dssge-1 ¤% reduced runic ward regeneration rate while sprinting
14eaemu-8 lose ¤% of maximum life when you block
14eins5+1 gain ¤ guard for ¤ seconds per combo expended when using skills
14esipo+2 ignites you inflict deal damage ¤% faster
14fobnq+1 gain maximum energy shield equal to ¤% of total strength requirements of equipped armour items
14hupg3+1 ¤% of damage taken bypasses energy shield
14ji2dd+4 ¤% increased armour and evasion
14ji2dd-12 ¤% reduced armour and evasion
14kuu9u+1 bonded: ¤% increased crossbow reload speed
14mjtum+8 ¤% increased critical damage bonus with spears
14oc2ob+8 hits with empowered attacks impale
14oc2ob+8 hits with empowered attacks impale ¤ times
14q7v2m-8 ¤% reduced attack damage while not on low mana
14qjkkl+3 bow attacks have ¤% surpassing chance to fire an additional projectile
14s76qy+8 ¤% chance for lightning damage with hits to be lucky
14snrwh+8 notable passive skills in radius also grant ¤% increased critical spell damage bonus
14tf5zu+8 gain unholy might for ¤ second when your minions revive
14tqkko-8 projectiles deal ¤% reduced damage with hits against enemies within ¤m
14w5hi6+8 companions deal ¤% increased damage per idol in your equipment
14w5hi6-8 companions deal ¤% reduced damage per idol in your equipment
14wuq8x-8 ¤% less spell damage with spells that cost life
14xolbx-8 ¤% reduced effect of suffixes
14y2i8n+8 conquered small passive skills also grant ¤% increased stun threshold
14y2i8n-8 conquered small passive skills also grant ¤% reduced stun threshold
150tom7+3 skill mana costs converted to life costs
150tom7+3 ¤% of skill mana costs converted to life costs
151c0dq+5 ¤% increased block chance
151c0dq-5 ¤% reduced block chance
15285bh+4 ¤% increased maximum energy shield
15285bh-12 ¤% reduced maximum energy shield
153941-8 ¤% reduced hazard critical damage bonus
154vl3m+3 ¤% increased magnitude of poison you inflict
154vl3m-3 ¤% reduced magnitude of poison you inflict
155i7yw+8 ¤% increased monster cast speed
15ciza8+8 can reroll favours at ritual altars in your maps twice as many times
15dxf2t+1 bonded: ¤% increased fire damage
15f13le+8 breaches in map open and close ¤% faster
15f13le+8 breaches in your maps open and close ¤% faster
15f13le+8 breaches open and close ¤% faster
15f13le-8 breaches in map open and close ¤% slower
15f13le-8 breaches in your maps open and close ¤% slower
15f13le-8 breaches open and close ¤% slower
15fxsxh+1 gain ¤% of damage as extra cold damage
15h8372+8 monsters inflict ¤% increased flammability magnitude
15j43vc+1 ¤% increased stun recovery
15j43vc-9 ¤% reduced stun recovery
15kd4lr-8 ¤% reduced attributes per socket filled
15lwshl+2 fangs of agnar inflicts bleeding
15nose6-8 ¤% reduced damage with plant skills
15o9r0a-8 ¤% reduced hazard critical hit chance
15qa89f+2 ¤% chance to double projectiles of merging skills
15qont0-8 ¤% reduced armour, evasion and energy shield from equipped shield
15qvj43+1 culling strike
15sx3k5+7 ¤% increased magnitude of shock you inflict
15sx3k5-15 ¤% reduced magnitude of shock you inflict
15tmk3m+8 minions cause ¤% increased stun buildup
15ufpdp+8 ambushing hits are corrupting
15uruca+1 bonded: ¤% increased skill effect duration for plant skills
160fnt1+8 ambushing hits inflict poison
1628exm-8 ¤% reduced damage while you have a totem
162yboe+2 skills which create fissures have a ¤% chance to create an additional fissure
163xwxg+1 bonded: ¤% increased duration of elemental ailments on enemies
164gelr+1 can roll decay modifiers
1662b4k+1 bonded: regenerate ¤% of maximum life per second while surrounded
1664znl+8 players gain ¤% increased flask charges
166a5d0+8 critical hits ignore non-negative enemy monster elemental resistances
166h4vd+8 rare monsters have ¤ additional modifier
166h4vd+8 rare monsters have ¤ additional modifiers
166h4vd+8 rare monsters in your maps have ¤ additional modifier
166h4vd+8 rare monsters in your maps have ¤ additional modifiers
167olnu+8 conquered attribute passive skills also grant ¤ to all attributes
16ay34d+4 leech ¤% of physical attack damage as life
16dbp5m+1 bonded: ¤% of skill mana costs converted to life costs
16fusr9+1 bonded: ¤% to fire resistance
16grto3-8 warcry skills have ¤% reduced area of effect
16is5bl+8 area has ¤% chance to contain a shrine
16is5bl+8 your maps have ¤% chance to contain a shrine
16jyzgr+1 bonded: ¤ to armour
16k50wp-8 projectiles have ¤% reduced critical damage bonus against enemies within ¤m
16o1t3t+1 runic ward regeneration rate is doubled
16oflhs+8 notable passive skills in radius also grant ¤% increased slowing potency of debuffs on you
16rq7s8+1 archon recovery period expires ¤% faster
16rq7s8-9 archon recovery period expires ¤% slower
16t3zrj+8 map bosses are hunted by azmeri spirits
16tlw26+1 bonded: ¤% increased lightning damage
16uhrwe+11 ¤% increased movement speed penalty from using skills while moving
16uhrwe-3 ¤% reduced movement speed penalty from using skills while moving
16ws0n7-8 mark skills have ¤% reduced skill effect duration
170kwx8+8 conquered small passive skills also grant ¤% increased chaos damage
170kwx8-8 conquered small passive skills also grant ¤% reduced chaos damage
171sf8j+8 notable passive skills in radius also grant gain ¤% of damage as extra chaos damage
1740fyv+8 on freezing enemies create chilled ground
1757hzk+1 attacks break armour equal to ¤% of maximum runic ward
1769f70+8 small passive skills in radius also grant ¤% chance to blind enemies on hit with attacks
178c9d0+8 increases and reductions to light radius also apply to ignite magnitude
179vods+1 on hitting an enemy, gains maximum added cold damage equal to the enemy's power for ¤ seconds, up to a total of ¤
17bpn8o+8 ignites inflicted with this weapon spread to other enemies that stay within ¤ metres for ¤ seconds
17cjm9n+1 gain ¤% of damage as fire damage per ¤% chance to block
17emyao+8 spells have ¤ second to total cast time
17etavr+8 ¤% increased number of monster packs
17etavr+8 ¤% increased number of monster packs in your maps
17etavr-8 ¤% reduced number of monster packs
17etavr-8 ¤% reduced number of monster packs in your maps
17fo12e+8 wind skills which can be boosted by elemental ground surfaces count as being boosted by chilled ground
17fo12e+8 wind skills which can be boosted by elemental ground surfaces count as being boosted by ignited and chilled ground
17fo12e+8 wind skills which can be boosted by elemental ground surfaces count as being boosted by ignited and shocked ground
17fo12e+8 wind skills which can be boosted by elemental ground surfaces count as being boosted by ignited ground
17fo12e+8 wind skills which can be boosted by elemental ground surfaces count as being boosted by ignited, shocked, and chilled ground
17fo12e+8 wind skills which can be boosted by elemental ground surfaces count as being boosted by shocked and chilled ground
17fo12e+8 wind skills which can be boosted by elemental ground surfaces count as being boosted by shocked ground
17hbze-8 minions have ¤% reduced skill speed with command skills
17l56wm+1 base critical hit chance for attacks with weapons is ¤%
17ma5jy-8 ¤% reduced armour break duration
17ns0ik-8 ¤% reduced totem damage per curse on you
17reyj0+2 inflict abyssal wasting on hit
17tru5z-8 ¤% reduced cost of skills for each ¤ total mana spent recently
17twchs+3 ¤% life recovery from flasks also applies to runic ward
17uupp3+1 bonded: ¤% increased critical hit chance
17v60ul+1 companions in your presence gain ¤ rage on hit
17vnyur-8 ¤% reduced mana cost efficiency of spells
17w3gzr+4 damage penetrates ¤% fire resistance
17w3gzr-12 your hits treat fire resistance as ¤% higher than actual value
181p15n+1 ¤% increased total power counted by warcries
181p15n-9 ¤% reduced total power counted by warcries
18879e0+2 gain ¤ reckoning when hit by an enemy
188pbb7+8 notable passive skills in radius also grant ¤% increased warcry buff effect
18a0yrl-8 ¤% reduced melee damage against heavy stunned enemies
18crjsh+1 plants have a ¤% chance to immediately overgrow when they enter your presence for the first time
18h81gs+8 your minions gain unholy might for ¤ second when they revive
18insdk+1 bonded: damage of enemies hitting you is unlucky if your runic ward has been damaged recently
18k844f+7 ¤% to critical damage bonus
18kex2n+8 ¤% increased number of rare expedition monsters
18kex2n+8 ¤% increased number of rare expedition monsters in area
18kex2n+8 ¤% increased number of rare expedition monsters in map
18kex2n-8 ¤% reduced number of rare expedition monsters
18kex2n-8 ¤% reduced number of rare expedition monsters in area
18kex2n-8 ¤% reduced number of rare expedition monsters in map
18khu80+8 ¤% of life loss from hits is prevented, then that much life is lost over ¤ seconds instead
18kqssj+1 ¤% increased global evasion rating when on low life
18kqssj-9 ¤% reduced global evasion rating when on low life
18l583j-8 ¤% reduced damage with spears
18ogaqq+1 bonded: ¤% increased deflection rating
18ot59o-8 ¤% reduced maximum life per socket filled
18psn9p+1 ¤% increased movement speed per ¤ spirit, up to a maximum of ¤% other modifiers to movement speed except for sprinting do not apply
18q0xk9+1 ¤ to spirit
18qfi20+8 notable passive skills in radius also grant ¤% increased critical hit chance for spells
18qlitv+8 ¤% chance to aggravate bleeding on targets you hit with attacks
18rgdls-8 projectiles have ¤% reduced critical hit chance against enemies further than ¤m
18t35je+1 gain ¤ rage on melee hit
18usddr+8 ¤% increased armour break taken
18wjyfv+1 ¤% to thorns critical hit chance
18y3loc+8 notable passive skills in radius also grant ¤% increased dexterity
1900395-8 banner skills have ¤% reduced duration
19036xb+1 bonded: skills which empower an attack have ¤% chance to not count that attack
1913q2s+8 abysses have ¤% increased chance to lead to an abyssal depths
1913q2s+8 abysses in area have ¤% increased chance to lead to an abyssal depths
1913q2s-8 abysses have ¤% reduced chance to lead to an abyssal depths
1913q2s-8 abysses in area have ¤% reduced chance to lead to an abyssal depths
1913q2s-8 abysses in map have ¤% reduced chance to lead to an abyssal depths
192gch7-8 ¤% reduced skill speed while on full mana
192ilv5+8 ¤% increased magnitude of unholy might buffs you grant
192ilv5-8 ¤% reduced magnitude of unholy might buffs you grant
194fmma+2 skills gain ¤% of damage as extra lightning damage per ¤ runic ward cost
194spma+1 bonded: ¤% increased reservation efficiency of companion skills
1959705+2 banner skills have ¤% increased aura magnitudes
1959705-2 banner skills have ¤% reduced aura magnitudes
197bsle-8 channelling skills deal ¤% reduced damage
197fs5v+8 evasion rating also grants elemental damage reduction
197q9nq+2 this item gains bonuses from socketed items as though it was boots
1987zuc+8 breach hives have an additional wave of hiveborn monsters
1987zuc+8 breach hives have ¤ additional waves of hiveborn monsters
1987zuc+8 breach hives in map have an additional wave of hiveborn monsters
1987zuc+8 breach hives in map have ¤ additional waves of hiveborn monsters
199anxu-8 ¤% reduced life and mana regeneration rate
19c3ecb+8 map is overrun by the abyssal
19ghfym+3 ¤% increased maximum mana
19ghfym-3 ¤% reduced maximum mana
19h1dl0+8 skills to retain ¤% of glory on use
19j44x3-8 monsters have ¤% reduced critical hit chance
19nm67k-8 ¤% reduced chance to inflict ailments against enemies affected by abyssal wasting
19oosd9+8 ¤% of damage from hits is taken from your nearest totem's life before you
19p9vys+6 maim on hit
19p9vys+6 ¤% chance to maim on hit
19shqzd+8 ¤% increased spell physical damage
19shqzd-8 ¤% reduced spell physical damage
19xa9ue+8 ¤% of elemental damage is taken from mana before life
19xhkdx+8 ¤% increased quantity of waystones found
19y4am7+8 ¤% increased quantity of hiveblood found
19y4am7-8 ¤% reduced quantity of hiveblood found
19y4am7-8 ¤% reduced quantity of hiveblood found in map
19yc1cu+2 used when you are affected by a slow
19zjexs+8 conquered small passive skills also grant ¤% increased energy shield
19zjexs-8 conquered small passive skills also grant ¤% reduced energy shield
1a28pc8+1 ¤ to maximum life per ¤ armour on equipped helmet
1a4n9vg+8 ¤% increased chance for abyssal monsters to have abyssal modifiers
1a4n9vg-8 ¤% reduced chance for abyssal monsters in map to have abyssal modifiers
1a4n9vg-8 ¤% reduced chance for abyssal monsters to have abyssal modifiers
1a70g7a-8 ¤% reduced bonuses gained from equipped rings
1a7oa9d+2 ¤% surpassing chance for empowered slams to cause an aftershock
1a9u88t+3 gain ¤ life per enemy hit with attacks
1a9u88t-11 lose ¤ life per enemy hit with attacks
1adu9mz+1 bonded: buffs on you expire ¤% faster
1agc48n+8 you count as on low life if you reached low life in the past ¤ second
1akmw76+8 runic monsters are duplicated
1akmw76+8 runic monsters in your maps are duplicated
1am2n35-8 ¤% reduced spell damage per ¤ intelligence
1amwpx4-8 ¤% less spell fire damage
1aqhu7v-8 projectiles deal ¤% reduced damage with hits against enemies further than ¤m
1aswexn+1 ¤% increased armour, evasion and energy shield while your companion is in your presence
1aswexn-1 ¤% reduced armour, evasion and energy shield while your companion is in your presence
1atajcn-8 ¤% reduced culling strike threshold
1ay2qb8+1 ¤ to stun threshold per ¤ maximum runic ward
1ay2qb8-1 ¤ to stun threshold per ¤ maximum runic ward
1ayaev0-8 ¤% reduced endurance, frenzy and power charge duration
1ayb1l0-8 ¤% reduced amount of mana leeched
1aylbok+8 area contains a summoning circle
1aylbok+8 area contains a summoning circle area contains ¤ reactivation runes
1aylbok+8 map contains ¤ additional summoning circles
1aym036+8 hits have ¤% chance to ignore enemy monster physical damage reduction
1aym036+8 hits ignore enemy monster physical damage reduction
1azg9g1+8 small passive skills in radius also grant ¤% chance to poison on hit
1b0ryd2-8 ¤% reduced attack damage
1b4ahy8+1 bonded: ¤% reduced damage taken from projectile hits
1b5cryc+8 inflict ¤ critical weakness on enemies within ¤ metres of shades you create
1b62nw5+8 expeditions contain ¤ vaal relic in map
1b68nu9+8 impales ¤ time on hit with slam skills
1b7n8o0+1 allies in your presence deal ¤ to ¤ added attack lightning damage
1b7wgq3+1 bonded: ¤% increased evasion rating
1b8l16p-8 ¤% reduced critical hit chance if you haven't dealt a critical hit recently
1bbtoha+1 bonded: ¤% reduced freeze duration on you
1bct29f+1 bonded: ¤% increased energy shield recharge rate
1bek2mk+4 ¤% increased armour
1bek2mk-12 ¤% reduced armour
1bjtwqf+1 damage blocked is recouped as mana
1bjtwqf+9 ¤% of damage blocked is recouped as mana
1bksqh9+1 ¤% increased mana cost efficiency if you haven't dodge rolled recently
1bksqh9-1 ¤% reduced mana cost efficiency if you haven't dodge rolled recently
1bmiiq3-8 ¤% reduced attack damage while surrounded
1bmvmpu-8 ¤% reduced hazard area of effect
1bmwsyu+8 invocated spells deal ¤% increased damage
1bmwsyu-8 invocated spells deal ¤% reduced damage
1bn1p2p+2 final strikes can be performed twice in succession
1bng8d8+1 ¤ to ¤ physical thorns damage
1bo2sr1+1 companions deal ¤% more damage for each different type of dead companion you have
1bpm8cf+8 small passive skills in radius also grant ¤% to cold resistance
1bqtnoi-8 ¤% less spell damage
1brnds4+8 gain ¤% of damage as extra cold damage while you are missing runic ward
1bs211o+1 targets that are blinded, maimed, and bleeding cannot evade your hits
1bs74va+8 wombgifts have ¤% chance to drop one level higher
1bsfjkn+8 avoid lightning damage from hits
1bsile3+8 melee hits count as rampage kills rampage
1bsucq8+8 abysses have a ¤% chance to contain ¤ additional pits
1bsucq8+8 area contains four additional abysses
1bsucq8+8 area has ¤% chance to contain four additional abysses
1bsucq8+8 map contains four additional abysses
1btc42y+7 ¤% increased cast speed
1btc42y-7 ¤% reduced cast speed
1bv2uzf+1 bonded: ¤% increased presence area of effect
1bvjnas+8 damage over time bypasses your energy shield while not on full life, sacrifice ¤% of maximum mana per second to recover that much life
1bvozkg+1 maim on critical hit
1bvu0bz+8 ¤% increased effectiveness of rare breach monsters
1bvu0bz-8 ¤% reduced effectiveness of rare breach monsters
1bvu0bz-8 ¤% reduced effectiveness of rare breach monsters in map
1bx1mea+1 ¤ to all attributes
1bxpan8+8 ¤% increased amount of magic chests
1bxpan8-8 ¤% reduced amount of magic chests
1bzrnb2+7 ¤% to all elemental resistances
1c1kj1v+1 bonded: recover ¤% of maximum mana when you collect a remnant
1c1v9zu+1 you take ¤% of damage from blocked hits
1c2uge9+1 poisons you inflict deal damage ¤% faster
1c2uge9-1 poisons you inflict deal damage ¤% slower
1c4zpys+3 ¤% chance for spell skills to fire ¤ additional projectiles
1c6bz0e+1 convert ¤% of requirements to intelligence
1c83r0a+2 ¤% to fire and cold resistances
1c8mgge+1 ¤% chance when you gain a frenzy charge to gain an additional frenzy charge
1c8mgge+9 gain an additional frenzy charge when you gain a frenzy charge
1cb2j5v+2 ¤% increased duration of curses on you
1cb2j5v-2 ¤% reduced duration of curses on you
1cckgfn+7 ¤% to chaos resistance
1ce2yph+1 bonded: ¤ to maximum mana
1cgd7wr-8 ¤% reduced rarity of items found when on low life
1chk6yn+8 gain volatility on critical hit
1ciqijt+2 dazes on hit
1ciqijt+2 ¤% chance to daze on hit
1cm1vij+8 ¤% more curse magnitudes
1cm1vij-8 ¤% less curse magnitudes
1cncdto-8 ¤% reduced trap damage
1cnuoxf+1 skills have ¤% chance to not remove charges but still count as consuming them
1cpn3vs-8 ¤% reduced mana cost efficiency of curses
1crkmx7+8 small passive skills in radius also grant ¤% to fire resistance
1cs6g66+8 area contains ¤ additional packs of iron guards
1cs9mqd+8 gain redblade ferocity for ¤ second when your warcry counts at least ¤ power
1cusz2e+12 allocates a debt to darkness
1cusz2e+12 allocates a thirst for more
1cusz2e+12 allocates abasement
1cusz2e+12 allocates acceleration
1cusz2e+12 allocates adaptable assault
1cusz2e+12 allocates adaptive skin
1cusz2e+12 allocates admonisher
1cusz2e+12 allocates adrenaline rush
1cusz2e+12 allocates advanced munitions
1cusz2e+12 allocates adverse growth
1cusz2e+12 allocates afterimage
1cusz2e+12 allocates aftershocks
1cusz2e+12 allocates against the elements
1cusz2e+12 allocates aggravation
1cusz2e+12 allocates agile sprinter
1cusz2e+12 allocates agile succession
1cusz2e+12 allocates agonising calamity
1cusz2e+12 allocates alchemical oil
1cusz2e+12 allocates all for one
1cusz2e+12 allocates all natural
1cusz2e+12 allocates altered brain chemistry
1cusz2e+12 allocates alternating current
1cusz2e+12 allocates among the hordes
1cusz2e+12 allocates ancestral alacrity
1cusz2e+12 allocates ancestral artifice
1cusz2e+12 allocates ancestral blockade
1cusz2e+12 allocates ancestral boon
1cusz2e+12 allocates ancient aegis
1cusz2e+12 allocates anticipation
1cusz2e+12 allocates apocalypse
1cusz2e+12 allocates apostle of decay
1cusz2e+12 allocates arcane alchemy
1cusz2e+12 allocates arcane blossom
1cusz2e+12 allocates arcane intensity
1cusz2e+12 allocates arcane mixtures
1cusz2e+12 allocates arcane nature
1cusz2e+12 allocates arcane remnants
1cusz2e+12 allocates archon of the blizzard
1cusz2e+12 allocates archon of the storm
1cusz2e+12 allocates archon of undeath
1cusz2e+12 allocates armed force
1cusz2e+12 allocates arohongui's crescent
1cusz2e+12 allocates arsonist
1cusz2e+12 allocates artillery strike
1cusz2e+12 allocates asceticism
1cusz2e+12 allocates aspiring genius
1cusz2e+12 allocates at your command
1cusz2e+12 allocates augmented flesh
1cusz2e+12 allocates authority
1cusz2e+12 allocates autumn forest
1cusz2e+12 allocates avalanche
1cusz2e+12 allocates avoiding deflection
1cusz2e+12 allocates back in action
1cusz2e+12 allocates backup plan
1cusz2e+12 allocates bannerman
1cusz2e+12 allocates barbaric strength
1cusz2e+12 allocates barbed head
1cusz2e+12 allocates barrier of venarius
1cusz2e+12 allocates bashing beast
1cusz2e+12 allocates bastion of light
1cusz2e+12 allocates battle dance
1cusz2e+12 allocates battle fever
1cusz2e+12 allocates battle trance
1cusz2e+12 allocates bear's roar
1cusz2e+12 allocates beastial skin
1cusz2e+12 allocates beef
1cusz2e+12 allocates behemoth
1cusz2e+12 allocates bestial rage
1cusz2e+12 allocates bhatair's storm
1cusz2e+12 allocates biting frost
1cusz2e+12 allocates blackfire brew
1cusz2e+12 allocates blade capacitor
1cusz2e+12 allocates blade catcher
1cusz2e+12 allocates blade flurry
1cusz2e+12 allocates blade transistor
1cusz2e+12 allocates bladekeeper
1cusz2e+12 allocates blademaster
1cusz2e+12 allocates blazing arms
1cusz2e+12 allocates bleeding out
1cusz2e+12 allocates blessing of the moon
1cusz2e+12 allocates blighted barbs
1cusz2e+12 allocates blighted blade
1cusz2e+12 allocates blinding strike
1cusz2e+12 allocates blistering sandstorm
1cusz2e+12 allocates blood of rage
1cusz2e+12 allocates blood of the wolf
1cusz2e+12 allocates blood rush
1cusz2e+12 allocates blood transfusion
1cusz2e+12 allocates bloodletting
1cusz2e+12 allocates bloodthirsty
1cusz2e+12 allocates blurred motion
1cusz2e+12 allocates bolstering yell
1cusz2e+12 allocates bond of the ape
1cusz2e+12 allocates bond of the cat
1cusz2e+12 allocates bond of the mamba
1cusz2e+12 allocates bond of the owl
1cusz2e+12 allocates bond of the viper
1cusz2e+12 allocates bond of the wolf
1cusz2e+12 allocates bone armour
1cusz2e+12 allocates bone spike
1cusz2e+12 allocates boon of the beast
1cusz2e+12 allocates boundless growth
1cusz2e+12 allocates bounty hunter
1cusz2e+12 allocates brain freeze
1cusz2e+12 allocates brain storm
1cusz2e+12 allocates branching bolts
1cusz2e+12 allocates bravado
1cusz2e+12 allocates breakage
1cusz2e+12 allocates breaking blows
1cusz2e+12 allocates breaking point
1cusz2e+12 allocates breath of fire
1cusz2e+12 allocates breath of ice
1cusz2e+12 allocates breath of lightning
1cusz2e+12 allocates brinerot ferocity
1cusz2e+12 allocates bringer of order
1cusz2e+12 allocates briny carapace
1cusz2e+12 allocates brother in arms
1cusz2e+12 allocates brush off
1cusz2e+12 allocates brute strength
1cusz2e+12 allocates building toxins
1cusz2e+12 allocates burn away
1cusz2e+12 allocates burning nature
1cusz2e+12 allocates burning strikes
1cusz2e+12 allocates burnout
1cusz2e+12 allocates cacophony
1cusz2e+12 allocates captivating companionship
1cusz2e+12 allocates careful aim
1cusz2e+12 allocates careful consideration
1cusz2e+12 allocates careful planning
1cusz2e+12 allocates casting cascade
1cusz2e+12 allocates cataclysm
1cusz2e+12 allocates catalysis
1cusz2e+12 allocates catalytic trigger
1cusz2e+12 allocates catapult
1cusz2e+12 allocates celestial concoction
1cusz2e+12 allocates chakra of breathing
1cusz2e+12 allocates chakra of elements
1cusz2e+12 allocates chakra of impact
1cusz2e+12 allocates chakra of life
1cusz2e+12 allocates chakra of rhythm
1cusz2e+12 allocates chakra of sight
1cusz2e+12 allocates chakra of stability
1cusz2e+12 allocates chakra of thought
1cusz2e+12 allocates champion of sarn
1cusz2e+12 allocates champion of theopolis
1cusz2e+12 allocates channelled heritage
1cusz2e+12 allocates chilled to the bone
1cusz2e+12 allocates chillproof
1cusz2e+12 allocates chronomancy
1cusz2e+12 allocates cirel of tarth's light
1cusz2e+12 allocates clawed hammer
1cusz2e+12 allocates clever construction
1cusz2e+12 allocates climate change
1cusz2e+12 allocates close confines
1cusz2e+12 allocates cluster bombs
1cusz2e+12 allocates coagulation
1cusz2e+12 allocates coated arms
1cusz2e+12 allocates cold coat
1cusz2e+12 allocates cold nature
1cusz2e+12 allocates colossal shield
1cusz2e+12 allocates colossal weapon
1cusz2e+12 allocates combat prowess
1cusz2e+12 allocates coming calamity
1cusz2e+12 allocates commanding rage
1cusz2e+12 allocates conall the hunted
1cusz2e+12 allocates concussive attack
1cusz2e+12 allocates conductive embrace
1cusz2e+12 allocates congelation
1cusz2e+12 allocates conjurer's catalyst
1cusz2e+12 allocates conjurer's cocktail
1cusz2e+12 allocates conservative casting
1cusz2e+12 allocates consistent intake
1cusz2e+12 allocates constricting
1cusz2e+12 allocates convalescence
1cusz2e+12 allocates cooked
1cusz2e+12 allocates core of the guardian
1cusz2e+12 allocates counterstancing
1cusz2e+12 allocates coursing energy
1cusz2e+12 allocates cranial impact
1cusz2e+12 allocates craving slaughter
1cusz2e+12 allocates cremating cries
1cusz2e+12 allocates cremation
1cusz2e+12 allocates crippling toxins
1cusz2e+12 allocates cross strike
1cusz2e+12 allocates cruel methods
1cusz2e+12 allocates crushing fear
1cusz2e+12 allocates crushing judgement
1cusz2e+12 allocates crushing verdict
1cusz2e+12 allocates crypt acolyte
1cusz2e+12 allocates crypt keeper
1cusz2e+12 allocates crystal elixir
1cusz2e+12 allocates crystalline flesh
1cusz2e+12 allocates crystalline resistance
1cusz2e+12 allocates crystallised immunities
1cusz2e+12 allocates cull the hordes
1cusz2e+12 allocates curved weapon
1cusz2e+12 allocates cut to the bone
1cusz2e+12 allocates danger close
1cusz2e+12 allocates dangerous blossom
1cusz2e+12 allocates dark entries
1cusz2e+12 allocates dark entropy
1cusz2e+12 allocates dead can dance
1cusz2e+12 allocates deadly flourish
1cusz2e+12 allocates deadly invocations
1cusz2e+12 allocates deafening cries
1cusz2e+12 allocates death from afar
1cusz2e+12 allocates deceptive coin
1cusz2e+12 allocates decisive retreat
1cusz2e+12 allocates decrepifying curse
1cusz2e+12 allocates deep chalice
1cusz2e+12 allocates deep freeze
1cusz2e+12 allocates deep trance
1cusz2e+12 allocates defensive reflexes
1cusz2e+12 allocates defensive stance
1cusz2e+12 allocates defiance
1cusz2e+12 allocates dekhara swiftness
1cusz2e+12 allocates delayed danger
1cusz2e+12 allocates demolitionist
1cusz2e+12 allocates dependable ward
1cusz2e+12 allocates desensitisation
1cusz2e+12 allocates desert's scorn
1cusz2e+12 allocates desperate times
1cusz2e+12 allocates despoliation
1cusz2e+12 allocates deterioration
1cusz2e+12 allocates devastating devices
1cusz2e+12 allocates devastation
1cusz2e+12 allocates dimensional weakspot
1cusz2e+12 allocates direct approach
1cusz2e+12 allocates disciplined training
1cusz2e+12 allocates disorientation
1cusz2e+12 allocates dispatch foes
1cusz2e+12 allocates dissimulation
1cusz2e+12 allocates distant dreamer
1cusz2e+12 allocates distilled power
1cusz2e+12 allocates distracted target
1cusz2e+12 allocates dizzying hits
1cusz2e+12 allocates dizzying sweep
1cusz2e+12 allocates dominion
1cusz2e+12 allocates dominus' providence
1cusz2e+12 allocates doomsayer
1cusz2e+12 allocates draiocht cleansing
1cusz2e+12 allocates dread engineer's concoction
1cusz2e+12 allocates dreamcatcher
1cusz2e+12 allocates drenched
1cusz2e+12 allocates dynamism
1cusz2e+12 allocates easy going
1cusz2e+12 allocates easy target
1cusz2e+12 allocates echoing flames
1cusz2e+12 allocates echoing frost
1cusz2e+12 allocates echoing pulse
1cusz2e+12 allocates echoing thunder
1cusz2e+12 allocates effervescent
1cusz2e+12 allocates efficient alchemy
1cusz2e+12 allocates efficient casting
1cusz2e+12 allocates efficient contraptions
1cusz2e+12 allocates efficient inscriptions
1cusz2e+12 allocates efficient killing
1cusz2e+12 allocates efficient loading
1cusz2e+12 allocates eldritch will
1cusz2e+12 allocates electric amplification
1cusz2e+12 allocates electric blood
1cusz2e+12 allocates electrified claw
1cusz2e+12 allocates electrifying daze
1cusz2e+12 allocates electrifying nature
1cusz2e+12 allocates electrocuting exposure
1cusz2e+12 allocates electrocution
1cusz2e+12 allocates electrotherapy
1cusz2e+12 allocates embodiment of death
1cusz2e+12 allocates embodiment of frost
1cusz2e+12 allocates embodiment of lightning
1cusz2e+12 allocates emboldened avatar
1cusz2e+12 allocates emboldening casts
1cusz2e+12 allocates emboldening lead
1cusz2e+12 allocates embracing frost
1cusz2e+12 allocates emergency cork
1cusz2e+12 allocates empowering infusions
1cusz2e+12 allocates empowering remains
1cusz2e+12 allocates empowering remnants
1cusz2e+12 allocates encompassing domain
1cusz2e+12 allocates endless blizzard
1cusz2e+12 allocates endless circuit
1cusz2e+12 allocates endless dance
1cusz2e+12 allocates endurance
1cusz2e+12 allocates endured suffering
1cusz2e+12 allocates enduring archon
1cusz2e+12 allocates enduring deflection
1cusz2e+12 allocates energise
1cusz2e+12 allocates energising archon
1cusz2e+12 allocates energising deflection
1cusz2e+12 allocates engineered blaze
1cusz2e+12 allocates engineering enigma
1cusz2e+12 allocates enhanced barrier
1cusz2e+12 allocates enhanced reflexes
1cusz2e+12 allocates enhancing attacks
1cusz2e+12 allocates entropic incarnation
1cusz2e+12 allocates enveloping presence
1cusz2e+12 allocates equilibrium
1cusz2e+12 allocates erraticism
1cusz2e+12 allocates escalating mayhem
1cusz2e+12 allocates escalating toxins
1cusz2e+12 allocates escalation
1cusz2e+12 allocates escape strategy
1cusz2e+12 allocates escape velocity
1cusz2e+12 allocates essence infusion
1cusz2e+12 allocates eternal agony
1cusz2e+12 allocates ether flow
1cusz2e+12 allocates event horizon
1cusz2e+12 allocates everlasting glory
1cusz2e+12 allocates everlasting infusions
1cusz2e+12 allocates evocational practitioner
1cusz2e+12 allocates excruciation
1cusz2e+12 allocates expendable army
1cusz2e+12 allocates exploit
1cusz2e+12 allocates exploit the elements
1cusz2e+12 allocates explosive empowerment
1cusz2e+12 allocates explosive impact
1cusz2e+12 allocates exposed to the cosmos
1cusz2e+12 allocates exposed to the inferno
1cusz2e+12 allocates exposed to the storm
1cusz2e+12 allocates extinguishing exhalation
1cusz2e+12 allocates eye for trouble
1cusz2e+12 allocates falcon technique
1cusz2e+12 allocates fan the flames
1cusz2e+12 allocates far sighted
1cusz2e+12 allocates fast acting toxins
1cusz2e+12 allocates fate finding
1cusz2e+12 allocates fated end
1cusz2e+12 allocates favourable odds
1cusz2e+12 allocates fearful paralysis
1cusz2e+12 allocates feathered fletching
1cusz2e+12 allocates feel the earth
1cusz2e+12 allocates fervour
1cusz2e+12 allocates festering wounds
1cusz2e+12 allocates final barrage
1cusz2e+12 allocates finality
1cusz2e+12 allocates finesse
1cusz2e+12 allocates finish the job
1cusz2e+12 allocates finish them
1cusz2e+12 allocates firestarter
1cusz2e+12 allocates first approach
1cusz2e+12 allocates first principle of the hollow
1cusz2e+12 allocates first teachings of the keeper
1cusz2e+12 allocates flamekeeper
1cusz2e+12 allocates flamewalker
1cusz2e+12 allocates flare
1cusz2e+12 allocates flash storm
1cusz2e+12 allocates flashy parrying
1cusz2e+12 allocates fleshcrafting
1cusz2e+12 allocates flip the script
1cusz2e+12 allocates flow of life
1cusz2e+12 allocates flow of time
1cusz2e+12 allocates flurry
1cusz2e+12 allocates focused channel
1cusz2e+12 allocates focused thrust
1cusz2e+12 allocates for battle
1cusz2e+12 allocates for honour
1cusz2e+12 allocates for justice
1cusz2e+12 allocates forager
1cusz2e+12 allocates forces of nature
1cusz2e+12 allocates forcewave
1cusz2e+12 allocates forthcoming
1cusz2e+12 allocates fortified aegis
1cusz2e+12 allocates fortified flask
1cusz2e+12 allocates fortified location
1cusz2e+12 allocates fortifying blood
1cusz2e+12 allocates frantic fighter
1cusz2e+12 allocates frantic reach
1cusz2e+12 allocates frantic swings
1cusz2e+12 allocates frazzled
1cusz2e+12 allocates freedom of movement
1cusz2e+12 allocates frenetic
1cusz2e+12 allocates frostwalker
1cusz2e+12 allocates frozen claw
1cusz2e+12 allocates frozen limit
1cusz2e+12 allocates fuel the fight
1cusz2e+12 allocates full counter
1cusz2e+12 allocates full recovery
1cusz2e+12 allocates full salvo
1cusz2e+12 allocates fulmination
1cusz2e+12 allocates gelid fangs
1cusz2e+12 allocates gem enthusiast
1cusz2e+12 allocates general electric
1cusz2e+12 allocates general's bindings
1cusz2e+12 allocates giants bellow
1cusz2e+12 allocates giantslayer
1cusz2e+12 allocates gigantic following
1cusz2e+12 allocates glaciated
1cusz2e+12 allocates glaciation
1cusz2e+12 allocates glancing deflection
1cusz2e+12 allocates glazed flesh
1cusz2e+12 allocates glorious anticipation
1cusz2e+12 allocates goring
1cusz2e+12 allocates grace of the ancestors
1cusz2e+12 allocates grandstanding
1cusz2e+12 allocates gravedigger
1cusz2e+12 allocates greatest defence
1cusz2e+12 allocates greatsword
1cusz2e+12 allocates grenadier
1cusz2e+12 allocates grip of evil
1cusz2e+12 allocates grit
1cusz2e+12 allocates groundbreaking
1cusz2e+12 allocates grounded chalice
1cusz2e+12 allocates growing peril
1cusz2e+12 allocates growing swarm
1cusz2e+12 allocates guided hand
1cusz2e+12 allocates guts
1cusz2e+12 allocates guttural roar
1cusz2e+12 allocates hail
1cusz2e+12 allocates hale heart
1cusz2e+12 allocates hale traveller
1cusz2e+12 allocates hallowed
1cusz2e+12 allocates harmonic generator
1cusz2e+12 allocates harness the elements
1cusz2e+12 allocates harsh winter
1cusz2e+12 allocates hastening barrier
1cusz2e+12 allocates headshot
1cusz2e+12 allocates heart of the brave
1cusz2e+12 allocates heart tissue
1cusz2e+12 allocates heartstopping presence
1cusz2e+12 allocates heatproof
1cusz2e+12 allocates heavy ammunition
1cusz2e+12 allocates heavy armour
1cusz2e+12 allocates heavy blade
1cusz2e+12 allocates heavy buffer
1cusz2e+12 allocates heavy contact
1cusz2e+12 allocates heavy drinker
1cusz2e+12 allocates heavy frost
1cusz2e+12 allocates heavy weaponry
1cusz2e+12 allocates hefty unit
1cusz2e+12 allocates hidden hand
1cusz2e+12 allocates hide of the bear
1cusz2e+12 allocates high alert
1cusz2e+12 allocates hindered capabilities
1cusz2e+12 allocates hindering obstacles
1cusz2e+12 allocates hinekora's fury
1cusz2e+12 allocates hinekora's protection
1cusz2e+12 allocates hoarfrost
1cusz2e+12 allocates holy protector
1cusz2e+12 allocates honed blade
1cusz2e+12 allocates honourless
1cusz2e+12 allocates hulking smash
1cusz2e+12 allocates hunker down
1cusz2e+12 allocates hunter
1cusz2e+12 allocates hunter's talisman
1cusz2e+12 allocates hunting companion
1cusz2e+12 allocates ice storm
1cusz2e+12 allocates ice walls
1cusz2e+12 allocates icebreaker
1cusz2e+12 allocates ichlotl's inferno
1cusz2e+12 allocates ignore pain
1cusz2e+12 allocates ikiaho's teachings
1cusz2e+12 allocates illuminated crown
1cusz2e+12 allocates imbibed power
1cusz2e+12 allocates immaterial
1cusz2e+12 allocates immolation
1cusz2e+12 allocates immortal infamy
1cusz2e+12 allocates immortal thirst
1cusz2e+12 allocates impact area
1cusz2e+12 allocates impact force
1cusz2e+12 allocates impair
1cusz2e+12 allocates impending doom
1cusz2e+12 allocates impenetrable shell
1cusz2e+12 allocates in the thick of it
1cusz2e+12 allocates in your face
1cusz2e+12 allocates incendiary
1cusz2e+12 allocates inescapable cold
1cusz2e+12 allocates infernal limit
1cusz2e+12 allocates infused edge
1cusz2e+12 allocates infused flesh
1cusz2e+12 allocates infused limits
1cusz2e+12 allocates infusing power
1cusz2e+12 allocates infusion of power
1cusz2e+12 allocates ingenuity
1cusz2e+12 allocates inherited strength
1cusz2e+12 allocates initiative
1cusz2e+12 allocates inner faith
1cusz2e+12 allocates insightfulness
1cusz2e+12 allocates inspiring ally
1cusz2e+12 allocates inspiring leader
1cusz2e+12 allocates instilled venom
1cusz2e+12 allocates insulated treads
1cusz2e+12 allocates insulating hide
1cusz2e+12 allocates intense dose
1cusz2e+12 allocates intense flames
1cusz2e+12 allocates investing energies
1cusz2e+12 allocates invigorating archon
1cusz2e+12 allocates invigorating hate
1cusz2e+12 allocates invocated echoes
1cusz2e+12 allocates invocated efficiency
1cusz2e+12 allocates invocated limit
1cusz2e+12 allocates iron slippers
1cusz2e+12 allocates irreparable
1cusz2e+12 allocates jack of all trades
1cusz2e+12 allocates javelin
1cusz2e+12 allocates kaom's blessing
1cusz2e+12 allocates kaom's roar
1cusz2e+12 allocates kept at bay
1cusz2e+12 allocates killer instinct
1cusz2e+12 allocates kitava's voracity
1cusz2e+12 allocates kite runner
1cusz2e+12 allocates knight of chitus
1cusz2e+12 allocates knight of izaro
1cusz2e+12 allocates knight of tarcus
1cusz2e+12 allocates last stand
1cusz2e+12 allocates lasting anguish
1cusz2e+12 allocates lasting boons
1cusz2e+12 allocates lasting incantations
1cusz2e+12 allocates lasting toxins
1cusz2e+12 allocates lasting trauma
1cusz2e+12 allocates lavianga's brew
1cusz2e+12 allocates lay siege
1cusz2e+12 allocates lead by example
1cusz2e+12 allocates leather bound gauntlets
1cusz2e+12 allocates leeching toxins
1cusz2e+12 allocates left hand of darkness
1cusz2e+12 allocates left ventricle
1cusz2e+12 allocates licking wounds
1cusz2e+12 allocates lifelong friend
1cusz2e+12 allocates light on your feet
1cusz2e+12 allocates lightning quick
1cusz2e+12 allocates lightning rod
1cusz2e+12 allocates lightning storm
1cusz2e+12 allocates lingering horror
1cusz2e+12 allocates lingering whispers
1cusz2e+12 allocates living death
1cusz2e+12 allocates lockdown
1cusz2e+12 allocates locked on
1cusz2e+12 allocates lone warrior
1cusz2e+12 allocates long distance relationship
1cusz2e+12 allocates loose flesh
1cusz2e+12 allocates lord of horrors
1cusz2e+12 allocates lord of the squall
1cusz2e+12 allocates low tolerance
1cusz2e+12 allocates lucidity
1cusz2e+12 allocates lucky rabbit foot
1cusz2e+12 allocates lunaris' despair
1cusz2e+12 allocates lust for power
1cusz2e+12 allocates lust for sacrifice
1cusz2e+12 allocates made to last
1cusz2e+12 allocates madness in the bones
1cusz2e+12 allocates magnum opus
1cusz2e+12 allocates maiming strike
1cusz2e+12 allocates marathon runner
1cusz2e+12 allocates marked agility
1cusz2e+12 allocates marked for death
1cusz2e+12 allocates marked for sickness
1cusz2e+12 allocates martial artistry
1cusz2e+12 allocates mass hysteria
1cusz2e+12 allocates mass rejuvenation
1cusz2e+12 allocates master fletching
1cusz2e+12 allocates master of hexes
1cusz2e+12 allocates material solidification
1cusz2e+12 allocates mauling stuns
1cusz2e+12 allocates meat recycling
1cusz2e+12 allocates mechanical genius
1cusz2e+12 allocates melding
1cusz2e+12 allocates melting flames
1cusz2e+12 allocates mending deflection
1cusz2e+12 allocates mental alacrity
1cusz2e+12 allocates mental perseverance
1cusz2e+12 allocates mental toughness
1cusz2e+12 allocates might of the ossuary
1cusz2e+12 allocates mighty tower
1cusz2e+12 allocates mind eraser
1cusz2e+12 allocates molten being
1cusz2e+12 allocates molten carapace
1cusz2e+12 allocates molten claw
1cusz2e+12 allocates moment of truth
1cusz2e+12 allocates momentum
1cusz2e+12 allocates morgana, the storm seer
1cusz2e+12 allocates multi shot
1cusz2e+12 allocates multitasking
1cusz2e+12 allocates mutewind agility
1cusz2e+12 allocates mystic avalanche
1cusz2e+12 allocates mystical rage
1cusz2e+12 allocates natural immunity
1cusz2e+12 allocates nature's bite
1cusz2e+12 allocates near at hand
1cusz2e+12 allocates near sighted
1cusz2e+12 allocates necrolyte
1cusz2e+12 allocates necromantic ward
1cusz2e+12 allocates necrosectomy
1cusz2e+12 allocates necrotic touch
1cusz2e+12 allocates necrotised flesh
1cusz2e+12 allocates ngamahu's scorching
1cusz2e+12 allocates nimble strength
1cusz2e+12 allocates non lethal
1cusz2e+12 allocates nourishing ally
1cusz2e+12 allocates nurturing guardian
1cusz2e+12 allocates oath of the brotherhood
1cusz2e+12 allocates off-balancing retort
1cusz2e+12 allocates one for all
1cusz2e+12 allocates one with flame
1cusz2e+12 allocates one with the river
1cusz2e+12 allocates one with the storm
1cusz2e+12 allocates ossification
1cusz2e+12 allocates overexposure
1cusz2e+12 allocates overflowing power
1cusz2e+12 allocates overheating blow
1cusz2e+12 allocates overload
1cusz2e+12 allocates overwhelm
1cusz2e+12 allocates overwhelming strike
1cusz2e+12 allocates overzealous
1cusz2e+12 allocates pack encouragement
1cusz2e+12 allocates paragon
1cusz2e+12 allocates paranoia
1cusz2e+12 allocates passthrough rounds
1cusz2e+12 allocates patient barrier
1cusz2e+12 allocates pefected priming
1cusz2e+12 allocates perandus heirloom
1cusz2e+12 allocates perfect opportunity
1cusz2e+12 allocates perfectly placed knife
1cusz2e+12 allocates perforation
1cusz2e+12 allocates perpetual freeze
1cusz2e+12 allocates perpetual motion
1cusz2e+12 allocates personal touch
1cusz2e+12 allocates pierce the heart
1cusz2e+12 allocates piercing claw
1cusz2e+12 allocates piercing ice
1cusz2e+12 allocates piercing shot
1cusz2e+12 allocates pile on
1cusz2e+12 allocates pin and run
1cusz2e+12 allocates pin their motivation
1cusz2e+12 allocates planned departure
1cusz2e+12 allocates pliable flesh
1cusz2e+12 allocates pocket sand
1cusz2e+12 allocates polished iron
1cusz2e+12 allocates polymathy
1cusz2e+12 allocates potent incantation
1cusz2e+12 allocates potent port
1cusz2e+12 allocates power conduction
1cusz2e+12 allocates power shots
1cusz2e+12 allocates practised hunter
1cusz2e+12 allocates precise point
1cusz2e+12 allocates precision salvo
1cusz2e+12 allocates preemptive strike
1cusz2e+12 allocates presence present
1cusz2e+12 allocates preservation
1cusz2e+12 allocates press the advantage
1cusz2e+12 allocates price of freedom
1cusz2e+12 allocates primal growth
1cusz2e+12 allocates primal protection
1cusz2e+12 allocates primal rage
1cusz2e+12 allocates primal sundering
1cusz2e+12 allocates primed to explode
1cusz2e+12 allocates prism guard
1cusz2e+12 allocates profane commander
1cusz2e+12 allocates proficiency
1cusz2e+12 allocates projectile bulwark
1cusz2e+12 allocates proliferating weeds
1cusz2e+12 allocates prolonged assault
1cusz2e+12 allocates prolonged fury
1cusz2e+12 allocates prospero's due
1cusz2e+12 allocates prospero's pact
1cusz2e+12 allocates protraction
1cusz2e+12 allocates psychic fragmentation
1cusz2e+12 allocates punctured lung
1cusz2e+12 allocates pure chaos
1cusz2e+12 allocates pure power
1cusz2e+12 allocates pyromancer
1cusz2e+12 allocates quick fingers
1cusz2e+12 allocates quick recovery
1cusz2e+12 allocates quick sand
1cusz2e+12 allocates rallying form
1cusz2e+12 allocates rallying icon
1cusz2e+12 allocates ramako's solstice
1cusz2e+12 allocates rapid reload
1cusz2e+12 allocates rapid strike
1cusz2e+12 allocates rapier
1cusz2e+12 allocates rattled
1cusz2e+12 allocates raw mana
1cusz2e+12 allocates reaching strike
1cusz2e+12 allocates readied recovery
1cusz2e+12 allocates ready to strike
1cusz2e+12 allocates reaving
1cusz2e+12 allocates redblade discipline
1cusz2e+12 allocates refills
1cusz2e+12 allocates refocus
1cusz2e+12 allocates regenerative flesh
1cusz2e+12 allocates reinforced rallying
1cusz2e+12 allocates reinvigoration
1cusz2e+12 allocates relentless fallen
1cusz2e+12 allocates remnant attraction
1cusz2e+12 allocates repeating explosives
1cusz2e+12 allocates replenishing horde
1cusz2e+12 allocates reprisal
1cusz2e+12 allocates repulsion
1cusz2e+12 allocates resolute reach
1cusz2e+12 allocates resolute reprisal
1cusz2e+12 allocates resolution
1cusz2e+12 allocates restless dead
1cusz2e+12 allocates resurging archon
1cusz2e+12 allocates retaliation
1cusz2e+12 allocates return to nature
1cusz2e+12 allocates reusable ammunition
1cusz2e+12 allocates revenge
1cusz2e+12 allocates reverberating parry
1cusz2e+12 allocates reverberation
1cusz2e+12 allocates rhythm of fire
1cusz2e+12 allocates rhythm of ice
1cusz2e+12 allocates right hand of darkness
1cusz2e+12 allocates ripping blade
1cusz2e+12 allocates rivers of blood
1cusz2e+12 allocates roaring cries
1cusz2e+12 allocates roil
1cusz2e+12 allocates roll and strike
1cusz2e+12 allocates rongokurai's grace
1cusz2e+12 allocates ruin
1cusz2e+12 allocates ruination
1cusz2e+12 allocates ruinic helm
1cusz2e+12 allocates run and gun
1cusz2e+12 allocates sacrificial blood
1cusz2e+12 allocates sand in the eyes
1cusz2e+12 allocates sanguimantic rituals
1cusz2e+12 allocates sanguine rite
1cusz2e+12 allocates sanguinic corruption
1cusz2e+12 allocates saqawal's guidance
1cusz2e+12 allocates saqawal's hide
1cusz2e+12 allocates saqawal's talon
1cusz2e+12 allocates savagery
1cusz2e+12 allocates savoured blood
1cusz2e+12 allocates savouring
1cusz2e+12 allocates scales of the wyvern
1cusz2e+12 allocates searing heat
1cusz2e+12 allocates secrets of the orb
1cusz2e+12 allocates seeing stars
1cusz2e+12 allocates self immolation
1cusz2e+12 allocates self mortification
1cusz2e+12 allocates shadow dancing
1cusz2e+12 allocates shapeshifted damage
1cusz2e+12 allocates sharpened claw
1cusz2e+12 allocates sharpened storm
1cusz2e+12 allocates shatter palm
1cusz2e+12 allocates shattered crystal
1cusz2e+12 allocates shattering
1cusz2e+12 allocates shattering blow
1cusz2e+12 allocates shattering claws
1cusz2e+12 allocates shattering daze
1cusz2e+12 allocates shedding skin
1cusz2e+12 allocates shield expertise
1cusz2e+12 allocates shimmering
1cusz2e+12 allocates shimmering mirage
1cusz2e+12 allocates shocking limit
1cusz2e+12 allocates shockproof
1cusz2e+12 allocates shockwaves
1cusz2e+12 allocates short shot
1cusz2e+12 allocates short temper
1cusz2e+12 allocates shrapnel
1cusz2e+12 allocates shredding force
1cusz2e+12 allocates shuriken
1cusz2e+12 allocates sic 'em
1cusz2e+12 allocates sigil of fire
1cusz2e+12 allocates sigil of ice
1cusz2e+12 allocates sigil of lightning
1cusz2e+12 allocates silent guardian
1cusz2e+12 allocates silent steps
1cusz2e+12 allocates singular purpose
1cusz2e+12 allocates siphon
1cusz2e+12 allocates sitting duck
1cusz2e+12 allocates skullcrusher
1cusz2e+12 allocates slicing stance
1cusz2e+12 allocates sling shots
1cusz2e+12 allocates slippery ice
1cusz2e+12 allocates slow burn
1cusz2e+12 allocates smoke inhalation
1cusz2e+12 allocates sniper
1cusz2e+12 allocates solaris' wrath
1cusz2e+12 allocates soul bloom
1cusz2e+12 allocates spaghettification
1cusz2e+12 allocates specialised shots
1cusz2e+12 allocates specialty sapper
1cusz2e+12 allocates spectral ward
1cusz2e+12 allocates spell haste
1cusz2e+12 allocates spellblade
1cusz2e+12 allocates spike pit
1cusz2e+12 allocates spiked armour
1cusz2e+12 allocates spiked shield
1cusz2e+12 allocates spiral into depression
1cusz2e+12 allocates spiral into insanity
1cusz2e+12 allocates spiral into mania
1cusz2e+12 allocates spirit of daresso
1cusz2e+12 allocates spirit of the bear
1cusz2e+12 allocates spirit of the wolf
1cusz2e+12 allocates spirit of the wyvern
1cusz2e+12 allocates splinters
1cusz2e+12 allocates split shot
1cusz2e+12 allocates split the earth
1cusz2e+12 allocates splitting ground
1cusz2e+12 allocates spray and pray
1cusz2e+12 allocates spreading shocks
1cusz2e+12 allocates spring forest
1cusz2e+12 allocates spring well
1cusz2e+12 allocates stacking toxins
1cusz2e+12 allocates staggering palm
1cusz2e+12 allocates staggering wounds
1cusz2e+12 allocates stand and deliver
1cusz2e+12 allocates stand ground
1cusz2e+12 allocates staunch deflection
1cusz2e+12 allocates staunching
1cusz2e+12 allocates steadfast resolve
1cusz2e+12 allocates stigmata
1cusz2e+12 allocates stimulants
1cusz2e+12 allocates stomped
1cusz2e+12 allocates stopping power
1cusz2e+12 allocates storm driven
1cusz2e+12 allocates storm surge
1cusz2e+12 allocates storm swell
1cusz2e+12 allocates storm's rebuke
1cusz2e+12 allocates stormbreaker
1cusz2e+12 allocates stormcharged
1cusz2e+12 allocates stormkeeper
1cusz2e+12 allocates stormwalker
1cusz2e+12 allocates straight shot
1cusz2e+12 allocates strike fast
1cusz2e+12 allocates strike true
1cusz2e+12 allocates stripped defences
1cusz2e+12 allocates strong brew
1cusz2e+12 allocates strong chin
1cusz2e+12 allocates stupefy
1cusz2e+12 allocates sturdy ally
1cusz2e+12 allocates stylebender
1cusz2e+12 allocates substitution
1cusz2e+12 allocates subterfuge mask
1cusz2e+12 allocates succour
1cusz2e+12 allocates sudden escalation
1cusz2e+12 allocates sudden infuriation
1cusz2e+12 allocates sundering
1cusz2e+12 allocates surging beast
1cusz2e+12 allocates surging currents
1cusz2e+12 allocates sweeping flame
1cusz2e+12 allocates swift blocking
1cusz2e+12 allocates swift claw
1cusz2e+12 allocates swift flight
1cusz2e+12 allocates swift interruption
1cusz2e+12 allocates symbol of defiance
1cusz2e+12 allocates tactical retreat
1cusz2e+12 allocates tainted strike
1cusz2e+12 allocates tasalio's torrent
1cusz2e+12 allocates taste for blood
1cusz2e+12 allocates taut flesh
1cusz2e+12 allocates tawhoa's cultivation
1cusz2e+12 allocates tawhoa's overgrowth
1cusz2e+12 allocates tempered chalice
1cusz2e+12 allocates tempered defences
1cusz2e+12 allocates tempered mind
1cusz2e+12 allocates temporal mastery
1cusz2e+12 allocates tenfold attacks
1cusz2e+12 allocates thaumaturgic generator
1cusz2e+12 allocates the fabled stag
1cusz2e+12 allocates the frenzied bear
1cusz2e+12 allocates the great boar
1cusz2e+12 allocates the howling primate
1cusz2e+12 allocates the molten one's gift
1cusz2e+12 allocates the noble wolf
1cusz2e+12 allocates the power within
1cusz2e+12 allocates the quick fox
1cusz2e+12 allocates the raging ox
1cusz2e+12 allocates the soul meridian
1cusz2e+12 allocates the spring hare
1cusz2e+12 allocates the wild cat
1cusz2e+12 allocates the winter owl
1cusz2e+12 allocates thickened arteries
1cusz2e+12 allocates thicket warding
1cusz2e+12 allocates thin ice
1cusz2e+12 allocates thirst for endurance
1cusz2e+12 allocates thirst for power
1cusz2e+12 allocates thornhide
1cusz2e+12 allocates thrill of battle
1cusz2e+12 allocates thrill of the fight
1cusz2e+12 allocates thrill of the hunt
1cusz2e+12 allocates throatseeker
1cusz2e+12 allocates throne of blades
1cusz2e+12 allocates thunderstruck
1cusz2e+12 allocates tides of change
1cusz2e+12 allocates time manipulation
1cusz2e+12 allocates titanic
1cusz2e+12 allocates tolerant equipment
1cusz2e+12 allocates torturer's thrill
1cusz2e+12 allocates total incineration
1cusz2e+12 allocates touch of the grave
1cusz2e+12 allocates touch the arcane
1cusz2e+12 allocates towering shield
1cusz2e+12 allocates toxic sludge
1cusz2e+12 allocates toxic tolerance
1cusz2e+12 allocates trained deflection
1cusz2e+12 allocates trained turrets
1cusz2e+12 allocates tribal fury
1cusz2e+12 allocates trick shot
1cusz2e+12 allocates tukohama's brew
1cusz2e+12 allocates tukohama's fury
1cusz2e+12 allocates turn the clock back
1cusz2e+12 allocates turn the clock forward
1cusz2e+12 allocates unbending
1cusz2e+12 allocates unbothering cold
1cusz2e+12 allocates unbound forces
1cusz2e+12 allocates unbreakable
1cusz2e+12 allocates unerring impact
1cusz2e+12 allocates unexpected finesse
1cusz2e+12 allocates unfettered
1cusz2e+12 allocates unforgiving
1cusz2e+12 allocates unhindered
1cusz2e+12 allocates unimpeded
1cusz2e+12 allocates unleash fire
1cusz2e+12 allocates unnatural resilience
1cusz2e+12 allocates unsight
1cusz2e+12 allocates unspoken bond
1cusz2e+12 allocates unstoppable barrier
1cusz2e+12 allocates unyielding
1cusz2e+12 allocates urgent call
1cusz2e+12 allocates utility ordnance
1cusz2e+12 allocates utmost offering
1cusz2e+12 allocates valako's tempest
1cusz2e+12 allocates vale shelter
1cusz2e+12 allocates vampiric embrace
1cusz2e+12 allocates vampiric transfusion
1cusz2e+12 allocates vastiri storm
1cusz2e+12 allocates veil beyond death
1cusz2e+12 allocates vengeance
1cusz2e+12 allocates vengeful fury
1cusz2e+12 allocates versatile arms
1cusz2e+12 allocates vial of blood
1cusz2e+12 allocates viciousness
1cusz2e+12 allocates vigilance
1cusz2e+12 allocates vigorous remnants
1cusz2e+12 allocates vile mending
1cusz2e+12 allocates viridi's will
1cusz2e+12 allocates vivisection
1cusz2e+12 allocates vocal empowerment
1cusz2e+12 allocates void
1cusz2e+12 allocates volatile grenades
1cusz2e+12 allocates volcanic skin
1cusz2e+12 allocates voll's protection
1cusz2e+12 allocates voracious
1cusz2e+12 allocates vulgar methods
1cusz2e+12 allocates waning hindrances
1cusz2e+12 allocates warding fetish
1cusz2e+12 allocates warding potions
1cusz2e+12 allocates warlord berserker
1cusz2e+12 allocates warlord leader
1cusz2e+12 allocates warm the heart
1cusz2e+12 allocates wary dodging
1cusz2e+12 allocates wasting
1cusz2e+12 allocates wasting casts
1cusz2e+12 allocates waters of life
1cusz2e+12 allocates weary traveller
1cusz2e+12 allocates well of power
1cusz2e+12 allocates wellspring
1cusz2e+12 allocates whirling assault
1cusz2e+12 allocates whispers from the dark
1cusz2e+12 allocates wide barrier
1cusz2e+12 allocates wild storm
1cusz2e+12 allocates wither away
1cusz2e+12 allocates wolf's claw
1cusz2e+12 allocates woodland aspect
1cusz2e+12 allocates wrapped quiver
1cusz2e+12 allocates wyvern's breath
1cusz2e+12 allocates zarokh's gift
1cusz2e+12 allocates zone of control
1cwoxbo+1 chance to block damage is lucky
1cwoxbo-9 chance to block attack damage is unlucky
1cwptjo+8 your strikes are vampirically boosted once every ¤ seconds
1cwrib5-8 offering skills have ¤% reduced duration
1cy1ihk+1 bonded: ¤% increased evasion rating if you've consumed a frenzy charge recently
1d3dc1h+7 ¤% increased flammability magnitude
1d3dc1h-15 ¤% reduced flammability magnitude
1d5liw5+8 ¤% increased critical spell damage bonus per critical hit you've dealt with spells recently
1d6w2yl+5 ¤% increased spell damage
1d6w2yl-13 ¤% reduced spell damage
1d7a948+8 abyss monsters in your maps grant ¤% increased experience
1d7a948-8 abyss monsters in your maps grant ¤% reduced experience
1d7a948-8 abyssal monsters grant ¤% reduced experience
1d8bnpf+8 inflict haunted for ¤ second on blinding an enemy
1de604z+1 bonded: ¤% increased duration of damaging ailments on enemies
1dg2k7-8 ¤% reduced damage with swords
1dh0dr2+2 area contains ¤% increased number of remnants
1dipmn7+2 used when you take cold damage from a hit
1djjxp1+2 ¤% chance to sunder fully broken armour on hit
1djoump+1 every rage also grants ¤% increased armour
1do8c2o+2 projectiles have ¤% chance for an additional projectile when forking
1dpimf7+8 inflict cold exposure on hit
1dpimf7+8 inflict cold exposure on hit, lowering total cold resistance by ¤%
1dqma1q+8 you have unholy might
1dvg955+1 gain ¤% of damage as extra fire damage
1e39wnc-8 ¤% reduced melee damage if you've dealt a projectile attack hit in the past eight seconds
1e5ixy8+3 adds ¤ to ¤ physical damage to attacks
1e5zoq1+3 gain deflection rating equal to ¤% of evasion rating
1e780ue+2 adds vaal beacons to a map ¤ use remaining
1e780ue+2 adds vaal beacons to a map ¤ uses remaining
1e7jell+1 attacks spend ¤% of your maximum runic ward if possible to gain that much added physical damage
1e8b24n+1 bonded: ¤% increased elemental damage
1e8d3dt+1 bonded: ¤% increased armour if you've consumed an endurance charge recently
1e8hbh9-8 ¤% reduced warcry buff effect
1e999c2+1 bonded: ¤% increased stun buildup
1e999ea+8 conquered small passive skills also grant ¤% increased spell damage
1e999ea-8 conquered small passive skills also grant ¤% reduced spell damage
1eaa009+1 ¤% increased deflection rating
1eaa009-9 ¤% reduced deflection rating
1eaaopu+8 areas with powerful map bosses contain an additional strongbox
1eaaopu+8 areas with powerful map bosses contain ¤ additional strongboxes
1eapdlh+8 recover ¤% of your maximum mana when you block
1ebfx97+8 areas with map powerful map bosses contain an additional shrine
1ebfx97+8 areas with map powerful map bosses contain ¤ additional shrines
1ebfx97+8 areas with powerful map bosses contain an additional shrine
1ebfx97+8 areas with powerful map bosses contain ¤ additional shrines
1ed082d+8 ¤% more maximum mana
1eflh9h+8 areas which contain breaches contain an additional breach
1eflh9h+8 areas which contain breaches have ¤% chance to contain an additional breach
1eflh9h+8 map contains an additional breach
1eflh9h+8 map has ¤% chance to contain an additional breach
1eflh9h+8 your maps which contain breaches contain an additional breach
1eflh9h+8 your maps which contain breaches have ¤% chance to contain an additional breach
1egs0zn+2 ¤% increased number of expedition explosives
1egs0zn-2 ¤% reduced number of expedition explosives
1ek2dv9+5 allies in your presence have ¤% increased critical damage bonus
1ek2dv9-13 allies in your presence have ¤% reduced critical damage bonus
1eqjkyy-8 triggered spells deal ¤% reduced spell damage
1ernlaa+8 gain guard equal to ¤% of current runic ward for ¤ seconds when effect ends
1evp11g-8 ¤% less mana recovery from flasks
1ewwjdt+8 ¤% increased effect of expedition remnants in map
1ewwjdt+8 ¤% increased effect of remnants in area
1ewwjdt+8 ¤% increased effect of remnants in your maps
1ewwjdt-8 ¤% reduced effect of expedition remnants in map
1ewwjdt-8 ¤% reduced effect of remnants in area
1ewwjdt-8 ¤% reduced effect of remnants in your maps
1f0cswi-8 ¤% reduced life regeneration rate while surrounded
1f1xv4z+1 ¤% increased block chance while your companion is in your presence
1f1xv4z-1 ¤% reduced block chance while your companion is in your presence
1f4dor3+8 your base energy shield recharge delay is ¤ second
1f4n98o+1 minions have ¤% increased attack and cast speed
1f4n98o-9 minions have ¤% reduced attack and cast speed
1f5rozg+8 monster damage penetrates ¤% of lightning resistance
1f9yz8q+2 ¤% to all resistances for each corrupted item equipped
1fb7nhv+1 add ¤% of maximum energy shield to your stun threshold
1fe8yod+1 ¤% increased movement speed while sprinting
1fe8yod-9 ¤% reduced movement speed while sprinting
1feio70+8 consumes all charges when used to grant bloodwell for ¤ seconds
1fhcxca+2 ¤% chance for lightning skills to chain an additional time
1fjfv0h+8 conquered attribute passive skills also grant ¤ to intelligence
1fjznfb+8 ¤% increased damage while channelling
1fjznfb-8 ¤% reduced damage while channelling
1fl2okf-8 ¤% reduced quantity of items dropped by map bosses
1fl51kw+8 players have ¤% more maximum life and energy shield
1fl51kw-8 players have ¤% less maximum life and energy shield
1flvbr2-8 ¤% reduced damage against immobilised enemies
1fpikpw+1 bonded: ¤% increased parry range
1fpwucg-8 fragment skills deal ¤% reduced damage
1fqdjo3+8 ¤% increased effect of jewel socket passive skills containing corrupted rare jewels
1fqdjo3-8 ¤% reduced effect of jewel socket passive skills containing corrupted rare jewels
1fqsh0n+1 your speed is unaffected by slows while sprinting
1fr5fgs+8 ¤% increased bonuses gained from equipped rings and amulets
1fr5fgs-8 ¤% reduced bonuses gained from equipped rings and amulets
1fsdo4w-8 ¤% reduced grenade damage
1ft48lw+1 can roll chronomancy modifiers
1fud9ek+1 bonded: regenerate ¤% of maximum energy shield per second
1fwk82a+4 ¤% increased quantity of tablets found
1fwk82a+4 ¤% increased tablets found in area
1fwk82a-4 ¤% reduced tablets found in area
1fxeq7q+4 when stealing ¤, instead gain a random abyss modifier for ¤ seconds
1fy416t-8 ¤% reduced elemental damage
1fzdveh-8 ¤% reduced attributes
1fzt38l+1 ¤% increased glory generation
1fzt38l-9 ¤% reduced glory generation
1g0e15n+1 bonded: ¤% increased magnitude of bleeding on you
1g0xce9+1 mana recovery from regeneration is also applied to runic ward
1g2askb+1 ¤ to level of all nova skill gems
1g2pisf+8 consume all power charges when you enter stealth to gain equivalent reaper's touch
1g4cvqk+1 ¤% increased damage per each different companion in your presence
1g4cvqk-1 ¤% reduced damage per each different companion in your presence
1g6k7lz+1 bonded: ¤ to level of all minion skills
1g79kql-8 ¤% more movement and skill speed per dodge roll in the past ¤ seconds
1g9oqcv+8 map also counts as a grass map
1gabhol+8 regenerate ¤% of maximum life per second if you've used a life flask in the past ¤ seconds
1gcyf2k+2 adds ritual altars to a map ¤ use remaining
1gcyf2k+2 adds ritual altars to a map ¤ uses remaining
1gdiwkk+3 ¤% increased magnitude of bleeding you inflict
1gdiwkk-11 ¤% reduced magnitude of bleeding you inflict
1gf37nm+8 allies in your presence have ¤ to accuracy rating
1gi4uvi+1 ¤% increased energy shield from equipped focus
1gi4uvi-9 ¤% reduced energy shield from equipped focus
1gierxl+5 ¤% increased quantity of gold dropped by slain enemies
1gierxl-13 ¤% reduced quantity of gold dropped by slain enemies
1gj70sh-8 ¤% reduced spell damage while on full energy shield
1gjlua6+1 other idols socketed in this item gain the benefits of their bonded modifiers
1gmwm1c+2 ¤ prefix modifier allowed
1gmwm1c+2 ¤ prefix modifiers allowed
1gn1010+2 repeatable attacks have ¤% chance to repeat an additional time
1gs4hkh+2 offering skills have ¤% increased buff effect
1gs4hkh-10 offering skills have ¤% reduced buff effect
1gsv92v-8 ¤% reduced crossbow reload speed
1gtgd83+8 ¤% increased life recovery rate per ¤% missing unreserved life
1gtgd83-8 ¤% reduced life recovery rate per ¤% missing unreserved life
1gv4cmo-8 ¤% reduced explicit chaos modifier magnitudes
1gvb0vb-8 ¤% reduced charges gained
1gvnw4+1 ¤% increased evasion rating when on full life
1gvnw4-9 ¤% reduced evasion rating when on full life
1gw3r19+1 raven-touched
1gxpx1n+8 skills have a ¤% chance to not consume glory
1gzhpuy+1 ¤% increased attack speed if you have blocked recently
1gzhpuy-1 ¤% reduced attack speed if you have blocked recently
1h1b3ib-8 ¤% reduced explicit cold modifier magnitudes
1h52n65+8 gains ¤ charges when you use a skill per ¤% of maximum life in that skill's upfront cost
1h7qkzu-8 ¤% less spell damage
1h9hw4i+8 skills which require glory generate ¤ glory every second if you have used a life flask recently
1hakz20+8 monsters have ¤% chance to steal power, frenzy and endurance charges on hit
1hakz20+8 monsters steal power, frenzy and endurance charges on hit
1hcvx44+8 delirium fog in area lasts ¤ additional seconds before dissipating
1hcvx44+8 delirium fog in your maps lasts ¤ additional seconds before dissipating
1hdk8hs+1 bonded: remnants you create have ¤% increased effect
1hh79i3+12 ¤% increased weapon swap speed
1hh79i3-12 ¤% reduced weapon swap speed
1hkx7v2-8 ¤% reduced block chance while sprinting
1hkzzsn+2 excavated chests have a ¤% chance to contain twice as many items
1hl4dma+8 area contains an additional strongbox
1hl4dma+8 area contains ¤ additional strongboxes
1hl4dma+8 your maps contain an additional strongbox
1hl4dma+8 your maps contain ¤ additional strongboxes
1hl9yz+1 adds ¤ to ¤ lightning damage against shocked enemies
1hmthpv+8 notable passive skills in radius also grant aura skills have ¤% increased magnitudes
1hp5dl4+8 lightning damage of enemies hitting you is lucky during effect
1hq3dl0+8 ancestrally boosted attacks deal ¤% increased damage
1hvgup8+1 when you generate an endurance charge, allies in your presence generate that charge instead
1hxzq0y+7 ¤ to dexterity
1i0quwj+1 bonded: ¤% increased thorns damage
1i1um34+1 ¤ to level of all grenade skill gems
1i41xoz+8 map also counts as a water map
1i5i8ws-8 ¤% reduced ice crystal life
1i7puje+1 gain ¤% of damage as extra lightning damage
1iawfbv-8 ¤% reduced attack speed with quarterstaves
1iceget+1 bonded: storm skills have ¤ to limit
1ieoftm+10 ¤% increased expedition explosive radius
1ieoftm+10 ¤% increased expedition explosive radius in map
1ieoftm-10 ¤% reduced expedition explosive radius
1ifx7lm+1 bonded: ¤% chance for charms you use to not consume charges
1ige7i9+1 gain ¤ rage when hit by an enemy
1ihajht+8 ¤ extra packs of monsters around vaal beacons in map
1ihf6ek+1 bonded: ¤% to lightning resistance
1ikcggz+7 ¤ to maximum life
1ile19c+8 ¤% increased poison duration on you
1ine82t-8 ¤% reduced reservation efficiency of totem skills
1ipiktc-8 ¤% reduced mana regeneration rate while stationary
1ipl5ay+1 bonded: adds ¤ to ¤ fire damage to attacks
1iq59id+8 area contains ¤ additional packs of bramble monsters
1ir5h38+2 used when you take chaos damage from a hit
1irnpkz+1 bonded: ¤% increased critical hit chance while shapeshifted
1ismk1i-8 ¤% reduced skill speed if you've consumed a frenzy charge recently
1it3reu+10 ignites you inflict spread to other enemies that stay within ¤ metres for ¤ seconds
1ixm1dh+4 ¤% increased armour and energy shield
1ixm1dh-12 ¤% reduced armour and energy shield
1iy5smu+8 your current energy shield is added to your armour for determining your physical damage reduction from armour
1iy5smu+8 ¤% of your current energy shield is added to your armour for determining your physical damage reduction from armour
1iz407b+2 your sand disks deal ¤% more damage against frozen enemies
1j057rm+3 ¤ life regeneration per second
1j0q1cq+2 every second, gain a verisium infusion
1j0q1cq+2 every ¤ seconds, gain a verisium infusion
1j2arhk+1 allies in your presence share charges with you
1j3c73n+1 bonded: ¤% increased amount of life leeched
1j6b08x+2 ¤ to maximum runic ward
1j6p526+5 adds ¤ to ¤ lightning damage
1jacsso+8 conquered small passive skills also grant minions deal ¤% increased damage
1jacsso-8 conquered small passive skills also grant minions deal ¤% reduced damage
1jen3z4+8 ¤ metre to dodge roll distance if you haven't dodge rolled recently
1jeo42w-8 ¤% reduced cost efficiency of attacks
1jf2d0y+8 delirium fog dissipates ¤% faster
1jf2d0y+8 delirium fog in area dissipates ¤% faster
1jf2d0y+8 delirium fog in map dissipates ¤% faster
1jf2d0y-8 delirium fog dissipates ¤% slower
1jf2d0y-8 delirium fog in area dissipates ¤% slower
1jf5eyo+1 bonded: ¤% to chaos resistance
1jgg8pi-8 ¤% less spell physical damage
1jgq57j+1 when you generate a frenzy charge, allies in your presence generate that charge instead
1jkc4p2-8 ¤% reduced projectile speed for spell skills
1jm4qxn+3 ¤% of armour also applies to elemental damage
1jprohh+8 increases and reductions to fire and lightning damage in radius are transformed to apply to cold damage
1jqggo0+1 enemies you critically hit get ¤% increased life regeneration rate for ¤ seconds
1jqggo0-1 enemies you critically hit get ¤% reduced life regeneration rate for ¤ seconds
1jr22cn+12 unique monsters have ¤ additional rare modifiers
1jr22cn+12 unique monsters in your maps have ¤ additional rare modifier
1jr22cn+12 unique monsters in your maps have ¤ additional rare modifiers
1jr22cn+4 unique monsters have ¤ additional rare modifier
1jrwwd3+7 ¤% to fire resistance
1js97ka+1 bonded: remnants can be collected from ¤% further away
1jsw2en-8 ¤% reduced totem placement speed
1jt21vz+1 bonded: ¤% increased ignite duration on enemies
1jtwdst+8 ¤% of lightning damage from hits taken as fire damage
1ju5vpm+2 empowers the map boss of a map ¤ use remaining
1ju5vpm+2 empowers the map boss of a map ¤ uses remaining
1jv3v4y+5 ¤% increased skill effect duration
1jv3v4y-5 ¤% reduced skill effect duration
1jvk1uf+1 bonded: ¤% increased exposure effect
1jz9gap-8 sealed skills have ¤% reduced seal gain frequency
1k0brgb+8 hits with this weapon impale
1k0brgb+8 hits with this weapon impale ¤ times
1k1danh-8 ¤% reduced damage for each type of elemental ailment on enemy
1k4fhrv+1 ¤% increased movement speed when on full life
1k4fhrv-9 ¤% reduced movement speed when on full life
1k557mb+2 trap rearm time is ¤ second
1k557mb+2 trap rearm time is ¤ seconds
1k65e8r-8 ¤% reduced mana cost efficiency if you have dodge rolled recently
1k6q23d+2 gains ¤ to ¤ added chaos damage per rage
1k7bjtd+2 ¤% increased projectile range
1k7bjtd-2 ¤% reduced projectile range
1k7jtkn+5 gain ¤% of damage as extra chaos damage
1k7z2nd-8 ¤% reduced damage per minion
1k8z8d5-8 ¤% reduced parried debuff duration
1kcm9lp+8 increases and reductions to mana regeneration rate also apply to energy shield recharge rate
1kcy1f1+1 ¤% increased effect of curses on you
1kcy1f1-1 ¤% reduced effect of curses on you
1kd61c7-8 you and allies in your presence have ¤% reduced attack speed
1kdeanm+2 runic ward recovery can overflow maximum runic ward
1kfsa41+1 bonded: ¤% increased damage while shapeshifted
1kge1tz-8 ¤% reduced reservation efficiency of companion skills
1kh2y0d+1 bonded: ¤% increased attack speed
1kitf5h+4 damage penetrates ¤% cold resistance
1kitf5h-12 your hits treat cold resistance as ¤% higher than actual value
1kiuei0-8 ¤% reduced cooldown recovery rate for throwing traps
1kjc944+8 can only be applied to precursor tower maps completing the tower makes all nearby maps accessible
1kkxtmc+2 hits have ¤% chance to refresh bleeding duration
1klywzz+8 arrows pierce ¤ additional targets
1kp0li8+8 delirious monsters killed in area provide ¤% increased reward progress
1kp0li8+8 delirious monsters killed in map provide ¤% increased reward progress
1kp0li8+8 delirious monsters killed in your maps provide ¤% increased reward progress
1kpac0+1 bonded: ¤% increased damage for each type of elemental ailment on enemy
1kpjaf-8 ¤% less monster life
1kpvbme+4 immune to maim
1kq4iob-8 you and allies in your presence have ¤% reduced accuracy rating
1kq5in5+1 off-hand hits inflict runefather's challenge
1ktnl9n+1 bonded: ¤% increased spirit reservation efficiency
1kwzbx6+2 ¤% to fire and lightning resistances
1kx2jdx+1 ¤ physical damage taken from attack hits
1kyuqd2+1 gain ¤ druidic prowess when you heavy stun a rare or unique enemy
1l1823m+1 bonded: ¤% to cold resistance
1l1qql0+1 bonded: minions have ¤% increased area of effect
1l27ef8+8 ¤% chance to blind chilled enemies on hit
1l2sh4m+8 ¤% chance to gain onslaught for ¤ seconds when you kill an enemy affected by abyssal wasting
1l3e4fk+8 avoid projectiles
1l3pud1-8 ¤% less unarmed damage per ¤ strength
1l963e6+2 snares targets hit
1lbfxzz+8 delirium monsters in area have ¤% increased pack size
1lbfxzz+8 delirium monsters in your maps have ¤% increased pack size
1lbfxzz-8 delirium monsters in area have ¤% reduced pack size
1lbfxzz-8 delirium monsters in map have ¤% reduced pack size
1lbfxzz-8 delirium monsters in your maps have ¤% reduced pack size
1lfz7pt+1 lose ¤% of maximum life per second while sprinting
1lgadcf-8 ¤% reduced pin buildup
1lgw1pe+8 small passive skills in radius also grant ¤% reduced ignite duration on you
1lhha0f+1 bonded: damage blocked is recouped as mana
1ljyixi+2 charms applied to you have ¤% increased effect
1ljyixi-10 charms applied to you have ¤% reduced effect
1lkjozl+8 ¤% increased chance to poison
1lkjozl-8 ¤% reduced chance to poison
1lkkq8i+8 ¤% to maximum cold resistance per blue support gem socketed
1lkkq8i+8 ¤% to maximum cold resistance per ¤ blue support gems socketed
1lkxp0a-8 ¤% reduced area of effect if you've killed recently
1llabzv+1 remnants can be collected from ¤% further away
1lmoaxp+1 ¤ to armour
1lmx3c3-8 ¤% reduced chill duration on enemies
1lp1v4+1 bonded: ¤% increased bleeding duration
1lpq50y+3 ¤ to maximum energy shield
1lpyu99+8 area contains an additional abyss
1lpyu99+8 map contains ¤ additional abysses
1lqxpt0-8 ¤% reduced spell damage per ¤ maximum life
1lqyub8-8 ¤% reduced damage if you have used a skill from ready stance recently
1lrhjxc+8 gain ¤ runic binding on hit with spells, no more than once every ¤ seconds lose all runic bindings when you shapeshift to gain that much unbound potential
1lry5gi+1 bonded: sword skills used from ready stance have ¤% chance to be echoed
1lsdgjq+1 bonded: ¤% increased thorns critical damage bonus
1m1dt3y-8 ¤% reduced evasion rating from equipped body armour
1m25dxc+8 players have ¤% more armour, evasion and energy shield
1m25dxc-8 players have ¤% less armour, evasion and energy shield
1m4qbj9-8 ¤% reduced explicit mana modifier magnitudes
1m4vie9+1 recover ¤% of maximum runic ward when one of your reviving minions is killed
1m62f0z+8 map also counts as a desert map
1ma0pxt+1 ¤% increased armour, evasion and energy shield
1ma0pxt-9 ¤% reduced armour, evasion and energy shield
1mbqs36-8 ¤% reduced minion damage per different command skill used in the past ¤ seconds
1mfhv13+1 bonded: ¤ to evasion rating
1mifibs+1 ¤% chance when you gain a power charge to gain an additional power charge
1mifibs+9 gain an additional power charge when you gain a power charge
1miz8hh+9 on hitting an enemy, gains maximum added lightning damage equal to the enemy's power for ¤ seconds, up to a total of ¤
1mlgmde+1 bonded: ¤ to spirit
1mm1b7l+2 ¤% of spell mana cost converted to life cost
1mmhdjs+3 ¤% increased elemental ailment threshold
1mmhdjs-11 ¤% reduced elemental ailment threshold
1mpofdt+8 area is inhabited by ¤ additional rogue exile
1mpofdt+8 map is inhabited by ¤ additional rogue exiles
1mpofdt+8 your maps are inhabited by ¤ additional rogue exile
1mpofdt+8 your maps are inhabited by ¤ additional rogue exiles
1mquldz+3 prevent ¤% of damage from deflected hits
1mquldz+3 ¤% to amount of damage prevented by deflection
1mtn3o7+4 ¤% increased critical damage bonus
1mtn3o7-12 ¤% reduced critical damage bonus
1muaogw+1 gain ¤% of damage as extra damage of a random element per rune socketed in equipped items
1mv6f6r+8 ¤% of mana recovery from flasks also applies to life
1mxf9a+1 pain attunement
1mxo7zz+8 undead minions deal ¤% more damage per ¤% of maximum life they have missing
1n1y2af+1 increases and reductions to life regeneration rate also apply to mana regeneration rate
1n23g7v+8 critical hits impale ¤ times
1n47m9q-8 ¤% reduced explicit fire modifier magnitudes
1n69dfw+8 shocking enemies creates shocked ground
1n69dfw+8 ¤% chance on shocking enemies to created shocked ground
1n7dnff+8 notable passive skills in radius also grant ¤% increased skill speed while shapeshifted
1n8211e-8 ¤% reduced spirit reservation efficiency of buff skills per ¤ maximum life
1naqee7+3 ¤% increased charm charges gained
1naqee7-11 ¤% reduced charm charges gained
1nblj3m-8 ¤% reduced damage with daggers
1nc0mp1+2 physical damage with hits is lucky
1ncfme6+8 monster damage penetrates ¤% of fire resistance
1ndv53o-8 ¤% reduced mana flask charges gained
1nemhee+8 area contains ¤ additional packs of plagued monsters
1nff27d+8 hits treat enemy monster elemental resistance values as inverted
1nhdnsw-8 ¤% reduced projectile damage if you've dealt a melee hit in the past eight seconds
1nhgyn9+2 ready stance has ¤% more movement speed penalty
1nhgyn9-2 ready stance has ¤% less movement speed penalty
1nhsdc-8 ¤% increased shock duration on you
1nkxnx5+8 inflict exposure on hit
1nmr4la+8 leeching life from your hits causes allies in your presence to also leech the same amount of life
1nqrnhk+8 you cannot be frozen for ¤ second after being frozen
1ntouhp+1 ¤% to maximum block chance if you've blocked a hit with a blocking skill recently
1ntv7vw+1 gain ¤% of damage as extra damage of a random element
1nwdcai-8 ¤% reduced magnitude of elemental ailments you inflict with spells
1ny725t-8 ¤% reduced explicit lightning modifier magnitudes
1nz2u9t+8 ¤% more life regeneration rate
1nzgbsc+2 ¤% of lightning damage converted to cold damage
1o3qzne+8 minions revive ¤% faster if all your minions are companions
1o3qzne-8 minions revive ¤% slower if all your minions are companions
1o3umyp+1 bonded: ¤% increased maximum runic ward
1o6qams+4 ¤% increased attribute requirements
1o6qams-4 ¤% reduced attribute requirements
1o6t3hf+1 ¤% increased movement speed while sprinting per persistent minion
1o6t3hf-1 ¤% reduced movement speed while sprinting per persistent minion
1o82wzl+8 notable passive skills in radius also grant ¤% increased attack speed with bows
1o8o136+8 only affects passives in large ring
1o8o136+8 only affects passives in medium ring
1o8o136+8 only affects passives in medium-small ring
1o8o136+8 only affects passives in small ring
1o8o136+8 only affects passives in very large ring
1o8o136+8 only affects passives in very small ring
1oaqc0j+10 ¤% chance to intimidate enemies in your presence on kill
1oaqc0j+2 intimidate enemies in your presence on kill
1odpfvv+4 debuffs you inflict have ¤% increased slow magnitude
1odpfvv-12 debuffs you inflict have ¤% reduced slow magnitude
1ogjtz8+1 ¤% to quality of all skills
1oirryp-8 ¤% reduced decay inflicted
1ol6mc3+2 cannot load or fire ammunition
1on74wl+1 ¤% increased experience gain
1on74wl-1 ¤% reduced experience gain
1onm7f+5 ¤% increased presence area of effect
1onm7f-5 ¤% reduced presence area of effect
1oo1i9a-8 ¤% reduced shock duration
1os6ftp+3 strikes deal splash damage
1osogxp+7 ¤% to maximum cold resistance
1osx0kc+2 used when you start bleeding
1ouaf0t+1 attacks with this weapon have ¤% chance to inflict exposure
1ouaf0t+1 attacks with this weapon inflict exposure
1ouypcg+8 targets cursed by you have ¤% increased life regeneration rate
1ouypcg-8 targets cursed by you have ¤% reduced life regeneration rate
1oz3ldk+8 alternating every ¤ seconds: ¤% increased armour ¤% increased evasion rating
1oz55e3+1 stun threshold is doubled while blocking
1p1wojd+2 ¤% increased damage taken
1p1wojd-2 ¤% reduced damage taken
1p4frw0+7 gain ¤ life per enemy killed
1p4frw0-7 lose ¤ life per enemy killed
1p6jxhk+2 used when you become shocked
1p8ys73+8 intimidate enemies on block for ¤ second
1pdb4n6-8 invocated spells deal ¤% less damage
1pkevu2+2 ammunition skills load ¤% increased number of bolts
1pkevu2-2 ammunition skills load ¤% reduced number of bolts
1plr27i+1 bonded: ¤% increased area of effect for attacks
1pm3ehf-8 shades have ¤% reduced maximum life
1pqgjiv+12 rare monsters have a ¤% surpassing chance to have an additional modifier
1pqgjiv+12 rare monsters in map have a ¤% surpassing chance to have an additional modifier
1pqgjiv+12 rare monsters in your maps have a ¤% surpassing chance to have an additional modifier
1pqsdk+1 rolls only the minimum or maximum damage value for physical damage
1prib0j+1 adds ¤ to ¤ cold damage against chilled enemies
1ps920d-8 ¤% less maximum physical attack damage
1ptlfs+1 bonded: ¤% more runic ward regeneration rate per ¤% of maximum runic ward lost from hits recently, up to ¤% more
1ptq6rt+1 bonded: adds ¤ to ¤ physical damage to attacks
1pvv1+1 bonded: add ¤% of maximum energy shield to your ailment threshold
1pwelur+1 minions deal ¤% increased damage with command skills
1pwelur-9 minions deal ¤% reduced damage with command skills
1pwpj7d+8 avoid cold damage from hits
1pxxoa1+1 bonded: ¤% increased maximum energy shield if you've consumed a power charge recently
1q0cunz+8 gain volatility on kill
1q0flgn-8 ¤% more flask charges used
1q2pe4e+8 expeditions in area have ¤ remnants
1q2pe4e+8 expeditions in map have ¤ remnant
1q2pe4e+8 expeditions in map have ¤ remnants
1q2pe4e+8 expeditions in your maps have ¤ remnant
1q2pe4e+8 expeditions in your maps have ¤ remnants
1q2vurx+8 damage of enemies hitting you is lucky while you are on low life
1q48442+8 map also counts as a swamp map
1q4z48b+8 area contains ¤ additional packs of beasts
1q6emr8+1 ¤% increased projectile speed
1q6emr8-9 ¤% reduced projectile speed
1q6g64s-8 ¤% reduced attack speed with bows
1q81kc5+8 attacks with this weapon penetrate ¤% chaos resistance
1q8caa3+8 unstable breaches in map spawn an additional rare monster when stabilised
1q8caa3+8 unstable breaches spawn an additional rare monster when stabilised
1q8caa3+8 unstable breaches spawn ¤ additional rare monsters when stabilised
1q93u6t-8 every ¤ seconds, consume a nearby corpse to lose ¤% of maximum life
1qdgonf+4 ¤% additional physical damage reduction
1qg502t+2 bejewelled
1qiwbpi+4 ¤% increased freeze threshold
1qiwbpi-12 ¤% reduced freeze threshold
1qmxwqs+8 historic
1qmyexm-8 offerings have ¤% reduced maximum life
1qnnuxb+1 bonded: ¤% to maximum lightning resistance
1qplkd9+7 ¤% increased ignite magnitude
1qplkd9-15 ¤% reduced ignite magnitude
1qq9pvl+1 bonded: plants have a ¤% chance to immediately overgrow when they enter your presence for the first time
1qqch6y+12 ¤% increased rare monsters
1qqch6y+4 map has ¤% increased number of rare monsters
1qqds7c+8 pinned you inflict on rare or unique targets can be consumed ¤ times before being removed
1qsco0j+8 ¤% more effect of curses on monsters
1qv22lr+9 ¤% increased effect of shock on you
1qv22lr-1 ¤% reduced effect of shock on you
1r0rwv7+8 ¤% to maximum fire resistance per red support gem socketed
1r0rwv7+8 ¤% to maximum fire resistance per ¤ red support gems socketed
1r1321g-8 minions have ¤% reduced area of effect
1r2nlsj+8 repeatable spells have ¤% chance to repeat an additional time
1r2tged+1 all damage taken bypasses runic ward
1r3a1x5+8 gain a power charge on critical hit
1r3pxob+8 area has ¤% increased chance to contain azmeri spirits
1r3pxob+8 ¤% increased chance of azmeri spirits
1r3pxob-8 area has ¤% reduced chance to contain azmeri spirits
1r3pxob-8 map has ¤% reduced chance to contain azmeri spirits
1r3pxob-8 ¤% reduced chance of azmeri spirits
1r42onh+1 bonded: gain ¤ rage on melee hit
1r8bb5z+1 bonded: ¤% increased damage against immobilised enemies
1r8xkz5+1 ¤% increased curse duration
1r8xkz5-9 ¤% reduced curse duration
1rajsjr+1 bonded: gain ¤% of damage as extra chaos damage
1rbbd6q+10 bleeding you inflict deals damage ¤% faster
1rcumuf+8 ¤% chance to curse enemies with enfeeble on block
1rczb5r+8 arcane archery
1rczb5r+8 blackflame covenant
1rczb5r+8 bulwark
1rczb5r+8 chaos inoculation
1rczb5r+8 conduit
1rczb5r+8 crimson assault
1rczb5r+8 elemental equilibrium
1rczb5r+8 embrace the night
1rczb5r+8 emergency aid
1rczb5r+8 eternal youth
1rczb5r+8 heartstopper
1rczb5r+8 hollow palm technique
1rczb5r+8 indomitable will
1rczb5r+8 lord of the wilds
1rczb5r+8 mind over matter
1rczb5r+8 necromantic talisman
1rczb5r+8 oasis
1rczb5r+8 primal hunger
1rczb5r+8 resolute technique
1rczb5r+8 resonance
1rczb5r+8 ritual cadence
1rczb5r+8 scarred faith
1rczb5r+8 trarthan rebellion technique
1rczb5r+8 trusted kinship
1rczb5r+8 wildsurge incantation
1rczb5r+8 withering disintegration
1rfm04u+1 bonded: ¤% increased damage while your companion is in your presence
1rg6lul+12 ¤% increased stack size of simulacrum splinters found in area
1rg6lul+12 ¤% increased stack size of simulacrum splinters found in your maps
1rg6lul+4 ¤% increased stack size of simulacrum splinters found in map
1rg6lul-12 ¤% reduced stack size of simulacrum splinters found in area
1rg6lul-12 ¤% reduced stack size of simulacrum splinters found in map
1rg6lul-12 ¤% reduced stack size of simulacrum splinters found in your maps
1rgl33g+1 bonded: ¤% increased attack speed while missing runic ward
1rgvdov+1 minions have ¤% to chaos resistance
1ri1lnr+8 ¤% increased slowing potency of debuffs on you if you've used a charm recently
1riwx7b-8 ¤% reduced duration of poisons you inflict when you've consumed a frenzy charge recently
1rjf2j5-8 lose ¤ fragile regrowth each second
1rjuvlb+1 bonded: ¤% increased movement speed while sprinting
1rk57aq-8 ¤% reduced amount of life leeched if you've consumed a frenzy charge recently
1rkgkqx-8 non-channelling skills deal ¤% reduced spell damage per ¤ maximum mana
1rm8bd3+8 gain ¤% of evasion rating as extra ailment threshold
1rn105d+1 physical damage from hits also contributes to shock chance
1rok0u1+1 allies in your presence have ¤% to all elemental resistances
1rqrq46+1 bonded: ¤% increased area of effect of curses
1rr3xdr+2 used when you take fire damage from a hit
1rr6dqt+3 hits against you have ¤% reduced critical damage bonus
1rr6dqt-11 hits against you have ¤% increased critical damage bonus
1ru8f09-8 map bosses grant ¤% reduced experience
1rw44fi+2 gain ¤ tailwind when you enter stealth
1rwc4ja+1 gain guard equal to ¤% of maximum life for ¤ seconds on taking savage hit
1rxhccx+8 notable passive skills in radius also grant ¤% increased critical hit chance for attacks
1ryrh7a+8 ¤% more energy shield recharge rate while on low energy shield
1ryrh7a-8 ¤% less energy shield recharge rate while on low energy shield
1rz51uv+2 damage of ambushing hits with this weapon is lucky
1rz5nrx+8 allies in your presence gain added attack damage equal to ¤% of your main hand weapon's damage
1s10c7i+8 conquered attribute passive skills also grant ¤ to strength
1s2axmo+12 ¤% increased magic monsters
1s2axmo+4 map has ¤% increased magic monsters
1s4f8kf-8 monster have ¤% reduced elemental ailment application
1s5goa9+2 adds a mirror of delirium to a map ¤ use remaining
1s5goa9+2 adds a mirror of delirium to a map ¤ uses remaining
1s78osn+8 increases movement speed by ¤%, plus ¤% per ¤ evasion rating, up to a maximum of ¤% other modifiers to movement speed except for sprinting do not apply
1s99puc+7 bow attacks fire an additional arrow
1s99puc+7 bow attacks fire ¤ additional arrows
1s9bs19-8 ¤% reduced bonuses gained from right equipped ring
1s9en2p+5 always poison on hit with this weapon
1s9en2p+5 ¤% chance to poison on hit with this weapon
1sct9dh+8 upgrades radius to very large
1sczt7a+1 bonded: ¤% increased magnitude of non-damaging ailments you inflict
1sfdzg0+8 take physical damage equal to ¤% of your maximum life when you use an attack physical damage taken this way causes blood loss
1sfonq7+8 ¤% more freeze duration on enemies
1sgo26f+1 ¤% of armour also applies to fire damage
1sh5xrg+1 bonded: ¤% increased quantity of gold dropped by slain enemies
1sk1rwf+1 gain armour equal to ¤% of life lost from hits in the past ¤ seconds
1sm1pjt+8 monsters have ¤% increased armour, evasion and energy shield
1sm1pjt-8 monsters have ¤% reduced armour, evasion and energy shield
1snqde1+1 bonded: ¤% chance when collecting an elemental infusion to gain an additional elemental infusion of the same type
1soa1hw-8 ¤% reduced attack and cast speed if you've summoned a totem recently
1ssddyu+7 ¤% increased rarity of items found
1ssddyu-15 ¤% reduced rarity of items found
1sw7t9g+8 hits against you have ¤% increased critical hit chance while you are chilled
1syfsq5+8 when collecting an elemental infusion, gain an additional elemental infusion of the same type
1syfsq5+8 ¤% chance when collecting an elemental infusion to gain an additional elemental infusion of the same type
1szteb0+8 allocates ¤ sinister jewel socket
1t12vqo+8 projectile attacks fire two additional projectiles while moving
1ta13gw-8 skills deal ¤% reduced damage per connected red support gem
1tc6jsf+2 your strikes are vampirically boosted once every ¤ seconds
1tejpnl+2 always poison on hit with attacks
1tejpnl+2 ¤% chance to poison on hit with attacks
1tj1dci+1 ¤% increased fire damage
1tj1dci-9 ¤% reduced fire damage
1tjfzig+8 delirium encounters in area are ¤% more likely to spawn unique bosses
1tjfzig+8 ¤% increased chance to manifest additional unique boss shards within delirium fog
1tjfzig-8 delirium encounters in area are ¤% less likely to spawn unique bosses
1tjfzig-8 delirium encounters in map are ¤% less likely to spawn unique bosses
1tjfzig-8 ¤% reduced chance to manifest additional unique boss shards within delirium fog
1tk1375+8 the first unearthed runic monster will be a rare monster in map
1tnh1hv+1 bonded: warcry skills have ¤% increased area of effect
1toynpi+1 ¤% of armour also applies to chaos damage
1tpso8x+1 ¤% increased withered magnitude
1tpso8x-9 ¤% reduced withered magnitude
1tt3q5q+8 revived monsters from ritual altars have ¤% increased chance to be rare
1tt3q5q+8 revived monsters from ritual altars in area have ¤% increased chance to be rare
1tt3q5q-8 revived monsters from ritual altars have ¤% reduced chance to be rare
1tt3q5q-8 revived monsters from ritual altars in area have ¤% reduced chance to be rare
1tt3q5q-8 revived monsters from ritual altars in map have ¤% reduced chance to be rare
1tubt1k+7 ¤ to spirit
1twhi66+5 ¤% increased spirit
1twhi66-5 ¤% reduced spirit
1tx2ytg+9 ¤% increased pin duration
1tx2ytg-9 ¤% reduced pin duration
1txl16g+1 bonded: ¤ to maximum frenzy charges
1ty62h0+8 inherent rage loss starts ¤ second later
1u0nsb4+8 notable passive skills in radius also grant ¤ to spirit
1u2g2op+8 small passive skills in radius also grant ¤% to lightning resistance
1u4tiz6+8 monsters have ¤% increased freeze buildup
1u65kzu+10 skills which throw traps have ¤ cooldown uses
1u65kzu+2 skills which throw traps have ¤ cooldown use
1u7vusi+2 ¤% increased chaos damage for each corrupted item equipped
1u7vusi-2 ¤% reduced chaos damage for each corrupted item equipped
1ubdn18-8 ¤% reduced life flask charges gained
1ubnj55+2 used when you kill a rare or unique enemy
1ubuqx2+1 allies in your presence regenerate ¤ life per second
1ucaw3y+8 gain ¤% of damage as extra chaos damage while you are missing runic ward
1ud7s1b+1 bonded: banner skills have ¤% increased aura magnitudes
1uelmm6+8 cascadable spells have ¤% chance to echo
1ueorxo-8 ¤% reduced damage with hits against targets in your presence
1uesp0y+4 ¤% increased energy shield
1uesp0y-12 ¤% reduced energy shield
1ugy9m0+1 bonded: damage penetrates ¤% lightning resistance
1ukedn8-8 ¤% reduced magnitude of poison you inflict per shade you have
1ul16l+8 notable passive skills in radius also grant ¤% increased attack speed with quarterstaves
1uncsxp+4 when stealing ¤, instead become possessed by a random azmerian spirit for ¤ seconds
1uueybg+2 adds irradiated to a map ¤ use remaining
1uueybg+2 adds irradiated to a map ¤ uses remaining
1uuse2n+1 bonded: ¤% to maximum cold resistance
1uvbkzp-8 ¤% reduced magnitude of abyssal wasting you inflict
1uwtk3b-8 ¤% reduced damage with quarterstaves
1v0h84t+1 ¤ to maximum energy shield
1v2mbit-8 minions deal ¤% reduced damage per ¤ of your maximum life
1v4cv1u+1 bonded: invocated spells have ¤% chance to consume half as much energy
1v4fmzq+1 you have no critical damage bonus
1v7fwew+1 ¤% increased spell damage while your companion is in your presence
1v7fwew-1 ¤% reduced spell damage while your companion is in your presence
1v7u4bv+1 attacks with this weapon penetrate ¤% elemental resistances
1v8hvwe-8 ¤% reduced effect of socketed soul cores
1v8rggo+1 ¤% increased skill effect duration for plant skills
1v8rggo-1 ¤% reduced skill effect duration for plant skills
1vejaye+8 ¤% increased effect of arcane surge on you per ten percent missing mana
1vfuc9k+2 has ¤ socket
1vfuc9k+2 has ¤ sockets
1vhdj6c+7 ¤ to strength
1viab3v+5 projectiles have ¤% chance to chain an additional time from terrain
1vks6r+8 melee skills have ¤% increased detonation time
1vqggh5+5 ¤% to maximum fire resistance
1vqorth+1 bonded: minions have ¤% increased maximum life
1vrdh8u+2 ¤ to maximum number of elemental infusions
1vrmang+8 projectiles deal ¤% more hit damage to targets in the first ¤ metres of their movement, scaling up with distance travelled to reach ¤% after ¤ metres
1vs0hz2+8 area has ¤% chance to contain an essence
1vs0hz2+8 your maps have ¤% chance to contain an essence
1vtw7xi-8 ¤% reduced mana cost efficiency
1vv2yy2+8 players are cursed with enfeeble
1vvgzdy+8 unstable breaches in map take an additional second to collapse after timer is filled
1vvgzdy+8 unstable breaches in map take ¤ additional seconds to collapse after timer is filled
1vvgzdy+8 unstable breaches take an additional second to collapse after timer is filled
1vvgzdy+8 unstable breaches take ¤ additional seconds to collapse after timer is filled
1vx6i84+1 bonded: ¤% increased movement speed
1vy1xab+1 bonded: ¤% of damage from hits is taken from your damageable companion's life before you
1vzo9j1+1 bonded: ¤ to level of all lightning skills
1w00z7r+1 enemies which are on full life cannot evade your hits
1w31glw+8 extracting impales causes you to recover ¤% of extracted damage as life over ¤ seconds
1w31glw+8 recover ¤% of damage extracted from impales as life over ¤ seconds
1w5t2sm+8 recover ¤% of maximum mana when a charm is used
1w6plru-8 ¤% reduced hazard immobilisation buildup
1w8n0nk+2 always hits
1wa9tfk+1 bonded: ¤% increased elemental ailment threshold
1waa1uw+8 gain ¤ explosive rhythm every ¤ time you use a grenade skill remove all explosive rhythm on reaching ¤ to gain explosive fervour for ¤ seconds
1waa1uw+8 gain ¤ explosive rhythm every ¤ times you use a grenade skill remove all explosive rhythm on reaching ¤ to gain explosive fervour for ¤ seconds
1watg1x+1 bonded: ¤% increased endurance, frenzy and power charge duration
1wbf22a+8 area contains ¤ additional packs of faridun monsters
1weo9gu+8 ¤% increased spell damage while wielding a melee weapon
1weo9gu-8 ¤% reduced spell damage while wielding a melee weapon
1wk0h4j-8 ¤% reduced attack speed while on full mana
1wmdyhj+8 banners gain ¤ glory per second
1wnznmd+8 notable passive skills in radius also grant ¤% to maximum fire resistance
1wooqko+1 bonded: gain ¤% of damage as extra cold damage
1wpvn93+8 ¤% to maximum lightning resistance per green support gem socketed
1wpvn93+8 ¤% to maximum lightning resistance per ¤ green support gems socketed
1wrc30c+8 abyss pits spawn all monsters as at least magic
1wsb4c6-8 ¤% reduced warcry cooldown recovery rate
1wsybm3+2 area contains ¤ additional chest marker
1wsybm3+2 area contains ¤ additional chest markers
1wsybm3+2 expedition encounters in your maps contain ¤ additional chest marker
1wsybm3+2 expedition encounters in your maps contain ¤ additional chest markers
1wvnmw0-8 ¤% reduced critical damage bonus per power charge
1wwi10k+8 minions explode on death, dealing ¤% of their maximum life as physical damage to enemies within ¤ metres
1wxtfng+1 bonded: ¤% increased life and mana recovery from flasks
1wydcu7+3 ¤% increased maximum life for each corrupted item equipped
1wydcu7-3 ¤% reduced maximum life for each corrupted item equipped
1x5awi2+8 players have ¤% more recovery rate of life and energy shield
1x5rq2f+8 area contains ¤ additional packs of vaal monsters
1x84c0e+1 after spending ¤ mana your next plant skill will be overgrown
1x9yjfk-8 ¤% reduced damage with bows
1xba1s7+8 companions gain added attack damage equal to ¤% of your main hand weapon's damage
1xcikyb+8 benefits from consuming frenzy charges for your skills are doubled
1xcikyb+8 benefits from consuming frenzy charges for your skills have ¤% chance to be doubled
1xei3q9+2 rallies for ¤% of weapon damage
1xfld9+2 immune to curses
1xgu6ha+1 companions in your presence gain ¤% of damage as extra damage of a random element
1xqynme+1 ¤% of chaos damage from hits taken as damage of a random element
1xs8bei+10 ¤% increased quantity of artifacts dropped by monsters
1xs8bei+10 ¤% increased quantity of artifacts dropped by monsters in your maps
1xs8bei+10 ¤% increased quantity of expedition artifacts dropped by monsters in map
1xs8bei-10 ¤% reduced quantity of artifacts dropped by monsters
1xs8bei-10 ¤% reduced quantity of artifacts dropped by monsters in your maps
1xs8bei-10 ¤% reduced quantity of expedition artifacts dropped by monsters in map
1xse3jw+8 ritual favours in area have ¤% increased chance to be omens
1xse3jw+8 ritual favours in your maps have ¤% increased chance to be omens
1xse3jw-8 ritual favours in area have ¤% reduced chance to be omens
1xse3jw-8 ritual favours in map have ¤% reduced chance to be omens
1xse3jw-8 ritual favours in your maps have ¤% reduced chance to be omens
1xshudw+7 ¤% to cold resistance
1xt5uk8+1 bonded: ¤% increased critical damage bonus
1xv27wo+8 life leech effects are not removed when unreserved life is filled
1xvbk05+1 bonded: ¤% increased endurance charge duration
1xvvf5n+8 notable passive skills in radius also grant ¤% chance to gain volatility on kill
1xw4kt1+1 if you would gain a power charge, allies in your presence gain that charge instead
1xw5wka+4 ¤ to level of all chaos spell skills
1xxox4g+8 ¤% of physical damage taken as chaos damage
1xzd071+8 ¤ second to base energy shield recharge delay
1xzd071+8 ¤ seconds to base energy shield recharge delay
1y15lpd-8 ¤% reduced effect of notable passive skills in radius
1y2a0we+8 slam skills you use yourself have ¤% increased aftershock area of effect
1y2a0we-8 slam skills you use yourself have ¤% reduced aftershock area of effect
1y2cbhe+5 meta skills gain ¤% increased energy
1y2cbhe-13 meta skills gain ¤% reduced energy
1y42o3y-8 minions have ¤% reduced critical hit chance per ¤ of your maximum life
1y4geo9+8 conquered small passive skills also grant ¤% increased elemental damage
1y4geo9-8 conquered small passive skills also grant ¤% reduced elemental damage
1y7ue54-8 ¤% reduced damage with ambushing skills
1y7whb7-8 non-channelling spells have ¤% reduced magnitude of ailments per ¤ maximum life
1y7yo5e-8 ¤% reduced attack damage while on low life
1yceang+1 ¤% chance to block
1ycowog-8 ¤% reduced magnitude of ignite inflicted with this weapon
1ycqlwx+1 bonded: meta skills have ¤% increased reservation efficiency
1ydcwfk-8 ¤% reduced rarity of items dropped by map bosses
1ye88yo+8 abyss pits in area are twice as likely to have rewards
1ye88yo+8 abyss pits in area are ¤% less likely to have no rewards
1ye88yo+8 abyss pits in map always have rewards
1ye88yo+8 abyss pits in map are ¤% less likely to have no rewards
1yf3qb7+8 small passive skills in radius also grant dazes on hit
1yfci65+1 deal ¤% increased damage with hits to rare or unique enemies for each second they've ever been in your presence, up to a maximum of ¤%
1yfeyb2+1 ¤% chance to build an additional combo on hit
1yfeyb2+9 build an additional combo on hit
1yg7wm8-8 ¤% reduced magnitude of imaples inflicted with spells
1yiy7e0+2 skills generate ¤ glory when you warcry
1yj8qgf+8 conquered small passive skills also grant ¤% increased life regeneration rate
1yj8qgf-8 conquered small passive skills also grant ¤% reduced life regeneration rate
1ykmrsz+1 bonded: ¤% increased effects of rage
1ymazgi+8 hits have ¤% increased critical hit chance against you
1ymgdoy+2 breaks ¤ armour on critical hit
1yobcye+2 ¤% increased maximum runic ward
1yobcye-10 ¤% reduced maximum runic ward
1yoryoq+8 players have ¤% more movement and skill speed for each time they've used a skill recently
1yqw09a+2 ¤% to cold and lightning resistances
1yrxb00+8 area has ¤% increased chance to contain strongboxes
1yrxb00+8 ¤% increased chance of strongboxes
1yrxb00-8 area has ¤% reduced chance to contain strongboxes
1yrxb00-8 map has ¤% reduced chance to contain strongboxes
1yrxb00-8 ¤% reduced chance of strongboxes
1ytz6gh+1 increases and reductions to movement speed also apply to energy shield recharge rate
1yu8a91+4 ¤ to level of all skills
1z1sp7+1 banners also grant ¤% of life regenerated per second to affected targets
1zvtzq+8 ritual altars allow rerolling favours an additional time
1zvtzq+8 ritual altars allow rerolling favours ¤ additional times
1zvtzq+8 ritual altars in area allow rerolling favours an additional time
1zvtzq+8 ritual altars in area allow rerolling favours ¤ additional times
1zvtzq+8 ritual altars in map allow rerolling favours an additional time
200saq-8 ¤% reduced magnitude of poison you inflict while poisoned
21wkqe+1 ¤ to level of all spell skills
22c5tk+4 ¤% increased evasion rating
22c5tk-4 ¤% reduced evasion rating
259pif+1 bonded: minions have ¤% additional physical damage reduction
25c0ks+2 can roll ring modifiers
25zgiv+8 ¤% more damage taken of each elemental damage type per matching adaptation
25zgiv-8 ¤% less damage taken of each elemental damage type per matching adaptation
2adu0f+1 ¤% to chaos resistance for each corrupted item equipped
2aeld2+3 traps have ¤% surpassing chance to rearm
2aeugs+8 notable passive skills in radius also grant ¤% increased critical damage bonus with spears
2e2log+1 bonded: ¤% increased skill speed while shapeshifted
2e6xli+8 expedition monsters in your maps spawn with half of their life missing
2ff53+4 ¤ to maximum frenzy charges
2fh3yu+8 ¤ to level of all skills with a dexterity requirement
2jjzl9+1 ¤% increased area of effect of curses
2jjzl9-9 ¤% reduced area of effect of curses
2kpym0+1 bonded: ¤% increased glory generation
2n3hvv+8 monsters sacrificed at ritual altars grant ¤% increased tribute
2n3hvv+8 monsters sacrificed at ritual altars in area grant ¤% increased tribute
2n3hvv-8 monsters sacrificed at ritual altars grant ¤% reduced tribute
2n3hvv-8 monsters sacrificed at ritual altars in area grant ¤% reduced tribute
2n3hvv-8 monsters sacrificed at ritual altars in map grant ¤% reduced tribute
2ogzso+1 ¤% increased energy shield recharge rate per ¤ maximum runic ward
2qoits+1 bonded: ¤% increased slowing potency of debuffs on you
2t6jj7-8 ¤% reduced accuracy rating with bows
2tgtvb-8 non-channelling skills have ¤% reduced spell critical hit chance per ¤ maximum life
2va33v-8 meta skills gain ¤% reduced energy while on full mana
2vznok-8 minions have ¤% reduced movement speed
2yqf5r-8 ¤% reduced mana cost efficiency of channelling skills
309423+8 expeditions contain ¤ buried strongbox in map
31fq5l+1 ¤ to stun and ailment threshold
32hmlp+5 charms gain ¤ charge per second
32hmlp+5 charms gain ¤ charges per second
33kmza+8 ¤ to spirit for each of your empty charm slots
3bpdr0+1 bonded: ¤% increased archon buff duration
3bv9iw+1 can roll marksman modifiers
3h2h83+5 ¤% increased attack speed
3h2h83-5 ¤% reduced attack speed
3iltra-8 enemies hindered by you take ¤% reduced elemental
3k7me8+8 you cannot be shocked for ¤ second after being shocked
3lkz6j+1 bonded: ¤% increased curse magnitudes
3lujpq-8 ¤% reduced damage with shades
3mr8on-8 enemies in your presence are slowed by ¤%
3o043c+8 enemies take ¤% increased cold damage for each time you have consumed freeze from them in the past ¤ seconds
3oun0t+8 inflict elemental exposure to enemies ¤ metres in front of you for ¤ seconds, every ¤ seconds while raised
3r5e13+1 companions gain onslaught for ¤ second on hitting your marked targets
3r5e13+1 companions gain onslaught for ¤ seconds on hitting your marked targets
3rdfa5+9 ¤% increased movement speed penalty while readied
3rdfa5-1 ¤% reduced movement speed penalty while readied
3rgdzy+1 bonded: ¤% increased chaos damage
3rgm3j+5 ¤ to maximum power charges
3txwh8-8 ¤% reduced explicit elemental damage modifier magnitudes
3u1nr3+8 area contains an additional rare chest
3u1nr3+8 area contains ¤ additional rare chests
3u1nr3+8 map contains an additional rare chest
3u1nr3+8 your maps contain an additional rare chest
3u1nr3+8 your maps contain ¤ additional rare chests
3uazib+1 bonded: ¤% increased cooldown recovery rate
3ujll8-8 ¤% reduced freeze buildup if you've consumed an power charge recently
3uxpa9+8 ¤ maximum rage for each time you've used a skill that requires glory in the past ¤ seconds, up to ¤ times
3vhsgk+1 companions deal ¤% increased damage
3vhsgk-9 companions deal ¤% reduced damage
3yigvt+2 ¤% increased stun buildup
3yigvt-10 ¤% reduced stun buildup
3ypnxs+8 requires no charge to use
3z5lae+8 area contains ¤ additional packs of undead
40gkmq-8 ¤% reduced chance to inflict bleeding
40v2a2+1 bonded: ¤ to level of all attack skills
45ln0l+8 when collecting an elemental infusion, gain another different elemental infusion
45ln0l+8 ¤% chance when collecting an elemental infusion to gain another different elemental infusion
47sive+2 catalysts can be applied to this item
49oeew+1 ¤ metre to dodge roll distance
49oeew+1 ¤ metres to dodge roll distance
4a6bf7+9 alternating every ¤ seconds: take ¤% more damage from hits take ¤% more damage over time
4a6bf7-9 alternating every ¤ seconds: take ¤% less damage from hits take ¤% less damage over time
4cjulq+1 allies in your presence deal ¤ to ¤ added attack chaos damage
4cvm76+1 ¤% increased cost efficiency
4cvm76-9 ¤% reduced cost efficiency
4dc1wm+8 legacy of amethyst
4dc1wm+8 legacy of basalt
4dc1wm+8 legacy of bismuth
4dc1wm+8 legacy of diamond
4dc1wm+8 legacy of gold
4dc1wm+8 legacy of granite
4dc1wm+8 legacy of jade
4dc1wm+8 legacy of quicksilver
4dc1wm+8 legacy of ruby
4dc1wm+8 legacy of sapphire
4dc1wm+8 legacy of silver
4dc1wm+8 legacy of stibnite
4dc1wm+8 legacy of sulphur
4dc1wm+8 legacy of topaz
4dmisg+1 bonded: ¤% of damage taken recouped as life
4efkpy+8 cannot cause immobilisation buildup
4efkpy+8 ¤% more immobilisation buildup
4efkpy-8 ¤% less immobilisation buildup
4f390l+8 area has ¤% increased chance to contain a summoning circle
4f390l+8 ¤% increased chance of summoning circles
4f390l-8 area has ¤% reduced chance to contain a summoning circle
4f390l-8 map has ¤% reduced chance to contain a summoning circle
4f390l-8 ¤% reduced chance of summoning circles
4fakwp+1 spell damage penetrates ¤% of enemy elemental resistances while on low runic ward
4jk4kn-8 ¤% reduced critical spell damage bonus
4k0waw+3 maximum quality is ¤%
4ktkf8+8 gain ¤% increased critical hit chance each second, up to ¤%. this critical hit chance is lost whenever you critically hit
4n01l5+1 ¤ to maximum mana per ¤ item energy shield on equipped helmet
4n51t6+5 ¤% increased area of effect
4n51t6-13 ¤% reduced area of effect
4nw1mu-8 you and allies in your presence have ¤% reduced cast speed
4ohh4s+1 ¤ to deflection rating per ¤ maximum runic ward
4ohh4s-1 ¤ to deflection rating per ¤ maximum runic ward
4s44ps+2 breaks ¤ armour on hit
4s50se+5 allies in your presence have ¤% increased cast speed
4s50se-13 allies in your presence have ¤% reduced cast speed
4utoqn+5 ¤% increased chance to shock
4utoqn-13 ¤% reduced chance to shock
4uxutr+1 when you stop sprinting, gain guard equal to ¤% of maximum life per second spent sprinting, up to a maximum of ¤%, for ¤ seconds
4vohly+8 no strength requirement
4z1k38+8 attack hits apply incision
4z1k38+8 ¤% chance for attack hits to apply incision
54pnos-8 ¤% reduced damage while leeching
554nab+1 ¤% increased life cost efficiency
554nab-9 ¤% reduced life cost efficiency
56hglb-8 ¤% reduced rarity of items found per socket filled
57e08z+8 ¤% increased attack speed while a rare or unique enemy is in your presence
57e08z-8 ¤% reduced attack speed while a rare or unique is in your presence
580i54+1 aura skills have ¤% increased magnitudes
580i54-9 aura skills have ¤% reduced magnitudes
58yxh+8 conquered small passive skills also grant ¤% increased attack damage
58yxh-8 conquered small passive skills also grant ¤% reduced attack damage
59dtle+8 small passive skills in radius also grant attack hits apply incision
59wa1g+8 blind enemies on hit with attacks
5d0yl1-8 ¤% reduced magnitude of shock if you've consumed a frenzy charge recently
5d8v7f-8 ¤% reduced attack speed per ¤ spirit
5dlkaq-8 ¤% reduced attack speed while missing runic ward
5eo09j+1 iron reflexes
5flsjx+7 ¤ to intelligence
5gsf6p+1 ¤% increased immobilisation buildup
5gsf6p-9 ¤% reduced immobilisation buildup
5gx44+4 ¤ to level of all melee skills
5hgdzr+8 when you reload, triggers gemini surge to alternately gain ¤ cold surge or ¤ fire surge
5hgdzr+8 when you reload, triggers gemini surge to alternately gain ¤ cold surge or ¤ fire surges
5hgdzr+8 when you reload, triggers gemini surge to alternately gain ¤ cold surges or ¤ fire surge
5hgdzr+8 when you reload, triggers gemini surge to alternately gain ¤ cold surges or ¤ fire surges
5hi5la+1 cannot be ignited
5hsktr-8 ¤% reduced maximum life per socketed grand spectrum
5l750c-8 monsters take ¤% increased extra damage from critical hits
5lltk7+8 notable passive skills in radius also grant gain ¤% of damage as extra fire damage
5qq516-8 ¤% reduced spell damage for each ¤ total mana you have spent recently
5ryxb8+2 rain skills fire an additional projectile
5ryxb8+2 rain skills fire ¤ additional projectiles
5tljgg+1 every rage also grants ¤% increased stun threshold
5w7ht7+8 adapt to the highest elemental damage type of each hit you take
5w7ht7+8 adapt ¤ times to the highest elemental damage type of each hit you take
5x7y6l+8 area contains ¤ additional azmeri spirit
5x7y6l+8 area contains ¤ additional azmeri spirits
5xya21-8 enemies hindered by you take ¤% reduced physical damage
5ynx2b+8 abyssal monsters in map have increased difficulty and reward for each closed pit
60o64c+8 ¤% increased explicit speed modifier magnitudes
60o64c-8 ¤% reduced explicit speed modifier magnitudes
671t3s+2 impaling hits with this weapon impale ¤ time
671t3s+2 impaling hits with this weapon impale ¤ times
693y2+1 bonded: ¤ to maximum rage
6e8r56+1 gain ¤% of maximum life as extra maximum runic ward
6eo6ik+5 ¤% increased elemental damage with attacks
6eo6ik-13 ¤% reduced elemental damage with attacks
6fdeu3+8 ¤% increased charges per use. ¤% to this value when used
6fdeu3-8 ¤% reduced charges per use. ¤% to this value when used
6fh8-8 ¤% reduced attack speed while your companion is in your presence
6jnk4q+8 area contains an additional essence
6jnk4q+8 area contains ¤ additional essences
6jnk4q+8 your maps contain an additional essence
6jnk4q+8 your maps contain ¤ additional essences
6k2gr+1 warcries explode corpses dealing ¤% of their life as physical damage
6r3c3w+1 bonded: ¤% to maximum fire resistance
6tki4b+9 ¤% more attack damage
6tki4b-1 ¤% less attack damage
71r3ts+1 each runic inscription from your curse skills causes you to regenerate mana per second equal to ¤% of that skill's mana cost
72mrcx-8 ¤% reduced damage with crossbows
73i1db-8 banner skills have ¤% reduced area of effect
75z9ss+8 inflict sundered armour on knocking back enemies with fully broken armour
76u7iy-8 ¤% reduced area of effect for attacks per ¤ intelligence
77gu2x+2 ambushing hits with this weapon are corrupting
77gu2x+2 ambushing hits with this weapon inflict corrupted blood on hit equal to ¤% of damage dealt
77tpnu+8 players are marked for death for ¤ second after killing a rare or unique monster
77tpnu+8 players are marked for death for ¤ seconds after killing a rare or unique monster
7a98qn-8 ¤% reduced magnitude of damaging ailments you inflict with critical hits
7dj8r3+1 regenerate ¤% of maximum life per second if you have used a command skill recently
7djwou+8 gain arcane surge when you deal a critical hit
7dynp3+8 attacks that consume blood-soaked deal ¤ to ¤ added physical damage per ¤ blood loss on you
7ekzmg+8 when you consume a charge trigger chaotic surge to gain ¤ chaos surge
7f2wca+8 ¤ to level of all alchemist's boon skills
7f2wca+8 ¤ to level of all ancestral cry skills
7f2wca+8 ¤ to level of all ancestral warrior totem skills
7f2wca+8 ¤ to level of all arc skills
7f2wca+8 ¤ to level of all arcane parry skills
7f2wca+8 ¤ to level of all archmage skills
7f2wca+8 ¤ to level of all arctic armour skills
7f2wca+8 ¤ to level of all arctic howl skills
7f2wca+8 ¤ to level of all armour breaker skills
7f2wca+8 ¤ to level of all armour piercing rounds skills
7f2wca+8 ¤ to level of all artillery ballista skills
7f2wca+8 ¤ to level of all attrition skills
7f2wca+8 ¤ to level of all ball lightning skills
7f2wca+8 ¤ to level of all barkskin skills
7f2wca+8 ¤ to level of all barrage skills
7f2wca+8 ¤ to level of all barrier invocation skills
7f2wca+8 ¤ to level of all berserk skills
7f2wca+8 ¤ to level of all blade conduit skills
7f2wca+8 ¤ to level of all blade of night skills
7f2wca+8 ¤ to level of all blade plunge skills
7f2wca+8 ¤ to level of all blade vortex skills
7f2wca+8 ¤ to level of all blasphemy skills
7f2wca+8 ¤ to level of all blink skills
7f2wca+8 ¤ to level of all blood hunt skills
7f2wca+8 ¤ to level of all blood rage skills
7f2wca+8 ¤ to level of all bloodhound's mark skills
7f2wca+8 ¤ to level of all bloodied blade skills
7f2wca+8 ¤ to level of all bone cage skills
7f2wca+8 ¤ to level of all bone offering skills
7f2wca+8 ¤ to level of all boneshatter skills
7f2wca+8 ¤ to level of all bonestorm skills
7f2wca+8 ¤ to level of all briarpatch skills
7f2wca+8 ¤ to level of all cast on critical skills
7f2wca+8 ¤ to level of all cast on dodge skills
7f2wca+8 ¤ to level of all cast on elemental ailment skills
7f2wca+8 ¤ to level of all cast on freeze skills
7f2wca+8 ¤ to level of all cast on ignite skills
7f2wca+8 ¤ to level of all cast on minion death skills
7f2wca+8 ¤ to level of all cast on shock skills
7f2wca+8 ¤ to level of all charge regulation skills
7f2wca+8 ¤ to level of all charged slash skills
7f2wca+8 ¤ to level of all charged staff skills
7f2wca+8 ¤ to level of all cloak of darkness skills
7f2wca+8 ¤ to level of all cluster grenade skills
7f2wca+8 ¤ to level of all cluster trap skills
7f2wca+8 ¤ to level of all cobra lash skills
7f2wca+8 ¤ to level of all combat frenzy skills
7f2wca+8 ¤ to level of all comet skills
7f2wca+8 ¤ to level of all concussive trap skills
7f2wca+8 ¤ to level of all conductivity skills
7f2wca+8 ¤ to level of all contagion skills
7f2wca+8 ¤ to level of all contingency plan skills
7f2wca+8 ¤ to level of all convalescence skills
7f2wca+8 ¤ to level of all cross slash skills
7f2wca+8 ¤ to level of all cull the weak skills
7f2wca+8 ¤ to level of all cyclone skills
7f2wca+8 ¤ to level of all dark effigy skills
7f2wca+8 ¤ to level of all defiance banner skills
7f2wca+8 ¤ to level of all despair skills
7f2wca+8 ¤ to level of all detonate dead skills
7f2wca+8 ¤ to level of all detonate skills
7f2wca+8 ¤ to level of all detonating arrow skills
7f2wca+8 ¤ to level of all devour skills
7f2wca+8 ¤ to level of all disengage skills
7f2wca+8 ¤ to level of all dread banner skills
7f2wca+8 ¤ to level of all duplicity skills
7f2wca+8 ¤ to level of all earthquake skills
7f2wca+8 ¤ to level of all earthrend skills
7f2wca+8 ¤ to level of all earthshatter skills
7f2wca+8 ¤ to level of all echoing strikes skills
7f2wca+8 ¤ to level of all eclipse skills
7f2wca+8 ¤ to level of all electrocuting arrow skills
7f2wca+8 ¤ to level of all electrocution trap skills
7f2wca+8 ¤ to level of all elemental conflux skills
7f2wca+8 ¤ to level of all elemental invocation skills
7f2wca+8 ¤ to level of all elemental sundering skills
7f2wca+8 ¤ to level of all elemental weakness skills
7f2wca+8 ¤ to level of all ember fusillade skills
7f2wca+8 ¤ to level of all emergency reload skills
7f2wca+8 ¤ to level of all enfeeble skills
7f2wca+8 ¤ to level of all engage skills
7f2wca+8 ¤ to level of all entangle skills
7f2wca+8 ¤ to level of all escape shot skills
7f2wca+8 ¤ to level of all essence drain skills
7f2wca+8 ¤ to level of all eternal rage skills
7f2wca+8 ¤ to level of all ethereal knives skills
7f2wca+8 ¤ to level of all eviscerate skills
7f2wca+8 ¤ to level of all explosive grenade skills
7f2wca+8 ¤ to level of all explosive shot skills
7f2wca+8 ¤ to level of all explosive spear skills
7f2wca+8 ¤ to level of all eye of winter skills
7f2wca+8 ¤ to level of all falling thunder skills
7f2wca+8 ¤ to level of all fangs of frost skills
7f2wca+8 ¤ to level of all feral invocation skills
7f2wca+8 ¤ to level of all ferocious roar skills
7f2wca+8 ¤ to level of all fire trap skills
7f2wca+8 ¤ to level of all fireball skills
7f2wca+8 ¤ to level of all firestorm skills
7f2wca+8 ¤ to level of all flame breath skills
7f2wca+8 ¤ to level of all flame wall skills
7f2wca+8 ¤ to level of all flameblast skills
7f2wca+8 ¤ to level of all flammability skills
7f2wca+8 ¤ to level of all flash grenade skills
7f2wca+8 ¤ to level of all flicker strike skills
7f2wca+8 ¤ to level of all forge hammer skills
7f2wca+8 ¤ to level of all fortifying cry skills
7f2wca+8 ¤ to level of all fragmentation rounds skills
7f2wca+8 ¤ to level of all freezing mark skills
7f2wca+8 ¤ to level of all freezing salvo skills
7f2wca+8 ¤ to level of all freezing trap skills
7f2wca+8 ¤ to level of all frost bomb skills
7f2wca+8 ¤ to level of all frost darts skills
7f2wca+8 ¤ to level of all frost wall skills
7f2wca+8 ¤ to level of all frostbolt skills
7f2wca+8 ¤ to level of all frozen locus skills
7f2wca+8 ¤ to level of all furious slam skills
7f2wca+8 ¤ to level of all fury of the mountain skills
7f2wca+8 ¤ to level of all galvanic rounds skills
7f2wca+8 ¤ to level of all gas arrow skills
7f2wca+8 ¤ to level of all gas grenade skills
7f2wca+8 ¤ to level of all gathering storm skills
7f2wca+8 ¤ to level of all ghost dance skills
7f2wca+8 ¤ to level of all glacial bolt skills
7f2wca+8 ¤ to level of all glacial cascade skills
7f2wca+8 ¤ to level of all glacial lance skills
7f2wca+8 ¤ to level of all gladiator's prowess skills
7f2wca+8 ¤ to level of all grim bargain skills
7f2wca+8 ¤ to level of all grim feast skills
7f2wca+8 ¤ to level of all haemorrhage skills
7f2wca+8 ¤ to level of all hailstorm rounds skills
7f2wca+8 ¤ to level of all hammer of the gods skills
7f2wca+8 ¤ to level of all hand of chayula skills
7f2wca+8 ¤ to level of all herald of ash skills
7f2wca+8 ¤ to level of all herald of blood skills
7f2wca+8 ¤ to level of all herald of ice skills
7f2wca+8 ¤ to level of all herald of plague skills
7f2wca+8 ¤ to level of all herald of thunder skills
7f2wca+8 ¤ to level of all hexblast skills
7f2wca+8 ¤ to level of all high velocity rounds skills
7f2wca+8 ¤ to level of all hypothermia skills
7f2wca+8 ¤ to level of all ice nova skills
7f2wca+8 ¤ to level of all ice shards skills
7f2wca+8 ¤ to level of all ice shot skills
7f2wca+8 ¤ to level of all ice strike skills
7f2wca+8 ¤ to level of all ice-tipped arrows skills
7f2wca+8 ¤ to level of all incendiary shot skills
7f2wca+8 ¤ to level of all incinerate skills
7f2wca+8 ¤ to level of all infernal cry skills
7f2wca+8 ¤ to level of all intimidate skills
7f2wca+8 ¤ to level of all iron ward skills
7f2wca+8 ¤ to level of all jagged edge skills
7f2wca+8 ¤ to level of all killing palm skills
7f2wca+8 ¤ to level of all leap slam skills
7f2wca+8 ¤ to level of all lightning arrow skills
7f2wca+8 ¤ to level of all lightning conduit skills
7f2wca+8 ¤ to level of all lightning rod skills
7f2wca+8 ¤ to level of all lightning spear skills
7f2wca+8 ¤ to level of all lightning warp skills
7f2wca+8 ¤ to level of all lingering illusion skills
7f2wca+8 ¤ to level of all living bomb skills
7f2wca+8 ¤ to level of all lunar assault skills
7f2wca+8 ¤ to level of all lunar blessing skills
7f2wca+8 ¤ to level of all magma barrier skills
7f2wca+8 ¤ to level of all magnetic salvo skills
7f2wca+8 ¤ to level of all mana remnants skills
7f2wca+8 ¤ to level of all mana tempest skills
7f2wca+8 ¤ to level of all mantra of destruction skills
7f2wca+8 ¤ to level of all molten blast skills
7f2wca+8 ¤ to level of all molten forge skills
7f2wca+8 ¤ to level of all mortar cannon skills
7f2wca+8 ¤ to level of all nightmare skills
7f2wca+8 ¤ to level of all null trap skills
7f2wca+8 ¤ to level of all oil barrage skills
7f2wca+8 ¤ to level of all oil grenade skills
7f2wca+8 ¤ to level of all orb of storms skills
7f2wca+8 ¤ to level of all overwhelming presence skills
7f2wca+8 ¤ to level of all pain offering skills
7f2wca+8 ¤ to level of all perfect strike skills
7f2wca+8 ¤ to level of all perforate skills
7f2wca+8 ¤ to level of all permafrost bolts skills
7f2wca+8 ¤ to level of all pestilent volley skills
7f2wca+8 ¤ to level of all plague bearer skills
7f2wca+8 ¤ to level of all plasma blast skills
7f2wca+8 ¤ to level of all poison trap skills
7f2wca+8 ¤ to level of all poisonburst arrow skills
7f2wca+8 ¤ to level of all pounce skills
7f2wca+8 ¤ to level of all primal strikes skills
7f2wca+8 ¤ to level of all profane ritual skills
7f2wca+8 ¤ to level of all projected mirage skills
7f2wca+8 ¤ to level of all raging spirits skills
7f2wca+8 ¤ to level of all rain of arrows skills
7f2wca+8 ¤ to level of all rain of steel skills
7f2wca+8 ¤ to level of all raise zombie skills
7f2wca+8 ¤ to level of all rake skills
7f2wca+8 ¤ to level of all rampage skills
7f2wca+8 ¤ to level of all rapid assault skills
7f2wca+8 ¤ to level of all rapid shot skills
7f2wca+8 ¤ to level of all ravenous swarm skills
7f2wca+8 ¤ to level of all reaper's invocation skills
7f2wca+8 ¤ to level of all rending dash skills
7f2wca+8 ¤ to level of all resonating shield skills
7f2wca+8 ¤ to level of all rhoa mount skills
7f2wca+8 ¤ to level of all rolling magma skills
7f2wca+8 ¤ to level of all rolling slam skills
7f2wca+8 ¤ to level of all sacrifice skills
7f2wca+8 ¤ to level of all sand scour skills
7f2wca+8 ¤ to level of all sandblast skills
7f2wca+8 ¤ to level of all savage fury skills
7f2wca+8 ¤ to level of all scavenged plating skills
7f2wca+8 ¤ to level of all scrap collector skills
7f2wca+8 ¤ to level of all seething metal skills
7f2wca+8 ¤ to level of all seismic cry skills
7f2wca+8 ¤ to level of all shadow assault skills
7f2wca+8 ¤ to level of all shadow extraction skills
7f2wca+8 ¤ to level of all shard scavenger skills
7f2wca+8 ¤ to level of all shattering palm skills
7f2wca+8 ¤ to level of all shield charge skills
7f2wca+8 ¤ to level of all shield wall skills
7f2wca+8 ¤ to level of all shock and awe skills
7f2wca+8 ¤ to level of all shockburst shards skills
7f2wca+8 ¤ to level of all shockchain arrow skills
7f2wca+8 ¤ to level of all shockwave totem skills
7f2wca+8 ¤ to level of all shroud skills
7f2wca+8 ¤ to level of all siege ballista skills
7f2wca+8 ¤ to level of all siege cascade skills
7f2wca+8 ¤ to level of all siphon elements skills
7f2wca+8 ¤ to level of all siphoning strike skills
7f2wca+8 ¤ to level of all skeletal arsonist skills
7f2wca+8 ¤ to level of all skeletal brute skills
7f2wca+8 ¤ to level of all skeletal cleric skills
7f2wca+8 ¤ to level of all skeletal frost mage skills
7f2wca+8 ¤ to level of all skeletal reaver skills
7f2wca+8 ¤ to level of all skeletal sniper skills
7f2wca+8 ¤ to level of all skeletal storm mage skills
7f2wca+8 ¤ to level of all skewer skills
7f2wca+8 ¤ to level of all slicing winds skills
7f2wca+8 ¤ to level of all snap skills
7f2wca+8 ¤ to level of all snipe skills
7f2wca+8 ¤ to level of all sniper's mark skills
7f2wca+8 ¤ to level of all solar orb skills
7f2wca+8 ¤ to level of all soul extraction skills
7f2wca+8 ¤ to level of all soul offering skills
7f2wca+8 ¤ to level of all spark skills
7f2wca+8 ¤ to level of all spear of solaris skills
7f2wca+8 ¤ to level of all spearfield skills
7f2wca+8 ¤ to level of all spell totem skills
7f2wca+8 ¤ to level of all spiral volley skills
7f2wca+8 ¤ to level of all spirits of solerai skills
7f2wca+8 ¤ to level of all staggering palm skills
7f2wca+8 ¤ to level of all stampede skills
7f2wca+8 ¤ to level of all storm lance skills
7f2wca+8 ¤ to level of all storm wave skills
7f2wca+8 ¤ to level of all stormblast bolts skills
7f2wca+8 ¤ to level of all stormcaller arrow skills
7f2wca+8 ¤ to level of all summon spectre skills
7f2wca+8 ¤ to level of all sunder skills
7f2wca+8 ¤ to level of all supercharged slam skills
7f2wca+8 ¤ to level of all tamed companion skills
7f2wca+8 ¤ to level of all tempest bell skills
7f2wca+8 ¤ to level of all tempest flurry skills
7f2wca+8 ¤ to level of all temporal chains skills
7f2wca+8 ¤ to level of all thrashing vines skills
7f2wca+8 ¤ to level of all thunderous leap skills
7f2wca+8 ¤ to level of all thunderstorm skills
7f2wca+8 ¤ to level of all time of need skills
7f2wca+8 ¤ to level of all tornado shot skills
7f2wca+8 ¤ to level of all tornado skills
7f2wca+8 ¤ to level of all toxic domain skills
7f2wca+8 ¤ to level of all toxic growth skills
7f2wca+8 ¤ to level of all trail of caltrops skills
7f2wca+8 ¤ to level of all trinity skills
7f2wca+8 ¤ to level of all twister skills
7f2wca+8 ¤ to level of all unearth skills
7f2wca+8 ¤ to level of all vaulting impact skills
7f2wca+8 ¤ to level of all vine arrow skills
7f2wca+8 ¤ to level of all viper strike skills
7f2wca+8 ¤ to level of all viper's bite skills
7f2wca+8 ¤ to level of all volcanic fissure skills
7f2wca+8 ¤ to level of all volcano skills
7f2wca+8 ¤ to level of all voltaic grenade skills
7f2wca+8 ¤ to level of all voltaic mark skills
7f2wca+8 ¤ to level of all vulnerability skills
7f2wca+8 ¤ to level of all walking calamity skills
7f2wca+8 ¤ to level of all war banner skills
7f2wca+8 ¤ to level of all wave of frost skills
7f2wca+8 ¤ to level of all weaver's trap skills
7f2wca+8 ¤ to level of all whirling assault skills
7f2wca+8 ¤ to level of all whirling blades skills
7f2wca+8 ¤ to level of all whirling slash skills
7f2wca+8 ¤ to level of all whirlwind lance skills
7f2wca+8 ¤ to level of all whispers of the damned skills
7f2wca+8 ¤ to level of all wind blast skills
7f2wca+8 ¤ to level of all wind dancer skills
7f2wca+8 ¤ to level of all wind serpent's fury skills
7f2wca+8 ¤ to level of all wing blast skills
7f2wca+8 ¤ to level of all withering presence skills
7f2wca+8 ¤ to level of all wolf pack skills
7f2wca+8 ¤ to level of all worldcutter skills
7gkdyt+8 pinned enemies cannot perform actions
7go2gv+1 bonded: ¤ to maximum number of elemental infusions
7kmu2a+8 gain ¤% of damage as extra lightning damage while you are missing runic ward
7ko5fi+1 bonded: ¤% increased global armour, evasion and energy shield
7kxxhh+3 ¤% of damage is taken from mana before life
7mv1ry+8 ¤% increased effect of jewel socket passive skills containing corrupted magic jewels
7mv1ry-8 ¤% reduced effect of jewel socket passive skills containing corrupted magic jewels
7n35rk+2 ¤% of flask recovery applied instantly
7pvvys+1 bonded: ¤% increased stun threshold
7r1qtx+8 conquered small passive skills also grant ¤% increased evasion rating
7r1qtx-8 conquered small passive skills also grant ¤% reduced evasion rating
7rmhx7+8 regenerate mana equal to ¤% of maximum life per second
7tbrbg+4 ¤% of damage taken recouped as mana
7thye0+8 ¤% increased quantity of wombgifts found
7thye0-8 ¤% reduced quantity of wombgifts found
7thye0-8 ¤% reduced quantity of wombgifts found in map
7tv8s3+7 ¤% increased freeze buildup
7tv8s3-15 ¤% reduced freeze buildup
7wb8bt+1 bonded: ¤% increased block chance
7y954q+4 ¤% to maximum block chance
7zixar+8 ¤% increased additional life loss from corrupted blood
84lhet-8 minions have ¤% reduced critical hit chance
8604jq+8 ¤ to level of all skills with an intelligence requirement
8b0p1u+8 lose ¤ endurance charges when you take damage from a deflected hit
8bn8hm+1 bonded: add ¤% of maximum energy shield to your stun threshold
8c6z0q+8 gain an additional random charge when you gain a charge
8eg6tw+4 when stealing ¤, instead gain a random runic modifier for ¤ seconds
8hvead-8 ¤% reduced bonuses gained from left equipped ring
8j3rmj+2 strikes are ancestrally boosted, no more than once every ¤ seconds
8kkt98+1 ¤% to critical hit chance
8kr4xn+2 gain ¤ tailwind after expending a total of ¤ combo
8ldthr+8 ¤% increased mana cost efficiency of skills used by totems
8ldthr-8 ¤% reduced mana cost efficiency of skills used by totems
8rlthz+2 skills used while readied have ¤% increased area of effect
8rlthz-10 skills used while readied have ¤% reduced area of effect
8t9u4c+1 bonded: ¤% increased mana cost efficiency while on low mana
8tnodk+8 inflict elemental exposure on hit
8unkgb+2 ¤% increased projectile speed with this weapon
8unkgb-10 ¤% reduced projectile speed with this weapon
8w801r+8 ¤% more spirit
8ww8g9+1 grenades have ¤% chance to activate a second time
8ww8g9+9 grenades activate a second time
8xwyvm+1 minions in your presence have onslaught while you are on low runic ward
8yu5g5+1 bonded: ¤% increased warcry cooldown recovery rate
8zgld0+8 ¤% chance when you spawn a remnant for it to be a power charge remnant instead
92b266+8 ¤% increased duration of ailments on you
92dsxe+6 ¤% increased melee strike range with this weapon
92dsxe-14 ¤% reduced melee strike range with this weapon
942peu+8 delirium fog in area spawns ¤% increased fracturing mirrors
942peu+8 ¤% increased fracturing mirrors manifested within delirium fog
942peu-8 delirium fog in area spawns ¤% reduced fracturing mirrors
942peu-8 delirium fog in map spawns ¤% reduced fracturing mirrors
942peu-8 ¤% reduced fracturing mirrors manifested within delirium fog
9593qz+1 ¤% increased mana cost efficiency of command skills
9593qz-1 ¤% reduced mana cost efficiency of command skills
95x9rj-8 lose ¤ runic ward when a charm is used
96dfcc+1 ¤ charm slot
96dfcc+1 ¤ charm slots
96tdwe+8 lose ¤% of current runic ward when effect ends to gain ¤% of that amount as guard for ¤ seconds
98rdqg+8 players are cursed with elemental weakness
9cupyd-8 ¤% reduced knockback distance
9d179h+1 attacks with this weapon have added cold damage equal to ¤% to ¤% of maximum mana
9ey2kz+2 ¤% to all maximum resistances
9mlzce+8 spells which do not already consume power charges consume a power charge if able to deal ¤% more damage
9mlzce-8 spells which do not already consume power charges consume a power charge if able to deal ¤% less damage
9odauo+2 used when you become ignited
9p2cvi-8 ¤% less spell damage
9pepj9+2 ¤% more ignite duration
9pepj9-2 ¤% less ignite duration
9pqp6j+1 ¤% increased critical hit chance
9pqp6j-9 ¤% reduced critical hit chance
9qdv53+8 map has ¤ additional random modifiers
9qdv53+8 your maps have ¤ additional random modifier
9qu3zr+1 bonded: curse zones erupt after ¤% increased delay
9rxfxg+4 ¤ to level of all fire spell skills
9tz7qe+1 remove a damaging ailment when you use a command skill
9vose7+1 bonded: ¤% increased stun buildup while shapeshifted
9wtig3+8 ¤% chance for trigger skills to refund half of energy spent
9ymcaw+1 transforms all cold and lightning modifiers on the item into equivalent fire modifiers
9z0uh9+8 when a party member in your presence casts a spell, you sacrifice ¤% of mana and they leech that mana
a088a8+8 ¤ to limit for fire skills
a38gty-8 skills have ¤% reduced critical hit chance per connected blue support gem
a3cckh-8 ¤% reduced movement speed while affected by an ailment
a3imkh+1 ¤ to spirit per ¤ levels
a8zpi4+8 when you cast a spell, set a mana flask with greater than ¤% of maximum charges remaining to ¤% that spell deals ¤% more chaos damage over time per flask charge removed this way
abtxmn+8 ¤% increased quantity of breach splinters dropped by breach monsters in area
abtxmn+8 ¤% increased quantity of breach splinters dropped by breach monsters in map
abtxmn+8 ¤% increased quantity of breach splinters dropped by breach monsters in your maps
abtxmn-8 ¤% reduced quantity of breach splinters dropped by breach monsters in area
abtxmn-8 ¤% reduced quantity of breach splinters dropped by breach monsters in map
abtxmn-8 ¤% reduced quantity of breach splinters dropped by breach monsters in your maps
ac2xzn+3 ¤% increased accuracy rating
ac2xzn-11 ¤% reduced accuracy rating
acl6xu+1 bonded: ¤% increased block chance per ¤ total item armour on equipped armour items
acll2i+2 bow rain skills fire ¤% increased number of projectiles
acll2i-2 bow rain skills fire ¤% reduced number of projectiles
adi250+1 adds ¤ to ¤ fire damage to attacks against ignited enemies
adr8ux-8 ¤% reduced damage while you have an active charm
adtzov+8 can attack as though using a one handed mace while both of your hand slots are empty unarmed attacks that would use an equipped one hand mace's damage use this item's damage
agox5d+8 ¤% increased chance vaal beacons summon additional monsters
agox5d-8 ¤% reduced chance vaal beacons summon additional monsters
agpvym+1 allies in your presence have ¤% increased movement speed
aidqdk+1 bonded: gain ¤% of damage as extra physical damage
anoxts+2 ¤% increased flask charges used
anoxts-2 ¤% reduced flask charges used
aqeuzv+1 ¤% increased movement speed when on low life
aqeuzv-1 ¤% reduced movement speed when on low life
arl0j1+8 skills can build and retain combo regardless of weapon set
aszqkq+1 ¤ to level of all wind skill gems
auqlvu-8 ¤% reduced cast speed when on full life
azccow+8 you can socket an additional copy of each lineage support gem, in different skills
azotn8-8 abyssal monsters have ¤% increased effectiveness for each closed pit
azotn8-8 abyssal monsters have ¤% reduced effectiveness for each closed pit
b0kcgk+1 companions have ¤% increased attack speed
b0kcgk-9 companions have ¤% reduced attack speed
b1r719+8 heavy stuns enemies that are on full life
b2chmx+3 leeches ¤% of physical damage as mana
b5d6sk+1 bonded: ¤% increased attack damage while shapeshifted
b82pfi+1 bonded: ¤% increased blind effect
b8w7yb+6 ¤% increased stun threshold
b8w7yb-6 ¤% reduced stun threshold
b9nb67+3 ¤% increased attack speed
b9nb67-3 ¤% reduced attack speed
bd450v+1 ¤ to accuracy rating per ¤ item evasion rating on equipped helmet
bep5oq+8 area has ¤% increased chance to contain shrines
bep5oq+8 ¤% increased chance of shrines
bep5oq-8 area has ¤% reduced chance to contain shrines
bep5oq-8 map has ¤% reduced chance to contain shrines
bep5oq-8 ¤% reduced chance of shrines
bfyiii+1 ¤ to accuracy rating
bgp9kw-8 ¤% reduced damage while your companion is in your presence
blwnkt-8 hits against you have ¤% increased critical damage bonus per socket filled
bndxmr+1 ¤% increased effect of socketed runes
bndxmr-9 ¤% reduced effect of socketed runes
bp79tq+4 leech ¤% of physical attack damage as mana
bps22l+1 bonded: ¤% increased global physical damage
bqf86u+5 adds ¤ to ¤ fire damage
bs8isx+2 ¤% increased effect of your mark skills
bs8isx-10 ¤% reduced effect of your mark skills
bst3t+8 ¤% chance to revive one of your persistent minions when you kill an enemy affected by abyssal wasting
bu9g82+8 notable passive skills in radius also grant ¤% increased attack speed with crossbows
bvuwz1+3 ¤ suffix modifier allowed
bvuwz1+3 ¤ suffix modifiers allowed
bx7kab-8 ¤% reduced attack speed per ¤ dexterity
bx9um6+4 you cannot be hindered
c0u8ha+2 cold damage also contributes to bleeding magnitude
c3giqk+1 gain ¤% of damage as extra damage of all elements
c3oluk+3 flasks gain ¤ charges per second
c5dc2z-8 ¤% reduced strength
c6rrkn+2 ¤% increased chaos damage
c6rrkn-10 ¤% reduced chaos damage
c6rzce+1 bonded: companions deal ¤% increased damage
c7bxxu+5 ¤% increased critical hit chance for spells
c7bxxu-13 ¤% reduced critical hit chance for spells
c8tsvl-8 ice crystals have ¤% reduced maximum life per ¤% cold resistance you have
cdnfgx-8 ¤% reduced stun duration
cesskc+1 bonded: companions have ¤% increased maximum life
cforv5+1 ¤% increased stun threshold if you've been stunned recently
cforv5-1 ¤% reduced stun threshold if you've been stunned recently
ciq7sh+1 ¤ to ¤ lightning thorns damage
cjmhx-8 herald skills deal ¤% reduced damage
cm16hh+4 ¤ life gained when you block
cm16hh-4 lose ¤ life when you block
cm4m7n+1 ¤% more mana regeneration rate
cm4m7n-1 ¤% less mana regeneration rate
cmjpqy+1 bonded: ¤% increased charm charges gained
cppm8y+1 bonded: ¤% increased effect of consecrated ground you create
cpx44z+1 causes double stun buildup
cq976u+1 bonded: ¤ maximum life per level
cqqrjc+1 bonded: loads an additional bolt
cqu6st+1 minions have ¤% increased maximum life
cqu6st-1 minions have ¤% reduced maximum life
csus36+3 ¤ to maximum runic ward
ct6d7y-8 ¤% reduced life regeneration rate per soul
ctrqjf+8 areas with powerful map bosses contain an additional azmeri spirit
ctrqjf+8 areas with powerful map bosses contain ¤ additional azmeri spirits
ctrqjf+8 map contains an additional azmeri spirit
cu6j7g+1 ¤ to level of all herald skill gems
cxpx79+1 ¤% increased magnitude of non-damaging ailments you inflict
cxpx79-9 ¤% reduced magnitude of non-damaging ailments you inflict
czkt73+8 ¤% more poison duration
czkt73-8 ¤% less poison duration
czrib-8 ¤% reduced rarity of items dropped by enemies killed with a critical hit
d1tj9w+7 ¤% increased mana regeneration rate
d1tj9w-7 ¤% reduced mana regeneration rate
d3fshv+8 ¤% to spell critical hit chance
d3hrnd+7 causes ¤% increased stun buildup
d3hrnd-15 causes ¤% reduced stun buildup
d4ni60+8 small passive skills in radius also grant ¤% increased minion accuracy rating
d5ekod+8 always poison on hit
d7dymg+8 ¤% increased amount of rare chests
d7dymg-8 ¤% reduced amount of rare chests
daivxb+7 ¤ to accuracy rating
dbgcgw+1 ¤ to level of all curse skills
dcgoz3-8 ¤% reduced thorns damage if you've consumed an endurance charge recently
dch3c5+1 bonded: every rage also grants ¤% increased spell damage
ddslak+2 ¤ to armour
dhtblv+2 aimed shot
djh9q9+4 damage penetrates ¤% lightning resistance
djh9q9-12 your hits treat lightning resistance as ¤% higher than actual value
djjdoa+3 ¤% increased parried debuff magnitude
djjdoa-11 ¤% reduced parried debuff magnitude
dkrkwh+1 gain ¤ mana per enemy hit with attacks
dkrkwh-9 lose ¤ mana per enemy hit with attacks
dktchw-8 removes ¤ of your life per enemy hit
dky1rb+2 ¤% increased life recovery from flasks
dky1rb-10 ¤% reduced life recovery from flasks
dmupes+2 purifies on killing blow
dmupes+2 ¤% chance to purify on killing blow
do6qfv+1 bonded: ¤% of armour also applies to elemental damage while shapeshifted
doiog9+1 bonded: ¤ to maximum energy shield
dp2rjd-8 ¤% reduced magnitude of chill you inflict
dq98e1+1 ¤% increased runic ward
dq98e1-9 ¤% reduced runic ward
dr37pd+1 bonded: ¤% increased guard gained
ds1234+8 notable passive skills in radius also grant gain ¤% of damage as extra cold damage
dskrj3+1 bonded: minions have ¤% increased movement speed
duagfv+7 regenerate ¤% of maximum life per second
dvqq9v+1 bonded: minions revive ¤% faster
dxheem+8 bolts fired by crossbow attacks have ¤% chance to not expend ammunition if you've reloaded recently
e1iuw5-8 enemies frozen by you take ¤% reduced damage
e2aao7+2 bolts pierce ¤ additional target
e2aao7+2 bolts pierce ¤ additional targets
e2y2c9+1 bonded: ¤% increased armour if you haven't dodge rolled recently
e3bcr-8 ¤% reduced critical damage bonus if you've consumed a power charge recently
e3jeju+8 notable passive skills in radius also grant gain ¤% of damage as extra lightning damage
e41qku+8 you can only socket ¤ emerald and ¤ sapphire jewel in this item
e41qku+8 you can only socket ¤ emerald and ¤ sapphire jewels in this item
e41qku+8 you can only socket ¤ emerald jewels in this item
e41qku+8 you can only socket ¤ ruby and ¤ emerald jewel in this item
e41qku+8 you can only socket ¤ ruby and ¤ emerald jewels in this item
e41qku+8 you can only socket ¤ ruby and ¤ sapphire jewel in this item
e41qku+8 you can only socket ¤ ruby and ¤ sapphire jewels in this item
e41qku+8 you can only socket ¤ ruby jewels in this item
e41qku+8 you can only socket ¤ ruby, ¤ emerald, and ¤ sapphire jewel in this item
e41qku+8 you can only socket ¤ ruby, ¤ emerald, and ¤ sapphire jewels in this item
e41qku+8 you can only socket ¤ sapphire jewels in this item
e7dyga+1 bonded: allies in your presence gain ¤% of damage as extra chaos damage
e7h6tx+1 bonded: attacks have ¤% to critical hit chance
e7hdbq-8 ¤% reduced impale magnitude
e7p1gw+1 bonded: ¤% to maximum block chance
e8aac6+8 small passive skills in radius also grant ¤% reduced freeze duration on you
eagnhl+8 map also counts as a forest map
eaowvp+1 bonded: temporary minion skills have ¤ to limit of minions summoned
efgskv-8 ¤% reduced stun buildup with maces
ei1jma+1 cannot be frozen
ej5izh-8 ¤% reduced maximum divinity
engg8b+8 copy a random modifier from each enemy in your presence when you shapeshift to an animal form modifiers gained this way are lost after ¤ seconds or when you next shapeshift
enjyk0-8 your heavy stun buildup empties ¤% slower
ep2umr+8 attacks using your weapons have added physical damage equal to ¤% of the accuracy rating on the weapon
epm7ag+1 minions take ¤% of physical damage as lightning damage
epp5zv-8 ¤% reduced attack speed per ¤ dexterity
epqqf9+2 ¤% of blood loss on enemies leeched as life on killing blow
epy1u5+8 ¤ to limit for lightning skills
erd5dm-8 ¤% reduced chance to be afflicted by ailments when hit
et71w9+8 increases and reductions to cold and fire damage in radius are transformed to apply to lightning damage
ewe4r1-8 delirium fog in map spawns ¤% reduced mirror shards
ewfpu9+1 bonded: minions have ¤% to all elemental resistances
ewmrjn+1 gain ¤ endurance charge on reaching low life, only once every ¤ seconds
f1c3f7-8 ¤% reduced surrounded area of effect
f2t65u-8 ¤% reduced maximum mana per socket filled
f4xatw+1 ¤% increased thorns critical hit chance
f4xatw-1 ¤% reduced thorns critical hit chance
f584i2+1 ¤ to stun threshold
f5ux5f-8 ¤% reduced magnitude of ignite if you've consumed an endurance charge recently
f6qwv6+8 ¤% increased skill speed while shapeshifted
f6qwv6-8 ¤% reduced skill speed while shapeshifted
f7i9zw+8 ¤ to limit for cold skills
f8qz54+1 bonded: ¤ to maximum power charges
fa9ydj+7 ¤% increased slowing potency of debuffs on you
fa9ydj-7 ¤% reduced slowing potency of debuffs on you
fcoob+1 enemies have no critical damage bonus for ¤ seconds after you blind them
ffxwet-8 ¤% reduced global armour, evasion and energy shield per socket filled
fg6zqx+8 gain guard for ¤ seconds equal to ¤% of damage blocked
fgzerj+1 critical hit chance is lucky against parried enemies
fgzerj-1 critical hit chance is unlucky against parried enemies
fi1enu+8 favours rerolled at ritual altars in area have ¤% chance to cost no tribute
fi1enu+8 favours rerolled at ritual altars in your maps have ¤% chance to cost no tribute
fje7d2+8 cursed enemies killed by allies in your presence have a ¤% chance to explode, dealing a quarter of their maximum life as chaos damage
fje7d2+8 cursed enemies killed by you, or by allies in your presence, have a ¤% chance to explode, dealing a quarter of their maximum life as chaos damage
fje7d2+8 cursed enemies you kill have a ¤% chance to explode, dealing a quarter of their maximum life as chaos damage
fjjvkm+1 recover ¤% of maximum life for each endurance charge consumed
fkgsdw+8 players have ¤% more cooldown recovery rate
fln47m+1 bonded: ¤ to strength
fmep9d-8 abysses in map spawn ¤% reduced monsters
fmep9d-8 abysses spawn ¤% reduced monsters
fmez84+8 small passive skills in radius also grant ¤% chance to inflict bleeding
fnv1vy+8 you cannot be ignited for ¤ second after being ignited
frebxk+1 bonded: ¤% to all elemental resistances
frqtlr-8 minions have ¤% reduced magnitude of damaging ailments
fsy2eg+2 maintain ready stance when you parry
fus6ob+2 grants ¤ additional skill slot
fus6ob+2 grants ¤ additional skill slots
fvmv3z+8 lightning damage from hits does not contribute to shock chance
fwyg1h+2 ¤ to maximum sockets
fyh8dl+8 ¤% more armour from equipped body armour
fyh8dl-8 ¤% less armour from equipped body armour
fzthvd+1 prevent ¤% of damage from deflected hits if you've deflected no hits recently
fzthvd-1 ¤% to amount of damage prevented by deflection if you haven't deflected a hit recently
g03m5b-8 ¤% reduced damage over time
g1lrop+1 bonded: ¤% increased impale magnitude
g1n1ag+5 ¤% increased skill speed
g1n1ag-5 ¤% reduced skill speed
g1sr76+8 conquered small passive skills also grant ¤% increased armour
g1sr76-8 conquered small passive skills also grant ¤% reduced armour
g52t8s+1 bonded: archon recovery period expires ¤% faster
g9p61o+3 ¤% increased maximum life
g9p61o-3 ¤% reduced maximum life
gb9wuw-8 ¤% increased ignite duration on you
gbgc1d+1 bonded: ¤% increased life recovery from flasks
gcklt9-8 ¤% reduced energy shield recovery rate
gdxlsf+1 every rage also grants ¤ life regeneration per second
ggf95n+1 ¤ to maximum mana per ¤ item armour on equipped helmet
gi0g6r+8 ¤% increased electrocute buildup
gi0g6r-8 ¤% reduced electrocute buildup
gilv3h+1 runic influx
gj2zoa-8 ¤% reduced minion duration
gjtbcr+2 cannot be light stunned
gks3r9-8 ¤% reduced melee damage
glrg2u+7 ¤% increased cooldown recovery rate
glrg2u-7 ¤% reduced cooldown recovery rate
glxx2j+8 allies in your presence gain ¤% of the total armour on your equipped armour items allies in your presence gain ¤% of the total evasion on your equipped armour items
gnq6yv+1 bonded: ¤% increased mana regeneration rate
gpcr1r+2 ¤ to trap limit
gqdj7f+5 ¤% to maximum lightning resistance
grenj3+8 spells fire ¤ additional projectiles spells fire projectiles in a circle
gsly1+8 favours deferred at ritual altars in area reappear ¤% sooner
gsly1+8 favours deferred at ritual altars reappear ¤% sooner
gsnbwj-8 ¤% reduced armour from equipped body armour
gup50x-8 ¤% reduced damage per curse on you
gvueqp+1 ¤% more maximum life
gvueqp-1 ¤% less maximum life
gzz8kv-8 non-channelling skills deal ¤% reduced spell damage per ¤ maximum life
h0eavy+2 projectile attacks chain an additional time
h0eavy+2 projectile attacks have ¤% chance to chain
h1brnu+1 recover ¤% of maximum mana on kill
h1brnu-1 lose ¤% of maximum mana on kill
h1lqi9+4 when stealing ¤, instead gain a random rare monster modifier for ¤ seconds
h27q3r+8 revived monsters from ritual altars have ¤% increased chance to be magic
h27q3r+8 revived monsters from ritual altars in area have ¤% increased chance to be magic
h27q3r-8 revived monsters from ritual altars have ¤% reduced chance to be magic
h27q3r-8 revived monsters from ritual altars in area have ¤% reduced chance to be magic
h27q3r-8 revived monsters from ritual altars in map have ¤% reduced chance to be magic
h3zbdc+8 notable passive skills in radius also grant charms gain ¤ charge per second
h5insd+5 adds ¤ to ¤ cold damage
h6vwp2+1 bonded: ¤% increased effect of fully broken armour
h7j0k6-8 ¤% reduced evasion rating if you've dodge rolled recently
hamwfi-8 ¤% reduced critical hit chance against marked enemies
hd7eje+7 ¤ to maximum mana
hdo31e+2 has no accuracy penalty from range
hemoyb+8 every second, inflicts critical weakness on enemies in your presence for ¤ second
hhv0zv+8 no mana recovery
hign9n+2 temporary minion skills have ¤ to limit of minions summoned
hkefp7+1 ¤ to level of all storm skill gems
hketa4+4 ¤% increased armour
hketa4-12 ¤% reduced armour
hnmut8-8 companions deal ¤% reduced damage to your marked targets
hpjbgn+8 area contains an additional abyss
hpjbgn+8 map contains ¤ additional abysses
hpjbgn+8 your maps contain an additional abyss
hpjbgn+8 your maps contain ¤ additional abyss
hr0rt9-8 ¤% reduced evasion rating if you have been hit recently
hrc9rr+1 ¤ to spirit per idol socketed in your equipment
hreb47-8 ¤% reduced freeze duration on enemies
hu31y7+2 ¤ to level of all cold skills
hu5i1m+1 ¤ to level of all hazard skill gems
hukzjo-8 ¤% reduced energy shield recharge rate if you've blocked recently
hx0r0f+8 ¤% increased quantity of expedition logbooks dropped by runic monsters
hx0r0f-8 ¤% reduced quantity of expedition logbooks dropped by runic monsters
hx0r0f-8 ¤% reduced quantity of expedition logbooks dropped by runic monsters in map
hx3mmv+1 bonded: break ¤% increased armour
hxw6lf+8 delirium fog in your maps never dissipates
i1b9bi+8 breaches in area spawn ¤% increased magic monsters
i1b9bi+8 breaches in map spawn ¤% increased magic monsters
i1b9bi+8 breaches in your maps spawn ¤% increased magic monsters
i1b9bi-8 breaches in area spawn ¤% reduced magic monsters
i1b9bi-8 breaches in map spawn ¤% reduced magic monsters
i1b9bi-8 breaches in your maps spawn ¤% reduced magic monsters
i2qina+1 ¤% of melee physical damage taken reflected to attacker
i3qv4r+8 skills which can be boosted by elemental ground surfaces can also be boosted by blood ground
i8jia3+4 life flasks gain ¤ charges per second
i8rx5+10 you can apply ¤ additional curses
i8rx5+2 you can apply an additional curse
i8rx5+2 you can apply one fewer curse
i9s946-8 ¤% slower curse activation
icjlcp+8 expeditions contain ¤ additional verisium sentry in map
iej0ed+1 bonded: ¤% increased immobilisation buildup
ii9wqk+8 conquered attribute passive skills also grant ¤ to tribute
ik56ic+1 bonded: ¤ to maximum runic ward
ioflhq+8 small passive skills in radius also grant ¤% increased weapon swap speed
iql3oc+2 you are immune to bleeding
ir4tja+8 ¤% increased gold found in this area
ir4tja+8 ¤% increased gold found in your maps
ir4tja-8 ¤% reduced gold found in this area
ir4tja-8 ¤% reduced gold found in your maps
iro3ne+1 bonded: ¤% to quality of all skills
irv5v0+8 can have a second instilled modifier
isaw95+8 ¤% increased attack speed with crossbows
isaw95-8 ¤% reduced attack speed with crossbows
issw4a-8 ¤% reduced cast speed when on low life
it110d+2 unblockable
itygz3+8 monster damage penetrates ¤% of cold resistance
izazq2+1 ¤ to level of all lightning skills
j0vucf+1 ¤% of damage from hits is taken from your damageable companion's life before you
j4qyss+10 parried debuff lasts for an additional ¤ seconds
j4qyss+2 parried debuff lasts for an additional ¤ second
j55r3g+8 ¤% surpassing chance for slam skills to cause an aftershock
j9pi58+8 ¤% increased attack speed with spears
j9pi58-8 ¤% reduced attack speed with spears
jbwjmj+8 natural rare monsters in area have ¤ extra abyssal modifiers
jf0ji5-8 ¤% reduced cast speed if you've dealt a critical hit recently
jfjcqn+8 delirium fog in area lasts ¤ additional seconds before dissipating
jfjcqn+8 delirium fog in your maps lasts ¤ additional seconds before dissipating
jgq2j2+8 undead minions have ¤% increased reservation
jgq2j2-8 undead minions have ¤% reduced reservation
jivbtk-8 ¤% reduced effect of archon buffs on you
jjdxco-8 ¤% reduced damage with maces
jjfobu+3 ¤ to maximum rage
jkqrpy+8 expeditions contain ¤ additional bosses encased in ice in map
jocorw+8 ¤% of cold damage from hits taken as fire damage
jrnuig+1 ¤% increased energy shield from equipped body armour
jsz3p3+2 buried blades are ancestrally boosted
jt1fiu+1 ¤ to armour per ¤ spirit
juupti-8 ¤% reduced bonuses gained from equipped quiver
jyy2wj+2 ¤% increased arrow speed
jyy2wj-10 ¤% reduced arrow speed
k0ut0y+8 breaches have ¤% increased monster density
k0ut0y+8 breaches have ¤% increased pack size
k0ut0y-8 breaches have ¤% reduced monster density
k0ut0y-8 breaches have ¤% reduced pack size
k0ut0y-8 breaches in map have ¤% reduced pack size
k4yhpn+8 breaches expand to at least ¤ metre in radius breaches remain open while there are alive breach monsters
k4yhpn+8 breaches expand to at least ¤ metres in radius breaches remain open while there are alive breach monsters
k4yhpn+8 breaches in your maps expand to at least ¤ metre in radius breaches in your maps remain open while there are alive breach monsters
k4yhpn+8 breaches in your maps expand to at least ¤ metres in radius breaches in your maps remain open while there are alive breach monsters
kb92kd+8 favours at ritual altars in area costs ¤% increased tribute
kb92kd-8 favours at ritual altars in area costs ¤% reduced tribute
kbix3m+1 ¤% chance when you gain an endurance charge to gain an additional endurance charge
kbix3m+9 gain an additional endurance charge when you gain an endurance charge
kchh6-8 ¤% reduced cast speed per ¤ spirit
kfzuom+1 bonded: ¤% increased effect of archon buffs on you
kh7i9l+1 debuffs on you expire ¤% faster
kh7i9l-9 debuffs on you expire ¤% slower
kj8c7t-8 ¤% reduced damage with bow skills
kmt0li+8 small passive skills in radius also grant ¤% increased maximum mana
kon43q+1 allies in your presence have ¤% increased critical hit chance
kon43q-9 allies in your presence have ¤% reduced critical hit chance
ks7uqa-8 ¤% reduced duration. ¤% to this value when used
ksaq6x+1 bonded: hits against you have ¤% reduced critical damage bonus
kut8ik-8 ¤% reduced life regeneration rate during effect of any life flask
kv1rtg+1 bonded: ¤ to dexterity
kvco4s-8 ¤% reduced life recovered
kw7wac+4 when stealing ¤, instead gain a random shrine buff for ¤ seconds
kwoxhg+8 ¤% more damage against heavy stunned enemies
kwoxhg-8 ¤% less damage against heavy stunned enemies
kxzmxm+8 notable passive skills in radius also grant ¤% increased attack speed with spears
l03wgg+8 ¤% increased magnitude of ignite on you
l27p4o+1 gain ¤ druidic prowess for every ¤ total rage spent
l32k1a+8 ¤% more damage
l3qb6x+8 ¤% increased gold found in this area
l3qb6x+8 ¤% increased gold found in your maps
l3qb6x-8 ¤% reduced gold found in map
l3qb6x-8 ¤% reduced gold found in this area
l3qb6x-8 ¤% reduced gold found in your maps
l5nt56+1 bonded: ¤% increased effect of non-damaging ailments on you
l85nbu+8 conquered small passive skills also grant ¤% increased elemental ailment threshold
l85nbu-8 conquered small passive skills also grant ¤% reduced elemental ailment threshold
lcpggh+1 ¤ to armour per strength
ldgupd+8 ¤% increased effect of small passive skills
ldgupd-8 ¤% reduced effect of small passive skills
leov8o+8 small passive skills in radius also grant ¤ to maximum mana
lhhnag+1 bonded: ¤% increased reservation efficiency of herald skills
ljx4m0-8 ¤% reduced magnitude of ailments you inflict
lntzds+8 monsters fire ¤ additional projectiles
lntzds+8 players and monsters fire ¤ additional projectiles
lntzds+8 players fire ¤ additional projectiles
lo20jk-8 ¤% reduced global physical damage
loant8+8 players have ¤% more recovery rate of life, mana and energy shield
loant8-8 players have ¤% less recovery rate of life, mana and energy shield
lom33g+3 ¤% of damage taken from hits bypasses energy shield if energy shield is below half
loysba+2 ignore all movement penalties from armour
lqsgqi+8 map boss has ¤% chance to drop a waystone of the current tier or higher
lrcyfs+4 ¤% increased thorns damage
lrcyfs-12 ¤% reduced thorns damage
lroezi+4 ¤% increased warcry speed
lroezi-12 ¤% reduced warcry speed
lrwijb+8 small passive skills in radius also grant ¤ to maximum life
lw3ipn+1 when you generate a power charge, allies in your presence generate that charge instead
lw7835+1 bonded: ¤% increased attack damage against maimed enemies
lydesq+8 ¤% increased mana regeneration rate while moving
lydesq-8 ¤% reduced mana regeneration rate while moving
m02jf-8 you and allies in your presence have ¤% reduced cooldown recovery rate
m2dja5+1 bonded: ¤% increased arrow speed
m31m1n-8 ¤% reduced explicit physical modifier magnitudes
m63u9e+1 bonded: ¤% increased accuracy rating
m78c21+1 bonded: ¤% increased reservation efficiency of minion skills
m99xpa+8 deferring favours at ritual altars costs ¤% increased tribute
m99xpa+8 deferring favours at ritual altars in area costs ¤% increased tribute
m99xpa+8 deferring favours at ritual altars in map costs ¤% increased tribute
m99xpa-8 deferring favours at ritual altars costs ¤% reduced tribute
m99xpa-8 deferring favours at ritual altars in area costs ¤% reduced tribute
mbtrzx+1 bonded: ¤% faster curse activation
mbtx82-8 ¤% reduced reservation efficiency of remnant skills
mbxa6x+8 spells you cast remove ¤% of your maximum life from a nearby minion to deal ¤% more damage
mda33k+8 notable passive skills in radius also grant ¤% increased critical damage bonus for attack damage
mddp4l+8 area has ¤% increased chance to contain rogue exiles
mddp4l+8 ¤% increased chance of rogue exiles
mddp4l-8 area has ¤% reduced chance to contain rogue exiles
mddp4l-8 map has ¤% reduced chance to contain rogue exiles
mddp4l-8 ¤% reduced chance of rogue exiles
mdr4jt+2 ambushing strikes are lunaris boosted
meabsv+1 bonded: gain ¤ life per enemy killed
mktobp-8 ¤% reduced skill effect duration for grenade skills
mmgz25-8 non-channelling skills have ¤% reduced spell critical hit chance per ¤ maximum mana
mmmssj+7 gain ¤ mana per enemy killed
mmmssj-7 lose ¤ mana per enemy killed
mpo3ez-8 skills have a ¤% shorter perfect timing window
mpylhl+8 ¤% increased spell damage with spells that cost life
mpylhl-8 ¤% reduced spell damage with spells that cost life
mqfmko+1 ¤% of physical damage prevented recouped as life
msaa1b+1 bonded: gain finality for ¤ seconds per combo expended when using skills
mt9kzg+3 ¤ to all attributes
muhshi+1 ¤% increased magnitude of damaging ailments you inflict
muhshi-9 ¤% reduced magnitude of damaging ailments you inflict
mvabch+1 ¤% increased deflection rating while moving
mvabch-9 ¤% reduced deflection rating while moving
mxcb0d+1 bonded: ¤ to ¤ physical thorns damage
myieea+8 abyss cracks spawn all monsters as at least magic
mzf9ck+2 ¤% increased charm effect duration
mzf9ck-2 ¤% reduced charm effect duration
mzpesc+8 hits from your sand disks inflict ¤ wind blades
n0tstj+1 ¤% increased armour and evasion rating while on low runic ward
n0tstj-1 ¤% reduced armour and evasion rating while on low runic ward
n35dgm+1 bonded: ¤% increased runic ward regeneration rate if you've dealt a critical hit recently
n3x0i9+8 ¤% increased cost efficiency of skills used by totems
n3x0i9-8 ¤% reduced cost efficiency of skills used by totems
n5pkyp+8 increases and reductions to cold and lightning damage in radius are transformed to apply to fire damage
n8etky+1 bonded: ¤% to all maximum elemental resistances while on full runic ward
n8oezi-8 ¤% reduced stun threshold if you haven't been stunned recently
nd2p0v+2 used when you become poisoned
nepe43+2 grants ¤% of this item's armour to allies in your presence
nf82o0+2 has ¤ charm slot
nf82o0+2 has ¤ charm slots
nfahwy+3 ¤% increased spirit
nfahwy-3 ¤% reduced spirit
nmecl6+8 gain additional maximum life equal to ¤% of the item energy shield on equipped body armour
npmdc9+1 minions gain ¤% of their physical damage as extra lightning damage
nppdq7+1 transforms all fire and cold modifiers on the item into equivalent lightning modifiers
nq6y4p+2 warcries empower an additional attack
nq6y4p+2 warcries empower ¤ additional attacks
nqt2tk-8 curse skills have ¤% reduced skill effect duration
nr4k9v+4 cannot be blinded
nrfvx2+8 area contains ¤ additional packs of ezomyte monsters
nu86b4+1 bonded: ¤% reduced shock duration on you
nv5sac+2 ¤% reduced enemy stun threshold
nv5sac-2 ¤% increased enemy stun threshold
nvf9bt-8 ¤% reduced effect of prefixes
nw1vax+7 ¤% of damage taken recouped as life
o05hfh+2 bifurcates critical hits
o1hkl2+2 mark skills have ¤ to limit
o3n9kr+1 bonded: ¤% surpassing chance for slam skills you use yourself to cause an aftershock
o3zs09-8 ¤% reduced quantity of waystones dropped by map bosses
o49d23+2 this item gains bonuses from socketed items as though it was a helmet
o4bw25+8 map bosses have ¤ additional modifier
o4bw25+8 map bosses have ¤ additional modifiers
o4ublx+2 ¤% increased bleeding duration
o4ublx-2 ¤% reduced bleeding duration
o6lcm+8 notable passive skills in radius also grant ¤% increased intelligence
o88er8+8 ¤% increased experience gained per ¤ player levels
o98u0x+1 gain ¤ rage when critically hit by an enemy
oag5e3+8 area contains an additional shrine
oag5e3+8 area contains ¤ additional shrines
oag5e3+8 your maps contain an additional shrine
oag5e3+8 your maps contain ¤ additional shrines
oc9vwr-8 ¤% less spell damage while wielding a melee weapon
ognkon+1 bonded: ¤% of damage is taken from mana before life
ohkaji+1 one of your persistent minions revives when an offering expires
oig2cr-8 ¤% reduced damage while on low mana
oiigw9+1 bonded: fissure skills have ¤ to limit
oirjjo+8 inactive ammunition skills overload a bolt every ¤ seconds
okezyf-8 minions have ¤% reduced immobilisation buildup
op6kwp-8 spells have ¤% reduced cooldown recovery rate
or4c8e+1 convert ¤% of requirements to dexterity
ouxniq+2 crushes enemies on hit
oyhzf8+5 no physical damage
oyhzf8+5 ¤% increased physical damage
oyhzf8-13 ¤% reduced physical damage
oyqjkl+8 enemies take ¤% increased damage for each elemental ailment type among your ailments on them
oyqjkl-8 enemies take ¤% reduced damage for each elemental ailment type among your ailments on them
ozfuhd+2 attacks always maim on hit
ozfuhd+2 attacks have ¤% chance to maim on hit
p0d0mb+1 bonded: knocks enemies back on hit
p12fmi+1 ¤% increased damage while on low life
p12fmi-9 ¤% reduced damage while on low life
p2dswn+4 ¤ to maximum endurance charges
p44l5d-8 ¤% reduced cast speed for each different non-instant spell you've cast recently
p4nm8r+1 ¤% increased effect of non-damaging ailments on you
p4nm8r-1 ¤% reduced effect of non-damaging ailments on you
p4qn3r+7 ¤% chance to inflict bleeding on hit
p5enp+8 avoid fire damage from hits
p7ui22+1 bonded: ¤% increased damage per ¤ strength
p9qmld+1 bonded: projectiles have ¤% chance for an additional projectile when forking
pbnftw+2 warcries grant ¤ rage per ¤ power of enemies in range
pgi05r+10 ¤% increased expedition explosive placement range
pgi05r+10 ¤% increased expedition explosive placement range in map
pgi05r-10 ¤% reduced expedition explosive placement range
pgi05r-10 ¤% reduced expedition explosive placement range in map
pgl0i2+1 companions in your presence have ¤% to all elemental resistances
ph10a8+1 flammability magnitude is doubled
ph3949+2 extracts an additional impale on hit
ph3949+2 extracts up to ¤ additional impales on hit
pi0c5r+2 causes enemies to explode on critical kill, for ¤% of their life as physical damage
pjpv59+2 ¤% increased cooldown recovery rate for grenade skills
pjpv59-10 ¤% reduced cooldown recovery rate for grenade skills
pkd3x5+4 ¤ to level of all lightning spell skills
pkfwat-8 ¤% less spell cold damage
pkt406+2 gain ¤% of evasion rating as extra armour
pmem5f+1 projectiles fork
pmem5f+1 projectiles have ¤% chance to fork
pmsdbk+8 hits which inflict wind blades on unique targets inflict ¤ wind blades
pmwpdm+8 critical hits with spells apply ¤ stack of critical weakness
pnve8b+1 bonded: ¤% increased decay inflicted
pof1ax+8 small passive skills in radius also grant ¤% increased energy shield recharge rate
pp8s04+1 bonded: ¤ life regeneration per second
ppy5a0+1 gain an additional charge when you gain a charge
ppy5a0+9 ¤% chance when you gain a charge to gain an additional charge
pqc62l+8 wind skills which can be boosted by elemental ground surfaces have ¤% chance to count as being boosted by chilled ground
pqc62l+8 wind skills which can be boosted by elemental ground surfaces have ¤% chance to count as being boosted by ignited ground
pqc62l+8 wind skills which can be boosted by elemental ground surfaces have ¤% chance to count as being boosted by shocked ground
pqc62l+8 wind skills which can be boosted by elemental ground surfaces have: ¤% chance to count as being boosted by ignited ground, ¤% chance to count as being boosted by chilled ground
pqc62l+8 wind skills which can be boosted by elemental ground surfaces have: ¤% chance to count as being boosted by ignited ground, ¤% chance to count as being boosted by shocked ground
pqc62l+8 wind skills which can be boosted by elemental ground surfaces have: ¤% chance to count as being boosted by ignited ground, ¤% chance to count as being boosted by shocked ground, ¤% chance to count as being boosted by chilled ground
pqc62l+8 wind skills which can be boosted by elemental ground surfaces have: ¤% chance to count as being boosted by shocked ground, ¤% chance to count as being boosted by chilled ground
pqh5cc+1 convert ¤% of requirements to strength
ps71ub+8 ¤% of life recovery from flasks also applies to mana
psqtpu+10 causes daze buildup equal to ¤% of damage dealt
puvb97+8 avoid chaos damage from hits
pxw32z+1 bonded: charms gain ¤ charge per second
py1vi4+2 recover ¤ runic ward when you block
py1vi4-10 lose ¤ runic ward when you block
py7a8h-8 empowered attacks deal ¤% reduced damage
py8j3e-8 ¤% reduced parry damage
pz727j+2 ¤% increased charm charges used
pz727j-2 ¤% reduced charm charges used
pz9vog+1 bonded: gain ¤% of physical damage as extra chaos damage
q09tvn+8 gain ¤ frenzy charge every ¤ seconds while at maximum sacrificial flame
q0lngs+3 adds ¤ to ¤ fire damage to attacks
q1fohz+2 culling strike
q1gxx5+1 allies in your presence deal ¤ to ¤ added attack physical damage
q2s6fp+8 enemies in your presence killed by anyone count as being killed by you instead
q4y0k0+8 cannot use life flasks non-unique life flasks apply their effects constantly recovery from life flasks cannot be instant recovery from your life flasks cannot be applied to anything other than you
q704ss+8 map also counts as a mountain map
q7f9kr+1 bonded: leeches ¤% of maximum life when you cast a spell
q84js3-8 ¤% reduced blind effect
q8726c+1 sacrifice ¤% of maximum life to gain that much guard when you dodge roll
q8cenl-8 ¤% reduced evasion rating while sprinting
q8swx2+1 bonded: ¤% increased maximum mana
q9hf11-8 monsters have ¤% reduced accuracy rating
qalgcn+2 minions deal ¤% increased damage
qalgcn-10 minions deal ¤% reduced damage
qdidh4-8 ¤% reduced damage with warcries
qf20df+1 bonded: prevent ¤% of damage from deflected hits
qh0pmx+4 ¤ to level of all physical spell skills
qhwisi+8 ¤% increased rarity of items found your other modifiers to rarity of items found do not apply
qhwisi-8 ¤% reduced rarity of items found your other modifiers to rarity of items found do not apply
qnno2i+1 bonded: minions have ¤% increased cooldown recovery rate for command skills
qoj3hh+8 enemies immobilised by you take ¤% less damage
qphg40-8 ¤% reduced freeze buildup inflicted on parried targets
qq2ddt-8 invocated skills have ¤% reduced maximum energy
qqvoig+8 burning enemies you kill have a ¤% chance to explode, dealing a tenth of their maximum life as fire damage
qrx8r+5 ¤% increased life regeneration rate
qrx8r-13 ¤% reduced life regeneration rate
qvdtgm+1 transforms all fire, cold and lightning modifiers on the item into equivalent chaos modifiers
qx73am+8 small passive skills in radius also grant ¤% reduced shock duration on you
qzmwgu+1 bonded: ¤% increased projectile speed
qzn9h9-8 ¤% reduced skill speed while in storm skills you use yourself
r0oml8+8 ¤% more maximum life
r4zkyy+10 area contains ¤% increased number of runic monster markers
r4zkyy+10 ¤% increased number of runic monster markers
r4zkyy+2 map contains ¤% increased number of runic monster markers
r4zkyy-10 area contains ¤% reduced number of runic monster markers
r4zkyy-10 map contains ¤% reduced number of runic monster markers
r4zkyy-10 ¤% reduced number of runic monster markers
rb0gel+1 bonded: triggered spells deal ¤% increased spell damage
rcixef+8 breaches in area spawn an additional rare monster
rcixef+8 breaches in area spawn ¤ additional rare monsters
rcixef+8 breaches in map spawn an additional rare monster
rcixef+8 breaches in map spawn ¤ additional rare monsters
rcixef+8 breaches in your maps spawn an additional rare monster
rcixef+8 breaches in your maps spawn ¤ additional rare monsters
rffdmg+4 corrupted blood cannot be inflicted on you
rg27uw-8 ¤% reduced mana regeneration rate if you've dealt a critical hit recently
rn3e8r+7 ¤% to lightning resistance
rnozrv-8 meta skills have ¤% reduced reservation efficiency
rqevab+1 can roll destruction modifiers
rrj6vr+1 recover ¤ life when you block
rucxj4+1 unwavering stance
rxva5l+8 area contains ¤ additional packs of transcended monsters
rz0n1q-8 minions have ¤% reduced cooldown recovery rate
rzahnm+2 used when you become frozen
rzwagr+8 ¤% increased duration of bleeding on you
s09x75+1 gain ¤% of damage as extra physical damage per ten percent missing mana
s2gp9p-8 ¤% reduced reservation efficiency of herald skills
s2m6r3-8 ¤% reduced freeze buildup with quarterstaves
s2x041-8 ¤% reduced hazard damage
s5fy8h+3 ¤% to block chance
s5wwql+2 generate ¤ glory when you kill an enemy
s9695i+8 monsters have ¤% increased area of effect
s9695i-8 monsters have ¤% reduced area of effect
sa7jby+8 ¤% increased chance to find desecrated currency
sa7jby-8 ¤% reduced chance for desecrated currency from abysses in map
sa7jby-8 ¤% reduced chance to find desecrated currency
sbe5bt+1 bonded: ¤% chance to gain an additional random charge when you gain a charge
scw4cs+8 ¤% increased magic pack size
scw4cs-8 ¤% reduced magic pack size
sd00jg+2 adds a kalguuran expedition to a map ¤ use remaining
sd00jg+2 adds a kalguuran expedition to a map ¤ uses remaining
sd1s6i-8 mark skills have ¤% reduced use speed
sdj7gk+4 players in area are ¤% delirious
sexvgu-8 ¤% reduced minion accuracy rating
sjgt6j+6 grants ¤ rage on hit
sk2bop+8 ¤% more life recovered
ski4dr-8 ¤% less spell fire damage
sl5r9o+1 bonded: minions deal ¤% increased damage
slhsg0+1 bonded: enemies in your presence are hindered
sn1mxo+8 notable passive skills in radius also grant ¤% to maximum chaos resistance
sv9169-8 ¤% reduced bonuses gained from shapeshifting forms
svhtup+2 ¤% reduced elemental ailment duration on you
svhtup-2 ¤% increased elemental ailment duration on you
svuvq3-8 enemies hindered by you take ¤% reduced chaos damage
syujix+8 monsters inflict ¤ grasping vines on hit
syy89n+1 bonded: ¤% increased runic ward cost efficiency
t0juus+2 adds ¤ to ¤ lightning damage to attacks
t1238q+3 targets can be affected by ¤ of your poisons at the same time
t1zhm6+1 bonded: ¤% increased stun recovery
t9kx4c+8 delirium fog in area applies ¤% increased deliriousness to players
t9kx4c+8 delirium fog in your maps applies ¤% increased deliriousness to players
t9kx4c-8 delirium fog in area applies ¤% reduced deliriousness to players
t9kx4c-8 delirium fog in map applies ¤% reduced deliriousness to players
t9kx4c-8 delirium fog in your maps applies ¤% reduced deliriousness to players
t9v6zq+1 can roll berserking modifiers
tab45e+8 delirium encounters in affected map have ¤% chance to generate an additional reward
tab45e+8 delirium encounters in area have ¤% chance to generate an additional reward
tab45e+8 delirium encounters in your maps have ¤% chance to generate an additional reward
tb5elt-8 ¤% reduced chance to inflict ailments
tbk0zm+9 enemies you curse have ¤% to chaos resistance
tbtxio+1 bonded: invocated skills have ¤% increased maximum energy
tdmnub+4 break ¤% increased armour
tdmnub-12 break ¤% reduced armour
tdy3y4+8 enemies you kill have a ¤% chance to explode, dealing a quarter of their maximum life as chaos damage
tef5g3+8 life that would be lost by taking damage is instead reserved until you take no damage to life for ¤ second
tef5g3+8 life that would be lost by taking damage is instead reserved until you take no damage to life for ¤ seconds
tej3sk+1 bonded: ¤% increased attack speed while your companion is in your presence
tfbrfa+1 ¤% increased mana recovery rate while your companion is in your presence
tfbrfa-1 ¤% reduced mana recovery rate while your companion is in your presence
tgkzg8+8 recover ¤% of maximum life on killing a poisoned enemy
th0ape+7 ¤% faster start of energy shield recharge
th0ape-7 ¤% slower start of energy shield recharge
tkf8nq+1 bonded: ¤% increased flask mana recovery rate
tm2ey+8 ¤% increased reservation efficiency of skills per idol in your equipment
tm2ey-8 ¤% reduced reservation efficiency of skills per idol in your equipment
tme9u6-8 ¤% reduced weapon damage per ¤ strength
tqmwnw+5 allies in your presence deal ¤% increased damage
tqmwnw-13 allies in your presence deal ¤% reduced damage
traca0+1 bonded: allies in your presence regenerate ¤% of your maximum life per second
trb38l+8 projectiles deal ¤% more hit damage to targets in the first ¤ metres of their movement, scaling down with distance travelled to reach ¤% after ¤ metres
tril11+2 freeze you inflict can be consumed ¤ times before being removed
trxjmr+1 hits against you have no critical damage bonus while on consecrated ground
ttn5ii+2 ¤% increased bolt speed
ttn5ii-2 ¤% reduced bolt speed
ttuoy9+8 ¤% more armour, evasion and energy shield
turbp6+1 companions have ¤% increased maximum life
turbp6-9 companions have ¤% reduced maximum life
tv0zmb+1 ¤% increased reservation efficiency of minion skills
tv0zmb-9 ¤% reduced reservation efficiency of minion skills
txewh1+8 small passive skills in radius also grant ¤% increased maximum life
txwxal+2 used when you become stunned
tya4x7+8 engage applies parried on hit while in off-hand hits do not remove the parried debuff while in your main hand all hits count as consuming the parried debuff while in your main hand
tyatdk-8 ¤% reduced mana recovered
tynqas+2 ambushing hits with this weapon have ¤% chance to inflict bleeding
tynqas+2 ambushing hits with this weapon inflict bleeding
tysykq+1 gain onslaught for ¤ seconds when your marks activate
u1bqqt+1 bonded: companions have ¤% increased area of effect
u1tqoe+1 bonded: ¤% increased freeze buildup
u2xo9y+8 conquered small passive skills also grant ¤% increased mana regeneration rate
u2xo9y-8 conquered small passive skills also grant ¤% reduced mana regeneration rate
u5xfdn+2 ¤ to ballista totem limit
u5xshl+1 bonded: recover ¤% of maximum life when one of your minions is revived
u74b0d+8 area has ¤% increased chance to contain essences
u74b0d+8 ¤% increased chance of essences
u74b0d-8 area has ¤% reduced chance to contain essences
u74b0d-8 map has ¤% reduced chance to contain essences
u74b0d-8 ¤% reduced chance of essences
u74op+1 your speed is unaffected by slows
u899om+8 area contains ¤ additional incubator queens
u9009k-8 ¤% reduced duration of damaging ailments on enemies
u94yhp+8 conquered small passive skills also grant ¤% increased physical damage
u94yhp-8 conquered small passive skills also grant ¤% reduced physical damage
udicfn+2 ¤% increased flask charges gained
udicfn-2 ¤% reduced flask charges gained
uf2wq3+1 ¤ to level of all slam skill gems
ug2ppb+2 ¤% increased area of effect for attacks
ug2ppb-10 ¤% reduced area of effect for attacks
ugwp7x+8 notable passive skills in radius also grant ¤% increased strength
uk8tr5+2 generate ¤ glory when hit by an enemy
ull9eq-8 ¤% reduced spell damage per ¤ maximum mana
un5h8z-8 ¤% reduced damage with hits against rare and unique enemies
unacwj+8 maximum base critical hit chance for spells is ¤%
uo6xbk+8 ignites you inflict deal damage ¤% faster per ignite you have inflicted recently, up to a maximum of ¤%
uon9bv-8 ¤% reduced damage over time per ¤ maximum life
upd6ky+2 this item gains bonuses from socketed items as though it was gloves
uppfey+1 bonded: ¤% increased ignite magnitude
usw0dq+8 notable passive skills in radius also grant ¤% to maximum cold resistance
utcdo+1 bonded: ¤% increased armour and evasion rating when on low life
utveha-8 ¤% reduced magnitude of poison you inflict on targets that are not poisoned
uxu7dq+2 gain accuracy rating equal to your intelligence
uxvg1c+8 deflecting grants a frenzy charge if you haven't deflected recently
uybcvw+1 thorns damage is lucky against targets with fully broken armour
uyfa5l+2 remnants have ¤% chance to have an additional suffix modifier
uyfa5l+2 remnants in your maps have ¤% chance to have an additional suffix modifier
v0v29c+8 ¤% increased electrocution duration
v0v29c-8 ¤% reduced electrocution duration
v1bkfs-8 sand disks have ¤% reduced area of effect
v2txa8+3 ¤% increased effect of fully broken armour
v4338v+1 if you would gain an endurance charge, allies in your presence gain that charge instead
v8hta0+1 bonded: adds ¤ to ¤ physical damage
vcdj1l-8 ¤% reduced mana regeneration rate while surrounded
vck9o1+1 every ¤ rage also grants ¤% of damage taken recouped as life
vkxtk+1 ¤ to evasion rating
vl3s4r+8 evasion rating also grants chaos damage reduction
vllv9g+1 all damage with this weapon causes electrocution buildup
vltg0b+1 allies in your presence regenerate ¤% of your maximum life per second
vlwg9o-8 ¤% reduced stun threshold while parrying
vnaquy+8 ¤% increased monster attack speed
vnoihn-8 ¤% reduced cast speed while on full mana
vo14u6+1 recover ¤% of maximum life over ¤ seconds when you use a command skill
voqap8+2 area contains ¤% increased number of monster markers
voqap8-2 area contains ¤% reduced number of monster markers
vqtqny+1 your energy shield recharge starts when your minions are revived by the timer
vrdm9i+1 bonded: ¤% increased armour while shapeshifted
vs92a+8 ¤% increased spirit reservation efficiency
vs92a-8 ¤% reduced spirit reservation efficiency of skills
vvkbkz+1 can roll soul modifiers
vwpra4+8 targets you have extracted impale from cannot ever recover life
vz9cfw+1 destroys all augment sockets on the item to create a jewel socket
w111b7+1 gain ¤% of physical damage as extra fire damage
w1fa3h+1 you recoup ¤% of damage taken by your offerings as life
w1ytct+8 conquered attribute passive skills also grant ¤ to dexterity
w3jhlj+1 adds ¤ to ¤ physical damage
w5daq0-8 skills have ¤% reduced skill speed per connected green support gem
w6pbj8+2 ¤% chance for slam skills to create jagged ground
w7898q+1 ¤% of armour also applies to cold damage
w8vpce+8 ¤% increased daze buildup
w8vpce-8 ¤% reduced daze buildup
w8w30w+8 ¤% chance when a charm is used to use another charm without consuming charges
wawhey+8 ¤% more ignite duration
wawhey-8 ¤% less ignite duration
wb099b+2 ¤ to maximum darkness
wg192n+2 cannot use projectile attacks
wgyfuh+1 can have ¤ additional crafted modifier
wgyfuh+1 can have ¤ additional crafted modifiers
wh2je4+1 every ¤ seconds, gain guard equal to ¤% of maximum runic ward for ¤ seconds
whta0v+2 ambushing hits with this weapon break ¤ armour
wj4i3d-8 spell skills have ¤% reduced area of effect
wj4qyl+6 loads an additional bolt
wj4qyl+6 loads ¤ additional bolts
wkfe8p-8 ¤% reduced decay inflicted per ¤ maximum life
wmb6xh-8 ¤% reduced explicit resistance modifier magnitudes
wmgzao+8 ¤% more life flask recovery
wq6ogx+7 ¤% to all maximum elemental resistances
wq6yhk+2 impales inflicted with this weapon are electrified
wrbh69+2 grenade skills fire an additional projectile
wrbh69+2 grenade skills fire ¤ additional projectiles
wro4eq+1 bonded: regenerate ¤% of maximum life per second
wtenrn+1 enemies you curse take ¤% increased damage
wtff3p+1 bonded: ¤% increased withered magnitude
wtl9ec+8 monsters have ¤% increased shock chance
wy3l3z+1 ¤ to level of all mark skills
wz06u2+1 deal ¤% of overkill damage to enemies within ¤ metres of the enemy killed
wzd80r+8 enemy critical hit chance against you is unlucky
wzz62f+1 gain maximum runic ward equal to ¤% of this weapon's maximum damage
x24gr2+5 allies in your presence have ¤% increased attack speed
x24gr2-13 allies in your presence have ¤% reduced attack speed
x27y3k+4 ¤% increased evasion and energy shield
x27y3k-12 ¤% reduced evasion and energy shield
x2p0zq+1 remnants you create have ¤% increased effect
x2p0zq-9 remnants you create have ¤% reduced effect
x5l85t+8 ¤% increased magnitude of critical weakness inflicted
x5l85t-8 ¤% reduced magnitude of critical weakness inflicted
x9mfb+3 leeches ¤% of physical damage as life
x9os85+1 ¤% increased poison duration
x9os85-9 ¤% reduced poison duration
xa1koe+1 bonded: ¤% increased spirit
xctyyo+2 used when you take lightning damage from a hit
xd9xsp+12 ¤% increased pack size
xd9xsp+12 ¤% reduced pack size in map
xd9xsp+4 ¤% increased pack size in map
xd9xsp-12 ¤% reduced pack size
xgi7xo+1 recover ¤% of maximum life on kill
xgi7xo-1 lose ¤% of maximum life on kill
xnsbba+8 skills from corrupted gems have mana costs converted to life costs
xod4ql+1 hits with this weapon have ¤ to ¤ added physical damage per ¤% block chance
xpaazu+8 ¤% increased damage with unarmed attacks
xpaazu-8 ¤% reduced damage with unarmed attacks
xqgh3s+2 ¤% to maximum quality
xrk1ff+3 physical damage is pinning
xu3sj5+1 ¤% surpassing chance for slam skills you use yourself to cause an aftershock
xxb6g3+8 enemies you kill while they are affected by abyssal wasting grant ¤% increased flask charges
xxmkne+1 bonded: ¤% increased life regeneration rate
y02fo4+8 ¤% increased attack speed while leeching
y02fo4-8 ¤% reduced attack speed while leeching
y02hxb+2 attacks cannot inflict bleeding
y02hxb+2 attacks have ¤% chance to inflict bleeding
y02hxb+2 attacks inflict bleeding
y5qu63+8 ¤% increased effectiveness of monsters in your maps
y5qu63+8 ¤% reduced effectiveness of monsters in your maps
y70ki+8 ¤% increased experience gain in your maps
y70ki-8 ¤% reduced experience gain in map
y70ki-8 ¤% reduced experience gain in your maps
y8dhav-8 ¤% reduced critical hit chance with ambushing skills
ybblkt+1 ¤% increased exposure effect
ybblkt-9 ¤% reduced exposure effect
ycnuay+8 notable passive skills in radius also grant ¤% increased critical hit chance
ycyie3+1 ¤% increased attack damage against rare or unique enemies
ycyie3-1 ¤% reduced attack damage against rare or unique
ye1k4p+8 the next ¤ fire spell you cast after gaining a fire infusion is ancestrally boosted
yfiqp1-8 ¤% reduced effect of socketed augment items
yg7621-8 enemies you mark take ¤% reduced damage
ygxff+8 ¤ metres to dodge roll distance if you've dodge rolled recently
ylapeu+1 inflicts bleeding on hit
yqfmj2+1 bonded: ¤% of maximum life converted to energy shield
ysfwjo+8 eat a soul when you hit a unique enemy, no more than once every second
ysgjdy+3 ¤% increased effect of arcane surge on you
ysgjdy-11 ¤% reduced effect of arcane surge on you
ysqzyr+8 parrying applies ¤ stack of critical weakness
yu2q1u+4 ¤% increased evasion rating
yu2q1u-4 ¤% reduced evasion rating
yxnz3h-8 ¤% reduced amount of life leeched
yzja54+2 ¤% increased broken stance magnitude
yzja54-2 ¤% reduced broken stance magnitude
z02bw6-8 ¤% reduced life regeneration rate while moving
z1fa17-8 ¤% reduced damage if you have consumed a corpse recently
z3gban+1 bonded: ¤% increased life recovery rate while your companion is in your presence
z3hqzm+4 ¤ mana gained when you block
z3hqzm-12 lose ¤ mana when you block
zb1cfg+1 bonded: ¤% chance for damage of enemies hitting you to be unlucky
zbg2p0+8 notable passive skills in radius also grant hits have ¤% increased critical hit chance against you
zbvotf+8 ¤% to all elemental resistances per rune in your equipment
ze0cz1+1 corrupting will always result in change
zi5d6d+8 ¤% more movement speed
zjgiyd+1 ¤ to level of all warcry skill gems
zm22jn+3 ¤ intelligence requirement
zmkza8+4 ¤% increased damage
zmkza8-4 ¤% reduced damage
zp6nl0-8 ¤% reduced archon buff duration
zpe3o4+1 ¤% surpassing chance to extract an additional impale
zr992k+4 ¤ to level of all minion skills
zrlubh+8 areas with powerful map bosses contain an additional essence
zrlubh+8 areas with powerful map bosses contain ¤ additional essences
zs5k4n+2 intimidate enemies for ¤ seconds when they hit you
zs5k4n+2 intimidate enemies when they hit you
zydiw9+1 ¤% chance to inflict bleeding
zydiw9+9 always inflict bleeding
zyma9z+1 bonded: ¤% reduced chill duration on you
`
const BITS = { rune: 1, implicit: 2, enchant: 4, explicit: 8 }
let table: Map<string, { hash: number; bits: number }[]> | null = null
/** The stat numbers of a line, by its pattern; a negative number means the opposite sign. */
export function lineStats(pattern: string, kind: keyof typeof BITS): number[] {
  if (!table) { table = new Map(); for (const l of LINES.trim().split('\n')) { const m = /^(\w+)([+-])(\d+) (.+)$/.exec(l)!, e = { hash: parseInt(m[1]!, 36) * (m[2] === '-' ? -1 : 1), bits: Number(m[3]) }, have = table.get(m[4]!); if (have) have.push(e); else table.set(m[4]!, [e]) } }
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
0 abysses have a ¤% chance to contain ¤ additional pits
0 bonded: ¤% increased block chance per ¤ total item armour on equipped armour items
0 bonded: ¤% increased damage per ¤ strength
0 convert ¤% of maximum life to twice as much armour per ¤% chaos resistance above ¤%
0 deal ¤% increased damage with hits to rare or unique enemies for each second they've ever been in your presence, up to a maximum of ¤%
0 deal ¤% of overkill damage to enemies within ¤ metres of the enemy killed
0 defend against hits as though you had ¤% more armour per ¤% current energy shield
0 enemies killed with this weapon explode, dealing ¤% of their maximum life as physical damage per impale on them to targets within ¤ metres
0 enemies take ¤% increased cold damage for each time you have consumed freeze from them in the past ¤ seconds
0 enemies you critically hit get ¤% increased life regeneration rate for ¤ seconds
0 enemies you critically hit get ¤% reduced life regeneration rate for ¤ seconds
0 extracting impales causes you to recover ¤% of extracted damage as life over ¤ seconds
0 gain armour equal to ¤% of life lost from hits in the past ¤ seconds
0 gain guard equal to ¤% of maximum life for ¤ seconds on taking savage hit
0 gain guard equal to ¤% of missing energy shield for ¤ seconds when you dodge roll
0 gain ¤ guard for ¤ seconds per combo expended when using skills
0 gain ¤ rage when any life flask effect ends if you have at least ¤ strength
0 gain ¤% of cold damage as extra fire damage per ¤% chill magnitude on enemy
0 gain ¤% of damage as fire damage per ¤% chance to block
0 gains ¤ charges when you use a skill per ¤% of maximum life in that skill's upfront cost
0 hits with this weapon have ¤% chance to trigger molten shower per ¤ strength
0 ice crystals have ¤% increased maximum life per ¤% cold resistance you have
0 ice crystals have ¤% reduced maximum life per ¤% cold resistance you have
0 ignites you inflict deal damage ¤% faster per ignite you have inflicted recently, up to a maximum of ¤%
0 immobilise enemies at ¤% buildup instead of ¤%
0 inflict ¤ critical weakness on enemies within ¤ metres of shades you create
0 inflicts runefather's challenge on enemies ¤ metres in front of you when raised, no more than once every ¤ seconds
0 minions deal ¤% increased damage per ¤ of your maximum life
0 minions deal ¤% reduced damage per ¤ of your maximum life
0 minions explode on death, dealing ¤% of their maximum life as physical damage to enemies within ¤ metres
0 minions have ¤% increased critical hit chance per ¤ of your maximum life
0 minions have ¤% reduced critical hit chance per ¤ of your maximum life
0 non-channelling skills deal ¤% increased spell damage per ¤ maximum life
0 non-channelling skills deal ¤% increased spell damage per ¤ maximum mana
0 non-channelling skills deal ¤% reduced spell damage per ¤ maximum life
0 non-channelling skills deal ¤% reduced spell damage per ¤ maximum mana
0 non-channelling skills have ¤% increased spell critical hit chance per ¤ maximum life
0 non-channelling skills have ¤% increased spell critical hit chance per ¤ maximum mana
0 non-channelling skills have ¤% reduced spell critical hit chance per ¤ maximum life
0 non-channelling skills have ¤% reduced spell critical hit chance per ¤ maximum mana
0 non-channelling spells have ¤% increased magnitude of ailments per ¤ maximum life
0 non-channelling spells have ¤% reduced magnitude of ailments per ¤ maximum life
0 projectiles deal ¤% increased damage with hits against enemies further than ¤m
0 projectiles deal ¤% increased damage with hits against enemies within ¤m
0 projectiles deal ¤% more hit damage to targets in the first ¤ metres of their movement, scaling down with distance travelled to reach ¤% after ¤ metres
0 projectiles deal ¤% reduced damage with hits against enemies further than ¤m
0 projectiles deal ¤% reduced damage with hits against enemies within ¤m
0 projectiles have ¤% increased critical damage bonus against enemies within ¤m
0 projectiles have ¤% increased critical hit chance against enemies further than ¤m
0 projectiles have ¤% reduced critical damage bonus against enemies within ¤m
0 projectiles have ¤% reduced critical hit chance against enemies further than ¤m
0 recover energy shield equal to ¤% of armour over ¤ seconds when you block
0 recover ¤% of damage extracted from impales as life over ¤ seconds
0 recover ¤% of maximum life over ¤ seconds when you use a command skill
0 recover ¤% of maximum life per maximum rage over ¤ seconds when you warcry while at maximum rage
0 recover ¤% of maximum life when you expend at least ¤ combo
0 recover ¤% of maximum mana when you expend at least ¤ combo
0 regenerate ¤ life per second for every ¤ intelligence
0 regenerate ¤ life per second per ¤ corrupted blood removed by your hits recently
0 regenerate ¤% of maximum life per second if you've used a life flask in the past ¤ seconds
0 skills gain ¤% of damage as chaos damage per ¤ life cost
0 skills gain ¤% of damage as extra lightning damage per ¤ runic ward cost
0 skills have ¤% chance to not remove elemental infusions but still count as consuming them if you've lost an archon buff in the past ¤ seconds
0 skills which require glory generate ¤ glory every ¤ seconds
0 spells have a ¤% chance to inflict withered for ¤ seconds on hit
0 undead minions deal ¤% less damage per ¤% of maximum life they have missing
0 undead minions deal ¤% more damage per ¤% of maximum life they have missing
0 using a mana flask grants guard equal to ¤% of flask's recovery amount for ¤ seconds
0 warcries grant ¤ rage per ¤ power of enemies in range
0 when stealing ¤, instead become possessed by a random azmerian spirit for ¤ seconds
0 when stealing ¤, instead gain a random abyss modifier for ¤ seconds
0 when stealing ¤, instead gain a random rare monster modifier for ¤ seconds
0 when stealing ¤, instead gain a random runic modifier for ¤ seconds
0 when stealing ¤, instead gain a random shrine buff for ¤ seconds
0 when you stop sprinting, gain guard equal to ¤% of maximum life per second spent sprinting, up to a maximum of ¤%, for ¤ seconds
0 ¤ maximum rage for each time you've used a skill that requires glory in the past ¤ seconds, up to ¤ times
0 ¤ maximum rage if you've used a skill that requires glory in the past ¤ seconds
0 ¤ to accuracy rating per ¤ item evasion rating on equipped helmet
0 ¤ to armour per ¤ spirit
0 ¤ to deflection rating per ¤ maximum runic ward
0 ¤ to deflection rating per ¤ missing energy shield
0 ¤ to maximum life per ¤ armour on equipped helmet
0 ¤ to maximum mana per ¤ item armour on equipped helmet
0 ¤ to maximum mana per ¤ item energy shield on equipped helmet
0 ¤ to spirit per ¤ levels
0 ¤ to spirit while you have at least ¤ dexterity
0 ¤ to spirit while you have at least ¤ intelligence
0 ¤ to spirit while you have at least ¤ strength
0 ¤ to stun threshold per ¤ maximum runic ward
0 ¤% chance for skills to retain ¤% of glory on use
0 ¤% chance for spell skills to fire ¤ additional projectiles
0 ¤% chance for spell skills to fire ¤ additional projectiles in a circle
0 ¤% chance if you were to lose all your honour to have ¤ honour instead
0 ¤% chance to gain onslaught for ¤ seconds when you kill an enemy affected by abyssal wasting
0 ¤% chance to intimidate enemies for ¤ seconds on hit
0 ¤% chance when you reload an empty clip for that crossbow skill to not expend ammunition for ¤ seconds
0 ¤% increased area of effect for attacks per ¤ intelligence
0 ¤% increased attack speed per ¤ dexterity
0 ¤% increased attack speed per ¤ spirit
0 ¤% increased block chance per ¤ total item armour on equipped armour items
0 ¤% increased cast speed per ¤ spirit
0 ¤% increased charges per use. ¤% to this value when used
0 ¤% increased cold damage if you've collected a cold infusion in the past ¤ seconds
0 ¤% increased cost of skills for each ¤ total mana spent recently
0 ¤% increased damage over time per ¤ maximum life
0 ¤% increased damage while at least ¤ buried blades are in your presence
0 ¤% increased decay inflicted per ¤ maximum life
0 ¤% increased duration. ¤% to this value when used
0 ¤% increased energy shield recharge rate per ¤ strength
0 ¤% increased experience gained per ¤ player levels
0 ¤% increased fire damage if you've collected a fire infusion in the past ¤ seconds
0 ¤% increased life recovery rate per ¤% missing unreserved life
0 ¤% increased lightning damage if you've collected a lightning infusion in the past ¤ seconds
0 ¤% increased mana regeneration rate per ¤ reserved spirit
0 ¤% increased minion damage per different command skill used in the past ¤ seconds
0 ¤% increased movement speed per ¤ spirit, up to a maximum of ¤% other modifiers to movement speed except for sprinting do not apply
0 ¤% increased spell damage for each ¤ total mana you have spent recently
0 ¤% increased spell damage per ¤ intelligence
0 ¤% increased spell damage per ¤ maximum life
0 ¤% increased spell damage per ¤ maximum mana
0 ¤% increased spell damage per ¤ spirit
0 ¤% increased spell damage per ¤ unreserved spirit
0 ¤% increased spirit reservation efficiency of buff skills per ¤ maximum life
0 ¤% increased weapon damage per ¤ strength
0 ¤% less movement and skill speed per dodge roll in the past ¤ seconds
0 ¤% more movement and skill speed per dodge roll in the past ¤ seconds
0 ¤% of armour also applies to elemental damage per ¤% chance to deflect that hit
0 ¤% of life loss from hits is prevented, then that much life is lost over ¤ seconds instead
0 ¤% reduced area of effect for attacks per ¤ intelligence
0 ¤% reduced attack speed per ¤ dexterity
0 ¤% reduced attack speed per ¤ spirit
0 ¤% reduced cast speed per ¤ spirit
0 ¤% reduced charges per use. ¤% to this value when used
0 ¤% reduced cost of skills for each ¤ total mana spent recently
0 ¤% reduced damage over time per ¤ maximum life
0 ¤% reduced decay inflicted per ¤ maximum life
0 ¤% reduced duration. ¤% to this value when used
0 ¤% reduced energy shield recharge rate per ¤ strength
0 ¤% reduced experience gained per ¤ player levels
0 ¤% reduced life recovery rate per ¤% missing unreserved life
0 ¤% reduced minion damage per different command skill used in the past ¤ seconds
0 ¤% reduced spell damage for each ¤ total mana you have spent recently
0 ¤% reduced spell damage per ¤ intelligence
0 ¤% reduced spell damage per ¤ maximum life
0 ¤% reduced spell damage per ¤ maximum mana
0 ¤% reduced spirit reservation efficiency of buff skills per ¤ maximum life
0 ¤% reduced weapon damage per ¤ strength
0 ¤% to block chance per ¤% of maximum mana you have
0,1 adds ¤ to ¤ lightning damage to attacks per ¤ intelligence
0,1 attacks that consume blood-soaked deal ¤ to ¤ added physical damage per ¤ blood loss on you
0,1 hits with this weapon have ¤ to ¤ added physical damage per ¤ spirit
0,1 hits with this weapon have ¤ to ¤ added physical damage per ¤% block chance
0,1 ¤ to ¤ added attack fire damage per ¤ strength
0,1 ¤ to ¤ fire thorns damage per ¤ maximum life
1 bonded: ¤% more runic ward regeneration rate per ¤% of maximum runic ward lost from hits recently, up to ¤% more
1 consume all power charges every ¤ seconds to cause mana flasks to gain ¤ flask charges per power charge consumed
1 consume ¤ crushing pressure to trigger mountain's wake every ¤ seconds while moving
1 creates ignited ground for ¤ seconds when used, igniting enemies as though dealing fire damage equal to ¤% of your maximum life
1 drop ignited ground while moving, which lasts ¤ seconds and ignites as though dealing fire damage equal to ¤% of your maximum life
1 every ¤ rage also grants ¤% of damage taken recouped as life
1 every ¤ seconds during effect, deal ¤% of mana spent in those seconds as chaos damage to enemies within ¤ metres
1 every ¤ seconds, consume a nearby corpse to lose ¤% of maximum life
1 every ¤ seconds, consume a nearby corpse to recover ¤% of maximum life
1 every ¤ seconds, gain guard equal to ¤% of maximum runic ward for ¤ seconds
1 gain guard for ¤ seconds equal to ¤% of damage blocked
1 gain ¤ crushing pressure every ¤ seconds while stationary, up to a maximum of ¤
1 gain ¤ entropic wasting every ¤ seconds if you haven't perfectly timed a skill recently
1 gain ¤ explosive rhythm every ¤ time you use a grenade skill remove all explosive rhythm on reaching ¤ to gain explosive fervour for ¤ seconds
1 gain ¤ explosive rhythm every ¤ times you use a grenade skill remove all explosive rhythm on reaching ¤ to gain explosive fervour for ¤ seconds
1 gain ¤ frenzy charge every ¤ second while at maximum sacrificial flame
1 gain ¤ frenzy charge every ¤ seconds while at maximum sacrificial flame
1 gain ¤ leviathan scale every ¤ seconds
1 gain ¤ tailwind after expending a total of ¤ combo
1 gain ¤% to ¤% increased movement speed at random when hit, until hit again
1 lose all rage when you use a warcry to empower ¤ additional attack per ¤ rage lost
1 on hitting an enemy, gains maximum added cold damage equal to the enemy's power for ¤ seconds, up to a total of ¤
1 on hitting an enemy, gains maximum added lightning damage equal to the enemy's power for ¤ seconds, up to a total of ¤
1 your totems ignite enemies within a radius of ¤ metres as though dealing base fire damage equal to ¤% of their maximum life
1 ¤ to maximum spirit per ¤ maximum life
1 ¤% increased energy shield recharge rate per ¤ maximum runic ward
1 ¤% less unarmed damage per ¤ strength
1 ¤% more unarmed damage per ¤ strength
1 ¤% to maximum cold resistance per ¤ blue support gems socketed
1 ¤% to maximum fire resistance per ¤ red support gems socketed
1 ¤% to maximum lightning resistance per ¤ green support gems socketed
1,2 alternating every ¤ seconds: take ¤% less damage from hits take ¤% less damage over time
1,2 alternating every ¤ seconds: take ¤% more damage from hits take ¤% more damage over time
1,2 alternating every ¤ seconds: ¤% increased armour ¤% increased evasion rating
2 increases movement speed by ¤%, plus ¤% per ¤ evasion rating, up to a maximum of ¤% other modifiers to movement speed except for sprinting do not apply
2 projectiles deal ¤% more hit damage to targets in the first ¤ metres of their movement, scaling up with distance travelled to reach ¤% after ¤ metres
2 when you cast a spell, set a mana flask with greater than ¤% of maximum charges remaining to ¤% that spell deals ¤% more chaos damage over time per flask charge removed this way
`.trim().split('\n').map((l) => { const i = l.indexOf(' '); return [l.slice(i + 1), l.slice(0, i).split(',').map(Number)] as const }))
export const askedNumbers = (pattern: string): readonly number[] | undefined => ASKED.get(pattern)

const SLUGS = new Set("Abyssal Pact|Alchemist's Boon|Anchor Drop|Arcane Parry|Archmage|Arctic Cyclone|Arctic Tomb|Attrition|Barkskin|Barrier Invocation|Bastion of Light|Batwing Brume|Beetle Swarm|Berserk|Blazing Glare|Blazing Vortex|Blessing of Lunaris|Blood Sacrifice|Bone Blast|Bonespear Field|Briarpatch|Bunkerbuster|Cast on Block|Cast on Charm Use|Cast on Dodge|Cast on Elemental Ailment|Cast on Minion Death|Charge Regulation|Chayula's Grasp|Cloak of Darkness|Coiling Bolts|Combat Frenzy|Consecrate|Convalescence|Crackling Palm|Crushing Earth|Crushing Fear|Curtain Call|Dancing Mirages|Discipline|Elemental Conflux|Elemental Invocation|Enervating Nova|Eternal Rage|Eternal Screams|Fangs of Agnar|Feast of Flesh|Feral Invocation|Fireball|Firebolt|Flamewalker|Freezing Shards|Fulmination|Fungal Terrain|Galvanic Field|Gemini Surge|Geyser|Ghost Dance|Grim Bargain|Harbinger of Madness|Heart of Ice|Herald of Ash|Herald of Blood|Herald of Ice|Herald of Plague|Herald of Thunder|His Foul Emergence|His Winnowing Flame|Holyflame Link|Icestorm|Idle Hands|Impurity|Infernal Step|Iron Ward|Jagged Edge|Life Remnants|Lightless Stalker|Lightning Bolt|Lingering Illusion|Magma Barrier|Malice|Mana Drain|Mana Remnants|Mana Tempest|Mirror of Refraction|Molten Crash|Oaksworn Flame|Overwhelming Presence|Parry|Perfect Draw|Perfect Squall|Phantasmal Arrow|Pinnacle of Power|Plague Bearer|Power Leylines|Power Siphon|Purity of Fire|Purity of Ice|Purity of Lightning|Radiance|Raging Spirits|Raise Husk|Ravenous Swarm|Reap|Reaper's Invocation|Release Toxins|Rend|Righteous Descent|Runic Tempering|Sacrifice|Sand Blink|Sanguine Revelry|Savage Fury|Scavenged Plating|Seething Metal|Self Sacrifice|Serpent Bearer|Shadow Illusion|Shadowstep|Shard Scavenger|Shard of Winter|Shattering Spite|Shred|Siege of Sands|Sigil of Power|Siphon Elements|Siren's Scales|Solar Orb|Soulrend|Spirits of Solerai|Starborn Onslaught|Stone Ward|Suspend in Time|Tasalio's Charge|Tear Through Reality|The Stars Answer|Time of Need|Trail of Caltrops|Transience|Trinity|Unleash|Valako's Charge|Volatile Dead|Warmth|Werewolf Pack|Wind Dancer|Withering Presence|Wolf Pack".split('|'))
/** Skills whose id isn't simply their name. */
const ODD: Record<string, string> = {"Accelerated Growth":"triggered_explosive_growth_spell_on_drench","Arctic Armour":"new_new_arctic_armour","Arohongui's Bloodmoon":"arohongui_blood_moon","Azmerian Swarms":"azmerian_swarm","Azmerian Wolf":"summon_azmerian_wolf","Black Powder Blitz":"black_powder_blitz_reservation","Blink":"blink_reservation","Blood Nova":"triggered_blood_nova_from_life_flask","Blood Pool":"triggered_sand_disk_blood_ground","Bloodmoon Crystals":"triggered_blood_moon_crystal","Burning Effigy":"flame_effigy","Bursting Fen Toad":"exploding_poison_toad","Cackling Companions":"hyena_cackle","Candlemaker's Incinerate":"candlemakers_incinerate_player","Cast on Critical":"cast_on_critical_strike","Chaos Bolt":"chaosbolt","Chaotic Surge":"chaos_surge","Compose Requiem":"requiem_ammo","Conduit":"trap_lightning_beam","Crater":"triggered_crater_from_endurance_charge","DNT Poison Coating":"poison_coating","Decompose":"corpse_cloud","Defiance Banner":"defiance_banner_reservation","Dread Banner":"dread_banner_reservation","Elemental Discharge":"triggered_elemental_discharge_on_consume_ignite","Ember Fusillade":"unique_dusk_vigil_triggered_blazing_cluster","Empower Medallion":"empowered_medallion","Enduring Legacy":"enduring_legacy_reservation","Feasting Blade":"blood_harvest_reservation","Flesh Chunks":"triggered_flesh_chunks_on_kill","Frostflame":"frostflame_reservation","Future-Past":"future_past","Grasp of Darkness":"engulfed_in_darkness","Guillotine":"guillotine_drop","Herald of the Royal Queen":"atziri_herald","His Grave Command":"grave_command","His Scattering Calamity":"scattering_calamity","His Vile Intrusion":"vile_disruption","Ice Fragments":"triggered_ice_fragments_attack_on_hit","Impaling Blade":"triggered_impaling_blade_on_stun","Living Bomb":"living_bomb_player","Load Graven Stakes":"graven_stakes_ammo","Maul":"bear_maul","Midnight Zenith":"midnight_star","Mist Raven":"summon_mist_raven","Molten Shower":"triggered_molten_shower","Moonbeam":"triggered_empowered_moonbeam_from_power_charge","Mountain's Wake":"triggered_mountains_wake","Poison Pustule":"triggered_toxic_pustule_on_poison","Projected Mirage":"mirage_archer","Raise Shield":"shield_block","Rhoa Mount":"summon_rhoa_mount","Rite of Restoration":"sigil_of_life","Scrap Collector":"parts_scavenger","Skeletal Warrior Minion":"summon_skeleton_warrior","Skittering Stone":"triggered_hatching_elementals_on_slam","Soaring Midnight":"nightfall_soaring_midnight","Spark":"unique_earthbound_triggered_spark","Spellslinger":"spellslinger_invocation","Spiralling Conspiracy":"summon_spiraling_conspiracy","Spirit Vessel":"spirit_vessel_companion","Spirits of Ngamahu":"summon_spirit_of_ngamahu","Storm Caster":"byrnabas_tornado_lightning","Thundergod's Wrath":"cast_lightning_spell_on_hit","Thunderous Impact":"triggered_thunderous_impact","Untether":"abyssal_living_bomb","War Banner":"war_banner_reservation","Wildwood's Gifts":"ancient_gifts"}
/** "Unleash" -> "skill.unleash"; null if the site has no filter for it. */
export const skillStat = (name: string): string | null => (ODD[name] ? `skill.${ODD[name]}` : SLUGS.has(name) ? `skill.${name.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ /g, '_')}` : null)
