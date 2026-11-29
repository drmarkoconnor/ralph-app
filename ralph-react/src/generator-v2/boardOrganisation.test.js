import test from 'node:test'
import assert from 'node:assert/strict'
import {
	getBoardExportIssue,
	getIntendedDeclarer,
	getRenumberPreview,
	getTeachingPlan,
	getTeachingReviewBoards,
	moveKeptBoard,
	pairBoardsByDifficulty,
	renumberKeptBoards,
	setBoardDifficulty,
} from './boardOrganisation.js'
import { boardToExportShape, createDeck, dealerForBoard, vulnerabilityForBoard } from './generatorV2Engine.js'
import { serializeDealer4Board } from '../pbn/dealer4.js'

function makeBoards(grades = ['hard', 'easy', 'difficult', 'moderate', 'hard', 'easy', 'difficult', 'moderate'], start = 1) {
	const deck = createDeck()
	return grades.map((difficulty, index) => {
		const number = start + index
		const cards = [...deck.slice(index), ...deck.slice(0, index)]
		return {
			id: `hand-${index}`,
			keep: true,
			number,
			dealer: dealerForBoard(number),
			vul: vulnerabilityForBoard(number),
			hands: Object.fromEntries(['N', 'E', 'S', 'W'].map((seat, seatIndex) => [seat, cards.slice(seatIndex * 13, (seatIndex + 1) * 13)])),
			difficulty,
			auction: ['1NT', 'P', 'P', 'P'],
			auctionText: '1NT P P P',
			suggestedAuction: ['1NT', 'P', '3NT', 'P', 'P', 'P'],
			suggestedAuctionText: '1NT P 3NT P P P',
			notes: `Teaching note for original board ${number}.`,
			topicTitle: 'Original teaching topic',
		}
	})
}

function freezeDeep(value) {
	Object.freeze(value)
	Object.values(value).forEach((item) => { if (item && typeof item === 'object' && !Object.isFrozen(item)) freezeDeep(item) })
	return value
}

test('renumbering an imported board clears stale contract and auction start when the dealer changes', () => {
	const original = { ...makeBoards(['easy'])[0], importedContract: '3NT', importedDeclarer: 'N', auctionStart: 'N', sourceMeta: { event: 'Saved class' }, dealPrefix: 'E' }
	const [updated] = renumberKeptBoards([original], 2)
	assert.equal(updated.dealer, 'E')
	assert.equal(updated.auctionStart, 'E')
	assert.equal(updated.auctionText, '')
	assert.equal(updated.importedContract, undefined)
	assert.equal(updated.importedDeclarer, undefined)
	assert.equal(updated.hands, original.hands)
	assert.equal(updated.sourceMeta, original.sourceMeta)
	assert.equal(updated.dealPrefix, 'E')
	assert.equal(original.importedContract, '3NT')
	assert.equal(updated.needsTeachingReview, true)
})

test('paired progression gives each pack one of each grade without moving cards or changing physical board metadata', () => {
	const boards = freezeDeep(makeBoards())
	const organised = pairBoardsByDifficulty(boards)
	assert.deepEqual(organised.map((board) => board.number), [2, 6, 4, 8, 3, 7, 1, 5])
	for (const board of organised) {
		const original = boards.find((item) => item.id === board.id)
		assert.equal(board.hands, original.hands)
		assert.equal(board.number, original.number)
		assert.equal(board.dealer, original.dealer)
		assert.equal(board.vul, original.vul)
		assert.equal(board.auction, original.auction)
		assert.equal(board.suggestedAuction, original.suggestedAuction)
		assert.equal(board.notes, original.notes)
		assert.equal(board.originalNumber, original.number)
		assert.equal(board.originalOrder, boards.indexOf(original))
	}
	const plan = getTeachingPlan(organised)
	assert.equal(plan.orderChanged, true)
	assert.equal(plan.renumbered, false)
	assert.equal(plan.oddEvenPacks, false)
	assert.equal(plan.isOrganised, true)
	assert.deepEqual(plan.warnings, [])
	assert.deepEqual(plan.packs.map((pack) => pack.boards.map((board) => board.difficulty)), [
		['easy', 'moderate', 'difficult', 'hard'],
		['easy', 'moderate', 'difficult', 'hard'],
	])
})

test('pairing is stable within grades and keeps unrated hands last without claiming balanced packs', () => {
	const boards = makeBoards(['', 'hard', 'easy', 'easy', 'easy', 'moderate', '', 'hard'])
	const organised = pairBoardsByDifficulty(boards)
	assert.deepEqual(organised.map((board) => board.number), [3, 4, 5, 6, 2, 8, 1, 7])
	const { warnings } = getTeachingPlan(organised)
	assert.ok(warnings.some((warning) => warning.includes('2 boards are unrated')))
	assert.ok(warnings.some((warning) => warning.includes('No difficult boards')))
	assert.ok(warnings.some((warning) => warning.includes('different numbers of easy, moderate')))
})

test('manual ordering skips excluded slots and preserves the complete excluded objects', () => {
	const boards = makeBoards(['easy', 'hard', 'moderate', 'difficult'])
	boards[1].keep = false
	boards[1].customMetadata = { mustRemain: true }
	freezeDeep(boards)
	const moved = moveKeptBoard(boards, boards[2].id, -1)
	assert.deepEqual(moved.map((board) => board.id), ['hand-2', 'hand-1', 'hand-0', 'hand-3'])
	assert.equal(moved[1], boards[1])
	assert.equal(moved[0].number, 3)
	assert.equal(moved[0].dealer, 'S')
	assert.equal(moved[0].hands, boards[2].hands)
	assert.deepEqual(getTeachingPlan(moved).fullOrder.map((board) => board.number), [3, 1, 4])
	assert.equal(moveKeptBoard(boards, boards[0].id, -1), boards)
	assert.equal(moveKeptBoard(boards, boards[1].id, 1), boards)
	assert.equal(moveKeptBoard(boards, boards[0].id, 5), boards)
})

test('grading is optional, reversible, and does not mutate excluded boards', () => {
	const boards = freezeDeep(makeBoards(['', '']))
	const rated = setBoardDifficulty(boards, boards[0].id, 'moderate')
	assert.equal(rated[0].difficulty, 'moderate')
	assert.equal(rated[0].originalNumber, 1)
	assert.equal(rated[0].originalOrder, 0)
	assert.equal(rated[0].hands, boards[0].hands)
	assert.equal(setBoardDifficulty(rated, rated[0].id, '')[0].difficulty, '')
	assert.equal(boards[0].difficulty, '')
	assert.throws(() => setBoardDifficulty(boards, boards[0].id, 'imaginary'))
	const excluded = { ...boards[0], keep: false }
	assert.equal(setBoardDifficulty([excluded], excluded.id, 'easy')[0], excluded)
})

test('only genuine odd and even membership is advertised, including a set starting with an even board', () => {
	const evenFirst = getTeachingPlan(makeBoards(['easy', 'easy', 'hard', 'hard'], 10))
	assert.deepEqual(evenFirst.packs.map((pack) => pack.label), ['Pack A (even boards)', 'Pack B (odd boards)'])
	assert.equal(evenFirst.oddEvenPacks, true)
	const mixed = makeBoards(['easy', 'easy', 'hard', 'hard'])
	;[mixed[1], mixed[2]] = [mixed[2], mixed[1]]
	assert.deepEqual(getTeachingPlan(mixed).packs.map((pack) => pack.label), ['Pack A', 'Pack B'])
	assert.equal(getTeachingPlan(mixed).oddEvenPacks, false)
})

test('renumber preview describes standard dealer/vulnerability changes and leaves the input untouched', () => {
	const boards = freezeDeep(pairBoardsByDifficulty(makeBoards()))
	const preview = getRenumberPreview(boards, 9)
	assert.equal(preview.rows.length, 8)
	assert.deepEqual(preview.rows[0], {
		id: 'hand-1', fromNumber: 2, toNumber: 9,
		fromDealer: 'E', toDealer: 'N', fromVul: 'NS', toVul: 'EW',
		dealerChanged: true, vulnerabilityChanged: true, requiresReview: true, changed: true,
	})
	assert.equal(boards[0].number, 2)
	assert.equal(preview.errors.length, 0)
})

test('renumbering clears stale auctions when dealer changes, preserves cards/notes, and blocks export until reviewed', () => {
	const originals = freezeDeep(makeBoards())
	const organised = pairBoardsByDifficulty(originals)
	const renumbered = renumberKeptBoards(organised, 9)
	assert.deepEqual(renumbered.map((board) => board.number), [9, 10, 11, 12, 13, 14, 15, 16])
	for (const board of renumbered) {
		const original = originals.find((item) => item.id === board.id)
		assert.equal(board.hands, original.hands)
		assert.equal(board.notes, original.notes)
		assert.equal(board.originalNumber, original.number)
		assert.equal(board.dealer, dealerForBoard(board.number))
		assert.equal(board.vul, vulnerabilityForBoard(board.number))
		if (board.dealer !== original.dealer) {
			assert.equal(board.needsTeachingReview, true)
			assert.equal(board.auctionText, '')
			assert.equal(board.suggestedAuctionText, '')
			assert.deepEqual(board.auction, [])
			assert.deepEqual(board.suggestedAuction, [])
			assert.match(board.teachingReviewReason, /previous auction and suggestion were cleared/)
		}
	}
	assert.ok(getTeachingReviewBoards(renumbered).length > 0)
	assert.match(getBoardExportIssue(renumbered), /Review the auction and Teacher Notes/)
	assert.equal(getBoardExportIssue(renumbered.map((board) => ({ ...board, needsTeachingReview: false }))), '')
	assert.equal(getTeachingPlan(renumbered).renumbered, true)
	assert.equal(getTeachingPlan(renumbered).oddEvenPacks, true)
})

test('vulnerability-only change retains the auction but requires its teaching review', () => {
	const boards = makeBoards(['easy'])
	const [renumbered] = renumberKeptBoards(boards, 5)
	assert.equal(renumbered.dealer, boards[0].dealer)
	assert.notEqual(renumbered.vul, boards[0].vul)
	assert.equal(renumbered.auctionText, boards[0].auctionText)
	assert.equal(renumbered.suggestedAuction, boards[0].suggestedAuction)
	assert.equal(renumbered.needsTeachingReview, true)
	assert.match(renumbered.teachingReviewReason, /vulnerability None → NS/)
})

test('another renumbering never clears a pending review or changes original provenance', () => {
	const boards = renumberKeptBoards(makeBoards(['easy']), 5)
	const next = renumberKeptBoards(boards, 21)
	assert.equal(next[0].needsTeachingReview, true)
	assert.equal(next[0].originalNumber, 1)
	assert.equal(next[0].originalOrder, 0)
	assert.equal(next[0].teachingReviewReason, boards[0].teachingReviewReason)
})

test('renumbering refuses numbers occupied by excluded physical boards', () => {
	const boards = makeBoards(['easy', 'easy', 'hard'])
	boards[1].keep = false
	const preview = getRenumberPreview(boards, 1)
	assert.match(preview.errors[0], /Board 2 belongs to an excluded board/)
	assert.throws(() => renumberKeptBoards(boards, 1), /excluded board/)
	const next = renumberKeptBoards(boards, 9)
	assert.equal(next[1], boards[1])
	assert.deepEqual(getTeachingPlan(next).fullOrder.map((board) => board.number), [9, 10])
})

test('invalid numbering and duplicate kept board numbers cannot be exported', () => {
	const boards = makeBoards(['easy', 'hard'])
	for (const start of [0, -1, 1.5, '', 'abc', Infinity, Number.MAX_SAFE_INTEGER]) {
		assert.ok(getRenumberPreview(boards, start).errors.length > 0)
		assert.throws(() => renumberKeptBoards(boards, start))
	}
	boards[1].number = 1
	assert.match(getBoardExportIssue(boards), /Duplicate board number: 1/)
	assert.ok(getTeachingPlan(boards).warnings.some((warning) => warning.includes('unique')))
	boards[1].keep = false
	assert.equal(getBoardExportIssue(boards), '')
	boards[0].number = 1.5
	assert.match(getBoardExportIssue(boards), /positive whole board number/)
})

test('declarer is shown only for a completed valid auction and disappears during required review', () => {
	const [board] = makeBoards(['easy'])
	assert.equal(getIntendedDeclarer(board), 'N')
	assert.equal(getIntendedDeclarer({ ...board, auctionText: 'P 1H P 4H P P P' }), 'E')
	for (const auctionText of ['', 'P P P P', '1NT P P', '1NT P P P P', '1NT P P P 2NT P P P', '2NT P 1NT P P P', 'banana P P P']) {
		assert.equal(getIntendedDeclarer({ ...board, auctionText }), null, auctionText)
	}
	assert.equal(getIntendedDeclarer({ ...board, needsTeachingReview: true }), null)
	assert.equal(getIntendedDeclarer({ ...board, dealer: 'invalid' }), null)
})

test('teacher plan rows reflect current play order with original numbers and pack assignments', () => {
	const boards = renumberKeptBoards(pairBoardsByDifficulty(makeBoards()), 1)
	const { rows } = getTeachingPlan(boards)
	assert.deepEqual(rows[0], { boardNumber: 1, originalNumber: 2, difficulty: 'Easy', pack: 'A', declarer: null })
	assert.deepEqual(rows.map((row) => row.pack), ['A', 'B', 'A', 'B', 'A', 'B', 'A', 'B'])
})

test('strict Dealer4 board output is byte-for-byte unchanged by grading and manual/paired ordering', () => {
	const boards = makeBoards()
	const meta = { event: 'Lesson', site: 'Club', date: '2026.10.15' }
	const serialize = (board) => serializeDealer4Board(boardToExportShape(board, meta))
	const originalOutput = new Map(boards.map((board) => [board.id, serialize(board)]))
	const organised = moveKeptBoard(pairBoardsByDifficulty(setBoardDifficulty(boards, boards[0].id, 'moderate')), boards[0].id, -1)
	for (const board of organised) {
		const output = serialize(board)
		assert.equal(output, originalOutput.get(board.id))
		assert.equal(output.trim().split('\r\n').length, 7)
		assert.doesNotMatch(output, /difficulty|originalNumber|teachingPlan|Pack |Auction|Note/)
	}
	assert.deepEqual(organised.map((board) => board.hands).sort((a, b) => boards.findIndex((board) => board.hands === a) - boards.findIndex((board) => board.hands === b)), boards.map((board) => board.hands))
})

test('renumbered Dealer4 export changes only expected board tags and retains every compass hand', () => {
	const originals = makeBoards()
	const boards = renumberKeptBoards(pairBoardsByDifficulty(originals), 1)
	for (const board of boards) {
		const original = originals.find((item) => item.id === board.id)
		const shape = boardToExportShape(board, { date: '2026.10.15' })
		assert.deepEqual(shape.hands, boardToExportShape(original, {}).hands)
		const output = serializeDealer4Board(shape)
		assert.match(output, new RegExp(`\\[Board "${board.number}"\\]`))
		assert.match(output, new RegExp(`\\[Dealer "${dealerForBoard(board.number)}"\\]`))
		assert.equal(output.trim().split('\r\n').length, 7)
	}
})
