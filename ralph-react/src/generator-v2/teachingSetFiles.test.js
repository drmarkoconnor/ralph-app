import assert from 'node:assert/strict'
import test from 'node:test'
import { boardToExportShape, createDeck, DEFAULT_ACOL_SETTINGS } from './generatorV2Engine.js'
import { serializeDealer4Board } from '../pbn/dealer4.js'
import { importPbnSet, MAX_SET_FILE_BYTES, parseTeachingSet, revisedPbnFilename, serializeTeachingSet } from './teachingSetFiles.js'

const seats = ['N', 'E', 'S', 'W']
const suits = ['S', 'H', 'D', 'C']
const deck = createDeck()
const hands = Object.fromEntries(seats.map((seat, index) => [seat, deck.slice(index * 13, index * 13 + 13)]))
const shapeHands = Object.fromEntries(seats.map((seat) => [seat, Object.fromEntries(suits.map((suit) => [suit, hands[seat].filter((card) => card.suitKey === suit).map((card) => card.rank === '10' ? 'T' : card.rank)]))]))

function pbn(number = 17, changes = {}) {
	return serializeDealer4Board({ event: 'Class archive', site: 'Bristol', date: '2026.10.18', board: number, dealer: 'W', vul: 'NS', dealPrefix: 'E', hands: shapeHands, ...changes })
}

test('PBN import rotates from its actual deal prefix and preserves board order and metadata', () => {
	const result = importPbnSet(pbn(17) + pbn(4, { dealer: 'E', vul: 'All', event: 'Second session', date: '????.??.??' }), { filename: 'class.pbn' })
	assert.deepEqual(result.boards.map((board) => board.number), [17, 4])
	assert.equal(result.boards[0].dealer, 'W')
	assert.equal(result.boards[0].vul, 'NS')
	assert.deepEqual(result.boards[0].hands, Object.fromEntries(seats.map((seat) => [seat, [...hands[seat]].reverse()])))
	assert.equal(result.boards[0].hands.N.find((card) => card.rank === '10').label, '10S')
	assert.equal(result.boards[1].sourceMeta.event, 'Second session')
	assert.equal(result.boards[1].sourceMeta.date, '????.??.??')
	assert.equal(result.boards[0].sourceFilename, 'class.pbn')
	assert.equal(result.boards[0].topicId, 'imported_pbn')
	assert.equal(result.boards[0].dealPrefix, 'E')
	assert.equal(result.boards[0].keep, true)
	assert.equal(result.meta.site, 'Bristol')
})

test('an untouched imported Dealer4 set exports with identical metadata and seated deals', () => {
	const original = pbn(17) + pbn(4, { dealer: 'E', vul: 'All', event: 'Second session', date: '????.??.??' })
	const imported = importPbnSet(original)
	const exported = imported.boards.map((board) => serializeDealer4Board(boardToExportShape(board, { event: 'Different UI event', site: 'Different site', date: '2026.11.29' }))).join('')
	assert.equal(exported, original)
})

test('rich export retains imported auction start, notes and contract/declarer', () => {
	const board = importPbnSet(pbn() + '[Contract "3NTX"]\n[Declarer "S"]\n[Auction "N"]\n1NT P 3NT X P P P\n[Note "1:Discuss the double."]').boards[0]
	const shape = boardToExportShape(board, {})
	assert.equal(shape.auctionStart, 'N')
	assert.deepEqual(shape.contract, { level: 3, strain: 'NT', dbl: 'X' })
	assert.equal(shape.declarer, 'S')
	assert.deepEqual(shape.notes, ['Discuss the double.'])
})

test('imported scoring aliases work in the Player shape while original source text survives saving', () => {
	for (const [source, expected] of [['IMP', 'IMPs'], ['IMPs', 'IMPs'], ['MP', 'MPs'], ['MPs', 'MPs'], ['Rubber', undefined]]) {
		const imported = importPbnSet(pbn() + `[Scoring "${source}"]\n`)
		const board = parseTeachingSet(serializeTeachingSet(imported)).boards[0]
		assert.equal(boardToExportShape(board, { scoring: 'MPs' }).ext.scoring, expected)
		assert.equal(board.sourceMeta.scoring, source)
		assert.ok(board.pbnTags.some((tag) => tag.name === 'Scoring' && tag.value === source))
	}
})

test('missing and invalid required board details fail rather than silently changing the deal', () => {
	for (const tag of ['Board', 'Dealer', 'Vulnerable', 'Deal']) assert.throws(() => importPbnSet(pbn().replace(new RegExp(`\\[${tag} "[^"\\r\\n]*"\\]\\r\\n`), '')), /required|No boards/)
	assert.throws(() => importPbnSet(pbn().replace('[Dealer "W"]', '[Dealer "?"]')), /dealer must be/)
	assert.throws(() => importPbnSet(pbn().replace('[Vulnerable "NS"]', '[Vulnerable "???"]')), /vulnerability/)
	assert.throws(() => importPbnSet(pbn().replace('[Board "17"]', '[Board "1.5"]')), /positive whole/)
	assert.throws(() => importPbnSet(pbn() + pbn()), /appears more than once/)
})

test('invalid cards anywhere reject the entire PBN set', () => {
	assert.throws(() => importPbnSet(pbn() + pbn(18).replace('AKQJT98765432', 'AKQJT9876543A')), /duplicate/)
	assert.throws(() => importPbnSet(pbn().replace('AKQJT98765432', 'AKQJT9876543')), /exactly 13/)
	assert.throws(() => importPbnSet(pbn().replace('AKQJT98765432', 'AKQJ1098765432')), /invalid card rank/)
	assert.throws(() => importPbnSet(pbn().replace('E:', 'X:')), /Deal must start/)
})

test('BOM, CRLF, conventional vulnerability aliases and explicit voids are accepted', () => {
	const text = '\uFEFF' + pbn().replace('[Vulnerable "NS"]', '[Vulnerable "Both"]').replace('AKQJT98765432...', 'AKQJT98765432.-.-.-')
	const result = importPbnSet(text)
	assert.equal(result.boards[0].vul, 'All')
	assert.equal(result.boards[0].hands.N.length, 13)
})

test('auctions keep their actual calls without manufacturing final passes', () => {
	const result = importPbnSet(pbn() + '[Auction "W"]\n1C Pass 1H *\n')
	assert.equal(result.boards[0].auctionText, '1C P 1H')
	assert.deepEqual(result.boards[0].auction, ['1C', 'P', '1H'])
	assert.equal(result.boards[0].auctionStart, 'W')
	assert.throws(() => importPbnSet(pbn() + '[Auction "W"]\n1C BANANA'), /not supported/)
	assert.equal(importPbnSet(pbn() + '[Auction "W"]\nAP').boards[0].auctionText, 'P P P P')
	assert.equal(importPbnSet(pbn() + '[Auction "W"]\n1C P AP').boards[0].auctionText, '1C P P P')
})

test('a different auction start is preserved and flagged for teaching review', () => {
	const board = importPbnSet(pbn() + '[Auction "N"]\n1C P P P').boards[0]
	assert.equal(board.dealer, 'W')
	assert.equal(board.auctionStart, 'N')
	assert.equal(board.needsTeachingReview, true)
	assert.match(board.teachingReviewReason, /starts at N/)
})

test('notes, contracts and source annotations remain available without treating play as current', () => {
	const text = pbn() + '[Contract "3NT"]\n[Declarer "S"]\n[Auction "W"]\n1NT =1= $2 P 3NT P P P\n[Note "1:Keep {this} and \\"quoted\\" text."]\n[Note "2:Second note"]\n{A source comment}\n; A line comment\n[Play "W"]\nS2 S3 S4 S5\n'
	const result = importPbnSet(text)
	const board = result.boards[0]
	assert.equal(board.importedContract, '3NT')
	assert.equal(board.importedDeclarer, 'S')
	assert.equal(board.notes, 'Keep {this} and "quoted" text.\n\nSecond note')
	assert.ok(board.pbnAnnotations.includes('A source comment'))
	assert.ok(board.pbnAnnotations.includes('A line comment'))
	assert.ok(board.pbnAnnotations.includes('S2 S3 S4 S5'))
	assert.equal(board.play, undefined)
	assert.match(result.warnings.join(' '), /source references/)
})

test('teaching-set files round-trip unkept boards, notes, grades, metadata, order and settings', () => {
	const imported = importPbnSet(pbn(17) + pbn(4))
	const snapshot = {
		...imported, sourceFilename: 'Class.pbn', presetId: 'stayman', count: 8, startBoard: 17,
		dealerMode: 'fixed', dealerSeat: 'E', auctionMode: 'suggest', dealer4Mode: true, showHints: false,
		acolSettings: { ...DEFAULT_ACOL_SETTINGS, profile: 'custom', oneNtMin: 13, oneNtMax: 15 },
		constraints: { hcpRanges: Object.fromEntries(seats.map((seat) => [seat, { min: 0, max: 37 }])), nsMin: 10, nsMax: 40, ewMin: 0, ewMax: 30 },
	}
	Object.assign(snapshot.boards[0], { difficulty: 'moderate', originalNumber: 2, originalOrder: 1, teachingPlanActive: true, notes: 'Keep this teaching note.', needsTeachingReview: true, teachingReviewReason: 'Cards edited.' })
	snapshot.boards[1].keep = false
	snapshot.boards[0].doubleDummy = { status: 'ready', table: {} }
	const before = structuredClone(snapshot)
	const restored = parseTeachingSet(serializeTeachingSet(snapshot))
	assert.deepEqual(snapshot, before, 'saving must not mutate the working set')
	const expected = structuredClone(before)
	delete expected.boards[0].doubleDummy
	assert.deepEqual(restored, expected)
	assert.equal(JSON.parse(serializeTeachingSet(snapshot)).format, 'ralph-teaching-set')
})

test('saved files have no autosave age limit and ignore unknown transient state', () => {
	const snapshot = { ...importPbnSet(pbn()), savedAt: 1, selectedCard: 'AS', pdfBusy: true }
	const restored = parseTeachingSet(serializeTeachingSet(snapshot))
	assert.equal(restored.boards.length, 1)
	assert.equal(restored.savedAt, undefined)
	assert.equal(restored.pdfBusy, undefined)
})

test('teaching-set validation rejects invalid hands and ambiguous board identities', () => {
	const snapshot = importPbnSet(pbn(17) + pbn(4))
	const original = structuredClone(snapshot)
	snapshot.boards[1].hands.N[0] = { ...snapshot.boards[1].hands.E[0] }
	assert.throws(() => serializeTeachingSet(snapshot), /duplicate/)
	const duplicate = structuredClone(original)
	duplicate.boards[1].id = duplicate.boards[0].id
	assert.throws(() => serializeTeachingSet(duplicate), /duplicate board IDs/)
	duplicate.boards[1].id = 'other'
	duplicate.boards[1].number = duplicate.boards[0].number
	assert.throws(() => serializeTeachingSet(duplicate), /duplicate board numbers/)
	const invalid = structuredClone(original)
	invalid.boards[0].notes = { text: 'not plain text' }
	assert.throws(() => serializeTeachingSet(invalid), /notes must be text/)
})

test('teaching-set signatures, future versions, malformed JSON and oversized input fail clearly', () => {
	assert.throws(() => parseTeachingSet('not json'), /not valid JSON/)
	assert.throws(() => parseTeachingSet('{"format":"something-else","version":1}'), /Ralph teaching-set/)
	assert.throws(() => parseTeachingSet('{"format":"ralph-teaching-set","version":2}'), /version is not supported/)
	assert.throws(() => parseTeachingSet('x'.repeat(MAX_SET_FILE_BYTES + 1)), /10 MB/)
	assert.throws(() => importPbnSet('{unfinished'), /unfinished/)
	assert.throws(() => importPbnSet(''), /No boards/)
})

test('teaching files cannot bypass auction review or supply invalid source seats and settings', () => {
	const snapshot = importPbnSet(pbn() + '[Auction "N"]\n1C P P P')
	const file = JSON.parse(serializeTeachingSet(snapshot))
	file.snapshot.boards[0].needsTeachingReview = false
	file.snapshot.boards[0].teachingReviewReason = ''
	assert.equal(parseTeachingSet(JSON.stringify(file)).boards[0].needsTeachingReview, true)
	for (const key of ['dealPrefix', 'auctionStart', 'importedDeclarer']) {
		const invalid = structuredClone(file)
		invalid.snapshot.boards[0][key] = '?'
		assert.throws(() => parseTeachingSet(JSON.stringify(invalid)), /must be N, E, S or W/)
	}
	const invalid = structuredClone(file)
	invalid.snapshot.boards[0].importedContract = '8NT'
	assert.throws(() => parseTeachingSet(JSON.stringify(invalid)), /invalid recorded contract/)
	invalid.snapshot.boards[0].importedContract = '3NT'
	invalid.snapshot.acolSettings = { oneNtMin: 'twenty' }
	assert.throws(() => parseTeachingSet(JSON.stringify(invalid)), /ACOL setting/)
	delete invalid.snapshot.acolSettings
	invalid.snapshot.constraints = { hcpRanges: { N: 'bad range' } }
	assert.throws(() => parseTeachingSet(JSON.stringify(invalid)), /N point range must be an object/)
})

test('untrusted keys are not merged into the imported application state', () => {
	const file = JSON.parse(serializeTeachingSet(importPbnSet(pbn())))
	file.snapshot = JSON.parse(JSON.stringify(file.snapshot).replace('"boards":', '"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"boards":'))
	const restored = parseTeachingSet(JSON.stringify(file))
	assert.equal(Object.hasOwn(restored, '__proto__'), false)
	assert.equal(Object.hasOwn(restored, 'constructor'), false)
	assert.equal({}.polluted, undefined)
})

test('revised exports use a distinct safe filename for PBN and teaching-set sources', () => {
	assert.equal(revisedPbnFilename('Friday class.pbn', '20261129'), 'Friday class-revised.pbn')
	assert.equal(revisedPbnFilename('Friday class.ralph.json'), 'Friday class-revised.pbn')
	assert.equal(revisedPbnFilename('/some/path/Friday.pbn'), 'Friday-revised.pbn')
	assert.equal(revisedPbnFilename('Friday-revised.pbn'), 'Friday-revised-revised.pbn')
	assert.equal(revisedPbnFilename('', '2026-11-29'), 'bbc-generator2-20261129-revised.pbn')
})
