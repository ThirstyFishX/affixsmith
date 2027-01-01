import './tr.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { createPace, inWords } from '../src/core/pace.ts'

/** Ban kuralları koddan okunur: biri bunları çiğneyen bir şey eklerse test kırılır. */
const files = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(ts|tsx|html)$/.test(f)).map((f) => [f, fs.readFileSync(path.join('src', f), 'utf8')] as const)
const code = files.map(([f, s]) => [f, s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')] as const) // açıklamalar sayılmaz

test('kural: giriş, çerez ve hesap kodda yok; pazar adresine yalnızca trade.ts gider', () => {
  assert.ok(files.length > 20)
  for (const [f, s] of code) assert.doesNotMatch(s.replace(/core.chat-presses\.ts$/.test(f) ? "HOME = '/hideout'" : '', ''), /POESESSID|fromPartition|\.cookies\b|credentials: 'include'|pathofexile\.com\/login|\/(whisper|hideout)\b(?! in the game's chat|\s+yazıp)/, f)
  for (const [f, s] of code) if (!/main.trade\.ts$/.test(f)) assert.doesNotMatch(s, /api\/trade/, f)
  assert.doesNotMatch(code.find(([f]) => /main.trade\.ts$/.test(f))![1], /setInterval|setTimeout|while ?\(/, 'kendiliğinden veya yeniden arama yok')
  // internete tek kapı: wire.ts; güncelleyici iş parçacığının kendi indiricisi ayrıdır
  assert.deepEqual(code.filter(([, s]) => /\bnet\.(fetch|request)\(/.test(s)).map(([f, s]) => [f.replace(/^.*src./, '').replace('\\', '/'), s.match(/\bnet\.(fetch|request)\(/g)!.length]), [['main/hop.ts', 1], ['main/main.ts', 1]])
  // hop.ts yalnızca yönlendirme adresini sorar, izlemez; onu da yalnızca kapı çağırır
  const of = (f: string) => code.find(([x]) => x.replace('\\', '/').endsWith(f))![1]
  assert.match(of('main/hop.ts'), /redirect: 'manual', credentials: 'omit', useSessionCookies: false/); assert.deepEqual(code.flatMap(([, s]) => [...s.matchAll(/\bhop\b(?=[(,])/g)].map((m) => m[0])), ['hop', 'hop'], 'createWire’a verilir, wire.ts çağırır')
  // Program başlatan tek yer: duyurulan sağlaması tutan kendi kurulum dosyamız (upgrade.ts denetler)
  assert.deepEqual(code.flatMap(([f, s]) => [...s.matchAll(/(?<![.\w])(?:spawn|exec|execFile|fork)(?:Sync)?\(/g)].map(() => f.replace(/^.*src./, '').replace('\\', '/'))), ['main/main.ts']); assert.match(of('main/main.ts'), /spawn\(setup, \['\/S', \.\.\.\(here \? \['--updated'\] : \[\]\), '--force-run', /); assert.match(of('main/main.ts'), /'plus-switch', \(\) => \(click\.take\(\) \? plus\.press\(\) : 'failed'\)/); assert.equal(of('main/main.ts').match(/plus\.press\(/g)!.length, 1)
  assert.deepEqual(code.filter(([, s]) => /(?<![.\w])fetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/.test(s)).map(([f]) => f.replace(/^.*src./, '').replace('\\', '/')), ['data/source.ts'])
  const own = code.flatMap(([, s]) => s.split('\n').filter((l) => /stayInactive\(/.test(l) && !/function/.test(l))); assert.equal(own.length, 1); assert.match(own[0]!, /w\.getNativeWindowHandle\(\)/); const quiet = code.flatMap(([, s]) => [...s.matchAll(/\bquiet\((\w+)\)/g)].map((m) => m[1])); assert.deepEqual(quiet.sort(), ['n', 'n', 'n', 'w', 'win']) // pencere ayarı yalnızca kendi beş penceremize
})
test('kural: gizlilik sayfaları uygulamanın gidebildiği her adresi sayar ve hiç çerez istemediğimizi doğru söyler', () => {
  const wire = fs.readFileSync('src/main/wire.ts', 'utf8'), hosts = [...wire.matchAll(/^ {2}'([\w.-]+)': \[\[/gm)].map((m) => m[1]!); assert.equal(hosts.length, 7); assert.match(wire, /credentials: 'omit', redirect: 'error'/)
  // Resimdeki liste elle yazıldı: adres eklenirse resimler (docs/privacy*.png) de yenilenmeli
  for (const f of ['README.md', 'README.tr.md']) { const t = fs.readFileSync(f, 'utf8'); for (const h of hosts) assert.ok(t.includes(`\`${h}\``), `${f}: ${h}`) }
  assert.match(fs.readFileSync('.github/workflows/privacy.yml', 'utf8'), /watch-network\.mjs release\/win-unpacked\/Affixsmith\.exe/)
})
test('kural: yalnızca bilinen adreslere gidilir', () => {
  const hosts = new Set(code.flatMap(([, s]) => [...s.matchAll(/https?:\/\/([\w.-]+)/g)].map((m) => m[1])))
  assert.deepEqual([...hosts].sort(), ['api.poe2scout.com', 'github.com', 'pathofexile2.com', 'poe.ninja', 'poe2db.tw', 'raw.githubusercontent.com', 'repoe-fork.github.io', 'web.poecdn.com', 'www.pathofexile.com', 'www.poe2wiki.net']) // poe.ninja, pathofexile2.com, poe2db.tw ve wiki yalnızca tarayıcıda açılır; github.com'dan yalnızca bu projenin kurulum dosyası iner
  // poe2db'ye uygulama değil, yalnızca depodaki veri betiği gider: sayfaları her kullanıcı için ayrı ayrı istenmez
  assert.deepEqual(code.filter(([, s]) => /data\/source|createSource|buildDataset/.test(s)).map(([f]) => f.replace(/^.*src./, '').replace('\\', '/')).sort(), ['data/build.ts', 'data/solo-worker.ts', 'data/source.ts'])
  // solo-worker yalnızca depo gizliyken kendim için yaptığım pakete girer; GitHub'ın ürettiği sürümlere hiçbir zaman
  const build = fs.readFileSync('scripts/build.mjs', 'utf8'); assert.match(build, /const SOLO = process\.env\.AFFIXSMITH_SOLO === '1'/); assert.equal(build.split('solo-worker').length, 3); assert.match(build, /\.\.\.\(SOLO \? \[esbuild\.build\([^\n]*solo-worker[^\n]*: \[\]\)/)
  for (const f of fs.readdirSync('.github/workflows')) assert.doesNotMatch(fs.readFileSync(`.github/workflows/${f}`, 'utf8'), /SOLO/, f)
  for (const [f, s] of code) if (/TRADE_PAGE|BUILDS_PAGE/.test(s)) assert.doesNotMatch(s, /fetch\((TRADE_PAGE|BUILDS_PAGE|tradeUrl|buildsUrl)/, f)
})
test('kural: oyuna yalnızca tek yerden, yalnızca kopyalama tuşu ve hideout komutu gönderilir, Ctrl yalnızca oyuncunun seçtiği Alt\'lı tuşta, belleği okunmaz; panoya yalnızca düğmeyle satıcı mesajı veya fiyat notu yazılır', async () => {
  for (const [f, s] of code) assert.doesNotMatch(s, /keybd_event|mouse_event|PostMessage|SendMessage[AW]|OpenProcess|ReadProcessMemory|keyTap|keyToggle/, f)
  // Tuş gönderen tek dosya game-keys.ts; tek çağrısı var, fare girdisi yok, zamanlayıcı yok. Kopya için basılan yalnızca C ile oyuncunun tutmadığı Ctrl ya da Alt, bırakılan bir de Shift;
  // hideout için yalnızca Enter ve "/hideout" yazısı.
  // Ctrl+tık dükkânda satın alır, stashta taşır: Ctrl'ye basan tek satır var, yalnızca oyuncu Alt'ı tutarken; o tuşu da ayarlardan kendisi seçmiş olmalı (altCopy)
  const name = (f: string) => f.replace('\\', '/'), find = (f: string) => code.find(([x]) => name(x) === f)![1]
  assert.deepEqual(code.filter(([, s]) => /SendInput/.test(s)).map(([f]) => name(f)), ['main/game-keys.ts']); const key = find('main/game-keys.ts')
  assert.equal(key.match(/SendInput\(/g)!.length, 2); assert.doesNotMatch(key, /setInterval|setTimeout|while ?\(|for \(|await|MOUSE/); assert.match(key, /if \(foregroundTitle\(\) !== GAME_TITLE\) return null/); assert.match(key, /if \(foregroundTitle\(\) !== GAME_TITLE \|\| !letGoOf\(keys\)\) return false/); assert.match(find('core/copy-presses.ts'), /VK = \{ shift: 0x10, ctrl: 0x11, alt: 0x12, c: 0x43 \} as const/)
  assert.equal(code.flatMap(([, s]) => s.match(/vk: VK\.ctrl, up: false/g) ?? []).length, 1); assert.match(find('core/copy-presses.ts'), /holds === 'alt' && !held\.has\(VK\.ctrl\) \? \[\{ vk: VK\.ctrl, up: false \}\]/)
  assert.match(key, /if \(!holdsKey\(holds === 'ctrl' \? VK\.ctrl : VK\.alt\)\) return holds/); // Oyuncunun Alt'ı bir an bırakılır (açıklama kutusu kapansın diye): Ctrl'den önceki kare, Ctrl ise yalnız Alt'tan sonra iner
  assert.match(find('core/copy-presses.ts'), /\[\.\.\.\(held\.has\(VK\.alt\) \? \[\] : \[\{ vk: VK\.alt, up: false \}\]\), \.\.\.\(holds === 'alt'/); assert.equal(key.match(/\bRIGHT_ALT\b/g)!.length, 2, 'yalnızca sorulur'); assert.match(key, /if \(holds === 'alt' && BUTTONS\.some\(down\)\) return 'click'/); assert.equal(key.match(/\bBUTTONS\b/g)!.length, 2, 'fare tuşu yalnızca sorulur')
  assert.match(key, /MODIFIERS = \[VK\.ctrl, VK\.alt, VK\.shift, 0x5b, 0x5c\]/); assert.equal(key.match(/\bMODIFIERS\b/g)!.length, 2, 'yalnızca sorulur'); assert.equal(key.match(/\bsend\(/g)!.length, 4); assert.equal(key.match(/\bsendCopy\(/g)!.length, 3, 'iki yarı, birer kez')
  for (const [f, s] of code) { if (name(f) !== 'core/copy-presses.ts') assert.doesNotMatch(s, /0x11\b|0xA2\b|0xA3\b/i, f); if (!['core/copy-presses.ts', 'main/game-keys.ts'].includes(name(f))) assert.doesNotMatch(s, /VK\.ctrl/, f) }
  assert.match(find('main/copy-listener.ts'), /finally \{ d\.letGo\(\) \}/); assert.match(find('main/main.ts'), /return holds === 'alt' && !config\.altCopy \? null : holds/); assert.match(find('main/main.ts'), /altCopy: false/)
  assert.equal(find('main/main.ts').match(/config\.altCopy = /g)!.length, 2, 'yalnızca ayarlardaki tuş kutusu açar, sıfırlama kapatır')
  assert.deepEqual(code.flatMap(([f, s]) => [...s.matchAll(/(?<!function )\b(?:startCopy|tapCopy)\(/g)].map(() => name(f))).sort(), ['main/copy-listener.ts', 'main/copy-listener.ts', 'main/main.ts', 'main/main.ts'], 'tek çağrı: oyuncunun bastığı kısayol')
  // Sohbet komutu: metni sabit, tek yerde; dışarıdan metin almaz, listeyi yalnızca game-keys.ts kullanır, onu da yalnızca oyuncunun bastığı tuş çağırır
  const chat = find('core/chat-presses.ts'); assert.match(chat, /export const HOME = '\/hideout'\n/); assert.match(chat, /homePresses = \(\): ChatPress\[\] =>/); assert.doesNotMatch(chat, /import|process|process\.env/)
  assert.deepEqual(code.filter(([, s]) => /homePresses|ENTER\b/.test(s)).map(([f]) => name(f)).sort(), ['core/chat-presses.ts', 'main/game-keys.ts']); assert.equal(key.match(/homePresses\(\)/g)!.length, 1); assert.doesNotMatch(key, /ENTER\b/)
  assert.deepEqual(code.flatMap(([f, s]) => [...s.matchAll(/(?<!function )\bgoHome\(/g)].map(() => name(f))).sort(), ['main/copy-listener.ts', 'main/main.ts'])
  const { DEFAULT_KEYS } = await import('../src/core/keys.ts'); assert.equal(DEFAULT_KEYS.home, undefined, 'tuşu kullanıcı kendisi seçer')
  const writes = code.flatMap(([f, s]) => s.split('\n').filter((l) => /writeText|clipboard\.write/.test(l)).map((l) => [f, l] as const)); assert.deepEqual(writes, [], 'uygulama panoya hiçbir şey yazmaz')
  const native = code.flatMap(([, s]) => [...s.matchAll(/\.func\('([^']+)'/g)].map((m) => m[1]!.match(/(\w+)\(/)![1]))
  assert.deepEqual(native.sort(), ['DwmGetWindowAttribute', 'FindWindowW', 'GetAncestor', 'GetAsyncKeyState', 'GetClipboardSequenceNumber', 'GetForegroundWindow', 'GetWindowLongPtrW', 'GetWindowTextW', 'MapVirtualKeyW', 'SendInput', 'SetForegroundWindow', 'SetWindowLongPtrW', 'WindowFromPoint'], 'oyunun penceresini değiştiren çağrı yok, GetAncestor ve WindowFromPoint yalnızca tıklanan pencerenin başlığını bulmak içindir; SetForegroundWindow yalnızca klavyeyi önceki pencereye geri verir')
  assert.equal(code.flatMap(([, s]) => s.match(/SetForegroundWindow\(/g) ?? []).length, 2) // tanımı ve giveBack
})
test('kural: sık aramada site açılmaz; sitenin yazdığı her sınırın bir altında durulur', () => {
  let t = 0; const early = createPace(() => t); assert.deepEqual([1, 2, 3, 4, 5].map(() => early.take()), [0, 0, 0, 0, 10], 'uygulama yeni açıldıysa da') // saat, açılıştan beri geçen süredir
  t = 1e9; const p = createPace(() => t)
  assert.deepEqual([1, 2, 3, 4].map(() => p.take()), [0, 0, 0, 0]); assert.equal(p.take(), 10)
  t += 9_000; assert.equal(p.take(), 1); t += 1_000; assert.equal(p.take(), 0) // beklerken basmak süreyi uzatmaz
  for (const [max, s] of [[5, 10], [15, 60], [30, 300], [600, 21_600]] as const) {
    let now = 1e9; const q = createPace(() => now), opened: number[] = []
    while (now < 1e9 + 7 * 3_600_000) { if (!q.take()) opened.push(now); now += 1_000 } // saniyede bir, yedi saat boyunca basılıyor
    let from = 0
    opened.forEach((x, i) => { while (opened[from]! <= x - s * 1000) from++; assert.ok(i - from + 1 <= max - 1, `${s} saniyede ${i - from + 1}`) })
    assert.ok(opened.length > 600)
  }
  assert.deepEqual([9, 75, 3_720].map(inWords), ['9 saniye', '1 dakika 15 saniye', '1 saat 2 dakika']); assert.deepEqual([3_599, 3_600, 7_190, 7_201].map(inWords), ['1 saat 0 dakika', '1 saat 0 dakika', '2 saat 0 dakika', '2 saat 1 dakika'], '60 dakika yazmaz')
})
test('kural: ekran yalnızca Runeshape, stash, ordu ve Temple tuşlarıyla, bir de oyuncu açtıysa hiçbir şey kopyalamayan fiyat tuşuyla, basış başına bir kez ve tek karesi alınır; resim saklanmaz ve gönderilmez', async () => {
  const at = (re: RegExp) => code.filter(([, s]) => re.test(s)).map(([f]) => f.replace('\\', '/'))
  assert.deepEqual(at(/getUserMedia|getDisplayMedia|desktopCapturer|MediaStreamTrackProcessor|capturePage/), ['ui/shoot.ts'])
  const shoot = code.find(([f]) => /shoot\.ts$/.test(f))![1]; assert.equal(shoot.match(/getUserMedia\(/g)!.length, 1); assert.equal(shoot.match(/\.read\(\)/g)!.length, 1); assert.match(shoot, /finally \{ track\.stop\(\); void reader\.cancel\(\)/); assert.doesNotMatch(shoot, /while|for \(|setInterval/)
  assert.deepEqual(at(/await shoot\(source\b/), ['ui/army.tsx', 'ui/gem-name.ts', 'ui/runes.tsx', 'ui/stash.tsx', 'ui/temple-scan.ts']); for (const f of [/gem-name\.ts$/, /runes\.tsx$/, /ui.stash\.tsx$/, /ui.army\.tsx$/, /temple-scan\.ts$/]) assert.equal(code.find(([x]) => f.test(x))![1].match(/await shoot\(source\b/g)!.length, 1); assert.deepEqual(at(/shot\.give\(\)/), ['main/main.ts'])
  const main = code.find(([f]) => /main.main\.ts$/.test(f))![1]; assert.equal(main.match(/shot\.give\(\)/g)!.length, 1); assert.equal(main.match(/send\('shoot'/g)!.length, 1)
  // Fiyat tuşu herkeste açık gelir: resim alması için oyuncunun kendisi açmalı, o zaman da yalnızca oyun hiçbir şey kopyalamadığında
  assert.equal(main.match(/send\('look'/g)!.length, 1); assert.equal(main.match(/(?<!const )\bpicture\(\)/g)!.length, 2); assert.match(main, /gemLook: false/); assert.match(main, /gemLook: c\.gemLook === true/); assert.equal(main.match(/config\.gemLook = /g)!.length, 1); assert.match(main, /looks: \(\) => config\.gemLook,/); assert.match(main, /if \(!read\) \{ drawing = false; ticket\.take\(\) \}/) // okunmayan basışın arama izni kalmaz
  const listener = code.find(([f]) => /copy-listener\.ts$/.test(f))![1]; assert.equal(listener.match(/d\.onLook\(/g)!.length, 1); assert.match(listener, /looks && \(await d\.onLook\(goal\(a\)\)\)/)
  assert.match(main, /setPermissionRequestHandler\(\(wc, what, done\) => done\(what === 'display-capture' && wc === win\?\.webContents && shot\.take\(\)\)\)/); assert.match(main, /setPermissionCheckHandler\(\(\) => false\)/)
  const { PICTURE_KEYS, DEFAULT_KEYS } = await import('../src/core/keys.ts'); assert.deepEqual(PICTURE_KEYS, ['runes', 'stash', 'army', 'temple']); for (const k of PICTURE_KEYS) assert.equal(DEFAULT_KEYS[k], undefined, 'tuşu kullanıcı kendisi seçer')
  for (const f of [/gem-name\.ts$/, /gem-line\.ts$/, /reader\.ts$/, /ocr-worker\.ts$/, /shoot\.ts$/, /runes\.tsx$/, /ui.stash\.tsx$/, /stash-worker\.ts$/, /core.stash.scan\.ts$/, /core.stash.gear\.ts$/, /ui.army\.tsx$/, /army-worker\.ts$/, /core.army.look\.ts$/, /core.army.digits\.ts$/, /core.army.screen\.ts$/, /core.army.board\.ts$/, /core.army.plan\.ts$/, /core.army.fight\.ts$/, /core.army.siege\.ts$/, /core.army.panel\.ts$/, /main.panel\.ts$/, /ui.temple\.tsx$/, /temple-scan\.ts$/, /temple-worker\.ts$/, /core.temple.look\.ts$/, /core.temple.board\.ts$/, /core.temple.plan\.ts$/, /core.temple.bonus\.ts$/]) assert.doesNotMatch(code.find(([x]) => f.test(x))![1], /\bfs\.(write|append|create)|https?:|\bfetch\(|net\.|localStorage|toDataURL|convertToBlob/, String(f))
})
test('kural: oyunun üstündeki fiyatlara tıklanamaz, klavyeyi almazlar; pencere açan tek yer sayfanın kendi beş boş penceresi', () => {
  const labels = code.find(([f]) => /main.labels\.ts$/.test(f))![1], main = code.find(([f]) => /main.main\.ts$/.test(f))![1]
  assert.match(labels, /focusable: false/); assert.match(labels, /n\.setIgnoreMouseEvents\(true\)/); assert.doesNotMatch(labels, /setIgnoreMouseEvents\(false|\.focus\(|\.show\(\)/); assert.match(labels, /showInactive\(\)/)
  assert.deepEqual(code.flatMap(([, s]) => [...s.matchAll(/\bopen\('([^']*)', '([^']*)'/g)].map((m) => `${m[1]} ${m[2]}`)).sort(), ['about:blank drops', 'about:blank guide', 'about:blank labels', 'about:blank panel', 'about:blank side']); assert.equal(main.match(/action: 'allow'/g)!.length, 1)
  for (const f of [/main.guide\.ts$/, /main.panel\.ts$/, /main.side\.ts$/]) { const s = code.find(([x]) => f.test(x))![1]; assert.doesNotMatch(s, /\.focus\(|\.show\(\)/); assert.match(s, /showInactive\(\)/); assert.match(s, /d\.release\(\)/) } // rehber de oyunun önüne geçmez, klavyeyi almaz
})
test('kural: yayındaki uygulama günlük tutmaz, eskisini siler; yalnızca koddan çalışan kopya yazar', () => {
  const main = fs.readFileSync('src/main/main.ts', 'utf8'), at = main.indexOf('function log('), body = main.slice(at, main.indexOf('\n}\n', at))
  assert.ok(at > 0 && body.indexOf('if (app.isPackaged) return') > 0 && body.indexOf('if (app.isPackaged) return') < body.search(/writeFile|appendFile/)); assert.match(main, /const LEFTOVER = \[[^\]]*'log\.txt'/)
  assert.equal(main.match(/logFile\(\)/g)!.length, 2, 'dosyaya yalnızca log() yazar'); for (const [f, s] of code) { assert.doesNotMatch(s, /createWriteStream/, f); if (!/main.main\.ts$/.test(f)) assert.doesNotMatch(s, /appendFile|log\.txt/, f) }
  for (const f of ['README.md', 'README.tr.md', 'docs/privacy.md', 'docs/privacy.tr.md', '.github/ISSUE_TEMPLATE/bug.yml']) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /log\.txt/, f)
})
test('kural: yenilik notları sürümle aynı', async () => {
  const { CHANGELOG } = await import('../src/ui/changelog.ts'), version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
  assert.equal(CHANGELOG[0]!.version, version); for (const r of CHANGELOG) { assert.ok(r.items.length); for (const x of r.items) assert.ok(x.length < 260, x) }
})
