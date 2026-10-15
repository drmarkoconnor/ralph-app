import { useState } from 'react'
import HintBubble from './HintBubble.jsx'
import {
	DIFFICULTIES,
	difficultyLabel,
	getIntendedDeclarer,
	getRenumberPreview,
	getTeachingPlan,
	getTeachingReviewBoards,
	moveKeptBoard,
	pairBoardsByDifficulty,
	renumberKeptBoards,
	setBoardDifficulty,
} from './boardOrganisation.js'

const buttonClass = 'rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:opacity-40'
const sequence = (boards) => boards.map((board) => board.number).join(' → ') || '—'

export default function BoardOrganiser({ boards, onChange, showHints = true }) {
	const [history, setHistory] = useState([])
	const [renumberOpen, setRenumberOpen] = useState(false)
	const [startNumber, setStartNumber] = useState(1)
	const [acknowledged, setAcknowledged] = useState(false)
	const [notice, setNotice] = useState('')
	const plan = getTeachingPlan(boards)
	const reviewBoards = getTeachingReviewBoards(boards)
	const preview = getRenumberPreview(boards, startNumber)
	const lastChange = history[history.length - 1]
	// External edits invalidate undo rather than discarding a teacher's newer edits.
	const canUndo = lastChange?.after === boards

	const commit = (nextBoards, message) => {
		if (nextBoards === boards) return
		setHistory((previous) => [...(canUndo ? previous : []), { before: boards, after: nextBoards }].slice(-20))
		setNotice(message)
		setRenumberOpen(false)
		setAcknowledged(false)
		onChange(nextBoards, message)
	}
	const undo = () => {
		if (!canUndo) return
		setHistory((previous) => previous.slice(0, -1))
		setRenumberOpen(false)
		setAcknowledged(false)
		setNotice('Last organiser change undone.')
		onChange(lastChange.before, 'Last organiser change undone.')
	}
	const openRenumbering = () => {
		setStartNumber(Math.min(...plan.fullOrder.map((board) => board.number)))
		setAcknowledged(false)
		setRenumberOpen(true)
	}

	if (!plan.fullOrder.length) return null

	return (
		<details className="rounded-xl border border-slate-200 bg-white shadow-sm">
			<summary className="cursor-pointer rounded-xl px-4 py-3 font-black text-slate-900 focus-visible:outline-2 focus-visible:outline-sky-600">
				Organise boards <span className="ml-2 text-xs font-semibold text-slate-500">{plan.fullOrder.length} kept · paired progression</span>
				{reviewBoards.length > 0 && <span className="ml-2 text-xs font-bold text-amber-800">{reviewBoards.length} need review</span>}
			</summary>
			<div className="space-y-4 border-t border-slate-100 p-4">
				{showHints && <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold text-slate-800">
					<span className="inline-flex items-center gap-2">Using paired packs <HintBubble enabled={showHints} title="Using paired packs">
						<p>1. Give each board a difficulty for your class. These are your judgements, not automatic scores.</p>
						<p>2. Choose <strong>Pair by difficulty</strong>. For eight boards, aim for two Easy, two Moderate, two Difficult and two Hard. Use ↑ and ↓ to adjust the order.</p>
						<p>3. With three tables, give each table the full set. With six tables, start three with Pack A and three with Pack B, then swap. Follow the board lists on page 1 of the teacher PDF.</p>
					</HintBubble></span>
					<span className="inline-flex items-center gap-2">Board numbers <HintBubble enabled={showHints} title="Keep or change board numbers?">
						<p><strong>Already dealt?</strong> Pair or move the boards, then use the printed Pack A and B lists. The numbers on your physical boards stay the same.</p>
						<p><strong>Preparing a new set?</strong> After ordering, choose <strong>Renumber before dealing</strong> to make the packs odd and even. Check the preview, review any flagged auctions and Teacher Notes, then export and deal.</p>
						<p>Renumbering can change dealer and vulnerability. Pairing and the move arrows keep them unchanged.</p>
					</HintBubble></span>
				</div>}
				<p className="text-sm text-slate-600">Grade each hand for this class, then pair similar levels. Everyone can play the full set; for more tables, split it into Packs A and B and swap after each pack. Each pack follows its printed order.</p>
				<div className="flex flex-wrap gap-2">
					<button type="button" className={buttonClass} disabled={!plan.fullOrder.some((board) => board.difficulty)} onClick={() => commit(pairBoardsByDifficulty(boards), 'Arranged easy to hard, with unrated hands last. Check both pack lists; board numbers and hands are unchanged.')}>
						Pair by difficulty
					</button>
					<button type="button" className={buttonClass} disabled={!canUndo} onClick={undo}>Undo last change</button>
					<button type="button" className={buttonClass} onClick={openRenumbering}>Renumber before dealing…</button>
				</div>
				<p className="text-xs text-slate-500">Move buttons and pairing keep physical board numbers, dealer, vulnerability and cards unchanged. Excluded boards stay outside the plan. Undo is available until you edit a board elsewhere.</p>
				<div className="overflow-hidden rounded-lg border border-slate-200">
					{plan.fullOrder.map((board, index) => {
						const declarer = getIntendedDeclarer(board)
						return (
							<div key={board.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-3 py-3 last:border-b-0">
								<div className="min-w-32 flex-1">
									<div className="text-sm font-black text-slate-900">Board {board.number} <span className="ml-1 text-xs font-semibold text-slate-500">Pack {index % 2 === 0 ? 'A' : 'B'}</span></div>
									<div className="mt-0.5 text-xs text-slate-500">{difficultyLabel(board.difficulty)} · {declarer ? `Declarer ${declarer}` : 'Declarer not established'}{board.originalNumber !== undefined && board.originalNumber !== board.number ? ` · formerly ${board.originalNumber}` : ''}</div>
									{board.needsTeachingReview && <a href={`#review-${board.id}`} className="mt-1 block text-xs font-bold text-amber-800 underline underline-offset-2">Review this board’s auction and Teacher Notes</a>}
								</div>
								<div role="group" aria-label={`Difficulty for board ${board.number}`} className="flex flex-wrap gap-1">
									{DIFFICULTIES.map(({ value, label }) => (
										<button key={value} type="button" aria-pressed={board.difficulty === value} aria-label={`${label} difficulty for board ${board.number}`} onClick={() => commit(setBoardDifficulty(boards, board.id, board.difficulty === value ? '' : value), `Board ${board.number}: ${board.difficulty === value ? 'Unrated' : label}.`)} className={`rounded-md border px-2 py-1.5 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${board.difficulty === value ? 'border-sky-700 bg-sky-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>
											{label}
										</button>
									))}
								</div>
								<div className="flex gap-1">
									<button type="button" className={buttonClass} disabled={index === 0} aria-label={`Move board ${board.number} earlier`} onClick={() => commit(moveKeptBoard(boards, board.id, -1), `Board ${board.number} moved earlier; physical board numbers are unchanged.`)}>↑</button>
									<button type="button" className={buttonClass} disabled={index === plan.fullOrder.length - 1} aria-label={`Move board ${board.number} later`} onClick={() => commit(moveKeptBoard(boards, board.id, 1), `Board ${board.number} moved later; physical board numbers are unchanged.`)}>↓</button>
								</div>
							</div>
						)
					})}
				</div>
				<div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
					<p><strong>Full set:</strong> {sequence(plan.fullOrder)}</p>
					{plan.packs.map((pack) => <p key={pack.label}><strong>{pack.label}:</strong> {sequence(pack.boards)}{pack.boards.length > 0 && <span className="ml-2 text-xs text-slate-500">Start with {pack.boards[0].number}</span>}</p>)}
					{!plan.oddEvenPacks && plan.fullOrder.length > 1 && <p className="text-xs text-slate-500">Already dealt? Use these board lists. Before dealing a new set, renumber to make the packs easy to split into odd and even boards.</p>}
					<p className="text-xs text-slate-500">Declarer comes from a completed auction. Check the seats for a varied learning experience; difficulty alone cannot guarantee equal declarer practice.</p>
				</div>
				{plan.warnings.length > 0 && <ul className="list-disc space-y-1 rounded-lg bg-amber-50 py-3 pl-8 pr-3 text-xs text-amber-900">{plan.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
				{renumberOpen && (
					<section aria-label="Renumber preview" className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
						<h3 className="text-sm font-black text-slate-900">Prepare a newly numbered set</h3>
						<p className="text-xs text-slate-700">Use this before dealing into physical boards. Cards stay in their compass seats. Standard dealer and vulnerability follow the new numbers. Auctions and suggestions are cleared where the dealer changes; affected Teacher Notes need review before export.</p>
						<label className="flex items-center gap-2 text-xs font-bold text-slate-800">Starting board number <input aria-label="Starting board number for renumbering" type="number" min="1" step="1" value={startNumber} onChange={(event) => { setStartNumber(event.target.value); setAcknowledged(false) }} className="w-24 rounded-md border border-slate-300 bg-white px-2 py-1.5" /></label>
						<div className="overflow-x-auto">
							<table className="w-full text-left text-xs">
								<thead><tr className="border-b border-amber-200"><th className="py-2 pr-3">Board</th><th className="py-2 pr-3">Dealer</th><th className="py-2 pr-3">Vulnerability</th><th className="py-2">Review</th></tr></thead>
								<tbody>{preview.rows.map((row) => <tr key={row.id} className="border-b border-amber-100"><td className="py-1.5 pr-3 font-bold">{row.fromNumber} → {row.toNumber}</td><td className="py-1.5 pr-3">{row.fromDealer} → {row.toDealer}</td><td className="py-1.5 pr-3">{row.fromVul} → {row.toVul}</td><td className="py-1.5">{row.dealerChanged ? 'Auction cleared; review Teacher Notes' : row.vulnerabilityChanged ? 'Review auction and Teacher Notes' : 'No dealer / vulnerability change'}</td></tr>)}</tbody>
							</table>
						</div>
						{preview.errors.map((error) => <p key={error} className="text-xs font-bold text-rose-800">{error}</p>)}
						<label className="flex items-start gap-2 text-xs font-semibold text-slate-800"><input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} className="mt-0.5" />I am preparing a new physical set. I understand the changes above and will review affected auctions and Teacher Notes before exporting.</label>
						<div className="flex flex-wrap gap-2">
							<button type="button" disabled={!acknowledged || preview.errors.length > 0 || preview.changesCount === 0} onClick={() => commit(renumberKeptBoards(boards, startNumber), `Boards renumbered. ${preview.reviewCount ? `${preview.reviewCount} board${preview.reviewCount === 1 ? '' : 's'} need teaching review before export.` : 'Dealer and vulnerability are unchanged.'}`)} className={`${buttonClass} border-amber-400`}>Apply new numbering</button>
							<button type="button" className={buttonClass} onClick={() => setRenumberOpen(false)}>Cancel</button>
						</div>
					</section>
				)}
				<p role="status" className="text-xs font-semibold text-sky-800">{notice}</p>
			</div>
		</details>
	)
}
