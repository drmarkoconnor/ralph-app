import { Fragment, cloneElement, isValidElement, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BoardZ } from '../schemas/board'
import { exportBoardPBN } from '../pbn/export'
import ManualBoardBuilder from '../generator-v2/ManualBoardBuilder'
import BoardCardEditor from '../generator-v2/BoardCardEditor'
import { applyBoardCardEdit } from '../generator-v2/boardEditing'
import { importPbnSet, parseTeachingSet, serializeTeachingSet, revisedPbnFilename, MAX_SET_FILE_BYTES } from '../generator-v2/teachingSetFiles'
import { serializeDealer4Board } from '../pbn/dealer4'
import HintBubble from '../generator-v2/HintBubble'
import BoardOrganiser from '../generator-v2/BoardOrganiser'
import { difficultyLabel, getBoardExportIssue, getTeachingPlan } from '../generator-v2/boardOrganisation'
import DoubleDummyGrid from '../generator-v2/DoubleDummyGrid'
import useGeneratorDoubleDummy from '../generator-v2/useGeneratorDoubleDummy'
import {
	ACOL_PROFILE_OPTIONS,
	DEFAULT_ACOL_SETTINGS,
	SEATS,
	SUITS,
	SYLLABUS_GROUPS,
	acolSettingsSummary,
	boardToExportShape,
	createGenerator2SessionSnapshot,
	formatAuctionTokenIssue,
	generateGenerator2Boards,
	hcp,
	normalizeAuctionText,
	normalizeAcolSettings,
	partnershipHcp,
	settingsForAcolProfile,
	suitLengths,
	validateBoardAuctionTokens,
} from '../generator-v2/generatorV2Engine'

const DEFAULT_COUNT = 8
const DEFAULT_META = {
	event: 'Club Teaching session',
	site: 'Bristol Bridge Club',
	system: 'ACOL 12-14 1NT',
	scoring: 'MPs',
}
const PLAYER_HANDOFF_KEY = 'ralph-player-handoff-v1'
const GENERATOR_STATE_KEY = 'ralph-generator2-state-v1'
const SETTINGS_OPEN_KEY = 'ralph-generator2-settings-open'
const AUTOSAVE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

const suitTone = {
	S: 'text-slate-950',
	H: 'text-rose-700',
	D: 'text-rose-700',
	C: 'text-slate-950',
}

function vulnerabilityTone(vul, seat) {
	if (vul === 'All') return 'border-rose-200 bg-rose-50'
	if (vul === 'None') return 'border-emerald-100 bg-emerald-50'
	if (vul === 'NS' && (seat === 'N' || seat === 'S')) return 'border-rose-200 bg-rose-50'
	if (vul === 'EW' && (seat === 'E' || seat === 'W')) return 'border-rose-200 bg-rose-50'
	return 'border-slate-200 bg-white'
}

function todayPbnDate() {
	const now = new Date()
	const yyyy = now.getFullYear()
	const mm = String(now.getMonth() + 1).padStart(2, '0')
	const dd = String(now.getDate()).padStart(2, '0')
	return `${yyyy}.${mm}.${dd}`
}

function todayFileDate() {
	const now = new Date()
	const yyyy = now.getFullYear()
	const mm = String(now.getMonth() + 1).padStart(2, '0')
	const dd = String(now.getDate()).padStart(2, '0')
	return `${yyyy}${mm}${dd}`
}

function downloadText(content, filename, type = 'text/plain') {
	const blob = new Blob([content], { type })
	const url = URL.createObjectURL(blob)
	const a = document.createElement('a')
	a.href = url
	a.download = filename
	a.click()
	URL.revokeObjectURL(url)
}

function topicFromId(id) {
	for (const group of SYLLABUS_GROUPS) {
		const topic = group.topics.find((item) => item.id === id)
		if (topic) return topic
	}
	return SYLLABUS_GROUPS[0].topics[0]
}

function readGeneratorState() {
	if (typeof window === 'undefined') return {}
	const sessionState = readStoredJson(window.sessionStorage, GENERATOR_STATE_KEY)
	if (isFreshAutosave(sessionState)) return sessionState
	const localState = readStoredJson(window.localStorage, GENERATOR_STATE_KEY)
	if (isFreshAutosave(localState)) return localState
	return {}
}

function readStoredJson(storage, key) {
	try {
		return JSON.parse(storage.getItem(key) || '{}')
	} catch {
		return {}
	}
}

function isFreshAutosave(value) {
	if (!value || !Object.keys(value).length) return false
	if (!value.savedAt) return true
	return Date.now() - Number(value.savedAt) <= AUTOSAVE_MAX_AGE_MS
}

function createAuctionTokenValidationError(issues) {
	const error = new Error(formatAuctionTokenIssue(issues[0]))
	error.name = 'AuctionTokenValidationError'
	error.issues = issues
	return error
}

function isAuctionTokenValidationError(error) {
	return error?.name === 'AuctionTokenValidationError' && Array.isArray(error.issues)
}

function rankOrder(rank) {
	const order = { A: 14, K: 13, Q: 12, J: 11, 10: 10, 9: 9, 8: 8, 7: 7, 6: 6, 5: 5, 4: 4, 3: 3, 2: 2 }
	return order[rank] || 0
}

function SeatHand({ seat, cards, vul }) {
	const lengths = suitLengths(cards)
	return (
		<div className={`rounded-lg border p-3 shadow-sm ${vulnerabilityTone(vul, seat)}`}>
			<div className="mb-2 flex items-center justify-between gap-2">
				<div className="flex items-center gap-2">
					<span className="grid h-7 w-7 place-items-center rounded-md bg-slate-900 text-sm font-black text-white">
						{seat}
					</span>
					<span className="text-sm font-bold text-slate-900">HCP {hcp(cards)}</span>
				</div>
					<span className="text-xs font-semibold text-slate-600">
					{lengths.S}-{lengths.H}-{lengths.D}-{lengths.C}
				</span>
			</div>
			<div className="space-y-1.5">
				{SUITS.map((suit) => {
					const ranks = [...cards]
						.filter((card) => card.suitKey === suit.key)
						.sort((a, b) => rankOrder(b.rank) - rankOrder(a.rank))
					return (
						<div key={suit.key} className="grid grid-cols-[1.5rem_1fr] items-center gap-2">
							<span className={`text-sm font-black ${suitTone[suit.key]}`}>{suit.label}</span>
							<div className="min-h-7 rounded-md bg-slate-50 px-2 py-1 font-mono text-lg font-bold leading-tight text-slate-900">
								{ranks.length ? ranks.map((card) => card.rank).join(' ') : '-'}
							</div>
						</div>
					)
				})}
			</div>
		</div>
	)
}

function BoardDiagram({ board }) {
	return (
		<div className="grid gap-3 lg:grid-cols-[1fr_1.08fr_1fr]">
				<div className="lg:col-start-2">
				<SeatHand seat="N" cards={board.hands.N} vul={board.vul} />
			</div>
			<div className="lg:col-start-1">
				<SeatHand seat="W" cards={board.hands.W} vul={board.vul} />
			</div>
			<div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
				<div className="grid grid-cols-2 gap-3 text-center">
					<div className="rounded-md bg-white p-3 shadow-sm">
						<div className="text-xs font-bold uppercase tracking-wide text-slate-500">N/S</div>
						<div className="text-2xl font-black text-slate-900">{partnershipHcp(board.hands, 'NS')}</div>
					</div>
					<div className="rounded-md bg-white p-3 shadow-sm">
						<div className="text-xs font-bold uppercase tracking-wide text-slate-500">E/W</div>
						<div className="text-2xl font-black text-slate-900">{partnershipHcp(board.hands, 'EW')}</div>
					</div>
					<div className="rounded-md bg-white p-3 shadow-sm">
						<div className="text-xs font-bold uppercase tracking-wide text-slate-500">Dealer</div>
						<div className="text-2xl font-black text-emerald-700">{board.dealer}</div>
					</div>
					<div className="rounded-md bg-white p-3 shadow-sm">
						<div className="text-xs font-bold uppercase tracking-wide text-slate-500">Vul</div>
						<div className="text-2xl font-black text-rose-700">{board.vul}</div>
					</div>
				</div>
			</div>
			<div className="lg:col-start-3 lg:row-start-2">
				<SeatHand seat="E" cards={board.hands.E} vul={board.vul} />
			</div>
			<div className="lg:col-start-2">
				<SeatHand seat="S" cards={board.hands.S} vul={board.vul} />
			</div>
		</div>
	)
}

function BoardReviewCard({ board, onUpdate, onRegenerate, onPlay, onRemove, onEdit, onSaveCards, onCancelEdit, editing, locked, analysis, onRetryAnalysis, pack, showHints = true }) {
	const callCount = normalizeAuctionText(board.auctionText).length
	const suggestedAuction = String(board.suggestedAuctionText || '').trim()
	return (
		<article id={`review-${board.id}`} className="@container scroll-mt-4 rounded-xl border border-slate-200 bg-white shadow-sm">
			<header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
				<div>
					<div className="flex flex-wrap items-center gap-2">
						<h2 className="text-lg font-black text-slate-950">Board {board.number}</h2>
						<HintBubble enabled={showHints} align="left">
							Keep controls export and Play Kept. Remove deletes this board from the current list.
						</HintBubble>
						<span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
							{board.topicTitle}
						</span>
						{pack && <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800">{difficultyLabel(board.difficulty)} · Pack {pack}</span>}
						{board.quality === 'fallback' && (
							<span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
								Fallback
							</span>
						)}
					</div>
					<p className="mt-1 text-sm font-medium text-slate-500">
						Dealer {board.dealer} - Vul {board.vul} - {callCount || 'No'} auction calls
						{board.originalNumber != null && board.originalNumber !== board.number ? ` - Originally board ${board.originalNumber}` : ''}
					</p>
				</div>
				<fieldset disabled={locked} className="flex flex-wrap items-center gap-2 disabled:opacity-50">
					<label className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-800">
						<input
							type="checkbox"
							checked={board.keep}
							onChange={(event) => onUpdate({ keep: event.target.checked })}
						/>
						Keep
					</label>
					<button type="button" onClick={onEdit} className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-bold text-sky-800 hover:bg-sky-100">Edit cards</button>
					<button
						type="button"
						onClick={onRegenerate}
						disabled={board.topicId === 'imported_pbn'}
						title={board.topicId === 'imported_pbn' ? 'Use Edit cards to adjust an imported board.' : undefined}
						className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-40">
						Regenerate
					</button>
					<button
						type="button"
						onClick={onPlay}
						className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-800">
						Play
					</button>
					<button
						type="button"
						onClick={onRemove}
						className="rounded-md border border-rose-200 bg-white px-3 py-2 text-sm font-bold text-rose-700 hover:bg-rose-50">
						Remove
					</button>
				</fieldset>
			</header>
			{board.needsTeachingReview && !editing && (
				<div className="mx-4 mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
					<p className="font-bold">Review this lesson after changes</p>
					<p className="mt-1">{board.teachingReviewReason} Check the auction and Teacher Notes below before exporting.</p>
					<button type="button" disabled={locked || (!!board.auctionText.trim() && !!board.auctionStart && board.auctionStart !== board.dealer)} onClick={() => onUpdate({ needsTeachingReview: false })} className="mt-2 rounded-md border border-amber-400 bg-white px-3 py-2 font-bold hover:bg-amber-100 disabled:opacity-40">
						Mark lesson reviewed
					</button>
				</div>
			)}
			{editing ? <BoardCardEditor board={board} onSave={onSaveCards} onCancel={onCancelEdit} /> : <fieldset disabled={locked} className="grid min-w-0 gap-4 p-4 @[70rem]:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.85fr)]">
				<BoardDiagram board={board} />
				<div className="min-w-0 space-y-4">
					<DoubleDummyGrid analysis={analysis} onRetry={onRetryAnalysis} showHints={showHints} />
					<label className="block">
						<span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">
							Auction For Export
							<span className="ml-2 normal-case font-medium">Starts with {board.dealer}</span>
						</span>
						<textarea
							value={board.auctionText}
							onChange={(event) => onUpdate({ auctionText: event.target.value })}
							rows={4}
							placeholder="Optional - leave blank and adjust in the Player"
							className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm font-semibold text-slate-900 shadow-inner outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
						/>
					</label>
					{suggestedAuction && (
						<div className="rounded-lg border border-sky-100 bg-sky-50 p-3">
							<div className="mb-2 flex flex-wrap items-center justify-between gap-2">
								<span className="text-xs font-black uppercase tracking-wide text-sky-800">
									Suggested Auction
								</span>
								<div className="flex gap-2">
									<button
										type="button"
										onClick={() => onUpdate({ auctionText: suggestedAuction })}
										className="rounded-md bg-sky-700 px-2.5 py-1.5 text-xs font-black text-white hover:bg-sky-800">
										Use
									</button>
									<button
										type="button"
										onClick={() => onUpdate({ auctionText: '', suggestedAuctionText: '', suggestedAuction: [] })}
										className="rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-xs font-black text-sky-800 hover:bg-sky-100">
										Clear
									</button>
								</div>
							</div>
							<div className="rounded-md bg-white px-2 py-1 font-mono text-sm font-bold text-slate-900">
								{suggestedAuction}
							</div>
						</div>
					)}
					<div>
						<div className="mb-1 flex items-center gap-2">
							<label htmlFor={`teacher-notes-${board.id}`} className="text-xs font-black uppercase tracking-wide text-slate-500">Teacher Notes</label>
							<HintBubble enabled={showHints} title="Teacher Notes">
								<p>Add the lesson point, likely pitfalls or prompts you want beside this hand. These words appear in the Teacher Notes area of the teacher PDF.</p>
								<p>They stay with the hand when you reorder the set. Dealer4 PBN exports contain the dealing information only.</p>
							</HintBubble>
						</div>
						<textarea
							id={`teacher-notes-${board.id}`}
							value={board.notes}
							onChange={(event) => onUpdate({ notes: event.target.value })}
							rows={7}
							className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium leading-relaxed text-slate-900 shadow-inner outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
						/>
					</div>
				</div>
			</fieldset>}
		</article>
	)
}

function labelControl(children, label) {
	if (!isValidElement(children)) return children
	if (children.props['aria-label'] || children.props['aria-labelledby']) return children
	return cloneElement(children, { 'aria-label': label })
}

function Field({ label, children, hint, showHints = true }) {
	return (
		<div className="block">
			<span className="mb-1 flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-slate-500">
				<span>{label}</span>
				<HintBubble enabled={showHints && !!hint} align="left">
					{hint}
				</HintBubble>
			</span>
			{labelControl(children, label)}
		</div>
	)
}

function NumberInput(props) {
	return (
		<input
			type="number"
			className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
			{...props}
		/>
	)
}

function TextInput(props) {
	return (
		<input
			type="text"
			className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
			{...props}
		/>
	)
}

function Select(props) {
	return (
		<select
			className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
			{...props}
		/>
	)
}

function MiniField({ label, children, hint, showHints = true }) {
	return (
		<div className="block">
			<span className="mb-1 flex items-center gap-1 text-[10px] font-black uppercase tracking-wide text-slate-500">
				<span>{label}</span>
				<HintBubble enabled={showHints && !!hint} align="left">
					{hint}
				</HintBubble>
			</span>
			{labelControl(children, label)}
		</div>
	)
}

function MiniNumberInput(props) {
	return (
		<input
			type="number"
			className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-xs font-black text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
			{...props}
		/>
	)
}

function MiniSelect(props) {
	return (
		<select
			className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-xs font-black text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
			{...props}
		/>
	)
}

function MiniToggle({ label, checked, onChange, disabled = false }) {
	return (
		<label className={`flex h-7 items-center justify-between gap-2 rounded-md bg-slate-50 px-2 text-xs font-black text-slate-800 ${
			disabled ? 'opacity-45' : ''
		}`}>
			<span className="truncate">{label}</span>
			<input
				type="checkbox"
				checked={!!checked}
				disabled={disabled}
				onChange={(event) => onChange(event.target.checked)}
			/>
		</label>
	)
}

function MiniRange({ label, minLabel, maxLabel, minValue, maxValue, min, max, disabled = false, onMinChange, onMaxChange }) {
	return (
		<div className={`grid grid-cols-[4.2rem_1fr_1fr] items-center gap-1 ${disabled ? 'opacity-45' : ''}`}>
			<div className="text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</div>
			<MiniNumberInput
				aria-label={minLabel}
				min={min}
				max={max}
				value={minValue}
				disabled={disabled}
				onChange={(event) => onMinChange(Number(event.target.value))}
			/>
			<MiniNumberInput
				aria-label={maxLabel}
				min={min}
				max={max}
				value={maxValue}
				disabled={disabled}
				onChange={(event) => onMaxChange(Number(event.target.value))}
			/>
		</div>
	)
}

function MiniSingleNumber({ label, inputLabel, value, min, max, disabled = false, onChange }) {
	return (
		<div className={`grid grid-cols-[4.2rem_1fr] items-center gap-1 ${disabled ? 'opacity-45' : ''}`}>
			<div className="text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</div>
			<MiniNumberInput
				aria-label={inputLabel}
				min={min}
				max={max}
				value={value}
				disabled={disabled}
				onChange={(event) => onChange(Number(event.target.value))}
			/>
		</div>
	)
}

function AcolInfoTooltip({ settings, enabled = true }) {
	if (!enabled) return null
	const lines = acolSettingsSummary(settings)
	return (
		<div className="group relative">
			<button
				type="button"
				aria-label="Active ACOL conventions"
				className="grid h-7 w-7 place-items-center rounded-full border border-slate-200 bg-slate-50 text-xs font-black text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-100">
				i
			</button>
			<div className="pointer-events-none absolute right-0 top-9 z-20 hidden w-80 rounded-lg border border-slate-200 bg-white p-3 text-left shadow-xl group-hover:block group-focus-within:block">
				<div className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500">
					Active Conventions
				</div>
				<div className="space-y-1 text-xs font-semibold leading-snug text-slate-700">
					{lines.map((line) => (
						<p key={line}>{line}</p>
					))}
					<p className="pt-1 font-black text-slate-900">
						Change these in ACOL Defaults.
					</p>
				</div>
			</div>
		</div>
	)
}

export default function GeneratorV2() {
	const navigate = useNavigate()
	const restored = useMemo(() => readGeneratorState(), [])
	const seenRef = useRef(new Set())
	const clearVersionRef = useRef(0)
	const pbnInputRef = useRef(null)
	const teachingInputRef = useRef(null)
	const [sourceFilename, setSourceFilename] = useState(restored.sourceFilename || '')
	const [fileBusy, setFileBusy] = useState(false)
	const [fileError, setFileError] = useState('')
	const [editingBoardId, setEditingBoardId] = useState(null)
	const [presetId, setPresetId] = useState(restored.presetId || 'one_nt_mixed')
	const [count, setCount] = useState(restored.count || DEFAULT_COUNT)
	const [startBoard, setStartBoard] = useState(restored.startBoard || 1)
	const [dealerMode, setDealerMode] = useState(restored.dealerMode || 'cycle')
	const [dealerSeat, setDealerSeat] = useState(restored.dealerSeat || 'N')
	const [auctionMode, setAuctionMode] = useState(restored.auctionMode || 'suggest')
	// Downloaded PBN is always the strict Dealer4 interchange format. Rich PBN is
	// retained only for the internal Player hand-off.
	const dealer4Mode = true
	const [meta, setMeta] = useState(restored.meta || { ...DEFAULT_META, date: todayPbnDate() })
	const [acolSettings, setAcolSettings] = useState(() => normalizeAcolSettings(restored.acolSettings || DEFAULT_ACOL_SETTINGS))
	const [constraints, setConstraints] = useState(restored.constraints || {
		hcpRanges: {
			N: { min: 0, max: 37 },
			E: { min: 0, max: 37 },
			S: { min: 0, max: 37 },
			W: { min: 0, max: 37 },
		},
		nsMin: 0,
		nsMax: 40,
		ewMin: 0,
		ewMax: 40,
	})
	const [boards, setBoards] = useState(restored.boards || [])
	const [warnings, setWarnings] = useState(restored.warnings || [])
	const [status, setStatus] = useState(restored.status || 'Choose a topic, then generate a set.')
	const [pbnExportIssues, setPbnExportIssues] = useState([])
	const [showHints, setShowHints] = useState(restored.showHints ?? true)
	const [settingsOpen, setSettingsOpen] = useState(() => {
		try {
			return window.localStorage.getItem(SETTINGS_OPEN_KEY) !== 'false'
		} catch {
			return true
		}
	})
	const [pdfBusy, setPdfBusy] = useState(false)
	const { analysisById, retry: retryAnalysis, prepareForExport } = useGeneratorDoubleDummy(boards)
	const setLocked = fileBusy || editingBoardId !== null

	useLayoutEffect(() => {
		// A pending Player handoff must never restore an older set or settings
		// after the teacher makes another change while export is being prepared.
		clearVersionRef.current += 1
	}, [boards, presetId, count, startBoard, dealerMode, dealerSeat, auctionMode, meta, acolSettings, constraints, showHints, sourceFilename])

	useEffect(() => {
		if (!editingBoardId) return
		const warnBeforeLeaving = (event) => { event.preventDefault(); event.returnValue = '' }
		window.addEventListener('beforeunload', warnBeforeLeaving)
		return () => window.removeEventListener('beforeunload', warnBeforeLeaving)
	}, [editingBoardId])

	useEffect(() => {
		try {
			window.localStorage.setItem(SETTINGS_OPEN_KEY, String(settingsOpen))
		} catch {
			// The panel still works if browser storage is unavailable.
		}
	}, [settingsOpen])

	useEffect(() => {
		if (typeof window === 'undefined') return
		try {
			const snapshot = {
				...createGenerator2SessionSnapshot({
					presetId,
					count,
					startBoard,
					dealerMode,
					dealerSeat,
					auctionMode,
					dealer4Mode,
					meta,
					acolSettings,
					constraints,
					boards,
					warnings,
					status,
					showHints,
					sourceFilename,
				}),
				savedAt: Date.now(),
			}
			const serialized = JSON.stringify(snapshot)
			window.sessionStorage.setItem(GENERATOR_STATE_KEY, serialized)
			window.localStorage.setItem(GENERATOR_STATE_KEY, serialized)
		} catch {
			// Ignore private-browsing or quota failures; export still works.
		}
	}, [presetId, count, startBoard, dealerMode, dealerSeat, auctionMode, dealer4Mode, meta, acolSettings, constraints, boards, warnings, status, showHints, sourceFilename])

	const selectedTopic = useMemo(() => topicFromId(presetId), [presetId])
	const keptBoards = boards.filter((board) => board.keep)
	const teachingPlan = useMemo(() => getTeachingPlan(boards), [boards])
	const keptExportIssue = getBoardExportIssue(keptBoards)
	const nextBoardNumber = useMemo(() => {
		if (!boards.length) return Number(startBoard) || 1
		return Math.max(...boards.map((board) => Number(board.number) || 0)) + 1
	}, [boards, startBoard])

	const generateSet = () => {
		if (setLocked) return
		clearVersionRef.current += 1
		setSourceFilename('')
		const result = generateGenerator2Boards({
			presetId,
			count,
			startBoard: Number(startBoard) || 1,
			dealerMode,
			dealerSeat,
			auctionMode,
			acolSettings,
			constraints,
			seen: seenRef.current,
		})
		setBoards(result.boards)
		setWarnings(result.warnings)
		setPbnExportIssues([])
		setStatus(`Generated ${result.boards.length} boards after ${result.attempts.toLocaleString()} attempts.`)
	}

	const updateBoard = (id, patch) => {
		if (setLocked) return
		if (pbnExportIssues.length) setPbnExportIssues([])
		setBoards((items) =>
			items.map((board) => {
				if (board.id !== id) return board
				const updated = { ...board, ...patch }
				if (patch.auctionText !== undefined && patch.auctionText !== board.auctionText) {
					updated.auction = normalizeAuctionText(patch.auctionText)
					updated.auctionStart = board.dealer
					delete updated.importedContract
					delete updated.importedDeclarer
				}
				return updated
			}),
		)
	}

	const regenerateBoard = (board) => {
		if (setLocked || board.topicId === 'imported_pbn') return
		const result = generateGenerator2Boards({
			presetId: board.topicId,
			count: 1,
			startBoard: Number(board.number) || 1,
			dealerMode: 'fixed',
			dealerSeat: board.dealer,
			auctionMode,
			acolSettings,
			constraints,
			seen: seenRef.current,
		})
		setBoards((items) => items.map((item) => (item.id === board.id ? result.boards[0] : item)))
		setWarnings(result.warnings)
		setPbnExportIssues([])
		setStatus(`Regenerated board ${board.number}.`)
	}

	const updateHcpRange = (seat, field, value) => {
		setConstraints((current) => ({
			...current,
			hcpRanges: {
				...current.hcpRanges,
				[seat]: {
					...current.hcpRanges[seat],
					[field]: value,
				},
			},
		}))
	}

	const updateAcolSetting = (key, value) => {
		setAcolSettings((current) => normalizeAcolSettings({
			...current,
			profile: 'custom',
			[key]: value,
		}))
	}

	const updateAcolProfile = (profile) => {
		setAcolSettings(normalizeAcolSettings(settingsForAcolProfile(profile)))
	}

	const addManualBoard = (board) => {
		if (setLocked) return
		setBoards((items) => [...items, board])
		setWarnings([])
		setPbnExportIssues([])
		setStatus(`Added board ${board.number}.`)
	}

	const removeBoard = (board) => {
		if (setLocked) return
		const confirmed = typeof window === 'undefined' || window.confirm(`Remove board ${board.number} from this set?`)
		if (!confirmed) return
		setBoards((items) => items.filter((item) => item.id !== board.id))
		setWarnings([])
		setPbnExportIssues([])
		setStatus(`Removed board ${board.number}.`)
	}

	const removeAllBoards = () => {
		if (!boards.length || setLocked) return
		const confirmed = typeof window === 'undefined' || window.confirm(`Remove all ${boards.length} board${boards.length === 1 ? '' : 's'} from this set? This cannot be undone. Your teaching settings will be kept.`)
		if (!confirmed) return
		// In-flight work must not restore a cleared set or overwrite its status.
		clearVersionRef.current += 1
		seenRef.current.clear()
		setSourceFilename('')
		setBoards([])
		setWarnings([])
		setPbnExportIssues([])
		setStatus('Removed all boards. Generate a new set or add a manual board to start afresh.')
	}

	const saveCardChanges = (board, hands) => {
		const edited = applyBoardCardEdit(board, hands)
		clearVersionRef.current += 1
		setBoards((items) => items.map((item) => item.id === board.id ? edited : item))
		setPbnExportIssues([])
		setEditingBoardId(null)
		setStatus(`Saved card changes to board ${board.number}. Check its auction and Teacher Notes, then mark the lesson reviewed.`)
	}

	const openSetFile = async (event, kind) => {
		const file = event.target.files?.[0]
		event.target.value = ''
		if (!file || setLocked) return
		clearVersionRef.current += 1
		setFileError('')
		setFileBusy(true)
		try {
			if (file.size > MAX_SET_FILE_BYTES) throw new Error('Please choose a file smaller than 10 MB.')
			const text = await file.text()
			const loaded = kind === 'pbn' ? importPbnSet(text, { filename: file.name }) : parseTeachingSet(text)
			if (boards.length && !window.confirm(`Open ${file.name} and replace the current ${boards.length} boards? Cancel and use Save teaching set first if you want to keep this work.`)) return
			clearVersionRef.current += 1
			seenRef.current.clear()
			setBoards(loaded.boards)
			setWarnings(loaded.warnings || [])
			setPbnExportIssues([])
			setSourceFilename(kind === 'pbn' ? file.name : (loaded.sourceFilename || file.name))
			setMeta(kind === 'pbn' ? { ...meta, ...loaded.meta } : { ...DEFAULT_META, date: todayPbnDate(), ...loaded.meta })
			if (kind === 'teaching') {
				setPresetId(loaded.presetId || 'one_nt_mixed')
				setCount(loaded.count ?? DEFAULT_COUNT)
				setStartBoard(loaded.startBoard ?? 1)
				setDealerMode(loaded.dealerMode || 'cycle')
				setDealerSeat(loaded.dealerSeat || 'N')
				setAuctionMode(loaded.auctionMode || 'suggest')
				setAcolSettings(normalizeAcolSettings(loaded.acolSettings || DEFAULT_ACOL_SETTINGS))
				if (loaded.constraints) setConstraints(loaded.constraints)
				setShowHints(loaded.showHints ?? true)
			}
			setStatus(`Opened ${file.name}: ${loaded.boards.length} boards. Choose Edit cards on the board you want to adjust.`)
			window.requestAnimationFrame(() => document.getElementById('generator-set')?.scrollIntoView({ block: 'start' }))
		} catch (error) {
			setFileError(`Could not open this file. ${error.message} Your current boards have been kept.`)
		} finally {
			setFileBusy(false)
		}
	}

	const saveTeachingSet = () => {
		if (setLocked || !boards.length) return
		try {
			const text = serializeTeachingSet(createGenerator2SessionSnapshot({
				presetId, count, startBoard, dealerMode, dealerSeat, auctionMode, dealer4Mode,
				meta, acolSettings, constraints, boards, warnings, status, showHints, sourceFilename,
			}))
			const base = revisedPbnFilename(sourceFilename, todayFileDate()).replace(/\.pbn$/i, '')
			downloadText(text, `${base}.ralph.json`, 'application/json')
			setStatus(`Saved teaching set: all ${boards.length} boards, including excluded boards, with notes, grades and settings.`)
			setFileError('')
		} catch (error) {
			setFileError(`Could not save the teaching set. ${error.message}`)
		}
	}

	const buildPbnForBoards = async (items, options = {}) => {
		const omitAuctions = options.omitAuctions || options.dealer4Mode === true
		if (!omitAuctions) {
			const auctionIssues = validateBoardAuctionTokens(items)
			if (auctionIssues.length) throw createAuctionTokenValidationError(auctionIssues)
		}
		const pbnParts = []
		for (const board of items) {
			const shape = boardToExportShape(
				{
					...board,
					number: Number(board.number) || 1,
					auctionText: omitAuctions
						? ''
						: normalizeAuctionText(board.auctionText).join(' '),
				},
				meta,
			)
			if (options.dealer4Mode === true) {
				pbnParts.push(serializeDealer4Board(shape))
				continue
			}
			const parsed = board.sourceMeta
				? { ...BoardZ.omit({ event: true, site: true, date: true }).parse(shape), event: shape.event, site: shape.site, date: shape.date }
				: BoardZ.parse(shape)
			pbnParts.push(await exportBoardPBN(parsed, { dealer4Mode: options.dealer4Mode === true }))
		}
		return pbnParts.join('')
	}

	const exportPbn = async (options = {}) => {
		if (!keptBoards.length || setLocked) return
		if (keptExportIssue) { setStatus(keptExportIssue); return }
		try {
			const pbn = await buildPbnForBoards(keptBoards, { ...options, dealer4Mode: true })
			downloadText(pbn, sourceFilename ? revisedPbnFilename(sourceFilename, todayFileDate()) : `bbc-generator2-${todayFileDate()}.pbn`)
			setPbnExportIssues([])
			setStatus(`Downloaded ${keptBoards.length} boards as strict Dealer4 PBN.`)
		} catch (error) {
			console.error('Generator 2 PBN export failed', error)
			if (isAuctionTokenValidationError(error)) {
				setPbnExportIssues(error.issues)
				setStatus(`PBN export stopped. ${formatAuctionTokenIssue(error.issues[0])}`)
				return
			}
			setStatus('PBN export failed. Check the board details and try again.')
		}
	}

	const playBoards = async (items, label = 'Generator 2') => {
		if (!items.length || setLocked) return
		const issue = getBoardExportIssue(items.map((board) => ({ ...board, keep: true })))
		if (issue) { setStatus(issue); return }
		const clearVersion = clearVersionRef.current
		try {
			const pbn = await buildPbnForBoards(items, { dealer4Mode: false })
			if (clearVersion !== clearVersionRef.current) return
			window.sessionStorage.setItem(
				GENERATOR_STATE_KEY,
				JSON.stringify(createGenerator2SessionSnapshot({
					presetId,
					count,
					startBoard,
					dealerMode,
					dealerSeat,
					auctionMode,
					dealer4Mode,
					meta,
					acolSettings,
					constraints,
					boards,
					warnings,
					status,
					showHints,
					sourceFilename,
				})),
			)
			window.sessionStorage.setItem(
				PLAYER_HANDOFF_KEY,
				JSON.stringify({
					pbn,
					name: `${label} (${items.length} board${items.length === 1 ? '' : 's'})`,
					sourcePath: '/generator-v2',
				}),
			)
			navigate('/player')
		} catch (error) {
			if (clearVersion !== clearVersionRef.current) return
			console.error('Generator 2 player handoff failed', error)
			setStatus('Could not open this board in the Player. Check the auction tokens and try again.')
		}
	}

	const exportPdf = async () => {
		if (!keptBoards.length || pdfBusy || setLocked) return
		if (keptExportIssue) { setStatus(keptExportIssue); return }
		const clearVersion = clearVersionRef.current
		setPdfBusy(true)
		setStatus('Preparing the teacher PDF and double-dummy tables…')
		try {
			const { generateGenerator2Pdf } = await import('../generator-v2/generator2Pdf')
			const analysedBoards = await prepareForExport(keptBoards)
			await generateGenerator2Pdf(
				analysedBoards.map((board) => ({
					...board,
					auctionText: normalizeAuctionText(board.auctionText).join(' '),
				})),
				meta,
			)
			if (clearVersion !== clearVersionRef.current) return
			const unavailable = analysedBoards.filter((board) => board.doubleDummy?.status !== 'ready').length
			setStatus(`Downloaded ${analysedBoards.length} boards as a compact teacher PDF.${unavailable ? ` Double-dummy analysis is marked unavailable on ${unavailable} board${unavailable === 1 ? '' : 's'}; retry analysis to include those tables.` : ''}`)
		} catch (error) {
			if (clearVersion !== clearVersionRef.current) return
			console.error('Generator 2 PDF export failed', error)
			setStatus('PDF export failed. Check the Teacher Notes and try again.')
		} finally {
			setPdfBusy(false)
		}
	}

	return (
		<div className="min-h-screen bg-slate-100 text-slate-950">
			<header className="border-b border-slate-200 bg-white">
				<div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3 px-5 py-4">
					<div>
						<h1 className="text-2xl font-black tracking-tight text-slate-950">Generator 2</h1>
						<p className="text-sm font-medium text-slate-500">
							Teaching sets for physical boards, PBN export and teacher PDFs.
						</p>
					</div>
					<nav className="flex flex-wrap items-center gap-2 text-sm font-bold" onClickCapture={(event) => {
						if (editingBoardId && event.target.closest('a') && !window.confirm('Leave without saving the card changes?')) event.preventDefault()
					}}>
						<button type="button" aria-expanded={settingsOpen} aria-controls="generator-settings" onClick={() => setSettingsOpen((open) => !open)} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-sky-600">
							<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className={`h-4 w-4 ${settingsOpen ? '' : 'rotate-180'}`}><path d="m12 5-5 5 5 5" /></svg>
							{settingsOpen ? 'Hide settings' : 'Show settings'}
						</button>
						<Link to="/" className="rounded-md bg-slate-100 px-3 py-2 text-slate-800 hover:bg-slate-200">
							Home
						</Link>
						<Link to="/instructions" className="rounded-md bg-slate-100 px-3 py-2 text-slate-800 hover:bg-slate-200">Guide</Link>
						<Link to="/player" className="rounded-md bg-emerald-700 px-3 py-2 text-white hover:bg-emerald-800">
							Player
						</Link>
					</nav>
				</div>
			</header>

			<main className={`mx-auto grid gap-5 px-3 py-5 sm:px-5 ${settingsOpen ? 'max-w-[1500px] xl:grid-cols-[370px_minmax(0,1fr)]' : 'max-w-[1360px] grid-cols-[minmax(0,1fr)]'}`}>
				<section aria-label="Saved teaching sets" className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-full">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div>
							<h2 className="text-base font-black text-slate-950">Open or save a set</h2>
							<p className="mt-1 text-sm text-slate-600">Open an earlier file, edit individual boards, then save a revised copy.</p>
						</div>
						<fieldset disabled={setLocked} className="flex flex-wrap gap-2 disabled:opacity-50">
							<button type="button" onClick={() => pbnInputRef.current?.click()} className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-bold text-sky-800 hover:bg-sky-100">Open PBN</button>
							<button type="button" onClick={() => teachingInputRef.current?.click()} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50">Open teaching set</button>
							<button type="button" disabled={!boards.length} onClick={saveTeachingSet} className="rounded-md bg-sky-700 px-3 py-2 text-sm font-bold text-white hover:bg-sky-800 disabled:opacity-40">Save teaching set</button>
						</fieldset>
					</div>
					<input ref={pbnInputRef} type="file" accept=".pbn,text/plain" aria-label="Open PBN file" onChange={(event) => openSetFile(event, 'pbn')} className="hidden" />
					<input ref={teachingInputRef} type="file" accept=".ralph.json,.json,application/json" aria-label="Open teaching set file" onChange={(event) => openSetFile(event, 'teaching')} className="hidden" />
					<p className="mt-2 text-xs text-slate-500">Teaching sets keep all boards, Teacher Notes, auctions, grades and settings. Dealer4 PBN contains the dealing information only.</p>
					{sourceFilename && <p className="mt-1 break-all text-xs font-semibold text-slate-600">Opened from: {sourceFilename}</p>}
					{fileBusy && <p className="mt-2 text-sm font-semibold text-sky-800">Reading file…</p>}
					{editingBoardId && <p className="mt-2 text-sm font-semibold text-emerald-800">Save or cancel the card changes before opening, exporting or changing the set.</p>}
					{fileError && <p role="alert" className="mt-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-900">{fileError}</p>}
				</section>
				<aside id="generator-settings" hidden={!settingsOpen} className="min-w-0 space-y-4 xl:sticky xl:top-4 xl:self-start">
					<section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
						<div className="mb-4 flex items-start justify-between gap-3">
							<div>
								<h2 className="text-lg font-black text-slate-950">Teaching Brief</h2>
								<p className="mt-1 text-sm font-medium text-slate-500">{selectedTopic.description}</p>
							</div>
						</div>
						<div className="space-y-3">
							<div className="flex items-center justify-between gap-3 rounded-md bg-slate-50 px-3 py-2 text-sm font-bold text-slate-800">
								<label className="flex flex-1 items-center justify-between gap-3">
									<span>Show help buttons</span>
									<input type="checkbox" checked={showHints} onChange={(event) => setShowHints(event.target.checked)} />
								</label>
								<HintBubble enabled={showHints} align="left">
									Turn this off once the controls are familiar. It hides the small question-mark help bubbles.
								</HintBubble>
							</div>
							<Field
								label="Topic"
								showHints={showHints}
								hint="Choose the lesson type Generator 2 should try to produce. ACOL settings below can disable topics that clash with your system.">
								<Select value={presetId} onChange={(event) => setPresetId(event.target.value)}>
									{SYLLABUS_GROUPS.map((group) => (
										<optgroup key={group.level} label={group.level}>
											{group.topics.map((topic) => (
												<option key={topic.id} value={topic.id}>
													{topic.title}
												</option>
											))}
										</optgroup>
										))}
									</Select>
							</Field>
							<div className="grid grid-cols-3 gap-2">
								<Field label="Boards" showHints={showHints} hint="How many boards to create when Generate Set is pressed.">
									<NumberInput min="1" max="48" value={count} onChange={(event) => setCount(event.target.value)} />
								</Field>
								<Field label="Start" showHints={showHints} hint="The board number assigned to the first generated board.">
									<NumberInput min="1" value={startBoard} onChange={(event) => setStartBoard(event.target.value)} />
								</Field>
								<Field label="Dealer" showHints={showHints} hint="Cycle follows normal board dealer order. Pick a seat to force every generated board to that dealer.">
									<Select value={dealerMode === 'fixed' ? dealerSeat : 'cycle'} onChange={(event) => {
										if (event.target.value === 'cycle') setDealerMode('cycle')
										else {
											setDealerMode('fixed')
											setDealerSeat(event.target.value)
										}
									}}>
										<option value="cycle">Cycle</option>
										{SEATS.map((seat) => (
											<option key={seat} value={seat}>{seat}</option>
										))}
									</Select>
								</Field>
							</div>
							<Field
								label="Auction"
								showHints={showHints}
								hint="Suggest shows an optional auction, Apply writes it into export text, and Blank leaves auctions empty.">
								<div className="grid grid-cols-3 gap-2">
									<button
										type="button"
										onClick={() => setAuctionMode('suggest')}
										className={`rounded-md px-3 py-2 text-sm font-black ${
											auctionMode === 'suggest'
												? 'bg-slate-900 text-white'
												: 'bg-slate-100 text-slate-700 hover:bg-slate-200'
										}`}>
										Suggest
									</button>
									<button
										type="button"
										onClick={() => setAuctionMode('auto')}
										className={`rounded-md px-3 py-2 text-sm font-black ${
											auctionMode === 'auto'
												? 'bg-slate-900 text-white'
												: 'bg-slate-100 text-slate-700 hover:bg-slate-200'
										}`}>
										Apply
									</button>
									<button
										type="button"
										onClick={() => setAuctionMode('blank')}
										className={`rounded-md px-3 py-2 text-sm font-black ${
											auctionMode === 'blank'
												? 'bg-slate-900 text-white'
												: 'bg-slate-100 text-slate-700 hover:bg-slate-200'
										}`}>
										Blank
									</button>
								</div>
								<p className="mt-1 text-xs font-semibold text-slate-500">
									Suggest keeps the auction optional; Apply fills it automatically.
								</p>
							</Field>
							<div className="flex items-center gap-2">
								<button
									type="button"
									onClick={generateSet}
									disabled={setLocked}
									className="flex-1 rounded-lg bg-sky-700 px-4 py-3 text-sm font-black text-white shadow-sm hover:bg-sky-800 disabled:opacity-40">
									Generate Set
								</button>
								<HintBubble enabled={showHints}>
									Replaces the current generated-board list with a fresh set for this teaching brief.
								</HintBubble>
							</div>
						</div>
					</section>

					<section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
						<div className="mb-3 flex items-center justify-between gap-3">
							<h2 className="text-lg font-black text-slate-950">ACOL Defaults</h2>
							<AcolInfoTooltip settings={acolSettings} enabled={showHints} />
						</div>
						<div className="grid gap-2">
							<MiniField
								label="Profile"
								showHints={showHints}
								hint="Choose a convention baseline. Editing any detail switches the profile to Custom.">
								<MiniSelect value={acolSettings.profile} onChange={(event) => updateAcolProfile(event.target.value)}>
									{ACOL_PROFILE_OPTIONS.map((profile) => (
										<option key={profile.id} value={profile.id}>
											{profile.label}
										</option>
									))}
								</MiniSelect>
							</MiniField>
							<MiniRange
								label="1NT"
								minLabel="1NT Min"
								maxLabel="1NT Max"
								min="10"
								max="18"
								minValue={acolSettings.oneNtMin}
								maxValue={acolSettings.oneNtMax}
								onMinChange={(value) => updateAcolSetting('oneNtMin', value)}
								onMaxChange={(value) => updateAcolSetting('oneNtMax', value)}
							/>
							<MiniRange
								label="2NT"
								minLabel="2NT Min"
								maxLabel="2NT Max"
								min="18"
								max="24"
								minValue={acolSettings.twoNtMin}
								maxValue={acolSettings.twoNtMax}
								onMinChange={(value) => updateAcolSetting('twoNtMin', value)}
								onMaxChange={(value) => updateAcolSetting('twoNtMax', value)}
							/>
							<div className="grid grid-cols-2 gap-2">
								<MiniField label="Majors">
									<MiniSelect value={acolSettings.majorStyle} onChange={(event) => updateAcolSetting('majorStyle', event.target.value)}>
										<option value="five_card">5-card</option>
										<option value="four_card">4-card</option>
									</MiniSelect>
								</MiniField>
								<MiniField label="2C Style">
									<MiniSelect value={acolSettings.strongTwoStyle} onChange={(event) => updateAcolSetting('strongTwoStyle', event.target.value)}>
										<option value="strong_2c">Strong 2C</option>
										<option value="benjaminised">Benjaminised</option>
										<option value="off">Off</option>
									</MiniSelect>
								</MiniField>
							</div>
							<MiniSingleNumber
								label="2C Min"
								inputLabel="2C Min"
								min="16"
								max="30"
								value={acolSettings.strongTwoClubMin}
								disabled={acolSettings.strongTwoStyle !== 'strong_2c'}
								onChange={(value) => updateAcolSetting('strongTwoClubMin', value)}
							/>
							<MiniRange
								label="Weak 2"
								minLabel="Weak Two Min"
								maxLabel="Weak Two Max"
								min="0"
								max="15"
								minValue={acolSettings.weakTwoMin}
								maxValue={acolSettings.weakTwoMax}
								disabled={!acolSettings.weakTwos}
								onMinChange={(value) => updateAcolSetting('weakTwoMin', value)}
								onMaxChange={(value) => updateAcolSetting('weakTwoMax', value)}
							/>
							<MiniRange
								label="Weak 3"
								minLabel="Weak Three Min"
								maxLabel="Weak Three Max"
								min="0"
								max="15"
								minValue={acolSettings.weakThreeMin}
								maxValue={acolSettings.weakThreeMax}
								disabled={!acolSettings.weakThrees}
								onMinChange={(value) => updateAcolSetting('weakThreeMin', value)}
								onMaxChange={(value) => updateAcolSetting('weakThreeMax', value)}
							/>
							<div className="grid grid-cols-2 gap-1.5">
								<MiniToggle label="1NT Stayman" checked={acolSettings.oneNtStayman} onChange={(value) => updateAcolSetting('oneNtStayman', value)} />
								<MiniToggle label="1NT Transfers" checked={acolSettings.oneNtTransfers} onChange={(value) => updateAcolSetting('oneNtTransfers', value)} />
								<MiniToggle label="2NT Stayman" checked={acolSettings.twoNtStayman} onChange={(value) => updateAcolSetting('twoNtStayman', value)} />
								<MiniToggle label="2NT Transfers" checked={acolSettings.twoNtTransfers} onChange={(value) => updateAcolSetting('twoNtTransfers', value)} />
								<MiniToggle label="Weak Twos" checked={acolSettings.weakTwos} onChange={(value) => updateAcolSetting('weakTwos', value)} />
								<MiniToggle label="Weak Threes" checked={acolSettings.weakThrees} onChange={(value) => updateAcolSetting('weakThrees', value)} />
								<MiniToggle label="Overcalls" checked={acolSettings.overcalls} onChange={(value) => updateAcolSetting('overcalls', value)} />
								<MiniToggle label="Takeout X" checked={acolSettings.takeoutDoubles} onChange={(value) => updateAcolSetting('takeoutDoubles', value)} />
								<MiniToggle label="Negative X" checked={acolSettings.negativeDoubles} onChange={(value) => updateAcolSetting('negativeDoubles', value)} />
								<MiniToggle label="Gerber" checked={acolSettings.gerber} onChange={(value) => updateAcolSetting('gerber', value)} />
								<MiniToggle label="Blackwood" checked={acolSettings.blackwood} onChange={(value) => updateAcolSetting('blackwood', value)} />
								<MiniToggle label="4SF" checked={acolSettings.fourthSuitForcing} onChange={(value) => updateAcolSetting('fourthSuitForcing', value)} />
							</div>
						</div>
					</section>

					<section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
						<div className="mb-3 flex items-center gap-2">
							<h2 className="text-lg font-black text-slate-950">Custom Constraints</h2>
							<HintBubble enabled={showHints} align="left">
								These point ranges only affect the Custom HCP / Shape Constraints topic.
							</HintBubble>
						</div>
						<div className="grid grid-cols-[2rem_1fr_1fr] gap-2">
							<div />
							<div className="text-xs font-black uppercase tracking-wide text-slate-500">Min</div>
							<div className="text-xs font-black uppercase tracking-wide text-slate-500">Max</div>
							{SEATS.map((seat) => (
								<Fragment key={seat}>
									<div key={`${seat}-label`} className="grid h-9 place-items-center rounded-md bg-slate-900 text-sm font-black text-white">
										{seat}
									</div>
									<NumberInput key={`${seat}-min`} min="0" max="37" value={constraints.hcpRanges[seat].min} onChange={(event) => updateHcpRange(seat, 'min', event.target.value)} />
									<NumberInput key={`${seat}-max`} min="0" max="37" value={constraints.hcpRanges[seat].max} onChange={(event) => updateHcpRange(seat, 'max', event.target.value)} />
								</Fragment>
							))}
						</div>
						<div className="mt-3 grid grid-cols-2 gap-2">
							<Field label="N/S Min">
								<NumberInput min="0" max="40" value={constraints.nsMin} onChange={(event) => setConstraints((current) => ({ ...current, nsMin: event.target.value }))} />
							</Field>
							<Field label="N/S Max">
								<NumberInput min="0" max="40" value={constraints.nsMax} onChange={(event) => setConstraints((current) => ({ ...current, nsMax: event.target.value }))} />
							</Field>
							<Field label="E/W Min">
								<NumberInput min="0" max="40" value={constraints.ewMin} onChange={(event) => setConstraints((current) => ({ ...current, ewMin: event.target.value }))} />
							</Field>
							<Field label="E/W Max">
								<NumberInput min="0" max="40" value={constraints.ewMax} onChange={(event) => setConstraints((current) => ({ ...current, ewMax: event.target.value }))} />
							</Field>
						</div>
					</section>

					<section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
						<h2 className="mb-3 text-lg font-black text-slate-950">Session Details</h2>
						<div className="space-y-3">
							<Field label="Event">
								<TextInput value={meta.event} onChange={(event) => setMeta((current) => ({ ...current, event: event.target.value }))} />
							</Field>
							<Field label="Site">
								<TextInput value={meta.site} onChange={(event) => setMeta((current) => ({ ...current, site: event.target.value }))} />
							</Field>
							<div className="grid grid-cols-2 gap-2">
								<Field label="Date">
									<TextInput value={meta.date} onChange={(event) => setMeta((current) => ({ ...current, date: event.target.value }))} />
								</Field>
								<Field label="Scoring">
									<Select value={meta.scoring} onChange={(event) => setMeta((current) => ({ ...current, scoring: event.target.value }))}>
										<option value="MPs">MPs</option>
										<option value="IMPs">IMPs</option>
									</Select>
								</Field>
							</div>
							<Field label="System">
								<TextInput value={meta.system} onChange={(event) => setMeta((current) => ({ ...current, system: event.target.value }))} />
							</Field>
							<div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-900">
								PBN download: strict Dealer4 format
							</div>
						</div>
					</section>
				</aside>

				<section className="min-w-0 space-y-4">
					<fieldset disabled={setLocked} className="min-w-0 disabled:opacity-50">
					<ManualBoardBuilder
						nextBoardNumber={nextBoardNumber}
						onAddBoard={addManualBoard}
						onStatus={setStatus}
						showHints={showHints}
					/>
					</fieldset>

					<div id="generator-set" className="scroll-mt-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
						<div className="flex flex-wrap items-center justify-between gap-3">
							<div>
								<div className="flex items-center gap-2">
									<h2 className="text-lg font-black text-slate-950">Generated Boards</h2>
									<HintBubble enabled={showHints} align="left">
										Only kept boards are exported or opened by Play Kept. Remove deletes a board from this list.
									</HintBubble>
								</div>
									<p role="status" className="mt-1 text-sm font-semibold text-slate-500">{status}</p>
							</div>
							<fieldset disabled={setLocked} className="flex flex-wrap items-center gap-2 disabled:opacity-50">
								<button
									type="button"
									disabled={!keptBoards.length || !!keptExportIssue}
									onClick={() => exportPbn()}
									className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-black text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40">
									Export Dealer4 PBN
								</button>
								<button
									type="button"
									disabled={!keptBoards.length || pdfBusy || !!keptExportIssue}
									onClick={exportPdf}
									className="rounded-md bg-rose-700 px-4 py-2 text-sm font-black text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-40">
									{pdfBusy ? 'Preparing PDF…' : 'Export PDF'}
								</button>
								<button
									type="button"
									disabled={!keptBoards.length || !!keptExportIssue}
									onClick={() => playBoards(keptBoards, 'Generator 2 kept boards')}
									className="rounded-md bg-slate-900 px-4 py-2 text-sm font-black text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40">
									Play Kept
								</button>
								<button
									type="button"
									disabled={!boards.length}
									onClick={removeAllBoards}
									className="rounded-md border border-rose-200 bg-white px-4 py-2 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40">
									Remove all boards
								</button>
							</fieldset>
						</div>
						{keptExportIssue && <p role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-950">{keptExportIssue}</p>}
						{warnings.length > 0 && (
							<div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
								{warnings.map((warning) => (
									<p key={warning}>{warning}</p>
								))}
							</div>
						)}
						{pbnExportIssues.length > 0 && (
							<div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-950">
								<div className="flex flex-wrap items-start justify-between gap-3">
									<div className="space-y-1">
										<p className="font-black">PBN export needs an auction fix.</p>
										{pbnExportIssues.slice(0, 3).map((issue) => (
											<p key={`${issue.boardId || issue.boardNumber}-${issue.tokens.join('-')}`}>
												{formatAuctionTokenIssue(issue)}
											</p>
										))}
										{pbnExportIssues.length > 3 && (
											<p>{pbnExportIssues.length - 3} more board{pbnExportIssues.length - 3 === 1 ? '' : 's'} need auction fixes.</p>
										)}
									</div>
									<button
										type="button"
										onClick={() => exportPbn({ omitAuctions: true })}
										className="rounded-md bg-rose-700 px-3 py-2 text-xs font-black text-white hover:bg-rose-800">
										Export PBN Without Auctions
									</button>
								</div>
							</div>
						)}
					</div>

					{boards.length > 0 && <fieldset disabled={setLocked} className="min-w-0 disabled:opacity-50"><BoardOrganiser boards={boards} showHints={showHints} onChange={(items, message) => { setBoards(items); setPbnExportIssues([]); setStatus(message) }} /></fieldset>}

					{boards.length ? (
						boards.map((board) => (
							<BoardReviewCard
								key={board.id}
								board={board}
								editing={editingBoardId === board.id}
								locked={setLocked}
								onEdit={() => { if (!setLocked) { clearVersionRef.current += 1; setEditingBoardId(board.id) } }}
								onSaveCards={(hands) => saveCardChanges(board, hands)}
								onCancelEdit={() => setEditingBoardId(null)}
								analysis={analysisById[board.id]}
								onRetryAnalysis={() => retryAnalysis(board.id)}
								pack={teachingPlan.isOrganised && board.keep ? (teachingPlan.packs[0].boards.includes(board) ? 'A' : 'B') : ''}
								onUpdate={(patch) => updateBoard(board.id, patch)}
								onRegenerate={() => regenerateBoard(board)}
								onPlay={() => playBoards([board], `Generator 2 board ${board.number}`)}
								onRemove={() => removeBoard(board)}
								showHints={showHints}
							/>
						))
					) : (
						<div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
							<h2 className="text-xl font-black text-slate-900">No boards yet</h2>
							<p className="mx-auto mt-2 max-w-xl text-sm font-medium text-slate-500">
								Generator 2 starts from a teaching topic or a custom HCP pattern. Generate a set, review the auctions and Teacher Notes, then export PBN and PDF.
							</p>
							<button
								type="button"
								onClick={generateSet}
									disabled={setLocked}
								className="mt-5 rounded-lg bg-sky-700 px-5 py-3 text-sm font-black text-white shadow-sm hover:bg-sky-800">
								Generate First Set
							</button>
						</div>
					)}
				</section>
			</main>
		</div>
	)
}
