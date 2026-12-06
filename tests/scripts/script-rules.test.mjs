// Webflow script rules (Stephen, 6 Dec 2026). Scans the bundle source in src/ and fails on:
//   1. style.display assignments: toggle a class instead.
//   2. document.readyState or onLayoutReady: modules already run inside Webflow.push.
//   3. hover listeners (mouseenter, mouseleave, mouseover, mouseout, pointerenter, pointerleave, :hover in JS):
//      use CSS :hover, unless the same line or the line above has a "css-impossible: <reason>" comment.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = new URL('../..', import.meta.url).pathname
const SOURCE_DIRECTORY = join(ROOT, 'src')

// Existing code kept as it is for now. Each entry matches one line by file and text; the note says why.
const ALLOWLIST = [
  { file: 'src/utils/generalImageHover.ts', text: "addEventListener('mouseenter'", note: 'Plain image scale on hover, which CSS can do; this repo ships no CSS, so the move needs the rule added in Webflow first.' },
  { file: 'src/utils/generalImageHover.ts', text: "addEventListener('mouseleave'", note: 'Same module as above.' },
  { file: 'src/utils/worksCardHover.ts', text: "addEventListener('mouseenter'", note: 'Overlay fade, content slide and image scale on hover, which CSS can do; GSAP sets the start states inline, so the move needs Webflow CSS and removing those sets together.' },
  { file: 'src/utils/worksCardHover.ts', text: "addEventListener('mouseleave'", note: 'Same module as above.' },
  { file: 'src/utils/teamCardHover.ts', text: "addEventListener('mouseenter'", note: 'Description fade and image scale on hover, which CSS can do; GSAP sets the start state inline, so the move needs Webflow CSS first.' },
  { file: 'src/utils/teamCardHover.ts', text: "addEventListener('mouseleave'", note: 'Same module as above.' },
  { file: 'src/utils/buttonIconHover.ts', text: "addEventListener('mouseenter'", note: 'Button text roll and square spin on hover, which CSS can do once the duplicate label exists; the move needs Webflow CSS first.' },
  { file: 'src/utils/buttonIconHover.ts', text: "addEventListener('mouseleave'", note: 'Same module as above.' },
  { file: 'src/utils/buttonIconHover.ts', text: 'textEl.style.display', note: 'Layout of the label the script rebuilds for the hover roll; it never hides or shows anything.' },
  { file: 'src/utils/buttonIconHover.ts', text: 'original.style.display', note: 'Layout of a span the script creates.' },
  { file: 'src/utils/buttonIconHover.ts', text: 'clone.style.display', note: 'Layout of a span the script creates.' },
  { file: 'src/utils/navTheme.ts', text: 'toggleClone.style.display', note: 'Hides the menu button clone while the nav is open; a class toggle needs a matching class in Webflow that wins over the clone class, which is not confirmed.' },
  { file: 'src/utils/navTheme.ts', text: 'logoClone.style.display', note: 'Hides the logo clone while the nav is open; same open question as above.' },
  { file: 'src/utils/randomImagesFadeIn.ts', text: 'wrapper.style.display', note: 'Switches the process grid wrapper to block layout on desktop; it never hides anything, and the move needs a Webflow breakpoint style.' },
]

const HOVER_EVENTS = ['mouseenter', 'mouseleave', 'mouseover', 'mouseout', 'pointerenter', 'pointerleave']

const RULES = [
  {
    name: 'style.display',
    pattern: /\.style\.display\s*=(?!=)/,
    fix: 'toggle a class instead of setting style.display',
  },
  {
    name: 'readyState / onLayoutReady',
    pattern: /\bdocument\.readyState\b|\bonLayoutReady\b/,
    fix: 'remove the page-ready check; modules already run inside Webflow.push',
  },
  {
    name: 'hover listener',
    pattern: new RegExp(`['"\`](${HOVER_EVENTS.join('|')})['"\`]|\\bon(${HOVER_EVENTS.join('|')})\\b|:hover\\b`),
    skip: (line) => line.includes('removeEventListener'),
    exempt: (line, previous) => [line, previous].some((text) => /(\/\/|\/\*|\*)\s*css-impossible:\s*\S/.test(text)),
    fix: 'use CSS :hover, or add a "// css-impossible: <reason>" comment on this line or the line above',
  },
]

// Drops comments so prose like "no readyState checks" never counts. shortcut: a " //" inside a string is cut too.
const codeOf = (line) => {
  const trimmed = line.trim()
  if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return ''
  return line.replace(/\/\*.*?\*\//g, '').replace(/(^|[\s;,)}])\/\/.*$/, '$1')
}

export const scanSource = (file, source) => {
  const lines = source.split('\n')
  const findings = []
  lines.forEach((line, index) => {
    const code = codeOf(line)
    for (const rule of RULES) {
      if (!rule.pattern.test(code)) continue
      if (rule.skip?.(code)) continue
      if (rule.exempt?.(line, lines[index - 1] ?? '')) continue
      findings.push({ file, line: index + 1, text: line, rule: rule.name, fix: rule.fix })
    }
  })
  return findings
}

const sourceFiles = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(ts|js|mjs)$/.test(entry.name) && !entry.name.endsWith('.d.ts') ? [path] : []
  })

const allFindings = sourceFiles(SOURCE_DIRECTORY).flatMap((path) =>
  scanSource(relative(ROOT, path), readFileSync(path, 'utf8')),
)
const allowed = (finding) =>
  ALLOWLIST.some((entry) => entry.file === finding.file && finding.text.includes(entry.text))

test('scripts toggle classes, skip page-ready checks and leave hover to CSS', () => {
  const failures = allFindings.filter((finding) => !allowed(finding))
  assert.deepEqual(
    failures.map((finding) => `${finding.file}:${finding.line} ${finding.rule}: ${finding.fix}`),
    [],
  )
})

test('every allowlist entry still matches a line', () => {
  const stale = ALLOWLIST.filter(
    (entry) => !allFindings.some((finding) => finding.file === entry.file && finding.text.includes(entry.text)),
  )
  assert.deepEqual(stale.map((entry) => `${entry.file}: ${entry.text}`), [])
})

test('the scanner flags each rule and honours css-impossible comments', () => {
  const sample = [
    "el.style.display = 'none'",
    "if (el.style.display === 'none') return",
    "if (document.readyState === 'complete') run()",
    'Webflow.onLayoutReady(run)',
    "card.addEventListener('mouseenter', show)",
    "card.removeEventListener('mouseleave', hide)",
    '// css-impossible: the hover drives a photo elsewhere on the page',
    "card.addEventListener('pointerenter', show)",
    "if (el.matches(':hover')) show()",
    "card.addEventListener('mouseout', hide) // css-impossible: pauses a timer",
    '// no readyState checks and no mouseenter here',
  ].join('\n')
  assert.deepEqual(
    scanSource('sample.ts', sample).map((finding) => `${finding.line} ${finding.rule}`),
    ['1 style.display', '3 readyState / onLayoutReady', '4 readyState / onLayoutReady', '5 hover listener', '9 hover listener'],
  )
})
