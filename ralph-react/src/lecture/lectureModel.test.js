import assert from 'node:assert/strict'
import test from 'node:test'
import {
	SEATS, SUITS, cardFromCode, handsFromCodes, validateLecture, serializeLecture,
	parseLecture, createSession, playLectureCard, undoLectureCard, captureTeachingPoint, isExploring,
} from './lectureModel.js'

function example(changes = {}) {
	return {
		id: 'finesse', title: 'A two-trick example', kind: 'position',
		hands: { N: ['SA', 'SQ'], E: ['SK', 'S3'], S: ['S2', 'H2'], W: ['SJ', 'H3'] },
		leader: 'S', trump: null, declarer: 'S', contract: '',
		points: [{ id: 'start', title: 'Choose a card', caption: 'Discuss the lead.', plays: [], visibleSeats: ['N', 'S'], focusSuit: 'Spades', highlightCards: ['SQ'] }],
		...changes,
	}
}

function lecture(examples = [example()]) {
	return { format: 'ralph-lecture', version: 1, id: 'lecture', title: 'A short lecture', examples }
}

const firstTrick = [{ seat: 'S', cardId: 'S2' }, { seat: 'W', cardId: 'SJ' }, { seat: 'N', cardId: 'SQ' }, { seat: 'E', cardId: 'SK' }]

function playMoves(board, moves, session = createSession(board)) {
	return moves.reduce((state, move) => playLectureCard(board, state, move.seat, move.cardId), session)
}

test('cards have stable canonical IDs and independent hands', () => {
	assert.deepEqual(SEATS, ['N', 'E', 'S', 'W'])
	assert.deepEqual(SUITS, ['Spades', 'Hearts', 'Diamonds', 'Clubs'])
	assert.deepEqual(cardFromCode(' st '), { id: 'ST', rank: '10', suit: 'Spades', suitKey: 'S' })
	assert.throws(() => cardFromCode('S10'), /Invalid card/)
	const source = example()
	const cards = handsFromCodes(source.hands)
	cards.N.pop()
	assert.equal(source.hands.N.length, 2)
	assert.throws(() => handsFromCodes({ ...source.hands, E: ['SA', 'S3'] }), /duplicates/)
})

test('teacher manually controls all four seats; complete tricks wait without automation', () => {
	const board = example()
	const before = structuredClone(board)
	const start = createSession(board)
	const session = playMoves(board, firstTrick, start)
	assert.equal(start.plays.length, 0)
	assert.equal(start.play.remaining.S.length, 2)
	assert.equal(session.plays.length, 4)
	assert.equal(session.play.trick.length, 4)
	assert.equal(session.play.trickComplete, true)
	assert.equal(session.play.turnSeat, 'E')
	assert.equal(session.lastWinner, 'E')
	assert.equal(session.play.tricksDef, 1)
	assert.deepEqual(board, before)
	const next = playLectureCard(board, session, 'E', 'S3')
	assert.equal(next.play.trick.length, 1)
	assert.equal(session.play.trick.length, 4)
})

test('turn, card ownership and follow-suit rules remain enforced', () => {
	const board = example()
	const start = createSession(board)
	assert.throws(() => playLectureCard(board, start, 'N', 'SA'), /Not your turn/)
	assert.throws(() => playLectureCard(board, start, 'S', 'SA'), /Card not in hand/)
	const led = playLectureCard(board, start, 'S', 'S2')
	assert.throws(() => playLectureCard(board, led, 'W', 'H3'), /Must follow suit/)
	assert.equal(led.plays.length, 1)
})

test('checkpoint capture and restoration include exact play, reveals, focus and highlights', () => {
	const board = example()
	const session = { ...playMoves(board, firstTrick), visibleSeats: ['N', 'E', 'S', 'W'], focusSuit: null, highlightCards: ['SK', 'SA'] }
	const point = captureTeachingPoint(session, { id: 'outcome', title: 'Reveal the result', caption: 'The defence wins this trick.' })
	const prepared = { ...board, points: [...board.points, point] }
	const restored = createSession(prepared, 1)
	assert.deepEqual(restored, { ...session, pointIndex: 1 })
	assert.equal(isExploring(prepared, restored), false)
	assert.equal(isExploring(prepared, { ...restored, visibleSeats: ['N', 'S'] }), true)
	assert.equal(isExploring(board, session), true)
	assert.deepEqual(createSession(prepared, 0), createSession(board))
	point.highlightCards.pop()
	point.plays[0].cardId = 'H2'
	assert.deepEqual(session.highlightCards, ['SK', 'SA'])
	assert.equal(session.plays[0].cardId, 'S2')
})

test('undo restores the exact earlier position and retains the current presentation view', () => {
	const board = example()
	const three = playMoves(board, firstTrick.slice(0, 3))
	const four = { ...playMoves(board, firstTrick), visibleSeats: ['W'], focusSuit: 'Hearts', highlightCards: ['H3'] }
	const undone = undoLectureCard(board, four)
	assert.deepEqual(undone.play, three.play)
	assert.deepEqual(undone.plays, three.plays)
	assert.equal(undone.lastWinner, null)
	assert.deepEqual(undone.visibleSeats, ['W'])
	assert.equal(undone.focusSuit, 'Hearts')
	assert.deepEqual(undone.highlightCards, ['H3'])
	assert.deepEqual(undoLectureCard(board, createSession(board)), createSession(board))
})

test('variations and restored points cannot modify the original lesson', () => {
	const original = lecture()
	const before = structuredClone(original)
	const copy = parseLecture(serializeLecture(original))
	const variant = { ...copy.examples[0], id: 'other-honour', hands: { ...copy.examples[0].hands, W: ['SK', 'H3'], E: ['SJ', 'S3'] } }
	const validated = validateLecture({ ...copy, examples: [...copy.examples, variant] })
	const session = createSession(validated.examples[1])
	session.play.remaining.N.pop()
	session.visibleSeats.push('E')
	assert.deepEqual(original, before)
	assert.equal(validated.examples[0].hands.E[0], 'SK')
	assert.equal(validated.examples[1].hands.E[0], 'SJ')
	assert.equal(createSession(validated.examples[1]).play.remaining.N.length, 2)
})

test('all 52 cards are required for a deal; positions require equal remaining hand sizes', () => {
	assert.throws(() => validateLecture(lecture([example({ kind: 'deal' })])), /exactly 13/)
	assert.throws(() => validateLecture(lecture([example({ hands: { ...example().hands, S: ['S2'] } })])), /same number/)
	const ranks = [...'AKQJT98765432']
	const hands = Object.fromEntries(SEATS.map((seat, index) => [seat, ranks.map((rank) => `${'SHDC'[index]}${rank}`)]))
	const deal = example({ kind: 'deal', hands, points: [{ ...example().points[0], highlightCards: [] }] })
	assert.deepEqual(parseLecture(serializeLecture(lecture([deal]))).examples[0].hands, hands)
})

test('illustrations may omit cards and seats but never produce legal play or scoring', () => {
	const illustration = example({ kind: 'illustration', hands: { N: ['SA', 'SQ'], E: [], S: ['S2'], W: [] } })
	const session = createSession(illustration)
	assert.equal(session.play, null)
	assert.equal(session.lastWinner, null)
	assert.throws(() => playLectureCard(illustration, session, 'S', 'S2'), /Illustrations show selected cards/)
	const scripted = { ...illustration, points: [{ ...illustration.points[0], plays: [firstTrick[0]] }] }
	assert.throws(() => validateLecture(lecture([scripted])), /illustration cannot contain plays/)
	assert.throws(() => validateLecture(lecture([example({ kind: 'illustration', hands: { N: [], E: [], S: [], W: [] } })])), /at least one card/)
})

test('invalid saved histories are rejected before a lecture opens', () => {
	for (const plays of [
		[{ seat: 'N', cardId: 'SA' }],
		[firstTrick[0], { seat: 'W', cardId: 'H3' }],
		[...firstTrick, { seat: 'E', cardId: 'SK' }],
	]) {
		const invalid = lecture([example({ points: [{ ...example().points[0], plays }] })])
		assert.throws(() => parseLecture(JSON.stringify(invalid)), /Play \d+ is invalid/)
	}
	assert.throws(() => undoLectureCard(example(), { ...createSession(example()), plays: [{ seat: 'N', cardId: 'SA' }] }), /Not your turn/)
	assert.throws(() => createSession(example(), -1), /Choose a teaching point/)
	assert.throws(() => createSession(example(), 9), /Choose a teaching point/)
})

test('file validation rejects malformed, excessive or contradictory content', () => {
	assert.throws(() => parseLecture('<script>alert(1)</script>'), /not a valid JSON/)
	assert.throws(() => parseLecture(JSON.stringify({ ...lecture(), format: 'ralph-teaching-set' })), /Choose a Ralph lecture/)
	assert.throws(() => validateLecture({ ...lecture(), version: 2 }), /version is not supported/)
	assert.throws(() => parseLecture(' '.repeat(2 * 1024 * 1024 + 1)), /too large/)
	assert.throws(() => validateLecture({ ...lecture(), title: 'x'.repeat(161) }), /at most 160/)
	assert.throws(() => validateLecture(lecture(Array.from({ length: 65 }, (_, index) => example({ id: String(index) })))), /0–64|1–64/)
	assert.throws(() => validateLecture(lecture([example(), example()])), /Example IDs contains duplicates/)
	assert.throws(() => validateLecture(lecture([example({ points: [...example().points, ...example().points] })])), /Teaching-point IDs contains duplicates/)
	assert.throws(() => validateLecture(lecture([example({ contract: '4H', trump: null })])), /disagree/)
	assert.throws(() => validateLecture(lecture([example({ points: [{ ...example().points[0], highlightCards: ['CA'] }] })])), /not in this example/)
	assert.throws(() => validateLecture(lecture([example({ points: [{ ...example().points[0], visibleSeats: ['N', 'N'] }] })])), /duplicates/)
	assert.throws(() => validateLecture(lecture([example({ points: [{ ...example().points[0], focusSuit: 'NT' }] })])), /Focused suit/)
	assert.throws(() => validateLecture(lecture([example({ points: [{ ...example().points[0], plays: firstTrick.concat(Array.from({ length: 49 }, () => firstTrick[0])) }] })])), /0–52/)
})

test('JSON import copies only lecture data and leaves caption markup as inert text', () => {
	const source = lecture()
	source.examples[0].points[0].caption = '<b>Ask the class</b>'
	const parsed = parseLecture('\uFEFF' + JSON.stringify({ ...source, onLoad: 'alert(1)' }))
	assert.equal(parsed.onLoad, undefined)
	assert.equal(parsed.examples[0].points[0].caption, '<b>Ask the class</b>')
	assert.equal(isExploring(parsed.examples[0], createSession(parsed.examples[0])), false)
})
