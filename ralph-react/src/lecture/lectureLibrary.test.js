import assert from 'node:assert/strict'
import test from 'node:test'
import { freshLecture, lectureTemplates } from './lectureLibrary.js'
import { createSession, parseLecture, serializeLecture, validateLecture } from './lectureModel.js'

const cardsIn = (hands) => Object.values(hands).flat().sort()
const endOf = (example) => createSession(example, example.points.length - 1)

test('every prepared teaching point opens independently with a legal play history', () => {
	assert.equal(lectureTemplates.length, 2)
	for (const source of lectureTemplates) {
		const before = structuredClone(source)
		const lecture = validateLecture(source)
		assert.deepEqual(parseLecture(serializeLecture(lecture)), lecture)
		for (const example of lecture.examples) {
			const size = example.hands.N.length
			assert.equal(example.kind, 'position')
			assert.equal(example.contract, '')
			assert.equal(example.trump, null)
			assert.ok(size < 13)
			assert.equal(new Set(cardsIn(example.hands)).size, size * 4)
			for (let index = example.points.length - 1; index >= 0; index -= 1) {
				const session = createSession(example, index)
				assert.deepEqual(session.plays, example.points[index].plays)
				assert.equal(session.play.completed, Math.floor(session.plays.length / 4))
				const remaining = Object.values(session.play.remaining).flat().map((card) => card.id)
				const played = session.plays.map((move) => move.cardId)
				assert.deepEqual([...remaining, ...played].sort(), cardsIn(example.hands))
			}
		}
		assert.deepEqual(source, before)
	}
})

test('finesse comparison preserves the cards and learner holdings while moving the king', () => {
	const [first, changed] = freshLecture('finesse-two-positions').examples
	assert.deepEqual(cardsIn(first.hands), cardsIn(changed.hands))
	assert.deepEqual(first.hands.N, changed.hands.N)
	assert.deepEqual(first.hands.S, changed.hands.S)
	assert.ok(first.hands.W.includes('CK'))
	assert.ok(changed.hands.E.includes('CK'))
	assert.ok(first.hands.E.includes('C3'))
	assert.ok(changed.hands.W.includes('C3'))
	assert.deepEqual(first.points[1].plays, changed.points[1].plays)
	assert.equal(endOf(first).lastWinner, 'N')
	assert.equal(endOf(first).play.tricksDecl, 1)
	assert.equal(endOf(changed).lastWinner, 'E')
	assert.equal(endOf(changed).play.tricksDef, 1)
})

test('finesse first asks for the play and only then reveals the missing honour', () => {
	for (const example of freshLecture('finesse-two-positions').examples) {
		assert.deepEqual(example.points[0].visibleSeats, ['N', 'S'])
		assert.equal(example.points[0].plays.length, 0)
		assert.deepEqual(example.points[1].visibleSeats, ['N', 'S'])
		const commitment = createSession(example, 1)
		assert.equal(commitment.play.turnSeat, 'E')
		assert.equal(commitment.play.trick.length, 3)
		assert.equal(commitment.play.tricksDecl + commitment.play.tricksDef, 0)
		assert.deepEqual(example.points[2].visibleSeats, ['N', 'E', 'S', 'W'])
		assert.ok(example.points[2].highlightCards.includes('CK'))
	}
})

test('long-suit lines use the same ending and demonstrate the stated four-versus-three result', () => {
	const [preserved, early] = freshLecture('establish-long-suit').examples
	assert.deepEqual(preserved.hands, early.hands)
	const established = createSession(preserved, 2)
	assert.equal(established.play.tricksDef, 2)
	assert.ok(established.play.remaining.N.some((card) => card.id === 'HA'))
	assert.deepEqual(established.play.remaining.N.filter((card) => card.suitKey === 'C').map((card) => card.id), ['CQ', 'CT'])
	assert.deepEqual(['E', 'W'].flatMap((seat) => established.play.remaining[seat].filter((card) => card.suitKey === 'C').map((card) => card.id)).sort(), ['C4', 'C8'])
	const entry = createSession(preserved, 3)
	assert.equal(entry.lastWinner, 'N')
	assert.equal(entry.play.trick.find((move) => move.seat === 'N').card.id, 'HA')
	const spentEntry = createSession(early, 2)
	assert.equal(spentEntry.play.turnSeat, 'E')
	assert.ok(!spentEntry.play.remaining.N.some((card) => card.id === 'HA'))
	assert.ok(!spentEntry.play.remaining.S.some((card) => card.suitKey === 'C'))
	assert.equal(endOf(preserved).play.completed, 6)
	assert.equal(endOf(preserved).play.tricksDecl, 4)
	assert.equal(endOf(preserved).play.tricksDef, 2)
	assert.equal(endOf(early).play.completed, 6)
	assert.equal(endOf(early).play.tricksDecl, 3)
	assert.equal(endOf(early).play.tricksDef, 3)
	for (const example of [preserved, early]) {
		assert.ok(Object.values(endOf(example).play.remaining).every((hand) => hand.length === 0))
	}
})

test('editable copies cannot mutate built-in lectures or another fresh copy', () => {
	const first = freshLecture('finesse-two-positions')
	const second = freshLecture('finesse-two-positions')
	first.title = 'My lecture'
	first.examples[0].hands.N.pop()
	first.examples[0].points[0].highlightCards.push('CK')
	first.examples[0].points[1].plays[0].cardId = 'HA'
	assert.deepEqual(second, lectureTemplates[0])
	assert.deepEqual(freshLecture('finesse-two-positions'), second)
	assert.throws(() => freshLecture('missing-template'), /available lecture/)
})
