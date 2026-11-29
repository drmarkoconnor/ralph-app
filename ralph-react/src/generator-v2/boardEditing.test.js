import test from 'node:test'
import assert from 'node:assert/strict'
import { createDeck, hcp, SEATS } from './generatorV2Engine.js'
import { inspectGeneratorDoubleDummyDeal } from './generatorDoubleDummy.js'
import { applyBoardCardEdit, boardHandsEqual, swapBoardCards } from './boardEditing.js'

function makeBoard() {
	const deck = createDeck()
	return {
		id: 'existing-board',
		number: 17,
		dealer: 'W',
		vul: 'EW',
		keep: false,
		difficulty: 'moderate',
		originalNumber: 23,
		originalOrder: 4,
		teachingPlanActive: true,
		sourceMeta: { event: 'Ralph lesson', site: 'Club', date: '2026.11.29' },
		pbnTags: [{ name: 'Result', value: '9' }],
		pbnAnnotations: ['Original annotation'],
		auctionStart: 'E',
		hands: Object.fromEntries(SEATS.map((seat, index) => [seat, deck.slice(index * 13, (index + 1) * 13)])),
		auction: ['1NT', 'P', '3NT', 'P', 'P', 'P'],
		auctionText: '1NT P 3NT P P P',
		notes: 'Discuss the opening lead.',
		topicTitle: 'Teaching deal',
		suggestedAuction: ['1NT', 'P', 'P', 'P'],
		suggestedAuctionText: '1NT P P P',
		quality: 'matched',
		doubleDummy: { status: 'ready', table: { old: true } },
		analysis: { old: true },
		signature: 'old-hands',
		importedContract: '3NT',
		importedDeclarer: 'W',
		importedPlay: ['SA'],
		importedResult: '9',
	}
}

function freezeDeep(value) {
	Object.freeze(value)
	Object.values(value).forEach((item) => {
		if (item && typeof item === 'object' && !Object.isFrozen(item)) freezeDeep(item)
	})
	return value
}

test('a two-card swap preserves a complete deal without mutating any original hand', () => {
	const board = freezeDeep(makeBoard())
	const first = board.hands.N.find((card) => card.rank === 'A')
	const second = board.hands.E.find((card) => card.rank === '2')
	const originalFingerprint = inspectGeneratorDoubleDummyDeal(board).fingerprint
	const swapped = swapBoardCards(board.hands, first.id, second.id)
	assert.equal(swapped.N.length, 13)
	assert.equal(swapped.E.length, 13)
	assert.ok(swapped.N.includes(second))
	assert.ok(swapped.E.includes(first))
	assert.ok(!swapped.N.includes(first))
	assert.ok(!swapped.E.includes(second))
	assert.equal(swapped.S, board.hands.S)
	assert.equal(swapped.W, board.hands.W)
	assert.equal(hcp(swapped.N), hcp(board.hands.N) - 4)
	assert.equal(hcp(swapped.E), hcp(board.hands.E) + 4)
	assert.equal(inspectGeneratorDoubleDummyDeal(board).fingerprint, originalFingerprint)
	assert.equal(inspectGeneratorDoubleDummyDeal({ hands: swapped }).error, undefined)
})

test('swaps reject same-hand choices and cards that are not in the deal', () => {
	const { hands } = makeBoard()
	assert.throws(() => swapBoardCards(hands, hands.N[0].id, hands.N[1].id), /different hand/)
	assert.throws(() => swapBoardCards(hands, hands.N[0].id, -1), /this board/)
})

test('saving edits preserves board identity and lesson metadata but invalidates old analysis', () => {
	const board = freezeDeep(makeBoard())
	const swapped = swapBoardCards(board.hands, board.hands.N[0].id, board.hands.E[0].id)
	const edited = applyBoardCardEdit(board, swapped)
	for (const field of ['id', 'number', 'dealer', 'vul', 'keep', 'difficulty', 'originalNumber', 'originalOrder', 'teachingPlanActive', 'sourceMeta', 'pbnTags', 'pbnAnnotations', 'auctionStart', 'auction', 'auctionText', 'notes', 'topicTitle']) {
		assert.deepEqual(edited[field], board[field], `${field} must survive a card edit`)
	}
	assert.equal(edited.needsTeachingReview, true)
	assert.match(edited.teachingReviewReason, /Cards changed/)
	assert.match(edited.teachingReviewReason, /auction and Teacher Notes/)
	assert.equal(edited.quality, 'edited')
	assert.deepEqual(edited.suggestedAuction, [])
	assert.equal(edited.suggestedAuctionText, '')
	for (const field of ['doubleDummy', 'analysis', 'signature', 'importedContract', 'importedDeclarer', 'importedPlay', 'importedResult']) {
		assert.equal(Object.hasOwn(edited, field), false, `${field} belongs to the previous deal`)
	}
	assert.notEqual(edited.hands.N, swapped.N)
	assert.notEqual(edited.hands.N[0], swapped.N[0])
	assert.notEqual(inspectGeneratorDoubleDummyDeal(edited).fingerprint, inspectGeneratorDoubleDummyDeal(board).fingerprint)
	assert.deepEqual(board.doubleDummy, { status: 'ready', table: { old: true } })
})

test('no-op, reordered cards, and swapping back leave the entire original board untouched', () => {
	const board = freezeDeep({ ...makeBoard(), needsTeachingReview: true, teachingReviewReason: 'Prior review still needed.' })
	const reordered = Object.fromEntries(SEATS.map((seat) => [seat, [...board.hands[seat]].reverse()]))
	assert.equal(boardHandsEqual(board.hands, reordered), true)
	assert.equal(applyBoardCardEdit(board, reordered), board)
	const first = board.hands.N[0].id
	const second = board.hands.E[0].id
	const swapped = swapBoardCards(board.hands, first, second)
	const restored = swapBoardCards(swapped, first, second)
	assert.equal(boardHandsEqual(board.hands, swapped), false)
	assert.equal(applyBoardCardEdit(board, restored), board)
})

test('invalid edited hands are rejected before saved board details change', () => {
	const board = freezeDeep(makeBoard())
	const missing = { ...board.hands, N: board.hands.N.slice(1) }
	const duplicate = { ...board.hands, N: [board.hands.E[0], ...board.hands.N.slice(1)] }
	const badRank = { ...board.hands, N: [{ ...board.hands.N[0], rank: '11' }, ...board.hands.N.slice(1)] }
	const duplicateId = { ...board.hands, N: [{ ...board.hands.N[0], id: board.hands.N[1].id }, ...board.hands.N.slice(1)] }
	for (const hands of [missing, duplicate, badRank]) {
		assert.throws(() => applyBoardCardEdit(board, hands), /13 cards.*52 different/)
		assert.equal(boardHandsEqual(board.hands, hands), false)
	}
	assert.throws(() => applyBoardCardEdit(board, duplicateId), /own identifier/)
	assert.equal(board.hands.N.length, 13)
	assert.equal(board.needsTeachingReview, undefined)
})

test('a card edit retains an existing import review reason without repeating it on another edit', () => {
	const board = makeBoard()
	board.needsTeachingReview = true
	board.teachingReviewReason = 'The imported auction starts at E, but the dealer is W. Correct or clear the auction.'
	const edited = applyBoardCardEdit(board, swapBoardCards(board.hands, board.hands.N[0].id, board.hands.E[0].id))
	assert.ok(edited.teachingReviewReason.includes(board.teachingReviewReason))
	const editedAgain = applyBoardCardEdit(edited, swapBoardCards(edited.hands, edited.hands.N[1].id, edited.hands.E[1].id))
	assert.equal(editedAgain.teachingReviewReason, edited.teachingReviewReason)
})
