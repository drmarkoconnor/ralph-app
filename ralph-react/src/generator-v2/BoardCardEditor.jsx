import { useId, useState } from 'react'
import { hcp, RANKS, SEATS, suitLengths } from './generatorV2Engine'
import { boardHandsEqual, swapBoardCards } from './boardEditing'

const SUITS = [
	{ key: 'S', symbol: '♠', name: 'Spades' },
	{ key: 'H', symbol: '♥', name: 'Hearts' },
	{ key: 'D', symbol: '♦', name: 'Diamonds' },
	{ key: 'C', symbol: '♣', name: 'Clubs' },
]
const SEAT_NAMES = { N: 'North', E: 'East', S: 'South', W: 'West' }
const cardName = (card) => `${card.rank} of ${card.suit || SUITS.find((suit) => suit.key === card.suitKey)?.name}`

export default function BoardCardEditor({ board, onSave, onCancel }) {
	const headingId = useId()
	const instructionsId = useId()
	const [hands, setHands] = useState(board.hands)
	const [history, setHistory] = useState([])
	const [selection, setSelection] = useState(null)
	const [message, setMessage] = useState('Choose a card, then choose a card in another hand to swap them.')
	const changed = !boardHandsEqual(board.hands, hands)

	const chooseCard = (seat, card) => {
		if (!selection) {
			setSelection({ seat, card })
			setMessage(`${SEAT_NAMES[seat]} ${cardName(card)} selected. Choose a card in another hand.`)
			return
		}
		if (selection.card.id === card.id) {
			setSelection(null)
			setMessage('Selection cleared. Choose the first card for a swap.')
			return
		}
		if (selection.seat === seat) {
			setSelection({ seat, card })
			setMessage(`${SEAT_NAMES[seat]} ${cardName(card)} selected instead. Choose a card in another hand.`)
			return
		}
		try {
			const next = swapBoardCards(hands, selection.card.id, card.id)
			setHistory((previous) => [...previous, hands])
			setHands(next)
			setMessage(`Swapped ${SEAT_NAMES[selection.seat]}'s ${cardName(selection.card)} with ${SEAT_NAMES[seat]}'s ${cardName(card)}. Every hand still has 13 cards.`)
			setSelection(null)
		} catch (error) {
			setMessage(error.message)
		}
	}

	const undo = () => {
		if (!history.length) return
		setHands(history[history.length - 1])
		setHistory((previous) => previous.slice(0, -1))
		setSelection(null)
		setMessage('Undid the last swap.')
	}

	return (
		<section aria-labelledby={headingId} aria-describedby={instructionsId} className="rounded-xl border-2 border-emerald-300 bg-emerald-50/50 p-3 sm:p-4">
			<div className="mb-3 flex flex-wrap items-start justify-between gap-3">
				<div>
					<h3 id={headingId} className="text-base font-black text-emerald-950">Edit cards - Board {board.number}</h3>
					<p id={instructionsId} className="mt-1 text-sm font-medium text-slate-700">Click one card in each of two hands to swap them. Save when you are happy with the deal.</p>
				</div>
				<div className="flex flex-wrap gap-2">
					<button type="button" disabled={!selection} onClick={() => { setSelection(null); setMessage('Selection cleared.') }} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Clear selection</button>
					<button type="button" disabled={!history.length} onClick={undo} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Undo swap</button>
				</div>
			</div>
			<div role="status" aria-live="polite" className="mb-3 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm font-semibold text-emerald-950">{message}</div>
			<div className="grid gap-3 sm:grid-cols-2">
				{SEATS.map((seat) => {
					const lengths = suitLengths(hands[seat])
					return (
						<section key={seat} aria-label={`${SEAT_NAMES[seat]} hand`} className={`min-w-0 rounded-lg border bg-white p-3 shadow-sm ${selection?.seat === seat ? 'border-sky-400 ring-2 ring-sky-100' : 'border-slate-200'}`}>
							<header className="mb-2 flex flex-wrap items-center justify-between gap-2">
								<h4 className="font-black text-slate-950">{SEAT_NAMES[seat]}</h4>
								<span className="text-xs font-bold text-slate-600">13 cards · HCP {hcp(hands[seat])} · {lengths.S}-{lengths.H}-{lengths.D}-{lengths.C}</span>
							</header>
							<div className="space-y-1.5">
								{SUITS.map((suit) => {
									const cards = hands[seat].filter((card) => card.suitKey === suit.key).sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank))
									const red = suit.key === 'H' || suit.key === 'D'
									return (
										<div key={suit.key} className="flex min-h-9 items-start gap-2">
											<span aria-hidden="true" className={`w-4 shrink-0 pt-1 text-lg font-black ${red ? 'text-rose-700' : 'text-slate-900'}`}>{suit.symbol}</span>
											<div className="flex min-w-0 flex-wrap gap-1.5">
												{cards.length ? cards.map((card) => (
													<button key={card.id} type="button" aria-label={`${SEAT_NAMES[seat]} ${cardName(card)}`} aria-pressed={selection?.card.id === card.id} onClick={() => chooseCard(seat, card)} className={`min-h-9 min-w-10 rounded-md border px-1.5 py-1 text-base font-black shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${red ? 'text-rose-700' : 'text-slate-950'} ${selection?.card.id === card.id ? 'border-sky-500 bg-sky-50 ring-2 ring-sky-200' : 'border-slate-300 bg-white hover:border-sky-400 hover:bg-sky-50'}`}>
														{card.rank}<span aria-hidden="true">{suit.symbol}</span>
													</button>
												)) : <span className="py-1 text-sm font-medium text-slate-500">Void</span>}
											</div>
										</div>
									)
								})}
							</div>
						</section>
					)
				})}
			</div>
			<div className="mt-4 flex flex-wrap items-center justify-between gap-3">
				<p className="text-xs font-medium text-slate-600">Changes apply to this board only. After saving, check its auction and Teacher Notes.</p>
				<div className="flex gap-2">
					<button type="button" onClick={onCancel} className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">Cancel</button>
					<button type="button" disabled={!changed} onClick={() => onSave(hands)} className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-black text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40">Save changes</button>
				</div>
			</div>
		</section>
	)
}
