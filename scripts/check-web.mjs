// Drives the web editor in headless Chrome and checks what a user would see.
// Usage: npm run test:web   (set CHROME_PATH if Chrome is not in the default macOS location)
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'

const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
if (!existsSync(CHROME)) {
  console.error(`Chrome not found at ${CHROME}; set CHROME_PATH.`)
  process.exit(2)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const work = mkdtempSync(join(tmpdir(), 'knitdown-web-'))
const downloads = join(work, 'downloads')

const server = await createServer({ root: 'web', logLevel: 'silent', server: { port: 0 } })
await server.listen()
const base = server.resolvedUrls.local[0]

const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(work, 'profile')}`, '--window-size=1200,800', 'about:blank'], { stdio: 'ignore' })

let port
for (let i = 0; i < 100 && !port; i++) {
  await sleep(100)
  try { port = readFileSync(join(work, 'profile', 'DevToolsActivePort'), 'utf8').split('\n')[0] } catch {}
}
const target = await (await fetch(`http://127.0.0.1:${port}/json/new?${base}`, { method: 'PUT' })).json()
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r))

let nextId = 0
const pending = new Map()
const pageErrors = []
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data)
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id) }
  if (msg.method === 'Runtime.exceptionThrown') pageErrors.push(msg.params.exceptionDetails.text)
})
const send = (method, params = {}) => new Promise((r) => { const id = ++nextId; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
const evaluate = async (expression) =>
  (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true })).result.result.value
const navigate = async (url) => { await send('Page.navigate', { url: 'about:blank' }); await sleep(200); await send('Page.navigate', { url }); await sleep(1200) }
const type = (text) => evaluate(`(() => { const t = document.querySelector('#source'); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input')) })()`)
const select = (sel, value) => evaluate(`(() => { const s = document.querySelector('${sel}'); s.value = '${value}'; s.dispatchEvent(new Event('input')) })()`)
const text = (sel) => evaluate(`document.querySelector('${sel}').textContent`)
const marked = () => evaluate(`[...document.querySelectorAll('#backdrop .hl-error')].map(e => e.textContent)`)

await send('Runtime.enable')
await send('Page.enable')
await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads })
await send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'], origin: new URL(base).origin })
await navigate(base)

const results = []
async function check(name, fn) {
  try {
    const failure = await fn()
    results.push([name, failure])
  } catch (error) {
    results.push([name, String(error)])
  }
}
const expect = (actual, expected) => (JSON.stringify(actual) === JSON.stringify(expected) ? null : `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`)

const example = (name) => readFileSync(join('examples', name), 'utf8')

await check('sample pattern validates on load', async () => expect(await text('#status'), '✓ 패턴이 유효합니다 (12코, 3행)'))

await check('labels follow the language', async () => {
  await select('#locale', 'en')
  const en = await evaluate(`[document.documentElement.lang, document.querySelector('[data-label=chart]').textContent, document.querySelector('#source').getAttribute('aria-label')]`)
  await select('#locale', 'ko')
  return expect(en, ['en', 'Chart', 'Pattern'])
})

await check('short text output', async () => {
  await type('CO 4\nRnds 1-3: k4')
  await select('#format', 'short')
  const out = await text('#text')
  await select('#format', 'prose')
  return expect(out, 'Cast on: 4코\nRnds 1-3: 겉뜨기 4코')
})

await check('failing row is underlined', async () => {
  await type('CO 6\nRow 1 (RS): k6\nRow 2 (WS): bo2, k3')
  return expect(await marked(), ['Row 2 (WS): bo2, k3'])
})

await check('"to end" error is underlined', async () => {
  await type('CO 10\nRow 1 (RS): *k2, p2* to end')
  return expect(await marked(), ['Row 1 (RS): *k2, p2* to end'])
})

await check('highlight layer stays aligned with the textarea', async () => {
  await type(example('ribbed-hat.knit') + '\n' + '// ' + 'long line '.repeat(40))
  const [area, layer] = await evaluate(`[document.querySelector('#source').offsetHeight, document.querySelector('#backdrop').offsetHeight]`)
  return area === layer ? null : `textarea ${area}px vs backdrop ${layer}px`
})

await check('real examples validate', async () => {
  const statuses = []
  for (const name of ['ribbed-hat.knit', 'sock-heel.knit', 'lace-panel.knit']) {
    await type(example(name))
    statuses.push((await text('#status')).startsWith('✓'))
  }
  return expect(statuses, [true, true, true])
})

await check('zoom scales the drawn cells', async () => {
  await type('CO 2\nRow 1 (RS): k2')
  await select('#zoom', '3')
  const cell = await evaluate(`document.querySelector('#chart svg rect').getBoundingClientRect().width`)
  await select('#zoom', '2')
  return expect(cell, 48)
})

await check('fabric preview and colour tints render', async () => {
  await type('---\ncast-on: 2\ncolors: B=#8b1e3f\n---\nRow 1 (RS): k1, k1@B')
  await select('#style', 'fabric')
  const found = await evaluate(`[document.querySelector('#chart svg').innerHTML.includes('#e9d8b8'), document.querySelectorAll('#chart rect[style*="multiply"]').length]`)
  await select('#style', 'standard')
  return expect(found, [true, 1])
})

await check('unsafe palette values are rejected as text', async () => {
  await type('---\ncast-on: 1\ncolors: B="/><img src=x onerror=alert(1)>\n---\nRow 1 (RS): k1@B')
  const injected = await evaluate(`document.querySelectorAll('#chart img, #backdrop img').length`)
  return injected === 0 && (await text('#status')).includes('colors entry') ? null : 'palette markup reached the page'
})

await check('SVG download is named after the pattern', async () => {
  await type('---\nname: 리브/샘플\ncast-on: 4\n---\nRow 1 (RS): k2, p2')
  await evaluate(`document.querySelector('#download').click()`)
  await sleep(800)
  return expect(existsSync(downloads) ? readdirSync(downloads) : [], ['리브_샘플.svg'])
})

await check('share link round-trips the pattern', async () => {
  const pattern = '---\nname: 공유\ncast-on: 4\n---\n// ✓\nRow 1 (RS): k2, p2'
  await type(pattern)
  const url = await evaluate('location.href')
  await navigate(url)
  const loaded = await evaluate(`document.querySelector('#source').value`)
  await evaluate(`document.querySelector('#share').click()`)
  await sleep(300)
  const copied = await evaluate('navigator.clipboard.readText()')
  return expect([loaded === pattern, copied === url], [true, true])
})

await check('print shows only title, chart and text', async () => {
  await type('---\nname: 인쇄\ncast-on: 2\n---\nRow 1 (RS): k2')
  await send('Emulation.setEmulatedMedia', { media: 'print' })
  const heights = await evaluate(`['header', '.editor', '#status', '#print-title', '#chart', '#text'].map(s => document.querySelector(s).getBoundingClientRect().height > 0)`)
  await send('Emulation.setEmulatedMedia', { media: '' })
  return expect(heights, [false, false, false, true, true, true])
})

await check('no uncaught page errors', async () => expect(pageErrors, []))

let failed = 0
for (const [name, failure] of results) {
  console.log(`${failure ? '✗' : '✓'} ${name}${failure ? `\n    ${failure}` : ''}`)
  if (failure) failed++
}
console.log(`\n${results.length - failed}/${results.length} passed`)

ws.close()
const exited = new Promise((r) => chrome.once('exit', r))
chrome.kill()
await exited
await server.close()
rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
process.exit(failed ? 1 : 0)
