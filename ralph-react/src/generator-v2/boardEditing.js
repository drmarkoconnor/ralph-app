import { SEATS } from './generatorV2Engine.js'
import { inspectGeneratorDoubleDummyDeal } from './generatorDoubleDummy.js'

function inspectHands(hands) {
	const inspected = inspectGeneratorDoubleDummyDeal({ hands })
	if (inspected.error) {
		throw new Error('A board must have 13 cards in every hand and all 52 different cards.')
	}
	const ids = new Set()
	for (const seat of SEATS) {
		for (const card of hands[seat]) {
			if (!['number', 'string'].includes(typeof card.id) || (typeof card.id === 'number' && !Number.isFinite(card.id)) || String(card.id).trim() === '' || ids.has(String(card.id))) {
				throw new Error('Each card must have its own identifier before editing.')
			}
			ids.add(String(card.id))
		}
	}
	return inspected
}

export function boardHandsEqual(first, second) {
	const left = inspectGeneratorDoubleDummyDeal({ hands: first })
	const right = inspectGeneratorDoubleDummyDeal({ hands: second })
	return !left.error && !right.error && left.fingerprint === right.fingerprint
}

export function swapBoardCards(hands, firstCardId, secondCardId) {
	inspectHands(hands)
	const firstSeat = SEATS.find((seat) => hands[seat].some((card) => card.id === firstCardId))
	const secondSeat = SEATS.find((seat) => hands[seat].some((card) => card.id === secondCardId))
	if (!firstSeat || !secondSeat) throw new Error('Choose two cards from this board.')
	if (firstSeat === secondSeat) throw new Error('Choose the second card from a different hand.')
	const firstCard = hands[firstSeat].find((card) => card.id === firstCardId)
	const secondCard = hands[secondSeat].find((card) => card.id === secondCardId)
	return {
		...hands,
		[firstSeat]: hands[firstSeat].map((card) => card.id === firstCardId ? secondCard : card),
		[secondSeat]: hands[secondSeat].map((card) => card.id === secondCardId ? firstCard : card),
	}
}

export function applyBoardCardEdit(board, hands) {
	inspectHands(hands)
	if (boardHandsEqual(board.hands, hands)) return board
	const previousReview = board.needsTeachingReview ? String(board.teachingReviewReason || '') : ''
	const changedReason = 'Cards changed. Check the auction and Teacher Notes for this revised deal before exporting or playing.'
	const updated = {
		...board,
		hands: Object.fromEntries(SEATS.map((seat) => [seat, hands[seat].map((card) => ({ ...card }))])),
		suggestedAuction: [],
		suggestedAuctionText: '',
		quality: 'edited',
		needsTeachingReview: true,
		teachingReviewReason: previousReview.startsWith(changedReason) ? previousReview : `${changedReason}${previousReview ? ` ${previousReview}` : ''}`,
	}
	// These facts describe the previous deal. The live DD queue uses the new hands
	// as its cache key, while the teacher keeps their written lesson for review.
	for (const key of [
		'doubleDummy', 'analysis', 'signature',
		'importedContract', 'importedDeclarer', 'importedPlay', 'importedResult',
		'contract', 'declarer', 'play', 'result',
	]) delete updated[key]
	return updated
}
