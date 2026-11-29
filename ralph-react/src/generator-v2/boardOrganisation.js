import { validateAuction } from '../lib/bridgeCore.js'
import { dealerForBoard, normalizeAuctionText, vulnerabilityForBoard } from './generatorV2Engine.js'

export const DIFFICULTIES = [
	{ value: 'easy', label: 'Easy' },
	{ value: 'moderate', label: 'Moderate' },
	{ value: 'difficult', label: 'Difficult' },
	{ value: 'hard', label: 'Hard' },
]

const isKept = (board) => board.keep !== false
const difficultyIndex = (board) => {
	const index = DIFFICULTIES.findIndex(({ value }) => value === board.difficulty)
	return index < 0 ? DIFFICULTIES.length : index
}

export function difficultyLabel(value) {
	return DIFFICULTIES.find((item) => item.value === value)?.label || 'Unrated'
}

// Organisation metadata stays outside the PBN export shape. Hands and seat assignments
// are never changed when organising or renumbering a set.
function withProvenance(board, index) {
	return {
		...board,
		originalNumber: board.originalNumber ?? board.number,
		originalOrder: board.originalOrder ?? index,
		teachingPlanActive: true,
	}
}

function replaceKept(boards, replacement) {
	let index = 0
	return boards.map((board) => isKept(board) ? replacement[index++] : board)
}

export function setBoardDifficulty(boards, boardId, difficulty) {
	if (difficulty && !DIFFICULTIES.some(({ value }) => value === difficulty)) {
		throw new Error('Choose Easy, Moderate, Difficult or Hard.')
	}
	return boards.map((board, index) => board.id === boardId && isKept(board)
		? { ...withProvenance(board, index), difficulty: difficulty || '' }
		: board)
}

export function pairBoardsByDifficulty(boards) {
	const kept = boards.map((board, index) => ({ board, index })).filter(({ board }) => isKept(board))
	kept.sort((a, b) => difficultyIndex(a.board) - difficultyIndex(b.board) || a.index - b.index)
	return replaceKept(boards, kept.map(({ board, index }) => withProvenance(board, index)))
}

export function moveKeptBoard(boards, boardId, direction) {
	const kept = boards.map((board, index) => ({ board, index })).filter(({ board }) => isKept(board))
	const from = kept.findIndex(({ board }) => board.id === boardId)
	const to = from + direction
	if ((direction !== -1 && direction !== 1) || from < 0 || to < 0 || to >= kept.length) return boards
	;[kept[from], kept[to]] = [kept[to], kept[from]]
	return replaceKept(boards, kept.map(({ board, index }) => withProvenance(board, index)))
}

export function getIntendedDeclarer(board) {
	if (!['N', 'E', 'S', 'W'].includes(board.dealer) || board.needsTeachingReview) return null
	const calls = normalizeAuctionText(board.auctionText)
	// The shared parser validates bids; also reject calls after a completed auction.
	let passes = 0
	let hasBid = false
	for (let index = 0; index < calls.length; index++) {
		if (calls[index] === 'P') passes++
		else {
			passes = 0
			hasBid = true
		}
		if (passes === (hasBid ? 3 : 4) && index !== calls.length - 1) return null
	}
	if (!hasBid || passes !== 3) return null
	const auction = validateAuction(board.dealer, calls)
	return auction.legal ? auction.declarer || null : null
}

export function getTeachingPlan(boards = []) {
	const fullOrder = boards.filter(isKept)
	const groups = [fullOrder.filter((_, index) => index % 2 === 0), fullOrder.filter((_, index) => index % 2 === 1)]
	const parity = groups.map((group) => {
		if (!group.length) return ''
		if (group.every((board) => Number.isInteger(board.number) && board.number % 2 === 1)) return 'odd'
		if (group.every((board) => Number.isInteger(board.number) && board.number % 2 === 0)) return 'even'
		return ''
	})
	const oddEvenPacks = Boolean(parity[0] && parity[1] && parity[0] !== parity[1])
	const packs = groups.map((group, index) => ({
		label: `Pack ${index === 0 ? 'A' : 'B'}${oddEvenPacks ? ` (${parity[index]} boards)` : ''}`,
		boards: group,
	}))
	const warnings = []
	const unrated = fullOrder.filter((board) => difficultyIndex(board) === DIFFICULTIES.length)
	if (unrated.length) warnings.push(`${unrated.length} board${unrated.length === 1 ? ' is' : 's are'} unrated; grade them to assess the progression.`)
	const missing = DIFFICULTIES.filter(({ value }) => !fullOrder.some((board) => board.difficulty === value))
	if (fullOrder.length && missing.length) warnings.push(`No ${missing.map(({ label }) => label.toLowerCase()).join(', ')} boards in this set.`)
	const uneven = DIFFICULTIES.filter(({ value }) => groups[0].filter((board) => board.difficulty === value).length !== groups[1].filter((board) => board.difficulty === value).length)
	if (uneven.length) warnings.push(`Packs have different numbers of ${uneven.map(({ label }) => label.toLowerCase()).join(', ')} boards. Adjust the selection or order to suit the class.`)
	if (groups[0].length !== groups[1].length) warnings.push('The two packs have different numbers of boards.')
	if (groups.some((group) => group.some((board, index) => index > 0 && difficultyIndex(board) < difficultyIndex(group[index - 1])))) {
		warnings.push('A pack moves from a harder grade to an easier grade; check its play order.')
	}
	if (new Set(fullOrder.map((board) => board.number)).size !== fullOrder.length) warnings.push('Board numbers must be unique before exporting or playing.')
	const orderChanged = fullOrder.some((board, index) => index > 0 && (board.originalOrder ?? boards.indexOf(board)) < (fullOrder[index - 1].originalOrder ?? boards.indexOf(fullOrder[index - 1])))
	return {
		fullOrder,
		packs,
		rows: fullOrder.map((board, index) => ({
			boardNumber: board.number,
			originalNumber: board.originalNumber ?? board.number,
			difficulty: difficultyLabel(board.difficulty),
			pack: index % 2 === 0 ? 'A' : 'B',
			declarer: getIntendedDeclarer(board),
		})),
		warnings,
		oddEvenPacks,
		isOrganised: fullOrder.some((board) => board.teachingPlanActive || board.difficulty || board.originalNumber !== undefined),
		orderChanged,
		renumbered: fullOrder.some((board) => board.originalNumber !== undefined && board.originalNumber !== board.number),
	}
}

export function getRenumberPreview(boards, startNumber) {
	const kept = boards.filter(isKept)
	const start = Number(startNumber)
	const errors = []
	if (!Number.isSafeInteger(start) || start < 1 || start > Number.MAX_SAFE_INTEGER - Math.max(0, kept.length - 1)) {
		errors.push('The starting board must be a positive whole number.')
		return { rows: [], errors, changesCount: 0, reviewCount: 0, auctionClearCount: 0 }
	}
	const excludedNumbers = new Set(boards.filter((board) => !isKept(board)).map((board) => board.number))
	const rows = kept.map((board, index) => {
		const toNumber = start + index
		const toDealer = dealerForBoard(toNumber)
		const toVul = vulnerabilityForBoard(toNumber)
		const dealerChanged = board.dealer !== toDealer
		const vulnerabilityChanged = board.vul !== toVul
		if (excludedNumbers.has(toNumber)) errors.push(`Board ${toNumber} belongs to an excluded board. Choose a different starting number or remove that excluded board first.`)
		return {
			id: board.id,
			fromNumber: board.number,
			toNumber,
			fromDealer: board.dealer,
			toDealer,
			fromVul: board.vul,
			toVul,
			dealerChanged,
			vulnerabilityChanged,
			requiresReview: dealerChanged || vulnerabilityChanged,
			changed: board.number !== toNumber || dealerChanged || vulnerabilityChanged,
		}
	})
	return {
		rows,
		errors,
		changesCount: rows.filter((row) => row.changed).length,
		reviewCount: rows.filter((row) => row.requiresReview).length,
		auctionClearCount: rows.filter((row) => row.dealerChanged).length,
	}
}

export function renumberKeptBoards(boards, startNumber) {
	const preview = getRenumberPreview(boards, startNumber)
	if (preview.errors.length) throw new Error(preview.errors.join(' '))
	const byId = new Map(preview.rows.map((row) => [row.id, row]))
	return boards.map((board, index) => {
		const row = byId.get(board.id)
		if (!row) return board
		const changes = []
		if (row.dealerChanged) changes.push(`dealer ${row.fromDealer} → ${row.toDealer}; the previous auction and suggestion were cleared`)
		if (row.vulnerabilityChanged) changes.push(`vulnerability ${row.fromVul} → ${row.toVul}`)
		return {
			...withProvenance(board, index),
			number: row.toNumber,
			dealer: row.toDealer,
			vul: row.toVul,
			...(row.dealerChanged ? { auction: [], auctionText: '', auctionStart: row.toDealer, suggestedAuction: [], suggestedAuctionText: '', importedContract: undefined, importedDeclarer: undefined } : {}),
			...(row.requiresReview ? {
				needsTeachingReview: true,
				teachingReviewReason: `Renumbered from board ${row.fromNumber}: ${changes.join('; ')}. Review the auction and Teacher Notes before exporting or playing.`,
			} : {}),
		}
	})
}

export function getTeachingReviewBoards(boards) {
	return boards.filter((board) => isKept(board) && board.needsTeachingReview)
}

export function getBoardExportIssue(boards) {
	const kept = boards.filter(isKept)
	const numbers = kept.map((board) => board.number)
	if (numbers.some((number) => !Number.isSafeInteger(number) || number < 1)) return 'Each board needs a positive whole board number before exporting or playing.'
	const duplicates = [...new Set(numbers.filter((number, index) => numbers.indexOf(number) !== index))]
	if (duplicates.length) return `Duplicate board number${duplicates.length === 1 ? '' : 's'}: ${duplicates.join(', ')}. Give each kept board a unique number before exporting or playing.`
	const review = getTeachingReviewBoards(kept)
	if (review.length) return `Review the auction and Teacher Notes for board${review.length === 1 ? '' : 's'} ${review.map((board) => board.number).join(', ')} after changes, then mark them reviewed before exporting or playing.`
	return ''
}
