import { parse, validateBlock, formatParseError, formatValidationErrors, renderSvg, renderText, computeStats } from '../src/index.js'
import type { ChartStyle, Pattern } from '../src/index.js'
import sample from '../examples/cast-on-inline.knit?raw'

type Locale = 'ko' | 'en'

const source = document.querySelector<HTMLTextAreaElement>('#source')!
const style = document.querySelector<HTMLSelectElement>('#style')!
const localeSelect = document.querySelector<HTMLSelectElement>('#locale')!
const zoom = document.querySelector<HTMLSelectElement>('#zoom')!
const status = document.querySelector<HTMLParagraphElement>('#status')!
const chart = document.querySelector<HTMLDivElement>('#chart')!
const prose = document.querySelector<HTMLPreElement>('#prose')!

function showStatus(kind: 'ok' | 'error', text: string): void {
  status.className = kind
  status.textContent = text
}

function update(): void {
  const locale = localeSelect.value as Locale
  const parsed = parse(source.value)
  if (!parsed.ok) {
    showStatus('error', formatParseError(parsed.error, locale))
    chart.replaceChildren()
    prose.textContent = ''
    return
  }
  if (parsed.value.kind !== 'block') return
  const block = parsed.value as Pattern & { kind: 'block' }

  const valid = validateBlock(block)
  if (valid.ok) {
    const rows = computeStats(block).totalRows
    showStatus('ok', locale === 'ko' ? `✓ 패턴이 유효합니다 (${block.castOn}코, ${rows}행)` : `✓ Pattern is valid (${block.castOn} sts, ${rows} rows)`)
  } else {
    showStatus('error', formatValidationErrors(valid.error, locale))
  }

  // The SVG only contains renderer-generated markup and numbers, never pattern text.
  chart.innerHTML = renderSvg(block, style.value as ChartStyle)
  const svg = chart.querySelector('svg')
  if (svg) {
    svg.setAttribute('width', String(Number(svg.getAttribute('width')) * Number(zoom.value)))
    svg.setAttribute('height', String(Number(svg.getAttribute('height')) * Number(zoom.value)))
  }
  prose.textContent = renderText(block, locale, 'prose')
}

source.value = sample
for (const el of [source, style, zoom, localeSelect]) el.addEventListener('input', update)
update()
