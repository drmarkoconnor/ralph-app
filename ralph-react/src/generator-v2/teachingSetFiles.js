import { createDeck, DEFAULT_ACOL_SETTINGS, normalizeAcolSettings, SEATS, SUITS } from './generatorV2Engine.js'

export const MAX_SET_FILE_BYTES = 10 * 1024 * 1024
const MAX_BOARDS = 512
const FORMAT = 'ralph-teaching-set'
const DECK = new Map(createDeck().map((card) => [`${card.suitKey}${card.rank}`, card]))
const VULNERABILITIES = { NONE: 'None', LOVE: 'None', NEITHER: 'None', NS: 'NS', EW: 'EW', ALL: 'All', BOTH: 'All' }
const CALL = /^(P|X|XX|[1-7](C|D|H|S|NT))$/
const META_KEYS = ['event', 'site', 'date', 'system', 'scoring']

function object(value, label) {
	if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label} must be an object.`)
	return value
}

function textValue(value, label, max = 32768) {
	if (typeof value !== 'string' || value.length > max) throw new Error(`${label} must be text of at most ${max.toLocaleString()} characters.`)
	return value
}

function inputText(value) {
	if (typeof value !== 'string' || new TextEncoder().encode(value).length > MAX_SET_FILE_BYTES) {
		throw new Error('Choose a text file smaller than 10 MB.')
	}
	return value.replace(/^\uFEFF/, '')
}

function positiveNumber(value, label) {
	const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
	if (!Number.isSafeInteger(number) || number < 1) throw new Error(`${label} must be a positive whole number.`)
	return number
}

function seatValue(value, label) {
	const aliases = { NORTH: 'N', EAST: 'E', SOUTH: 'S', WEST: 'W', 1: 'N', 2: 'E', 3: 'S', 4: 'W' }
	const upper = String(value ?? '').trim().toUpperCase()
	const seat = aliases[upper] || upper
	if (!SEATS.includes(seat)) throw new Error(`${label} must be N, E, S or W.`)
	return seat
}

function metadata(value = {}, label = 'Set details') {
	object(value, label)
	return Object.fromEntries(META_KEYS.filter((key) => Object.hasOwn(value, key)).map((key) => [key, textValue(value[key], `${label}: ${key}`, 1000)]))
}

function validatedHands(hands, label) {
	object(hands, `${label} hands`)
	const seen = new Set()
	const result = {}
	for (const seat of SEATS) {
		if (!Array.isArray(hands[seat]) || hands[seat].length !== 13) throw new Error(`${label}: ${seat} must have exactly 13 cards.`)
		result[seat] = hands[seat].map((source) => {
			object(source, `${label} card`)
			const suitKey = source.suitKey || SUITS.find((suit) => suit.name === source.suit)?.key
			const rank = source.rank === 'T' ? '10' : String(source.rank)
			const card = DECK.get(`${suitKey}${rank}`)
			if (!card) throw new Error(`${label}: a card has an invalid suit or rank.`)
			if (source.suit && source.suit !== card.suit) throw new Error(`${label}: a card has conflicting suit details.`)
			if (seen.has(card.id)) throw new Error(`${label}: duplicate card ${card.label}. Every card must appear once.`)
			seen.add(card.id)
			return { ...card }
		})
	}
	return result
}

function dealHands(value, label) {
	const match = String(value).trim().match(/^([NESW]):\s*(.+)$/i)
	if (!match) throw new Error(`${label}: Deal must start with N:, E:, S: or W:.`)
	const parts = match[2].trim().split(/\s+/)
	if (parts.length !== 4) throw new Error(`${label}: Deal must contain all four complete hands.`)
	const hands = {}
	const start = SEATS.indexOf(match[1].toUpperCase())
	parts.forEach((part, index) => {
		const suits = part.toUpperCase().split('.')
		if (suits.length !== 4) throw new Error(`${label}: each hand must have four dot-separated suits.`)
		hands[SEATS[(start + index) % 4]] = suits.flatMap((ranks, suitIndex) => {
			if (ranks === '-') return []
			if (!/^[AKQJT98765432]*$/.test(ranks)) throw new Error(`${label}: invalid card rank in Deal. Use T for ten and an empty suit for a void.`)
			return [...ranks].map((rank) => ({ suitKey: SUITS[suitIndex].key, rank: rank === 'T' ? '10' : rank }))
		})
	})
	return validatedHands(hands, label)
}

// Keep source annotations as references in teaching files; do not interpret play,
// scores or results as valid for a subsequently edited deal.
function readPbnRecords(raw) {
	const records = []
	let current = null
	let section = ''
	let inComment = false
	let inQuote = false
	let escaped = false
	let inLineComment = false
	let comment = ''
	const annotations = []
	const withoutComments = [...raw].map((character) => {
		if (inLineComment) {
			if (character === '\n') { inLineComment = false; annotations.push(comment.trim()); return '\n' }
			comment += character
			return ' '
		}
		if (inQuote && !inComment) {
			if (character === '"' && !escaped) inQuote = false
			escaped = character === '\\' && !escaped
			return character
		}
		if (character === '"' && !inComment) { inQuote = true; escaped = false; return character }
		if (character === ';' && !inComment) { inLineComment = true; comment = ''; return ' ' }
		if (character === '{' && !inComment) { inComment = true; comment = ''; return ' ' }
		if (character === '}' && inComment) { inComment = false; annotations.push(comment.trim()); return ' ' }
		if (inComment) { comment += character; return character === '\n' ? '\n' : ' ' }
		return character
	}).join('')
	if (inLineComment) annotations.push(comment.trim())
	if (inComment) throw new Error('The PBN contains an unfinished {comment}.')
	const finish = () => {
		if (current) records.push(current)
		current = null
		section = ''
	}
	for (const line of withoutComments.split(/\r?\n/)) {
		const trimmed = line.trim()
		if (!trimmed || trimmed.startsWith('%') || trimmed.startsWith(';')) continue
		if (trimmed.startsWith('[')) {
			const tag = trimmed.match(/^\[\s*([A-Za-z][\w]*)\s+"((?:\\.|[^"\\])*)"\s*\]\s*(?:;.*)?$/)
			if (!tag) throw new Error('The PBN contains an unreadable tag. Check its square brackets and quotation marks.')
			const name = tag[1]
			const value = tag[2].replace(/\\(["\\])/g, '$1')
			if (current?.values.Deal && ['Event', 'Board', 'Deal'].includes(name)) finish()
			current ||= { values: {}, tags: [], auctionLines: [], otherLines: [] }
			if (['Board', 'Dealer', 'Vulnerable', 'Deal', 'Auction'].includes(name) && Object.hasOwn(current.values, name)) {
				throw new Error(`The PBN repeats the ${name} tag within one board.`)
			}
			// Only known tag names are used as object keys; arbitrary tags remain data.
			if (['Board', 'Dealer', 'Vulnerable', 'Deal', 'Auction', 'Contract', 'Declarer', 'Event', 'Site', 'Date', 'System', 'Scoring'].includes(name)) current.values[name] = value
			current.tags.push({ name, value })
			section = name === 'Auction' ? 'auction' : name === 'Play' ? 'play' : ''
		} else if (current && section === 'auction') current.auctionLines.push(trimmed)
		else if (current) current.otherLines.push(trimmed)
		else if (trimmed !== '*') throw new Error('This does not look like a PBN file. Choose a file containing Board and Deal tags.')
	}
	finish()
	return { records, annotations }
}

function auctionCalls(lines, label) {
	const calls = []
	let annotated = false
	for (const line of lines) {
		const cleaned = line.replace(/;.*$/, '').replace(/=\d+=|\$\d+/g, () => { annotated = true; return ' ' })
		for (const rawToken of cleaned.split(/\s+/).filter(Boolean)) {
			let token = rawToken.toUpperCase()
			if (token === '*') continue
			if (/[!?]/.test(token)) { annotated = true; token = token.replace(/[!?]+/g, '') }
			if (!token) continue
			if (token === 'AP') {
				let trailing = 0
				for (let i = calls.length - 1; i >= 0 && calls[i] === 'P'; i--) trailing++
				const needed = calls.some((call) => call !== 'P') ? 3 : 4
				calls.push(...Array(Math.max(0, needed - trailing)).fill('P'))
				continue
			}
			if (token === 'PASS') token = 'P'
			if (!CALL.test(token)) throw new Error(`${label}: auction call "${rawToken}" is not supported. Check the original PBN before importing.`)
			calls.push(token)
		}
	}
	return { calls, annotated }
}

export function importPbnSet(text, { filename = '' } = {}) {
	const { records, annotations } = readPbnRecords(inputText(text))
	if (!records.length) throw new Error('No boards were found in this PBN file.')
	if (records.length > MAX_BOARDS) throw new Error(`Open no more than ${MAX_BOARDS} boards at a time.`)
	const numbers = new Set()
	const warnings = []
	let hasReferenceData = annotations.length > 0
	const boards = records.map((record, index) => {
		const tags = record.values
		const label = `Board ${tags.Board || index + 1}`
		for (const key of ['Board', 'Dealer', 'Vulnerable', 'Deal']) if (!Object.hasOwn(tags, key)) throw new Error(`${label}: the required ${key} tag is missing.`)
		const number = positiveNumber(tags.Board, `${label} number`)
		if (numbers.has(number)) throw new Error(`Board number ${number} appears more than once. Give each board a unique number before importing.`)
		numbers.add(number)
		const dealer = seatValue(tags.Dealer, `${label} dealer`)
		const vul = VULNERABILITIES[String(tags.Vulnerable).trim().toUpperCase()]
		if (!vul) throw new Error(`${label}: vulnerability must be None, NS, EW or All.`)
		const { calls, annotated } = auctionCalls(record.auctionLines, label)
		const auctionStart = Object.hasOwn(tags, 'Auction') ? seatValue(tags.Auction, `${label} auction starting seat`) : dealer
		const sourceMeta = Object.fromEntries(META_KEYS.filter((key) => Object.hasOwn(tags, key[0].toUpperCase() + key.slice(1))).map((key) => [key, tags[key[0].toUpperCase() + key.slice(1)]]))
		const contract = String(tags.Contract || '').toUpperCase()
		const declarer = String(tags.Declarer || '').toUpperCase()
		const needsTeachingReview = calls.length > 0 && auctionStart !== dealer
		if (needsTeachingReview) warnings.push(`${label}: the recorded auction starts at ${auctionStart}, not dealer ${dealer}. Review the auction before exporting or playing.`)
		if (contract && !/^(?:[1-7](?:C|D|H|S|NT)(?:XX|X)?|PASS|PASSED OUT)$/.test(contract) && contract !== '?') warnings.push(`${label}: the recorded contract was kept only as a source reference.`)
		hasReferenceData ||= annotated || record.otherLines.length > 0 || record.tags.some((tag) => !['Event', 'Site', 'Date', 'Board', 'Dealer', 'Vulnerable', 'Deal', 'Auction', 'Contract', 'Declarer', 'Note', 'System', 'Scoring'].includes(tag.name))
		return {
			id: `pbn-${number}-${index}`,
			keep: true,
			number,
			dealer,
			vul,
			dealPrefix: tags.Deal.trim().charAt(0).toUpperCase(),
			hands: dealHands(tags.Deal, label),
			topicId: 'imported_pbn',
			topicTitle: 'Imported PBN',
			quality: 'manual',
			auction: calls,
			auctionText: calls.join(' '),
			auctionStart,
			suggestedAuction: [],
			suggestedAuctionText: '',
			notes: record.tags.filter((tag) => tag.name === 'Note').map((tag) => tag.value.replace(/^\d+:\s*/, '')).join('\n\n'),
			sourceMeta,
			sourceFilename: String(filename).split(/[\\/]/).pop(),
			pbnTags: record.tags,
			pbnAnnotations: [...(index === 0 ? annotations : []), ...(annotated ? record.auctionLines : []), ...record.otherLines],
			...(/^[1-7](C|D|H|S|NT)(XX|X)?$/.test(contract) ? { importedContract: contract } : {}),
			...(SEATS.includes(declarer) ? { importedDeclarer: declarer } : {}),
			...(needsTeachingReview ? { needsTeachingReview: true, teachingReviewReason: `The imported auction starts at ${auctionStart}, but this board's dealer is ${dealer}. Correct or clear the auction, then mark the lesson reviewed.` } : {}),
		}
	})
	if (hasReferenceData) warnings.push('Extra PBN tags, comments and recorded play are retained as source references in teaching-set files; they are not replayed or included in Dealer4 exports.')
	warnings.push('PBN can restore only information saved in the file. Save a teaching set to retain your notes, grades, order and settings for next time.')
	return { boards, meta: { ...boards[0].sourceMeta }, warnings }
}

function stringArray(value, label, max = 2048) {
	if (!Array.isArray(value) || value.length > max) throw new Error(`${label} must be a list of at most ${max} text items.`)
	return value.map((item) => textValue(item, label))
}

function validatedBoard(source, index) {
	object(source, `Board ${index + 1}`)
	const number = positiveNumber(source.number, `Board ${index + 1} number`)
	const label = `Board ${number}`
	const board = {
		id: source.id === undefined ? `teaching-${number}-${index}` : textValue(source.id, `${label} ID`, 200),
		number,
		dealer: seatValue(source.dealer, `${label} dealer`),
		vul: VULNERABILITIES[String(source.vul).toUpperCase()],
		hands: validatedHands(source.hands, label),
		keep: source.keep !== false,
		topicId: source.topicId === undefined ? 'manual_board' : textValue(source.topicId, `${label} topic`, 200),
		topicTitle: source.topicTitle === undefined ? 'Teaching board' : textValue(source.topicTitle, `${label} topic title`, 1000),
		auctionText: source.auctionText === undefined ? '' : textValue(source.auctionText, `${label} auction`),
		notes: source.notes === undefined ? '' : textValue(source.notes, `${label} notes`),
	}
	if (!board.id || !board.vul) throw new Error(`${label} has an invalid ID or vulnerability.`)
	for (const key of ['keep', 'needsTeachingReview', 'teachingPlanActive']) {
		if (source[key] !== undefined) {
			if (typeof source[key] !== 'boolean') throw new Error(`${label}: ${key} must be true or false.`)
			board[key] = source[key]
		}
	}
	for (const key of ['quality', 'suggestedAuctionText', 'teachingReviewReason', 'sourceFilename', 'importedContract']) {
		if (source[key] !== undefined) board[key] = textValue(source[key], `${label}: ${key}`)
	}
	for (const key of ['dealPrefix', 'auctionStart', 'importedDeclarer']) {
		if (source[key] !== undefined) board[key] = seatValue(source[key], `${label}: ${key}`)
	}
	if (board.importedContract && !/^[1-7](C|D|H|S|NT)(XX|X)?$/.test(board.importedContract)) throw new Error(`${label} has an invalid recorded contract.`)
	for (const key of ['auction', 'suggestedAuction', 'pbnAnnotations']) {
		if (source[key] !== undefined) board[key] = stringArray(source[key], `${label}: ${key}`)
	}
	if (source.sourceMeta !== undefined) board.sourceMeta = metadata(source.sourceMeta, `${label} source details`)
	if (source.difficulty !== undefined) {
		if (!['', 'easy', 'moderate', 'difficult', 'hard'].includes(source.difficulty)) throw new Error(`${label} has an unknown difficulty grade.`)
		board.difficulty = source.difficulty
	}
	if (source.originalNumber !== undefined) board.originalNumber = positiveNumber(source.originalNumber, `${label} original number`)
	if (source.originalOrder !== undefined) {
		if (!Number.isSafeInteger(source.originalOrder) || source.originalOrder < 0) throw new Error(`${label} has an invalid original order.`)
		board.originalOrder = source.originalOrder
	}
	if (source.pbnTags !== undefined) {
		if (!Array.isArray(source.pbnTags) || source.pbnTags.length > 2048) throw new Error(`${label} has too many source tags.`)
		board.pbnTags = source.pbnTags.map((tag) => ({ name: textValue(tag?.name, `${label} tag name`, 100), value: textValue(tag?.value, `${label} tag value`) }))
	}
	if (board.auctionText.trim() && board.auctionStart && board.auctionStart !== board.dealer) {
		if (!board.needsTeachingReview || !board.teachingReviewReason) board.teachingReviewReason = `The imported auction starts at ${board.auctionStart}, but this board's dealer is ${board.dealer}. Correct or clear the auction, then mark the lesson reviewed.`
		board.needsTeachingReview = true
	}
	return board
}

function validatedSnapshot(source) {
	object(source, 'Teaching set')
	if (!Array.isArray(source.boards) || source.boards.length > MAX_BOARDS) throw new Error(`A teaching set must contain no more than ${MAX_BOARDS} boards.`)
	const boards = source.boards.map(validatedBoard)
	if (new Set(boards.map((board) => board.id)).size !== boards.length) throw new Error('The teaching set contains duplicate board IDs.')
	if (new Set(boards.map((board) => board.number)).size !== boards.length) throw new Error('The teaching set contains duplicate board numbers.')
	const snapshot = { boards, meta: metadata(source.meta || {}) }
	for (const key of ['presetId', 'sourceFilename', 'status']) if (source[key] !== undefined) snapshot[key] = textValue(source[key], `Teaching set: ${key}`)
	for (const key of ['count', 'startBoard']) if (source[key] !== undefined) snapshot[key] = positiveNumber(source[key], `Teaching set: ${key}`)
	if (snapshot.count > MAX_BOARDS) throw new Error(`Generate no more than ${MAX_BOARDS} boards at a time.`)
	for (const [key, choices] of Object.entries({ dealerMode: ['cycle', 'fixed'], dealerSeat: SEATS, auctionMode: ['blank', 'suggest', 'auto'] })) {
		if (source[key] !== undefined) {
			if (!choices.includes(source[key])) throw new Error(`Teaching set: ${key} has an invalid value.`)
			snapshot[key] = source[key]
		}
	}
	for (const key of ['showHints', 'dealer4Mode']) if (source[key] !== undefined) {
		if (typeof source[key] !== 'boolean') throw new Error(`Teaching set: ${key} must be true or false.`)
		snapshot[key] = source[key]
	}
	if (source.warnings !== undefined) snapshot.warnings = stringArray(source.warnings, 'Teaching-set warnings', 1024)
	if (source.acolSettings !== undefined) {
		object(source.acolSettings, 'ACOL settings')
		const selected = Object.fromEntries(Object.keys(DEFAULT_ACOL_SETTINGS).filter((key) => Object.hasOwn(source.acolSettings, key)).map((key) => [key, source.acolSettings[key]]))
		const normalized = normalizeAcolSettings(selected)
		for (const [key, value] of Object.entries(selected)) if (typeof value !== typeof DEFAULT_ACOL_SETTINGS[key] || normalized[key] !== value) throw new Error(`ACOL setting ${key} is invalid.`)
		snapshot.acolSettings = normalized
	}
	if (source.constraints !== undefined) {
		object(source.constraints, 'Point constraints')
		if (source.constraints.hcpRanges !== undefined) object(source.constraints.hcpRanges, 'Hand point ranges')
		for (const seat of SEATS) if (source.constraints.hcpRanges?.[seat] !== undefined) object(source.constraints.hcpRanges[seat], `${seat} point range`)
		const range = (min, max, maximum, label) => {
			if (min === undefined) min = 0
			if (max === undefined) max = maximum
			if (![min, max].every((value) => typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value)))) throw new Error(`${label} is invalid.`)
			const values = [min, max].map(Number)
			if (!values.every((value) => Number.isInteger(value) && value >= 0 && value <= maximum) || values[0] > values[1]) throw new Error(`${label} is invalid.`)
			return { min: values[0], max: values[1] }
		}
		const hcpRanges = Object.fromEntries(SEATS.map((seat) => [seat, range(source.constraints.hcpRanges?.[seat]?.min, source.constraints.hcpRanges?.[seat]?.max, 37, `${seat} point range`)]))
		const ns = range(source.constraints.nsMin, source.constraints.nsMax, 40, 'North-South point range')
		const ew = range(source.constraints.ewMin, source.constraints.ewMax, 40, 'East-West point range')
		snapshot.constraints = { hcpRanges, nsMin: ns.min, nsMax: ns.max, ewMin: ew.min, ewMax: ew.max }
	}
	return snapshot
}

export function serializeTeachingSet(snapshot) {
	const content = JSON.stringify({ format: FORMAT, version: 1, snapshot: validatedSnapshot(snapshot) }, null, 2) + '\n'
	inputText(content)
	return content
}

export function parseTeachingSet(text) {
	let file
	try { file = JSON.parse(inputText(text)) } catch (error) {
		if (error instanceof SyntaxError) throw new Error('This teaching-set file is not valid JSON. Choose a file downloaded with Save teaching set.')
		throw error
	}
	object(file, 'Teaching-set file')
	if (file.format !== FORMAT) throw new Error('Choose a Ralph teaching-set file downloaded with Save teaching set.')
	if (file.version !== 1) throw new Error('This teaching-set version is not supported. Keep the original file and open it with a compatible version of Ralph.')
	return validatedSnapshot(file.snapshot)
}

export function revisedPbnFilename(sourceFilename, fallbackDate = '') {
	const name = String(sourceFilename || '').split(/[\\/]/).pop()
	const stem = name.replace(/(?:\.ralph)?(?:\.teaching)?\.(?:json|pbn)$/i, '').replace(/[^a-zA-Z0-9 _.-]/g, '-').replace(/^[. ]+|[. ]+$/g, '').slice(0, 100)
	return `${stem || `bbc-generator2-${String(fallbackDate).replace(/[^0-9]/g, '') || 'set'}`}-revised.pbn`
}
