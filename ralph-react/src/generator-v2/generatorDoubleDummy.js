export const DOUBLE_DUMMY_SEATS = ['N', 'E', 'S', 'W']
export const DOUBLE_DUMMY_STRAINS = ['C', 'D', 'H', 'S', 'NT']

const SUIT_NAMES = { C: 'Clubs', D: 'Diamonds', H: 'Hearts', S: 'Spades' }
const RANKS = new Set(['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'])

function normalizedCard(card) {
	const suit = String(card?.suitKey || card?.suit || '').toUpperCase()
	const suitKey = Object.keys(SUIT_NAMES).find((key) => suit === key || suit === SUIT_NAMES[key].toUpperCase())
	const rawRank = String(card?.rank || '').toUpperCase()
	const rank = rawRank === 'T' ? '10' : rawRank
	return suitKey && RANKS.has(rank) ? { suitKey, suit: SUIT_NAMES[suitKey], rank } : null
}

// The complete seated layout is the cache key. Board numbers, dealer, grading,
// vulnerability and the order of cards within a hand cannot change DD tricks.
export function inspectGeneratorDoubleDummyDeal(board) {
	const hands = {}
	const seen = new Set()
	for (const seat of DOUBLE_DUMMY_SEATS) {
		const source = board?.hands?.[seat]
		if (!Array.isArray(source) || source.length !== 13) {
			return { error: 'Double-dummy analysis needs 13 cards in each hand.' }
		}
		hands[seat] = []
		for (const card of source) {
			const normalized = normalizedCard(card)
			if (!normalized) return { error: 'Double-dummy analysis found an invalid card.' }
			const key = `${normalized.suitKey}${normalized.rank}`
			if (seen.has(key)) return { error: 'Double-dummy analysis needs 52 different cards.' }
			seen.add(key)
			hands[seat].push(normalized)
		}
	}
	const fingerprint = DOUBLE_DUMMY_SEATS.map((seat) => `${seat}:${hands[seat].map((card) => `${card.suitKey}${card.rank}`).sort().join(',')}`).join('|')
	// Use a canonical starting seat; the solver receives .suit names, as required
	// by ddsWasm, even for imported cards that only supplied .suitKey.
	return { fingerprint, deal: { dealer: 'N', hands } }
}

export function isValidDoubleDummyTable(table) {
	return DOUBLE_DUMMY_STRAINS.every((strain) => DOUBLE_DUMMY_SEATS.every((seat) => {
		const tricks = table?.[strain]?.[seat]
		return Number.isInteger(tricks) && tricks >= 0 && tricks <= 13
	}))
}

export function doubleDummyError(error) {
	return { status: 'error', error }
}
