// Pure display helpers shared by the table and keyboard controls.
import { RANK_ORDER, SUIT_ORDER } from '../player-v2/bridgeV2.js'

export function displayCardKey(card) {
	if (!card) return ''
	const suit = SUIT_ORDER.includes(card.suit) ? card.suit : null
	const rawRank = String(card.rank || '').toUpperCase()
	const rank = rawRank === 'T' ? '10' : rawRank
	return suit && RANK_ORDER.includes(rank) ? `${suit}:${rank}` : ''
}

export function legalCardsForTurn(play, seat) {
	if (!play || !seat || play.turnSeat !== seat) return []
	const hand = play.remaining?.[seat] || []
	if (!hand.length) return []
	const trick = play.trickComplete ? [] : play.trick || []
	const leadSuit = trick.length > 0 && trick.length < 4 ? trick[0].card.suit : null
	if (!leadSuit) return hand
	const following = hand.filter((card) => card.suit === leadSuit)
	return following.length ? following : hand
}
