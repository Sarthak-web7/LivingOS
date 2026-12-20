// The new tab's search box: reading input, Google's suggestions, and the ranked list. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildRows,
  classify,
  googleSearchUrl,
  matchHistory,
  parseGoogleSuggest,
  pushRecent,
  splitMatch,
  suggestUrl,
} from './omnibox.js'

test('plain words are a Google search', () => {
  assert.deepEqual(classify('ramen recipe'), { kind: 'query', text: 'ramen recipe' })
  assert.deepEqual(classify('  what is 2+2 '), { kind: 'query', text: 'what is 2+2' })
  assert.deepEqual(classify('cs50'), { kind: 'query', text: 'cs50' })
})

test('addresses are opened, with https added when missing', () => {
  assert.deepEqual(classify('github.com'), { kind: 'url', text: 'github.com', url: 'https://github.com/' })
  assert.deepEqual(classify('https://edx.org/learn'), { kind: 'url', text: 'https://edx.org/learn', url: 'https://edx.org/learn' })
  assert.deepEqual(classify('docs.google.com/document/d/1'), {
    kind: 'url',
    text: 'docs.google.com/document/d/1',
    url: 'https://docs.google.com/document/d/1',
  })
  assert.equal(classify('localhost:5173').url, 'http://localhost:5173/')
  assert.equal(classify('192.168.1.1').url, 'http://192.168.1.1/')
  assert.equal(classify('chrome://extensions').url, 'chrome://extensions')
})

test('a sentence with a dot in it is still a search', () => {
  assert.equal(classify('what is node.js').kind, 'query')
  assert.equal(classify('1.5 hours in minutes').kind, 'query')
  assert.equal(classify('e.g').kind, 'query')
})

test('a leading + is an ordinary search: tasks are added from the schedule', () => {
  assert.deepEqual(classify('+ physics notes 45m'), { kind: 'query', text: '+ physics notes 45m' })
  assert.equal(classify('').kind, 'empty')
  assert.equal(classify('   ').kind, 'empty')
})

test('search and suggestion URLs are encoded', () => {
  assert.equal(googleSearchUrl('c++ & rust'), 'https://www.google.com/search?q=c%2B%2B%20%26%20rust')
  assert.match(suggestUrl('café'), /^https:\/\/suggestqueries\.google\.com\/complete\/search\?client=chrome&.*q=caf%C3%A9$/)
})

test("Google's chrome-style response becomes queries and addresses", () => {
  const raw = [
    'you',
    ['youtube', 'https://www.youtube.com/', 'you are my sunshine', 'YOU'],
    ['', 'YouTube', '', ''],
    [],
    { 'google:suggesttype': ['QUERY', 'NAVIGATION', 'QUERY', 'QUERY'] },
  ]
  assert.deepEqual(parseGoogleSuggest(raw), [
    { kind: 'query', text: 'youtube' },
    { kind: 'url', text: 'YouTube', url: 'https://www.youtube.com/' },
    { kind: 'query', text: 'you are my sunshine' },
    { kind: 'query', text: 'YOU' },
  ])
  assert.deepEqual(parseGoogleSuggest(['yo', ['http://youtube.com/activate'], [''], [], { 'google:suggesttype': ['NAVIGATION'] }]), [
    { kind: 'url', text: 'youtube.com/activate', url: 'http://youtube.com/activate' },
  ])
  assert.deepEqual(parseGoogleSuggest(null), [])
  assert.deepEqual(parseGoogleSuggest(['x']), [])
})

test('the typed part stays plain and the completion is bold, like Google', () => {
  assert.deepEqual(splitMatch('ramen recipes', 'Ramen'), [
    { text: 'ramen', bold: false },
    { text: ' recipes', bold: true },
  ])
  assert.deepEqual(splitMatch('best ramen', 'ramen'), [{ text: 'best ramen', bold: false }])
  assert.deepEqual(splitMatch('ramen', 'ramen'), [{ text: 'ramen', bold: false }])
})

test('history: sites you typed and visit often come first, one row per page', () => {
  const items = [
    { url: 'https://www.youtube.com/watch?v=1', title: 'A video', visitCount: 40, typedCount: 0 },
    { url: 'https://github.com/', title: 'GitHub', visitCount: 30, typedCount: 12 },
    { url: 'https://gist.github.com/', title: 'Gists', visitCount: 2, typedCount: 0 },
    { url: 'https://example.com/git-guide', title: 'Learn git', visitCount: 5, typedCount: 0 },
    { url: 'https://github.com/', title: 'GitHub', visitCount: 30, typedCount: 12 },
    { url: 'chrome://history/', title: 'History', visitCount: 99, typedCount: 9 },
  ]
  const rows = matchHistory(items, 'git')
  assert.deepEqual(
    rows.map((r) => r.url),
    ['https://github.com/', 'https://gist.github.com/', 'https://example.com/git-guide'],
  )
  assert.equal(rows[0].kind, 'url')
  assert.equal(rows[0].text, 'GitHub')
  assert.equal(rows[0].source, 'history')
})

test('rows: what you typed first, then your sites, then Google, then tasks', () => {
  const rows = buildRows({
    input: 'phy',
    history: [{ kind: 'url', text: 'PhysicsWallah', url: 'https://pw.live/', source: 'history' }],
    google: [
      { kind: 'query', text: 'physics' },
      { kind: 'query', text: 'phy' },
      { kind: 'url', text: 'pw.live', url: 'https://pw.live/' },
      { kind: 'query', text: 'physics wallah' },
    ],
    tasks: [
      { id: 't1', title: 'Physics lab report', done: false },
      { id: 't2', title: 'Math sheet', done: false },
      { id: 't3', title: 'Physics notes', done: true },
    ],
    gated: [],
  })
  assert.deepEqual(
    rows.map((r) => [r.kind, r.text]),
    [
      ['query', 'phy'],
      ['url', 'PhysicsWallah'],
      ['query', 'physics'],
      ['query', 'physics wallah'],
      ['task', 'Physics lab report'],
    ],
  )
})

test('an address goes first as "open", and sites on your list are marked', () => {
  const rows = buildRows({
    input: 'youtube.com',
    history: [],
    google: [{ kind: 'url', text: 'YouTube', url: 'https://www.youtube.com/' }],
    tasks: [],
    gated: ['youtube.com', 'instagram.com'],
  })
  assert.equal(rows[0].kind, 'url')
  assert.equal(rows[0].url, 'https://youtube.com/')
  assert.equal(rows[0].gated, true)
  assert.equal(rows.length, 1, 'the same site from Google is not repeated')
})

test('a + line searches like any other text', () => {
  const rows = buildRows({ input: '+ read chapter 4 tomorrow', history: [], google: [{ kind: 'query', text: 'x' }], tasks: [], gated: [] })
  assert.deepEqual(rows.map((r) => r.kind), ['query', 'query'])
  assert.equal(rows.some((r) => r.kind === 'add'), false)
})

test('pages of LivingOS can be reached by name', () => {
  const rows = buildRows({ input: 'sett', history: [], google: [], tasks: [], gated: [] })
  assert.deepEqual(rows.find((r) => r.kind === 'page'), { kind: 'page', text: 'Settings', route: '/settings' })
})

test('the day planner can be reached by typing plan', () => {
  const rows = buildRows({ input: 'plan', history: [], google: [], tasks: [], gated: [] })
  assert.deepEqual(rows.find((r) => r.kind === 'page'), { kind: 'page', text: 'Plan your day', route: '/plan' })
})

test('the list never runs past eight rows', () => {
  const google = Array.from({ length: 12 }, (_, i) => ({ kind: 'query', text: `a${i}` }))
  assert.equal(buildRows({ input: 'a', history: [], google, tasks: [], gated: [] }).length, 8)
})

test('recent searches: newest first, no repeats, at most eight', () => {
  let recent = []
  for (const q of ['a', 'b', 'c', 'a', 'd', 'e', 'f', 'g', 'h', 'i']) recent = pushRecent(recent, q)
  assert.deepEqual(recent, ['i', 'h', 'g', 'f', 'e', 'd', 'a', 'c'])
  assert.deepEqual(pushRecent(['x'], '  '), ['x'])
})
