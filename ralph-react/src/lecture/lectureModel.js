import { createInitialManualState, playCardManual } from '../lib/manualPlayEngine.js'

export const SEATS = Object.freeze(['N', 'E', 'S', 'W'])
export const SUITS = Object.freeze(['Spades', 'Hearts', 'Diamonds', 'Clubs'])

const SUIT_NAMES = Object.freeze({ S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' })
const FORMAT = 'ralph-lecture'
export const MAX_LECTURE_FILE_BYTES = 2 * 1024 * 1024
const MAX_EXAMPLES = 64
const MAX_POINTS = 100

function record(value, label) {
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		throw new Error(`${label} must be an object.`)
	}
	return value
}

function text(value, label, maximum, allowEmpty = false) {
	if (typeof value !== 'string' || value.length > maximum || (!allowEmpty && !value.trim())) {
		throw new Error(`${label} must be ${allowEmpty ? '' : 'non-empty '}text of at most ${maximum} characters.`)
	}
	return value.trim()
}

function list(value, label, maximum, minimum = 0) {
	if (!Array.isArray(value) || value.length < minimum || value.length > maximum) {
		throw new Error(`${label} must contain ${minimum}–${maximum} items.`)
	}
	return value
}

function unique(values, label) {
	if (new Set(values).size !== values.length) throw new Error(`${label} contains duplicates.`)
	return values
}

function seat(value, label) {
	if (!SEATS.includes(value)) throw new Error(`${label} must be N, E, S or W.`)
	return value
}

function suit(value, label) {
	if (value !== null && !SUITS.includes(value)) throw new Error(`${label} must be a suit name or null.`)
	return value
}

export function cardFromCode(value) {
	if (typeof value !== 'string') throw new Error('A card must use a code such as SA, ST or H2.')
	const code = value.trim().toUpperCase()
	if (!/^[SHDC][AKQJT2-9]$/.test(code)) throw new Error(`Invalid card code: ${value.slice(0, 20)}. Use T for ten.`)
	return { id: code, rank: code[1] === 'T' ? '10' : code[1], suit: SUIT_NAMES[code[0]], suitKey: code[0] }
}

export function handsFromCodes(value) {
	record(value, 'Hands')
	const hands = Object.fromEntries(SEATS.map((name) => [
		name,
		list(value[name], `${name} hand`, 13).map(cardFromCode),
	]))
	unique(SEATS.flatMap((name) => hands[name].map((card) => card.id)), 'The hands')
	return hands
}

function normalizePlays(value) {
	return list(value, 'Play history', 52).map((move) => {
		record(move, 'A play')
		return { seat: seat(move.seat, 'Playing seat'), cardId: cardFromCode(move.cardId).id }
	})
}

function normalizeView(value, availableCards = null) {
	const visibleSeats = unique(list(value.visibleSeats, 'Visible seats', 4).map((name) => seat(name, 'Visible seat')), 'Visible seats')
	const highlightCards = unique(list(value.highlightCards, 'Highlighted cards', 52).map((code) => cardFromCode(code).id), 'Highlighted cards')
	if (availableCards && highlightCards.some((code) => !availableCards.has(code))) {
		throw new Error('A highlighted card is not in this example.')
	}
	return { visibleSeats, focusSuit: suit(value.focusSuit, 'Focused suit'), highlightCards }
}

// Every point stores a complete history from its example's initial position.
// Replaying that history makes points independent and reset/undo deterministic.
function replay(example, plays) {
	if (example.kind === 'illustration') {
		if (plays.length) throw new Error('An illustration cannot contain plays. Use a deal or complete equal-size position for legal play.')
		return { play: null, lastWinner: null }
	}
	let play = createInitialManualState(handsFromCodes(example.hands), example.leader, example.trump, example.declarer)
	let lastWinner = null
	for (let index = 0; index < plays.length; index += 1) {
		const move = plays[index]
		const result = playCardManual(play, move.seat, move.cardId)
		if (!result.ok) throw new Error(`Play ${index + 1} is invalid: ${result.error}.`)
		play = result.state
		if (result.winner) lastWinner = result.winner
	}
	return { play, lastWinner }
}

function normalizeExample(source) {
	record(source, 'Example')
	const id = text(source.id, 'Example ID', 100)
	const title = text(source.title, 'Example title', 160)
	if (!['deal', 'position', 'illustration'].includes(source.kind)) throw new Error('Example kind must be deal, position or illustration.')
	const cards = handsFromCodes(source.hands)
	const counts = SEATS.map((name) => cards[name].length)
	if (source.kind === 'deal' && counts.some((count) => count !== 13)) throw new Error('A deal must contain exactly 13 cards in each hand.')
	if (source.kind === 'position' && (counts[0] < 1 || counts.some((count) => count !== counts[0]))) {
		throw new Error('A playable position must contain the same number of cards, 1–13, in each hand.')
	}
	if (source.kind === 'illustration' && !counts.some(Boolean)) throw new Error('An illustration must contain at least one card.')
	const hands = Object.fromEntries(SEATS.map((name) => [name, cards[name].map((card) => card.id)]))
	const availableCards = new Set(SEATS.flatMap((name) => hands[name]))
	const example = {
		id, title, kind: source.kind, hands,
		leader: seat(source.leader, 'Leader'),
		trump: suit(source.trump, 'Trump'),
		declarer: seat(source.declarer, 'Declarer'),
		contract: text(source.contract ?? '', 'Contract', 20, true),
	}
	if (example.contract) {
		const match = /^([1-7])(NT|S|H|D|C)(X{0,2})$/.exec(example.contract.toUpperCase())
		if (!match) throw new Error('Use a contract such as 3NT, 4S or 2HX, or leave it empty.')
		example.contract = example.contract.toUpperCase()
		if ((SUIT_NAMES[match[2]] || null) !== example.trump) throw new Error('The contract and trump suit disagree.')
	}
	example.points = list(source.points, 'Teaching points', MAX_POINTS, 1).map((point) => {
		record(point, 'Teaching point')
		const normalized = {
			id: text(point.id, 'Teaching-point ID', 100),
			title: text(point.title, 'Teaching-point title', 160),
			caption: text(point.caption ?? '', 'Teaching-point caption', 10000, true),
			plays: normalizePlays(point.plays),
			...normalizeView(point, availableCards),
		}
		replay(example, normalized.plays)
		return normalized
	})
	unique(example.points.map((point) => point.id), 'Teaching-point IDs')
	return example
}

function checkSize(value) {
	if (new TextEncoder().encode(value).length > MAX_LECTURE_FILE_BYTES) throw new Error('The lecture file is too large. Maximum size is 2 MB.')
	return value
}

export function validateLecture(source) {
	record(source, 'Lecture')
	if (source.format !== FORMAT) throw new Error('Choose a Ralph lecture file.')
	if (source.version !== 1) throw new Error('This lecture file version is not supported.')
	const lecture = {
		format: FORMAT,
		version: 1,
		id: text(source.id, 'Lecture ID', 100),
		title: text(source.title, 'Lecture title', 160),
		examples: list(source.examples, 'Lecture examples', MAX_EXAMPLES, 1).map(normalizeExample),
	}
	unique(lecture.examples.map((example) => example.id), 'Example IDs')
	checkSize(JSON.stringify(lecture))
	return lecture
}

export function serializeLecture(lecture) {
	return checkSize(`${JSON.stringify(validateLecture(lecture), null, 2)}\n`)
}

export function parseLecture(value) {
	if (typeof value !== 'string') throw new Error('Choose a lecture file containing JSON text.')
	checkSize(value)
	let parsed
	try { parsed = JSON.parse(value.replace(/^\uFEFF/, '')) } catch {
		throw new Error('This is not a valid JSON lecture file.')
	}
	return validateLecture(parsed)
}

function pointAt(example, pointIndex) {
	if (!Number.isInteger(pointIndex) || pointIndex < 0 || pointIndex >= example.points.length) {
		throw new Error('Choose a teaching point in this example.')
	}
	return example.points[pointIndex]
}

export function createSession(source, pointIndex = 0) {
	const example = normalizeExample(source)
	const point = pointAt(example, pointIndex)
	return {
		pointIndex,
		plays: point.plays.map((move) => ({ ...move })),
		...normalizeView(point),
		...replay(example, point.plays),
	}
}

function sessionFromHistory(example, source, plays) {
	record(source, 'Lecture session')
	pointAt(example, source.pointIndex)
	const availableCards = new Set(SEATS.flatMap((name) => example.hands[name]))
	return {
		pointIndex: source.pointIndex,
		plays,
		...normalizeView(source, availableCards),
		...replay(example, plays),
	}
}

export function playLectureCard(source, session, playingSeat, cardId) {
	const example = normalizeExample(source)
	if (example.kind === 'illustration') throw new Error('Illustrations show selected cards only; use a deal or playable position to play cards.')
	const plays = normalizePlays([...list(session.plays, 'Play history', 51), { seat: playingSeat, cardId }])
	return sessionFromHistory(example, session, plays)
}

export function undoLectureCard(source, session) {
	const example = normalizeExample(source)
	const plays = normalizePlays(session.plays)
	// Validate the full history before trimming it, so undo cannot conceal corrupt input.
	replay(example, plays)
	return sessionFromHistory(example, session, plays.slice(0, -1))
}

export function captureTeachingPoint(session, details) {
	record(session, 'Lecture session')
	record(details, 'Teaching-point details')
	return {
		id: text(details.id, 'Teaching-point ID', 100),
		title: text(details.title, 'Teaching-point title', 160),
		caption: text(details.caption ?? '', 'Teaching-point caption', 10000, true),
		plays: normalizePlays(session.plays),
		...normalizeView(session),
	}
}

export function isExploring(source, session) {
	const example = normalizeExample(source)
	const point = pointAt(example, session.pointIndex)
	const current = sessionFromHistory(example, session, normalizePlays(session.plays))
	return JSON.stringify({ plays: current.plays, ...normalizeView(current) }) !==
		JSON.stringify({ plays: point.plays, ...normalizeView(point) })
}
