import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { cardFromCode, validateLecture } from './lectureModel.js'

const SEATS = ['N', 'E', 'S', 'W']
const SEAT_NAMES = { N: 'North', E: 'East', S: 'South', W: 'West' }
const SUITS = [
	{ code: 'S', name: 'Spades', symbol: '♠' },
	{ code: 'H', name: 'Hearts', symbol: '♥' },
	{ code: 'D', name: 'Diamonds', symbol: '♦' },
	{ code: 'C', name: 'Clubs', symbol: '♣' },
]
const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2']
const DECK = SUITS.flatMap((suit) => RANKS.map((rank) => `${suit.code}${rank}`))
const copyHands = (hands) => Object.fromEntries(SEATS.map((seat) => [seat, [...(hands[seat] || [])]]))
const sortCards = (cards) => [...cards].sort((a, b) => DECK.indexOf(a) - DECK.indexOf(b))

function CardChip({ code, selected = false, onClick, label }) {
	const card = cardFromCode(code)
	const suit = SUITS.find((item) => item.code === code[0])
	return (
		<button
			type="button"
			onClick={onClick}
			aria-label={`${label} ${card.rank} of ${card.suit}`}
			aria-pressed={selected}
			className={`min-h-11 min-w-11 rounded-md border-2 px-2 py-1 text-base font-black shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${selected ? 'border-sky-500 bg-sky-100 ring-2 ring-sky-200' : 'border-slate-300 bg-white hover:border-sky-500'} ${code[0] === 'H' || code[0] === 'D' ? 'text-rose-700' : 'text-slate-950'}`}>
			{card.rank}<span aria-hidden="true">{suit.symbol}</span>
		</button>
	)
}

export default function LectureExampleEditor({ example, onSave, onCancel }) {
	const dialogRef = useRef(null)
	const headingId = useId()
	const descriptionId = useId()
	const [title, setTitle] = useState(example.title || '')
	const [mode, setMode] = useState(example.kind === 'illustration' ? 'illustration' : 'playable')
	const [hands, setHands] = useState(() => copyHands(example.hands))
	const [history, setHistory] = useState([])
	const [selection, setSelection] = useState(null)
	const [targetSeat, setTargetSeat] = useState('N')
	const [leader, setLeader] = useState(example.leader || 'S')
	const [declarer, setDeclarer] = useState(example.declarer || 'S')
	const [trump, setTrump] = useState(example.trump || '')
	const [contract, setContract] = useState(example.contract || '')
	const [message, setMessage] = useState('Choose two cards in different hands to swap them, or add cards from the deck below.')
	const [error, setError] = useState('')
	const assigned = useMemo(() => new Set(SEATS.flatMap((seat) => hands[seat])), [hands])
	const available = DECK.filter((code) => !assigned.has(code))

	useEffect(() => {
		const previouslyFocused = document.activeElement
		const dialog = dialogRef.current
		dialog.showModal()
		return () => {
			dialog.close()
			if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) previouslyFocused.focus()
		}
	}, [])

	const applyHands = (next, notice) => {
		setHistory((previous) => [...previous, hands])
		setHands(next)
		setSelection(null)
		setError('')
		setMessage(notice)
	}

	const chooseAssigned = (seat, code) => {
		if (selection?.seat === seat && selection.code === code) {
			setSelection(null)
			setMessage('Selection cleared.')
		} else if (!selection || selection.seat === seat) {
			setSelection({ seat, code })
			const card = cardFromCode(code)
			setMessage(`${SEAT_NAMES[seat]}'s ${card.rank} of ${card.suit} selected. Choose a card in another hand to swap, or return it to the deck.`)
		} else {
			const next = copyHands(hands)
			next[selection.seat] = sortCards(next[selection.seat].map((item) => item === selection.code ? code : item))
			next[seat] = sortCards(next[seat].map((item) => item === code ? selection.code : item))
			applyHands(next, `Swapped cards between ${SEAT_NAMES[selection.seat]} and ${SEAT_NAMES[seat]}. Hand sizes are unchanged.`)
		}
	}

	const addCard = (code) => {
		if (hands[targetSeat].length >= 13) {
			setError(`${SEAT_NAMES[targetSeat]} already has 13 cards. Return a card to the deck first.`)
			return
		}
		const next = copyHands(hands)
		next[targetSeat] = sortCards([...next[targetSeat], code])
		applyHands(next, `Added a card to ${SEAT_NAMES[targetSeat]}.`)
	}

	const removeCard = () => {
		if (!selection) return
		const next = copyHands(hands)
		next[selection.seat] = next[selection.seat].filter((code) => code !== selection.code)
		applyHands(next, `Returned ${SEAT_NAMES[selection.seat]}'s selected card to the deck.`)
	}

	const undo = () => {
		if (!history.length) return
		setHands(history[history.length - 1])
		setHistory((previous) => previous.slice(0, -1))
		setSelection(null)
		setError('')
		setMessage('Undid the last card change.')
	}

	const save = (event) => {
		event.preventDefault()
		try {
			if (!title.trim()) throw new Error('Give this example a title.')
			const counts = SEATS.map((seat) => hands[seat].length)
			if (!assigned.size) throw new Error('Add at least one card to the example.')
			if (mode === 'playable' && (counts[0] < 1 || counts.some((count) => count !== counts[0]))) {
				throw new Error('A playable example needs the same number of cards in every hand: 13 for a full deal, or 1–12 for a shortened position. Use Selected cards for a diagram.')
			}
			const first = example.points?.[0]
			const retainedVisibility = (first?.visibleSeats || ['N', 'S']).filter((seat) => hands[seat]?.length)
			const focusSuit = first?.focusSuit && [...assigned].some((code) => cardFromCode(code).suit === first.focusSuit) ? first.focusSuit : null
			const edited = {
				id: example.id || 'new-example',
				title: title.trim(),
				kind: mode === 'illustration' ? 'illustration' : counts[0] === 13 ? 'deal' : 'position',
				hands: copyHands(hands),
				leader,
				trump: trump || null,
				declarer,
				contract: mode === 'playable' ? contract.trim().toUpperCase() : '',
				points: [{
					id: 'start',
					title: 'Opening position',
					caption: '',
					plays: [],
					visibleSeats: retainedVisibility.length ? retainedVisibility : SEATS.filter((seat) => hands[seat].length),
					focusSuit,
					highlightCards: [],
				}],
			}
			const checked = validateLecture({ format: 'ralph-lecture', version: 1, id: 'editor-validation', title: 'Example validation', examples: [edited] })
			onSave(checked.examples[0])
		} catch (failure) {
			setError(failure.message || 'This example could not be saved. Check its cards and settings.')
		}
	}

	return (
		<dialog
			ref={dialogRef}
			aria-labelledby={headingId}
			aria-describedby={descriptionId}
			onCancel={(event) => { event.preventDefault(); onCancel() }}
			className="lecture-editor m-auto max-h-[90vh] w-[min(960px,95vw)] overflow-y-auto rounded-2xl border-0 bg-slate-50 p-0 text-slate-950 shadow-2xl backdrop:bg-slate-950/70">
			<form onSubmit={save}>
				<header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4">
					<div>
						<h2 id={headingId} className="text-xl font-black">Prepare an example</h2>
						<p id={descriptionId} className="mt-1 max-w-2xl text-sm text-slate-600">Save a separate example with a fresh opening position. Existing examples and their teaching points stay as they are.</p>
					</div>
					<button type="button" className="lecture-btn" onClick={onCancel} aria-label="Close example editor">Close</button>
				</header>
				<div className="space-y-5 p-5">
					<div className="grid gap-4 sm:grid-cols-2">
						<label className="grid gap-1 text-sm font-bold">Example title<input autoFocus className="lecture-field" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} /></label>
						<label className="grid gap-1 text-sm font-bold">Example type<select className="lecture-field" value={mode} onChange={(event) => { setMode(event.target.value); setError('') }}><option value="playable">Playable hand</option><option value="illustration">Selected cards</option></select></label>
					</div>
					<p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-950">{mode === 'playable' ? 'Use 13 cards in each hand, or equal smaller hands for an end position. Normal turn order and follow-suit rules apply.' : 'Arrange just the cards needed for your explanation. Selected cards are an illustration, with no automatic play or contract score.'}</p>
					{mode === 'playable' && (
						<div className="grid gap-3 sm:grid-cols-4">
							<label className="grid gap-1 text-sm font-bold">First to play<select className="lecture-field" value={leader} onChange={(event) => setLeader(event.target.value)}>{SEATS.map((seat) => <option key={seat} value={seat}>{SEAT_NAMES[seat]}</option>)}</select></label>
							<label className="grid gap-1 text-sm font-bold">Declarer<select className="lecture-field" value={declarer} onChange={(event) => setDeclarer(event.target.value)}>{SEATS.map((seat) => <option key={seat} value={seat}>{SEAT_NAMES[seat]}</option>)}</select></label>
							<label className="grid gap-1 text-sm font-bold">Trump suit<select className="lecture-field" value={trump} onChange={(event) => setTrump(event.target.value)}><option value="">No trumps</option>{SUITS.map((suit) => <option key={suit.code} value={suit.name}>{suit.name}</option>)}</select></label>
							<label className="grid gap-1 text-sm font-bold">Contract (optional)<input className="lecture-field" value={contract} onChange={(event) => setContract(event.target.value)} placeholder="e.g. 3NT" maxLength={8} /></label>
						</div>
					)}
					<div className="flex flex-wrap items-center justify-between gap-3">
						<p className="text-sm font-bold">{assigned.size} of 52 cards placed</p>
						<div className="flex flex-wrap gap-2"><button className="lecture-btn" type="button" onClick={undo} disabled={!history.length}>Undo card change</button><button className="lecture-btn" type="button" onClick={removeCard} disabled={!selection}>Return selected card to deck</button></div>
					</div>
					<p role="status" className="text-sm text-slate-600">{message}</p>
					<div className="grid gap-3 sm:grid-cols-2">
						{SEATS.map((seat) => (
							<section key={seat} aria-label={`${SEAT_NAMES[seat]} cards`} className={`rounded-xl border-2 bg-white p-3 ${selection?.seat === seat ? 'border-sky-400' : 'border-slate-200'}`}>
								<div className="mb-2 flex items-center justify-between"><h3 className="font-black">{SEAT_NAMES[seat]}</h3><span className="text-sm text-slate-600">{hands[seat].length} cards</span></div>
								<div className="space-y-2">
									{SUITS.map((suit) => <div key={suit.code} className="flex items-start gap-2"><span aria-hidden="true" className={`w-5 pt-1.5 text-xl ${suit.code === 'H' || suit.code === 'D' ? 'text-rose-700' : ''}`}>{suit.symbol}</span><div className="flex flex-wrap gap-1">{hands[seat].filter((code) => code[0] === suit.code).map((code) => <CardChip key={code} code={code} label={`Select ${SEAT_NAMES[seat]}`} selected={selection?.seat === seat && selection.code === code} onClick={() => chooseAssigned(seat, code)} />)}{!hands[seat].some((code) => code[0] === suit.code) && <span className="pt-2 text-sm text-slate-400">No cards placed</span>}</div></div>)}
								</div>
							</section>
						))}
					</div>
					{available.length > 0 && <section className="rounded-xl border border-slate-200 bg-white p-3"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h3 className="font-black">Available cards</h3><label className="flex items-center gap-2 text-sm font-bold">Add cards to<select className="lecture-field" value={targetSeat} onChange={(event) => setTargetSeat(event.target.value)}>{SEATS.map((seat) => <option key={seat} value={seat}>{SEAT_NAMES[seat]}</option>)}</select></label></div><div className="space-y-2">{SUITS.map((suit) => <div key={suit.code} className="flex items-start gap-2"><span aria-hidden="true" className={`w-5 pt-1.5 text-xl ${suit.code === 'H' || suit.code === 'D' ? 'text-rose-700' : ''}`}>{suit.symbol}</span><div className="flex flex-wrap gap-1">{available.filter((code) => code[0] === suit.code).map((code) => <CardChip key={code} code={code} label={`Add to ${SEAT_NAMES[targetSeat]}`} onClick={() => addCard(code)} />)}</div></div>)}</div></section>}
					{error && <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 font-semibold text-rose-900">{error}</p>}
				</div>
				<footer className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-4">
					<p className="text-sm text-slate-600">Rehearse the new example, then save its teaching points.</p>
					<div className="flex gap-2"><button type="button" className="lecture-btn" onClick={onCancel}>Cancel</button><button type="submit" className="lecture-btn lecture-btn-primary">Save new example</button></div>
				</footer>
			</form>
		</dialog>
	)
}
