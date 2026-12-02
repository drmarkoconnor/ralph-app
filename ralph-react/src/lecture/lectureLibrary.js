// Original, deliberately small teaching positions. The omitted cards have
// already been played; these examples do not claim a full-deal contract score.
// Every point stores its entire play prefix so it can be opened or reset directly.

const play = (seat, cardId) => ({ seat, cardId })
const allSeats = ['N', 'E', 'S', 'W']

function point(id, title, caption, plays = [], options = {}) {
	return {
		id,
		title,
		caption,
		plays,
		visibleSeats: ['N', 'S'],
		focusSuit: 'Clubs',
		highlightCards: [],
		...options,
	}
}

const finesseHands = {
	N: ['CA', 'CQ', 'C4', 'H2', 'H3'],
	E: ['CJ', 'CT', 'C3', 'HQ', 'H6'],
	S: ['C7', 'C6', 'C5', 'HA', 'H4'],
	W: ['CK', 'C9', 'C8', 'HK', 'H5'],
}

function finesseExample(id, title, kingWithEast) {
	const hands = structuredClone(finesseHands)
	if (kingWithEast) {
		hands.W = hands.W.map((card) => card === 'CK' ? 'C3' : card)
		hands.E = hands.E.map((card) => card === 'C3' ? 'CK' : card)
	}
	const approach = [play('S', 'C5'), play('W', 'C8'), play('N', 'CQ')]
	const resolved = [...approach, play('E', kingWithEast ? 'CK' : 'CT')]
	return {
		id,
		title,
		kind: 'position',
		hands,
		leader: 'S',
		trump: null,
		declarer: 'S',
		contract: '',
		points: [
			point(`${id}-question`, 'Which club would you play?',
				'Five-card teaching position in no-trumps. South is on lead. Look at North’s ace and queen: how could you give the queen a chance to win a trick? Discuss before showing the defenders.',
				[], { highlightCards: ['CA', 'CQ', 'C5'] }),
			point(`${id}-commit`, 'Lead towards the ace and queen',
				'South leads ♣5 and West follows with ♣8. North tries the queen, keeping the ace. Stop here: which defender has still to play, and what card could beat the queen?',
				approach, { highlightCards: ['CA', 'CQ'] }),
			point(`${id}-reveal`, 'Reveal the missing king',
				kingWithEast
					? 'The king is now in East’s hand. East plays after North, so East can beat the queen. Compare this with the first layout: the ace–queen holding and the lead are unchanged.'
					: 'The king is in West’s hand. West has already played low, so East cannot beat the queen. If West had played the king instead, North could have covered it with the ace.',
				approach, { visibleSeats: allSeats, highlightCards: ['CA', 'CQ', 'CK'] }),
			point(`${id}-result`, kingWithEast ? 'This finesse loses' : 'This finesse wins',
				kingWithEast
					? 'East plays ♣K and wins this trick. A finesse offers a chance for the queen to win; it is not a guaranteed extra trick. The position of the missing honour changes the result.'
					: 'East follows with ♣10 and North’s queen wins this trick. The important feature is the king’s position relative to North. Switch to the changed layout to test the same idea again.',
				resolved, { visibleSeats: allSeats, highlightCards: ['CQ', 'CK'] }),
		],
	}
}

const longSuitHands = {
	N: ['CQ', 'CJ', 'CT', 'C9', 'HA', 'S2'],
	E: ['CA', 'CK', 'C4', 'HK', 'HQ', 'S3'],
	S: ['C3', 'C2', 'H2', 'SA', 'SK', 'SQ'],
	W: ['C8', 'C7', 'C6', 'HJ', 'HT', 'S4'],
}

const establishLine = [
	play('S', 'C2'), play('W', 'C6'), play('N', 'C9'), play('E', 'CK'),
	play('E', 'S3'), play('S', 'SA'), play('W', 'S4'), play('N', 'S2'),
	play('S', 'C3'), play('W', 'C7'), play('N', 'CJ'), play('E', 'CA'),
	play('E', 'HK'), play('S', 'H2'), play('W', 'HT'), play('N', 'HA'),
	play('N', 'CQ'), play('E', 'C4'), play('S', 'SQ'), play('W', 'C8'),
	play('N', 'CT'), play('E', 'HQ'), play('S', 'SK'), play('W', 'HJ'),
]

const earlyEntryLine = [
	play('S', 'H2'), play('W', 'HT'), play('N', 'HA'), play('E', 'HQ'),
	play('N', 'CQ'), play('E', 'CK'), play('S', 'C2'), play('W', 'C6'),
	play('E', 'S3'), play('S', 'SA'), play('W', 'S4'), play('N', 'S2'),
	play('S', 'C3'), play('W', 'C7'), play('N', 'CJ'), play('E', 'CA'),
	play('E', 'HK'), play('S', 'SQ'), play('W', 'HJ'), play('N', 'C9'),
	play('E', 'C4'), play('S', 'SK'), play('W', 'C8'), play('N', 'CT'),
]

function longSuitExample(id, title, useEntryEarly) {
	const line = useEntryEarly ? earlyEntryLine : establishLine
	const prefix = (cards) => line.slice(0, cards)
	return {
		id,
		title,
		kind: 'position',
		hands: structuredClone(longSuitHands),
		leader: 'S',
		trump: null,
		declarer: 'S',
		contract: '',
		points: useEntryEarly ? [
			point(`${id}-question`, 'Try taking the heart winner first',
				'The same six-card teaching position in no-trumps, with South on lead. This time use North’s ♥A before working on clubs. Watch what happens to the route into the long hand.',
				[], { visibleSeats: allSeats, focusSuit: null, highlightCards: ['HA', 'CQ', 'CJ', 'CT', 'C9'] }),
			point(`${id}-entry`, 'The entry has been spent',
				'North has won ♥A. That trick is safely taken, but the heart entry is gone while the defenders still have both top club honours.',
				prefix(4), { visibleSeats: allSeats, focusSuit: null, highlightCards: ['HA', 'CA', 'CK'] }),
			point(`${id}-established`, 'The clubs are established—but the entry has gone',
				'North’s ♣Q loses to East’s king. After the spade return, South wins the ace and leads another club; East’s ace takes North’s jack. North’s two remaining clubs are now higher than the defenders’ clubs, but East is on lead and ♥A has already been used.',
				prefix(16), { visibleSeats: allSeats, focusSuit: null, highlightCards: ['C9', 'CT', 'HK'] }),
			point(`${id}-cost`, 'East cashes the heart king',
				'East can now cash ♥K. North has only clubs left and must discard one of the established cards. South’s spade honours cannot win a trick when a heart is led.',
				prefix(20), { visibleSeats: allSeats, focusSuit: null, highlightCards: ['HK', 'C9', 'CT'] }),
			point(`${id}-result`, 'Three of the six remaining tricks',
				'North wins the last club, giving North–South three tricks in this shown ending. The preserved-entry line took four. The comparison illustrates timing and access in these exact positions and replies; it is not a full-deal contract score.',
				prefix(24), { visibleSeats: allSeats, focusSuit: null }),
		] : [
			point(`${id}-question`, 'Which suit can produce more tricks?',
				'Six-card teaching position in no-trumps. South is on lead. North has four clubs, but the ace and king must be removed before its smaller clubs can become winners. Which card will provide an entry to North?',
				[], { visibleSeats: allSeats, focusSuit: null, highlightCards: ['CQ', 'CJ', 'CT', 'C9', 'HA', 'CA', 'CK'] }),
			point(`${id}-first-loss`, 'Give up a club trick',
				'South leads a club; North plays ♣9 and East wins ♣K. Losing this trick removes one of the two honours that block North’s long suit. North keeps ♥A.',
				prefix(4), { visibleSeats: allSeats, highlightCards: ['CK', 'CA', 'HA'] }),
			point(`${id}-second-loss`, 'Remove the second club honour',
				'On the shown spade return, South wins ♠A and leads its second club. East wins ♣A over North’s jack. North’s remaining ♣Q and ♣10 are now higher than every other club still held.',
				prefix(12), { visibleSeats: allSeats, highlightCards: ['CA', 'CQ', 'CT'] }),
			point(`${id}-entry`, 'Use the entry when the clubs are ready',
				'East returns ♥K. North’s preserved ♥A wins and brings the lead to the established clubs. This is the moment the entry was needed.',
				prefix(16), { visibleSeats: allSeats, focusSuit: null, highlightCards: ['HA', 'CQ', 'CT'] }),
			point(`${id}-cash`, 'Cash the established clubs',
				'North’s ♣Q draws the defenders’ last clubs. North can then lead ♣10 as another winner. The suit supplies tricks after the necessary early losses.',
				prefix(20), { visibleSeats: allSeats, highlightCards: ['CQ', 'CT'] }),
			point(`${id}-result`, 'Four of the six remaining tricks',
				'With these displayed replies, North–South take ♠A, ♥A and two clubs: four of the six remaining tricks. Compare with the same cards after using ♥A too early. These are teaching endings, not full-deal contract scores.',
				prefix(24), { visibleSeats: allSeats, focusSuit: null }),
		],
	}
}

export const lectureTemplates = [
	{
		format: 'ralph-lecture',
		version: 1,
		id: 'finesse-two-positions',
		title: 'A finesse: position changes the result',
		examples: [
			finesseExample('finesse-first', 'First layout · five-card teaching position', false),
			finesseExample('finesse-changed', 'Changed layout · five-card teaching position', true),
		],
	},
	{
		format: 'ralph-lecture',
		version: 1,
		id: 'establish-long-suit',
		title: 'Establish a long suit—and keep an entry',
		examples: [
			longSuitExample('long-suit-entry', 'Keep the entry · six-card teaching position', false),
			longSuitExample('long-suit-early', 'Use the entry early · six-card teaching position', true),
		],
	},
]

export function freshLecture(templateId) {
	const template = lectureTemplates.find((lecture) => lecture.id === templateId)
	if (!template) throw new Error('Choose an available lecture example.')
	return structuredClone(template)
}
