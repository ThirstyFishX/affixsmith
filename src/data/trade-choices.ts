/**
 * Filters of the trade site that come with a choice: "Legacy of Sulphur" is choice 13 of stat 264262054 and is asked for as
 * "stat_264262054|13". Without the choice the site doesn't know the filter and refuses the whole search. scripts/site-lines.mjs writes the list.
 * A group starts with "=", the stat number in base 36 and the words its lines share, with * for the rest. Then one line per choice: its
 * number, the kinds it has on the site (1 explicit + 2 fractured + 4 desecrated + 8 crafted + 16 enchant) and the rest of the words.
 * Source: the site's own list, from poe2-synergy-finder (MIT), 2026-12-24.
 */
const CHOICES = `
=4dc1wm legacy of *
1 3 amethyst
2 3 basalt
3 3 bismuth
4 3 diamond
5 3 gold
6 3 granite
7 3 jade
8 3 quicksilver
9 3 ruby
10 3 sapphire
11 3 silver
12 3 stibnite
13 3 sulphur
14 3 topaz
=7f2wca ¤ to level of all * skills
1 1 cast on critical
2 1 cast on dodge
3 1 blink
4 1 dread banner
5 1 attrition
6 1 elemental conflux
7 1 charge regulation
8 1 alchemist's boon
9 1 reaper's invocation
10 1 sacrifice
11 1 archmage
12 1 berserk
13 1 flicker strike
14 1 temporal chains
15 1 flameblast
16 1 skeletal brute
17 1 skeletal cleric
18 1 eye of winter
19 1 lightning conduit
20 1 spiral volley
21 1 ancestral warrior totem
22 1 soul offering
23 1 hammer of the gods
24 1 siege cascade
25 1 plasma blast
26 1 cluster grenade
27 1 magnetic salvo
28 1 gathering storm
29 1 firestorm
30 1 ball lightning
31 1 bone offering
32 1 skeletal storm mage
33 1 seismic cry
34 1 hexblast
35 1 whirling assault
36 1 supercharged slam
37 1 comet
38 1 shattering palm
39 1 stampede
40 1 hailstorm rounds
41 1 galvanic rounds
42 1 shockchain arrow
43 1 emergency reload
44 1 tornado shot
45 1 frost wall
46 1 despair
47 1 lightning warp
48 1 rain of arrows
49 1 sunder
50 1 skeletal reaver
51 1 siege ballista
52 1 volcanic fissure
53 1 mana tempest
54 1 oil grenade
55 1 charged staff
56 1 detonating arrow
57 1 fireball
58 1 dark effigy
59 1 stormblast bolts
60 1 mantra of destruction
61 1 ice shot
62 1 hand of chayula
63 1 blasphemy
64 1 cast on shock
65 1 cast on freeze
66 1 cast on ignite
67 1 barrier invocation
68 1 lingering illusion
69 1 cast on minion death
70 1 defiance banner
71 1 time of need
72 1 elemental invocation
73 1 shard scavenger
74 1 overwhelming presence
75 1 herald of plague
76 1 combat frenzy
77 1 leap slam
78 1 detonate dead
79 1 sniper's mark
80 1 flammability
81 1 hypothermia
82 1 conductivity
83 1 vulnerability
84 1 earthshatter
85 1 wave of frost
86 1 artillery ballista
87 1 voltaic grenade
88 1 siphoning strike
89 1 gas arrow
90 1 profane ritual
91 1 shield wall
92 1 explosive shot
93 1 glacial bolt
94 1 storm wave
95 1 freezing mark
96 1 voltaic mark
97 1 raise zombie
98 1 arc
99 1 incinerate
100 1 barrage
101 1 skeletal frost mage
102 1 wind blast
103 1 ice strike
104 1 gas grenade
105 1 pain offering
106 1 tempest flurry
107 1 bonestorm
108 1 toxic growth
109 1 solar orb
110 1 electrocuting arrow
111 1 snap
112 1 perfect strike
113 1 resonating shield
114 1 molten blast
115 1 rapid shot
116 1 ice shards
117 1 shockburst shards
118 1 freezing salvo
119 1 arctic armour
120 1 herald of ash
121 1 herald of ice
122 1 herald of thunder
123 1 plague bearer
124 1 ghost dance
125 1 mana remnants
126 1 magma barrier
127 1 raging spirits
128 1 wind dancer
129 1 grim feast
130 1 scavenged plating
131 1 war banner
132 1 withering presence
133 1 shield charge
134 1 enfeeble
135 1 armour breaker
136 1 shockwave totem
137 1 infernal cry
138 1 orb of storms
139 1 essence drain
140 1 frostbolt
141 1 skeletal arsonist
142 1 flash grenade
143 1 staggering palm
144 1 tempest bell
145 1 bone cage
146 1 stormcaller arrow
147 1 snipe
148 1 vine arrow
149 1 ember fusillade
150 1 high velocity rounds
151 1 incendiary shot
152 1 vaulting impact
153 1 ice nova
154 1 spark
155 1 falling thunder
156 1 lightning arrow
157 1 frost bomb
158 1 earthquake
159 1 contagion
160 1 skeletal sniper
161 1 skeletal sniper
162 1 flame wall
163 1 boneshatter
164 1 rolling slam
165 1 escape shot
166 1 glacial cascade
167 1 killing palm
168 1 explosive grenade
169 1 frozen locus
170 1 unearth
171 1 poisonburst arrow
172 1 lightning rod
173 1 fragmentation rounds
174 1 armour piercing rounds
175 1 permafrost bolts
176 1 rapid assault
177 1 disengage
178 1 blood hunt
179 1 whirling slash
180 1 spearfield
181 1 lightning spear
182 1 glacial lance
183 1 twister
184 1 explosive spear
185 1 thunderous leap
186 1 herald of blood
187 1 whirlwind lance
188 1 primal strikes
189 1 fangs of frost
190 1 wind serpent's fury
191 1 rake
192 1 bloodhound's mark
193 1 tamed companion
194 1 spear of solaris
195 1 storm lance
196 1 elemental sundering
197 1 trinity
198 1 trail of caltrops
199 1 herald of blood
200 1 summon spectre
201 1 tamed companion
202 1 convalescence
203 1 cull the weak
204 1 ravenous swarm
205 1 iron ward
206 1 fortifying cry
207 1 forge hammer
208 1 ancestral cry
209 1 toxic domain
210 1 ice-tipped arrows
211 1 frost darts
212 1 mortar cannon
213 1 projected mirage
214 1 siphon elements
215 1 cast on elemental ailment
216 1 elemental weakness
217 1 rolling magma
218 1 tornado
219 1 volcano
220 1 wolf pack
221 1 pounce
222 1 rampage
223 1 thunderstorm
224 1 furious slam
225 1 ferocious roar
226 1 spell totem
227 1 wing blast
228 1 oil barrage
229 1 flame breath
230 1 entangle
231 1 fury of the mountain
232 1 cross slash
233 1 lunar assault
234 1 devour
235 1 thrashing vines
236 1 lunar blessing
237 1 arctic howl
238 1 briarpatch
239 1 eternal rage
240 1 savage fury
241 1 walking calamity
242 1 barkskin
243 1 feral invocation
244 1 living bomb
245 1 soul extraction
246 1 viper strike
247 1 earthrend
248 1 blade plunge
249 1 arcane parry
250 1 bloodied blade
251 1 sand scour
252 1 cyclone
253 1 engage
254 1 rending dash
255 1 perforate
256 1 charged slash
257 1 haemorrhage
258 1 echoing strikes
259 1 worldcutter
260 1 slicing winds
261 1 eviscerate
262 1 rain of steel
263 1 intimidate
264 1 seething metal
265 1 blade conduit
266 1 shroud
267 1 poison trap
268 1 fire trap
269 1 concussive trap
270 1 freezing trap
271 1 electrocution trap
272 1 blood rage
273 1 detonate
274 1 ethereal knives
275 1 pestilent volley
276 1 blade of night
277 1 shadow assault
278 1 shadow extraction
279 1 whirling blades
280 1 null trap
281 1 cluster trap
282 1 whispers of the damned
283 1 contingency plan
284 1 blade vortex
285 1 viper's bite
286 1 cobra lash
287 1 scrap collector
288 1 grim bargain
289 1 cloak of darkness
290 1 eclipse
291 1 jagged edge
292 1 nightmare
293 1 duplicity
294 1 gladiator's prowess
295 1 skewer
296 1 shock and awe
297 1 sandblast
298 1 spirits of solerai
299 1 rhoa mount
300 1 molten forge
301 1 weaver's trap
=uvkbx3 grants lesser * affinity
1 1 molten
2 1 glacial
3 1 fulmination
4 1 entropy
5 1 impact
6 1 leadership
7 1 vitae
8 1 anima
9 1 resilience
10 1 elusion
11 1 aegis
12 1 menace
13 1 agility
14 1 influence
15 1 assault
16 1 arcana
17 1 defiance
18 1 wasting
19 1 bewitchment
=142f258 passives in radius of * can be allocated without being connected to your tree
52 1 zealot's oath
9085 1 crimson assault
11230 1 ritual cadence
14540 1 unwavering stance
14793 1 embrace the night
16498 1 indomitable will
18684 1 avatar of fire
19288 1 glancing blows
25100 1 oasis
25520 1 resonance
28492 1 iron reflexes
32349 1 giant's blood
33255 1 emergency aid
33369 1 vaal pact
33404 1 eternal youth
33420 1 trarthan ingenuity
33979 1 conduit
34497 1 heartstopper
37484 1 primal hunger
39935 1 necromantic talisman
41861 1 trusted kinship
42680 1 blackflame covenant
44017 1 resolute technique
45202 1 ancestral bond
45918 1 mind over matter
46742 1 elemental equilibrium
47759 1 whispers of doom
49363 1 wildsurge incantation
49547 1 scarred faith
51749 1 blood magic
55048 1 pain attunement
55208 1 arcane archery
56349 1 chaos inoculation
56605 1 bulwark
57513 1 eldritch battery
59451 1 withering disintegration
61942 1 lord of the wilds
64601 1 hollow palm technique
=16172gc grants greater * affinity
1 1 molten
2 1 glacial
3 1 fulmination
4 1 entropy
5 1 impact
6 1 leadership
7 1 vitae
8 1 anima
9 1 resilience
10 1 elusion
11 1 aegis
12 1 menace
13 1 agility
14 1 influence
15 1 assault
16 1 arcana
17 1 defiance
18 1 wasting
19 1 bewitchment
=1cusz2e allocates *
55 27 fast acting toxins
94 27 efficient killing
116 27 insightfulness
143 16 blackfire brew
261 25 toxic sludge
336 27 storm swell
338 25 invocated limit
372 27 heatproof
665 25 rivers of blood
712 25 bond of the ape
750 27 tribal fury
934 27 natural immunity
1087 25 shockwaves
1104 27 lust for power
1155 16 devastation
1169 27 urgent call
1352 27 unbending
1403 16 mechanical genius
1420 25 dizzying sweep
1448 27 bond of the cat
1466 25 clawed hammer
1502 25 draiocht cleansing
1506 27 remnant attraction
1546 27 spiral into depression
1594 25 spring forest
1603 27 storm driven
1823 27 illuminated crown
1861 27 knight of tarcus
2021 27 wellspring
2113 27 martial artistry
2134 27 toxic tolerance
2138 27 spiral into insanity
2226 25 apostle of decay
2335 27 turn the clock forward
2344 27 dimensional weakspot
2394 27 blade flurry
2397 27 last stand
2511 27 sundering
2575 27 ancestral alacrity
2645 27 skullcrusher
2745 27 the noble wolf
2814 27 engineered blaze
2843 25 tolerant equipment
2863 27 perpetual freeze
2967 25 eternal agony
2999 27 final barrage
3188 27 revenge
3215 27 melding
3348 25 spirit of the wolf
3492 27 void
3567 27 raw mana
3608 25 battle dance
3663 25 kaom's blessing
3688 27 dynamism
3698 25 spike pit
3894 27 eldritch will
3921 27 fate finding
3985 27 forces of nature
4031 27 icebreaker
4091 27 left ventricle
4238 27 versatile arms
4295 25 adverse growth
4331 27 guided hand
4423 25 blighted blade
4447 25 pin their motivation
4534 25 piercing shot
4544 25 distilled power
4547 27 unnatural resilience
4579 27 unbothering cold
4627 27 climate change
4661 27 inspiring leader
4673 27 hulking smash
4709 27 near sighted
4716 27 afterimage
4810 27 crypt keeper
4914 25 deep chalice
4931 27 dependable ward
4959 27 heavy frost
4985 25 flip the script
5009 27 seeing stars
5191 27 bond of the wolf
5207 25 dissimulation
5227 27 escape strategy
5257 27 echoing frost
5284 27 shredding force
5332 27 crystallised immunities
5335 27 shimmering mirage
5410 27 channelled heritage
5580 25 kitava's voracity
5594 25 decrepifying curse
5642 27 behemoth
5660 16 hinekora's protection
5663 27 endurance
5686 27 chillproof
5703 27 echoing thunder
5728 27 ancient aegis
5780 25 forager
5802 27 stand and deliver
6133 27 core of the guardian
6178 27 power shots
6229 27 rapier
6304 25 stand ground
6475 16 vial of blood
6514 25 cacophony
6544 27 burning strikes
6655 27 aggravation
6681 16 ancestral blockade
7062 27 reusable ammunition
7128 25 dangerous blossom
7163 27 stimulants
7275 27 electrocuting exposure
7302 27 echoing pulse
7338 27 abasement
7341 27 ignore pain
7395 27 retaliation
7449 25 splinters
7542 25 encompassing domain
7604 27 rapid strike
7651 27 pierce the heart
7668 27 crushing fear
7706 25 crypt acolyte
7777 27 breaking point
7782 25 touch of the grave
7809 27 wild storm
7847 27 the fabled stag
8273 27 endless circuit
8397 27 empowering remains
8483 25 ruin
8531 27 planned departure
8554 27 burning nature
8607 27 lavianga's brew
8660 27 reverberation
8782 25 empowering infusions
8791 27 sturdy ally
8810 27 multitasking
8827 27 readied recovery
8831 27 tempered mind
8881 27 unforgiving
8896 27 agile sprinter
8904 27 death from afar
8916 25 bashing beast
8957 27 right hand of darkness
9009 25 return to nature
9020 27 giantslayer
9187 25 escalation
9226 27 mental perseverance
9227 27 focused thrust
9290 25 coagulation
9323 27 craving slaughter
9328 25 spirit of the bear
9421 27 piercing ice
9444 27 one with the storm
9472 27 catapult
9535 27 brinerot ferocity
9609 16 prospero's pact
9652 25 mending deflection
9736 27 insulated treads
9863 27 knight of izaro
9896 25 heartstopping presence
9908 27 price of freedom
9928 27 embracing frost
9968 27 feel the earth
10029 27 repulsion
10048 25 greatsword
10169 25 unfettered
10201 25 short temper
10265 27 javelin
10295 27 overzealous
10315 27 easy going
10398 27 sudden escalation
10423 27 exposed to the inferno
10499 25 necromantic ward
10500 25 mighty tower
10602 27 reaving
10612 27 embodiment of frost
10681 27 defensive stance
10727 25 emboldening casts
10772 25 bloodthirsty
10774 25 unyielding
10873 27 bestial rage
10998 27 strong chin
11184 27 zarokh's gift
11366 27 volcanic skin
11376 27 necrotic touch
11392 27 molten being
11526 27 sniper
11578 27 spreading shocks
11645 25 glaciated
11774 27 the spring hare
11826 27 heavy ammunition
11838 27 dreamcatcher
11886 25 mauling stuns
12245 25 arsonist
12337 27 flash storm
12412 27 temporal mastery
12611 27 harness the elements
12661 27 asceticism
12750 27 vale shelter
12822 27 adaptable assault
12906 27 sitting duck
12964 25 lone warrior
12998 27 warm the heart
13457 27 shadow dancing
13482 27 punctured lung
13489 27 unbreakable
13515 27 stormwalker
13524 25 everlasting glory
13542 27 loose flesh
13693 25 rhythm of ice
13708 25 curved weapon
13724 27 silent steps
13738 27 lightning quick
13844 27 growing peril
13895 27 precise point
13980 27 split the earth
14258 25 hidden hand
14265 25 pyromancer
14294 27 sacrificial blood
14324 27 arcane blossom
14343 27 deterioration
14383 27 fuel the fight
14559 25 prospero's due
14602 25 specialised shots
14761 27 warlord leader
14777 25 bravado
14799 25 necrolyte
14865 25 grandstanding
14934 27 spiral into mania
14945 27 growing swarm
15030 27 consistent intake
15083 27 power conduction
15114 27 boundless growth
15287 25 might of the ossuary
15374 27 hale heart
15435 16 perpetual motion
15443 27 endured suffering
15606 25 thrill of the fight
15617 27 heavy drinker
15644 27 shedding skin
15740 16 conjurer's cocktail
15825 25 bhatair's storm
15829 27 siphon
15986 27 building toxins
15991 27 embodiment of lightning
16142 25 deep freeze
16150 27 inspiring ally
16256 27 ether flow
16330 25 a thirst for more
16395 16 harmony of elements
16466 27 mental alacrity
16499 27 lingering whispers
16618 27 jack of all trades
16626 27 impact area
16790 27 efficient casting
16820 25 heart of the brave
16940 27 arcane nature
16981 25 for justice
17029 27 blade catcher
17150 27 general's bindings
17229 27 silent guardian
17254 27 spell haste
17260 27 piercing claw
17303 27 utility ordnance
17330 27 perforation
17340 27 adrenaline rush
17372 27 reaching strike
17548 27 moment of truth
17600 25 brother in arms
17664 27 decisive retreat
17696 27 augmented flesh
17725 27 gelid fangs
17762 27 vengeance
17825 27 tactical retreat
17854 27 escape velocity
17882 27 volatile grenades
17955 27 careful consideration
18086 27 breath of ice
18157 25 tempered defences
18308 27 bleeding out
18357 25 torturer's thrill
18397 27 savoured blood
18419 25 tawhoa's cultivation
18496 27 lasting trauma
18505 27 crushing verdict
18959 25 ruinic helm
19044 27 arcane intensity
19125 27 potent incantation
19156 27 immaterial
19183 25 strike true
19195 25 grounded chalice
19206 16 deceptive coin
19236 27 projectile bulwark
19249 27 valako's tempest
19337 27 precision salvo
19391 25 sweeping flame
19442 27 prolonged assault
19546 27 favourable odds
19644 27 left hand of darkness
19715 27 cremation
19722 27 thin ice
19955 27 endless blizzard
20008 25 unleash fire
20032 27 erraticism
20251 27 splitting ground
20289 25 frozen claw
20388 27 regenerative flesh
20397 27 authority
20414 27 reprisal
20416 27 grit
20495 25 dark entropy
20511 25 cremating cries
20558 27 among the hordes
20677 27 oath of the brotherhood
20686 27 paragon
20827 25 full counter
20916 27 blinding strike
21164 27 fleshcrafting
21206 27 explosive impact
21213 27 cirel of tarth's light
21251 27 replenishing horde
21349 27 the quick fox
21380 27 preemptive strike
21453 27 breakage
21537 27 fervour
21748 27 impending doom
21784 25 pack encouragement
21816 16 blade capacitor
21877 25 whispers from the dark
22532 25 fearful paralysis
22626 27 irreparable
22726 25 storm's rebuke
22811 27 the wild cat
22817 27 barbed head
22864 27 tainted strike
22967 27 vigilance
23078 25 holy protector
23221 27 trick shot
23227 27 initiative
23244 27 bounty hunter
23362 27 slippery ice
23427 27 chilled to the bone
23537 16 champion of theopolis
23557 25 tawhoa's overgrowth
23630 27 self immolation
23685 25 emergency cork
23736 27 spray and pray
23738 27 madness in the bones
23764 27 alternating current
23907 25 ice storm
23935 25 hinekora's fury
23939 27 glazed flesh
23940 27 fortified aegis
24062 27 immortal infamy
24087 27 everlasting infusions
24120 27 mental toughness
24240 27 time manipulation
24344 25 viridi's will
24387 25 dekhara swiftness
24438 27 ngamahu's scorching
24483 27 direct approach
24491 27 invocated echoes
24630 27 fulmination
24655 27 breath of fire
24721 25 brain freeze
24736 25 knight of chitus
24753 27 combat prowess
24764 27 infusing power
24766 25 paranoia
25211 27 waning hindrances
25361 25 resolute reach
25362 27 chakra of impact
25482 27 beef
25513 27 overwhelm
25619 27 sand in the eyes
25620 25 meat recycling
25711 27 thrill of battle
25753 25 blazing arms
25823 16 rongokurai's grace
25971 27 tenfold attacks
26070 27 bolstering yell
26104 25 spirit of the wyvern
26107 27 kite runner
26214 27 dominion
26278 25 giants bellow
26291 27 electrifying nature
26331 25 harsh winter
26339 25 ancestral artifice
26356 27 primed to explode
26363 25 weary traveller
26447 25 refocus
26479 27 steadfast resolve
26518 27 cold nature
26563 25 bone spike
26926 25 archon of undeath
27009 27 lust for sacrifice
27049 16 ancestral boon
27108 27 mass hysteria
27176 27 the power within
27290 27 heavy blade
27303 27 vulgar methods
27388 27 aspiring genius
27417 25 explosives expert
27434 27 archon of the storm
27491 27 heavy buffer
27513 27 material solidification
27626 27 touch the arcane
27687 25 greatest defence
27704 27 grace of the ancestors
27761 25 counterstancing
27779 25 lord of the squall
27875 27 general electric
27950 25 polished iron
28044 27 coming calamity
28195 25 potent port
28267 27 desensitisation
28272 25 autumn forest
28329 27 hoarfrost
28408 25 invigorating hate
28441 27 frantic swings
28482 27 total incineration
28542 27 the molten one's gift
28613 27 roaring cries
28892 25 primal rage
28963 27 chakra of rhythm
28975 27 pure power
29274 16 strong brew
29288 27 deadly invocations
29306 27 chakra of thought
29372 27 sudden infuriation
29514 27 cluster bombs
29527 27 first approach
29530 25 solaris' wrath
29726 16 catalytic trigger
29762 27 guttural roar
29800 27 shocking limit
29875 16 fortified flask
29881 25 surging beast
29899 27 finish them
30132 27 wrapped quiver
30341 27 master fletching
30392 27 succour
30395 25 shattering claws
30408 27 efficient contraptions
30456 27 high alert
30523 27 dead can dance
30546 27 electrified claw
30562 27 inner faith
30720 27 entropic incarnation
31129 27 lifelong friend
31172 27 falcon technique
31175 27 grip of evil
31189 27 unexpected finesse
31326 27 slow burn
31356 25 avalanche
31364 25 primal protection
31373 27 vocal empowerment
31433 27 catalysis
31724 25 iron slippers
31745 27 lockdown
31755 25 vivisection
31773 27 resurging archon
31826 27 long distance relationship
31925 25 warding fetish
31955 25 voll's protection
32071 27 primal growth
32094 16 congelation
32128 25 flow of time
32151 27 crystalline resistance
32301 27 frazzled
32353 27 swift claw
32354 27 defiance
32448 27 shockproof
32507 27 cut to the bone
32543 25 unhindered
32655 25 hunting companion
32664 27 chakra of breathing
32721 27 distracted target
32799 25 captivating companionship
32858 25 dread engineer's concoction
32932 27 ichlotl's inferno
32951 27 preservation
32976 27 gem enthusiast
32979 16 blademaster
33059 27 back in action
33093 27 effervescent
33099 25 hunter's talisman
33216 27 slicing stance
33229 27 bone armour
33240 27 lord of horrors
33400 25 reverberating parry
33542 25 quick fingers
33585 25 unspoken bond
33730 25 focused channel
33755 16 instilled venom
33852 27 flurry
33887 27 full salvo
33922 25 stripped defences
33978 27 unstoppable barrier
34300 27 conservative casting
34308 27 personal touch
34316 27 one with the river
34324 27 spectral ward
34340 25 mass rejuvenation
34473 27 spaghettification
34478 25 bond of the viper
34531 27 hallowed
34541 25 energising deflection
34543 27 the frenzied bear
34553 25 emboldening lead
34617 25 conall the hunted
34908 25 staunch deflection
35028 27 in the thick of it
35031 27 chakra of life
35046 25 mystic avalanche
35220 16 ruination
35324 25 burnout
35356 25 conjurer's catalyst
35369 27 investing energies
35417 25 wyvern's breath
35477 27 far sighted
35560 27 at your command
35564 27 turn the clock back
35581 27 near at hand
35618 27 cold coat
35739 27 crushing judgement
35743 25 saqawal's hide
35792 27 blood of rage
35809 27 reinvigoration
35849 27 thickened arteries
35855 27 fortifying blood
35876 27 admonisher
35918 25 one for all
35966 27 heart tissue
36085 27 infused edge
36100 25 molten claw
36333 27 explosive empowerment
36341 27 cull the hordes
36364 27 electrocution
36507 27 vile mending
36623 27 convalescence
36630 27 non lethal
36776 25 veil beyond death
36808 27 spiked shield
36931 27 concussive attack
36976 27 marked for death
37244 25 shield expertise
37266 27 nourishing ally
37276 27 battle trance
37302 27 kept at bay
37408 25 staunching
37514 27 whirling assault
37543 27 full recovery
37619 25 rhythm of fire
37688 17 devastating devices
37742 27 shuriken
37806 27 branching bolts
37846 25 bastion of light
37872 27 presence present
37967 25 desert's scorn
38053 27 deafening cries
38111 27 pliable flesh
38329 25 biting frost
38342 27 stupefy
38398 27 apocalypse
38459 27 disorientation
38479 27 close confines
38532 27 thirst for power
38535 27 stormcharged
38570 27 demolitionist
38614 27 psychic fragmentation
38628 27 escalating toxins
38888 27 unerring impact
38895 27 crystal elixir
38965 27 infused limits
38969 27 finesse
38972 27 restless dead
39050 27 exploit
39083 27 blood rush
39347 27 breaking blows
39567 27 ingenuity
39568 27 magnum opus
39881 27 staggering palm
39884 25 searing heat
39911 25 frantic reach
39990 27 chronomancy
40073 27 drenched
40117 27 spiked armour
40166 27 deep trance
40213 27 taste for blood
40270 27 frenetic
40292 27 nimble strength
40325 27 resolution
40345 25 master of hexes
40399 27 energise
40480 27 harmonic generator
40687 27 lead by example
40803 27 sigil of ice
40904 25 vastiri storm
40926 16 despoliation
40985 27 empowering remnants
40990 27 exposed to the storm
41033 27 utmost offering
41394 27 invigorating archon
41512 27 heavy weaponry
41580 27 maiming strike
41601 16 festering wounds
41620 25 bear's roar
41753 27 evocational practitioner
41811 27 shatter palm
41905 27 gravedigger
41935 25 hide of the bear
41972 27 glaciation
42032 25 escalating mayhem
42036 27 off-balancing retort
42045 27 archon of the blizzard
42065 27 surging currents
42070 25 saqawal's guidance
42077 27 essence infusion
42103 25 enduring deflection
42177 27 blurred motion
42245 27 efficient inscriptions
42302 27 split shot
42347 27 chakra of sight
42354 27 quick sand
42390 25 overheating blow
42660 27 commanding rage
42714 25 practised hunter
42760 25 chakra of stability
42813 27 tides of change
42959 27 low tolerance
42981 27 cruel methods
43082 27 acceleration
43088 27 agonising calamity
43090 27 electrotherapy
43139 27 stormbreaker
43250 27 adaptive skin
43370 25 champion of sarn
43396 25 tasalio's torrent
43423 27 emboldened avatar
43584 25 flare
43633 27 energising archon
43677 27 crippling toxins
43711 25 thornhide
43791 27 rallying icon
43829 27 advanced munitions
43854 25 all for one
43939 27 melting flames
44005 27 casting cascade
44293 27 hastening barrier
44299 27 enhanced barrier
44322 25 substitution
44330 27 coated arms
44373 25 wither away
44424 16 for battle
44566 27 lightning rod
44573 25 disciplined training
44753 25 one with flame
44756 27 marked agility
44765 27 momentum
44914 25 eye for trouble
44917 27 self mortification
44952 27 made to last
44974 27 hail
45013 27 press the advantage
45177 25 strike true
45244 27 refills
45329 25 delayed danger
45370 25 the raging ox
45488 27 cross strike
45599 27 lay siege
45612 27 defensive reflexes
45632 27 mind eraser
45713 27 savouring
45751 27 colossal shield
45777 25 straight shot
45874 25 proliferating weeds
46024 27 sigil of lightning
46060 27 voracious
46124 27 arcane remnants
46182 25 intense dose
46224 27 arcane alchemy
46296 27 short shot
46365 27 gigantic following
46384 27 wide barrier
46499 27 guts
46565 25 spirit of daresso
46683 25 inherited strength
46692 27 efficient alchemy
46696 27 impair
46972 27 arcane mixtures
47088 27 sic 'em
47270 27 inescapable cold
47316 27 goring
47363 27 colossal weapon
47387 25 stormkeeper
47418 27 warding potions
47420 27 expendable army
47441 25 stigmata
47490 16 for honour
47514 27 dizzying hits
47560 27 multi shot
47569 25 a debt to darkness
47635 27 overload
47853 27 bond of the mamba
47994 25 careful planning
48006 27 devastation
48014 27 honourless
48103 27 forcewave
48215 27 headshot
48240 27 quick recovery
48418 27 hefty unit
48524 27 blood transfusion
48565 27 bringer of order
48581 27 exploit the elements
48617 27 hunter
48649 25 insulating hide
48658 27 shattering
48699 27 frostwalker
48734 27 the howling primate
48774 25 taut flesh
48925 25 blessing of the moon
48974 25 altered brain chemistry
49088 27 armed force
49214 25 blood of the wolf
49356 27 first principle of the hollow
49467 25 vampiric embrace
49550 27 prolonged fury
49618 27 deadly flourish
49661 27 perfectly placed knife
49740 25 shattered crystal
49770 25 blade transistor
49984 27 spellblade
50062 27 barrier of venarius
50239 25 mutewind agility
50253 25 aftershocks
50362 25 spring well
50392 27 brute strength
50485 25 zone of control
50498 27 brain storm
50562 27 barbaric strength
50673 27 avoiding deflection
50687 27 coursing energy
50715 27 frozen limit
50795 27 careful aim
50884 27 primal sundering
50912 27 imbibed power
51105 25 ikiaho's teachings
51129 25 pile on
51169 27 soul bloom
51213 25 wasting
51394 27 unimpeded
51446 25 leather bound gauntlets
51509 27 waters of life
51602 27 unsight
51606 27 freedom of movement
51707 27 enhanced reflexes
51820 27 arohongui's crescent
51867 27 finality
51868 25 molten carapace
51871 27 immortal thirst
51891 27 lucidity
51934 27 invocated efficiency
52180 27 trained deflection
52191 27 event horizon
52199 27 overexposure
52229 25 secrets of the orb
52245 27 distant dreamer
52257 25 conductive embrace
52308 16 ready to strike
52348 25 tukohama's fury
52392 27 singular purpose
52568 27 bond of the owl
52618 27 boon of the beast
52669 25 flamekeeper
52684 25 blistering sandstorm
52764 27 mystical rage
52803 25 hale traveller
52880 16 vampiric transfusion
52971 27 the soul meridian
52977 16 excruciation
53030 27 immolation
53131 25 tukohama's brew
53150 27 honed blade
53185 27 the winter owl
53187 27 warlord berserker
53237 16 bladekeeper
53265 27 nature's bite
53287 25 engineering enigma
53294 27 burn away
53367 27 symbol of defiance
53527 25 shattering blow
53566 27 run and gun
53600 25 throne of blades
53607 25 fortified location
53683 25 efficient loading
53823 27 towering shield
53835 16 lunaris' despair
53853 27 backup plan
53935 27 briny carapace
53941 27 shimmering
54031 27 the great boar
54148 25 smoke inhalation
54425 25 celestial concoction
54603 25 cataclysm
54640 27 constricting
54805 25 hindered capabilities
54814 27 profane commander
54911 27 firestarter
54937 27 vengeful fury
54990 27 bloodletting
54998 25 protraction
55060 27 shrapnel
55114 25 specialty sapper
55131 27 light on your feet
55149 27 pure chaos
55180 27 relentless fallen
55193 27 subterfuge mask
55308 25 sling shots
55375 27 licking wounds
55449 25 stopping power
55450 25 rallying form
55568 25 forthcoming
55708 27 electric amplification
55817 25 alchemical oil
55835 25 exposed to the cosmos
55847 27 ice walls
55958 16 sanguinic corruption
55982 25 necrosectomy
56016 27 passthrough rounds
56063 27 lingering horror
56112 27 extinguishing exhalation
56156 25 tempered chalice
56237 25 enhancing attacks
56265 27 throatseeker
56366 17 perandus heirloom
56388 25 reinforced rallying
56453 27 killer instinct
56488 27 glancing deflection
56493 27 agile succession
56616 27 desperate times
56666 27 thaumaturgic generator
56714 27 swift flight
56767 25 electrifying daze
56776 27 cooked
56806 27 swift blocking
56860 25 resolute reprisal
56893 27 thicket warding
56959 16 groundbreaking
56988 25 electric blood
56997 27 heavy contact
56999 27 locked on
57047 27 polymathy
57110 25 infused flesh
57190 27 doomsayer
57379 27 in your face
57388 27 overwhelming strike
57471 27 hunker down
57538 25 blighted barbs
57617 25 shapeshifted damage
57785 27 trained turrets
57921 25 wolf's claw
58016 27 all natural
58096 27 lasting incantations
58183 27 ossification
58198 27 well of power
58215 27 sanguimantic rituals
58397 27 proficiency
58426 27 pocket sand
58714 27 grenadier
58817 25 artillery strike
58894 25 dominus' providence
58939 27 dispatch foes
59070 27 enduring archon
59208 27 frantic fighter
59214 27 fated end
59263 17 ripping blade
59303 27 lucky rabbit foot
59387 27 infusion of power
59433 27 thirst for endurance
59438 25 flow of life
59541 27 necrotised flesh
59589 25 heavy armour
59657 25 first teachings of the keeper
59720 27 beastial skin
59781 25 embodiment of death
59938 25 against the elements
60034 27 thrill of the hunt
60083 27 pin and run
60138 27 stylebender
60269 27 roil
60273 25 hindering obstacles
60404 27 perfect opportunity
60464 27 fan the flames
60619 25 scales of the wyvern
60692 27 echoing flames
60764 27 feathered fletching
60878 25 lightning storm
60955 25 kaom's roar
60992 27 nurturing guardian
61026 27 crystalline flesh
61104 25 staggering wounds
61112 27 roll and strike
61197 25 sanguine rite
61309 25 redblade discipline
61338 27 breath of lightning
61354 27 infernal limit
61404 27 equilibrium
61444 27 wasting casts
61601 27 finish the job
61703 27 sharpened claw
61741 27 lasting toxins
61921 27 storm surge
62001 19 sharpened storm
62034 27 prism guard
62185 27 rattled
62210 25 endless dance
62230 27 patient barrier
62237 25 saqawal's talon
62310 27 incendiary
62431 25 anticipation
62455 25 bannerman
62609 27 ramako's solstice
62803 27 woodland aspect
62887 27 living death
62963 27 flamewalker
63031 25 glorious anticipation
63037 27 sigil of fire
63074 27 dark entries
63086 25 strike fast
63255 27 savagery
63365 16 lasting anguish
63400 27 chakra of elements
63431 27 leeching toxins
63451 25 cranial impact
63541 25 brush off
63585 27 thunderstruck
63659 27 clever construction
63739 25 vigorous remnants
63759 27 stacking toxins
63830 27 marked for sickness
64050 27 marathon runner
64119 27 rapid reload
64240 27 battle fever
64321 25 stomped
64326 25 danger close
64415 27 shattering daze
64443 27 impact force
64525 25 easy target
64543 27 unbound forces
64650 25 wary dodging
64659 25 lasting boons
64770 25 morgana, the storm seer
64851 27 flashy parrying
65016 27 intense flames
65023 27 impenetrable shell
65160 27 titanic
65193 27 viciousness
65204 27 overflowing power
65243 27 enveloping presence
65256 25 pefected priming
65265 27 swift interruption
65468 27 repeating explosives
=1evnpna sacrifice up to ¤ * to receive double on trial completion
136 1 glassblower's baubles
4897 1 armourer's scraps
6774 1 perfect exalted orbs
8084 1 greater exalted orbs
19846 1 artificer's orbs
19854 1 orb of annulments
20358 1 orbs of alchemy
30874 1 greater regal orbs
32821 1 blacksmith's whetstones
38303 1 arcanist's etchers
42106 1 greater chaos orbs
45026 1 orbs of chance
49977 1 chaos orbs
51981 1 perfect regal orbs
53954 1 gemcutter's prisms
54496 1 regal orbs
56025 1 perfect chaos orbs
61382 1 divine orbs
62634 1 exalted orbs
64921 1 vaal orbs
=1kjc1u3 *
21 1 remembrancing ¤ songworthy deeds by the line of vorana passives in radius are conquered by the kalguur
22 1 remembrancing ¤ songworthy deeds by the line of medved passives in radius are conquered by the kalguur
23 1 remembrancing ¤ songworthy deeds by the line of olroth passives in radius are conquered by the kalguur
24 1 glorifying the defilement of ¤ souls in tribute to amanamu passives in radius are conquered by the abyssals desecration makes this item unstable
25 1 glorifying the defilement of ¤ souls in tribute to kulemak passives in radius are conquered by the abyssals desecration makes this item unstable
26 1 glorifying the defilement of ¤ souls in tribute to kurgal passives in radius are conquered by the abyssals desecration makes this item unstable
27 1 glorifying the defilement of ¤ souls in tribute to tecrod passives in radius are conquered by the abyssals desecration makes this item unstable
28 1 glorifying the defilement of ¤ souls in tribute to ulaman passives in radius are conquered by the abyssals desecration makes this item unstable
=1o8o136 only affects passives in * ring
1 1 very small
2 1 small
3 1 medium-small
4 1 medium
5 1 medium-large
6 1 large
7 1 very large
8 1 massive
=1rczb5r *
1 1 ancestral bond
2 1 giant's blood
3 1 unwavering stance
4 1 avatar of fire
5 1 blood magic
6 1 resolute technique
7 1 pain attunement
8 1 chaos inoculation
9 1 eldritch battery
10 1 mind over matter
11 1 whispers of doom
12 1 necromantic talisman
13 1 conduit
14 1 resonance
15 1 eternal youth
16 1 primal hunger
17 1 withering disintegration
18 1 heartstopper
19 1 oasis
20 1 vaal pact
21 1 iron reflexes
22 1 glancing blows
23 1 elemental equilibrium
24 1 bulwark
25 1 trusted kinship
26 1 crimson assault
27 1 hollow palm technique
28 1 blackflame covenant
29 1 ritual cadence
30 1 scarred faith
31 1 lord of the wilds
32 1 wildsurge incantation
33 1 zealot's oath
34 1 indomitable will
35 1 arcane archery
36 1 embrace the night
37 1 trarthan rebellion technique
38 1 emergency aid
=1ronyo4 grants moderate * affinity
1 1 molten
2 1 scorching
3 1 infernal
4 1 glacial
5 1 arctic
6 1 gelid
7 1 fulmination
8 1 static
9 1 charged
10 1 entropy
11 1 viscera
12 1 lancing
13 1 subdual
14 1 crushing
15 1 osteomancy
16 1 root
17 1 leadership
18 1 horde
19 1 bond
20 1 adjuration
21 1 vitae
22 1 thirst
23 1 hunger
24 1 sanguimancy
25 1 anima
26 1 welling
27 1 satiety
28 1 resilience
29 1 elusion
30 1 aegis
31 1 initiative
32 1 marksman
33 1 reaper
34 1 skulking
35 1 agility
36 1 tumble
37 1 alacrity
38 1 influence
39 1 vigour
40 1 morale
41 1 enhancement
42 1 bastion
43 1 berserk
44 1 flow
45 1 boast
46 1 monument
47 1 siege
48 1 slinger
49 1 idolatry
50 1 principle
51 1 dispersion
52 1 insulation
53 1 conduction
54 1 order
55 1 virulence
56 1 anemia
57 1 bewitchment
58 1 ruination
59 1 liturgy
=1sct9dh upgrades radius to *
1 7 medium
2 15 large
3 11 very large
`
const KINDS = ['explicit', 'fractured', 'desecrated', 'crafted', 'enchant']
interface Choice { stat: number; n: string; bits: number }
let stats: Set<number> | null = null, texts = new Map<string, Choice[]>()
function load(): Set<number> {
  if (stats) return stats
  stats = new Set(); let stat = 0, head = '', tail = ''
  for (const l of CHOICES.trim().split('\n')) {
    const g = /^=(\w+) (.*)\*(.*)$/.exec(l)
    if (g) { stat = parseInt(g[1]!, 36); head = g[2]!; tail = g[3]!; stats.add(stat); continue }
    const [, n, bits, rest] = /^(\d+) (\d+) (.*)$/.exec(l)!, text = head + rest + tail, c = { stat, n: n!, bits: Number(bits) }, have = texts.get(text)
    if (have) have.push(c); else texts.set(text, [c])
  }
  return stats
}
const has = (c: Choice, kind: string): boolean => { const i = KINDS.indexOf(kind); return i >= 0 && (c.bits & (1 << i)) > 0 }

/** The stats with a choice for this line. */
export function choiceStats(pattern: string, kind: string): number[] { load(); return [...new Set((texts.get(pattern) ?? []).filter((c) => has(c, kind)).map((c) => c.stat))] }
/** Every line with a choice that the site has in this kind. */
export function everyChoice(kind: string): string[] { load(); return [...texts].filter(([, l]) => l.some((c) => has(c, kind))).map(([t]) => t) }
/** What the site calls the filter of a line in one kind. Empty: it needs a choice, and the site has none for this line. */
export function siteIds(kind: string, stat: number, pattern: string): string[] {
  const n = Math.abs(stat), id = `${kind}.stat_${n}`
  return load().has(n) ? (texts.get(pattern) ?? []).filter((c) => c.stat === n && has(c, kind)).map((c) => `${id}|${c.n}`) : [id]
}
/** An id from a listing, with its choice if the site left it out. */
export function withChoice(id: string, pattern: string): string {
  const m = /^(\w+)\.stat_(\d+)$/.exec(id)
  return (m && siteIds(m[1]!, Number(m[2]), pattern)[0]) ?? id
}
/** Mageblood can have the same Legacy more than once. The site counts them: "at least 3" means three of it. */
export const isCounted = (id: string): boolean => id.includes('.stat_264262054|')
