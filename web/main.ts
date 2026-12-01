import { parse, validateBlock, formatParseError, formatValidationErrors, renderSvg, renderText, computeStats, estimateSize } from '../src/index.js'
import type { ChartStyle, Pattern, TextStyle } from '../src/index.js'
import sample from '../examples/cast-on-inline.knit?raw'
import { highlightHtml } from './highlight.js'

type Locale = 'ko' | 'en'

type Labels = {
  readonly chart: string
  readonly standard: string
  readonly fabric: string
  readonly zoom: string
  readonly language: string
  readonly format: string
  readonly prose: string
  readonly short: string
  readonly download: string
  readonly print: string
  readonly share: string
  readonly copied: string
  readonly pattern: string
  readonly valid: (stitches: number, rows: number) => string
  readonly size: (width: number, height: number, unit: string) => string
}
type TextLabel = Exclude<keyof Labels, 'valid' | 'size' | 'copied'>

const LABELS: Record<Locale, Labels> = {
  ko: {
    chart: '차트',
    standard: '표준',
    fabric: '편물',
    zoom: '크기',
    language: '언어',
    format: '글',
    prose: '줄글',
    short: '약식',
    download: 'SVG 저장',
    print: '인쇄 / PDF',
    share: '링크 복사',
    copied: '복사됨',
    pattern: '패턴',
    valid: (stitches, rows) => `✓ 패턴이 유효합니다 (${stitches}코, ${rows}행)`,
    size: (w, h, unit) => ` · 예상 크기 ${w} × ${h} ${unit}`,
  },
  en: {
    chart: 'Chart',
    standard: 'Standard',
    fabric: 'Fabric',
    zoom: 'Size',
    language: 'Language',
    format: 'Text',
    prose: 'Prose',
    short: 'Short',
    download: 'Save SVG',
    print: 'Print / PDF',
    share: 'Copy link',
    copied: 'Copied',
    pattern: 'Pattern',
    valid: (stitches, rows) => `✓ Pattern is valid (${stitches} sts, ${rows} rows)`,
    size: (w, h, unit) => ` · about ${w} × ${h} ${unit}`,
  },
}

function applyLabels(locale: Locale): void {
  const labels = LABELS[locale]
  document.documentElement.lang = locale
  for (const el of document.querySelectorAll<HTMLElement>('[data-label]')) {
    el.textContent = labels[el.dataset.label as TextLabel]
  }
  source.setAttribute('aria-label', labels.pattern)
}

const source = document.querySelector<HTMLTextAreaElement>('#source')!
const backdrop = document.querySelector<HTMLPreElement>('#backdrop')!
const style = document.querySelector<HTMLSelectElement>('#style')!
const localeSelect = document.querySelector<HTMLSelectElement>('#locale')!
const zoom = document.querySelector<HTMLSelectElement>('#zoom')!
const status = document.querySelector<HTMLParagraphElement>('#status')!
const chart = document.querySelector<HTMLDivElement>('#chart')!
const format = document.querySelector<HTMLSelectElement>('#format')!
const text = document.querySelector<HTMLPreElement>('#text')!
const download = document.querySelector<HTMLButtonElement>('#download')!

const HASH_KEY = '#p='

function encodePattern(text: string): string {
  let binary = ''
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodePattern(code: string): string | null {
  try {
    const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)))
  } catch {
    return null
  }
}

async function copyLink(button: HTMLButtonElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(location.href)
    button.textContent = LABELS[localeSelect.value as Locale].copied
    setTimeout(() => applyLabels(localeSelect.value as Locale), 1500)
  } catch {
    // Clipboard can be blocked; the address bar already holds the link.
  }
}

let lastChart: { readonly svg: string; readonly name: string } | null = null

function saveChart(): void {
  if (!lastChart) return
  const url = URL.createObjectURL(new Blob([lastChart.svg], { type: 'image/svg+xml' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${lastChart.name.replace(/[\\/:*?"<>|]/g, '_')}.svg`
  a.click()
  URL.revokeObjectURL(url)
}

function showStatus(kind: 'ok' | 'error', text: string): void {
  status.className = kind
  status.textContent = text
}

function drawEditor(errorRows: ReadonlySet<number>): void {
  // The trailing newline keeps an empty last line as tall as the textarea's.
  backdrop.innerHTML = highlightHtml(source.value, errorRows) + '\n'
  source.style.height = 'auto'
  source.style.height = `${source.scrollHeight}px`
}

function update(): void {
  const locale = localeSelect.value as Locale
  applyLabels(locale)
  history.replaceState(null, '', HASH_KEY + encodePattern(source.value))
  drawEditor(new Set())
  const parsed = parse(source.value)
  if (!parsed.ok) {
    showStatus('error', formatParseError(parsed.error, locale))
    chart.replaceChildren()
    lastChart = null
    download.disabled = true
    text.textContent = ''
    return
  }
  if (parsed.value.kind !== 'block') return
  const block = parsed.value as Pattern & { kind: 'block' }

  const valid = validateBlock(block)
  if (valid.ok) {
    const rows = computeStats(block).totalRows
    const size = estimateSize(block)
    showStatus('ok', LABELS[locale].valid(block.castOn, rows) + (size ? LABELS[locale].size(size.width, size.height, size.unit) : ''))
  } else {
    showStatus('error', formatValidationErrors(valid.error, locale))
    drawEditor(new Set(valid.error.map((e) => (e.kind === 'insufficient-stitches' ? e.location.row : e.row))))
  }

  // The SVG only contains renderer-generated markup and numbers, never pattern text.
  const svgMarkup = renderSvg(block, style.value as ChartStyle)
  lastChart = { svg: svgMarkup, name: block.metadata?.name || 'knitt-chart' }
  document.title = block.metadata?.name ? `${block.metadata.name} · Knitt` : 'Knitt Editor'
  document.querySelector('#print-title')!.textContent = block.metadata?.name ?? ''
  download.disabled = false
  chart.innerHTML = svgMarkup
  const svg = chart.querySelector('svg')
  if (svg) {
    svg.setAttribute('width', String(Number(svg.getAttribute('width')) * Number(zoom.value)))
    svg.setAttribute('height', String(Number(svg.getAttribute('height')) * Number(zoom.value)))
  }
  text.textContent = renderText(block, locale, format.value as TextStyle)
}

function loadFromHash(): void {
  source.value = (location.hash.startsWith(HASH_KEY) && decodePattern(location.hash.slice(HASH_KEY.length))) || sample
  update()
}
for (const el of [source, style, zoom, format, localeSelect]) el.addEventListener('input', update)
download.addEventListener('click', saveChart)
document.querySelector('#print')!.addEventListener('click', () => window.print())
const share = document.querySelector<HTMLButtonElement>('#share')!
share.addEventListener('click', () => void copyLink(share))
window.addEventListener('hashchange', loadFromHash)
loadFromHash()
