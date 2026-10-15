import { DOUBLE_DUMMY_SEATS, DOUBLE_DUMMY_STRAINS, isValidDoubleDummyTable } from './generatorDoubleDummy.js'
import HintBubble from './HintBubble.jsx'

const SUIT_LABELS = { C: '♣', D: '♦', H: '♥', S: '♠', NT: 'NT' }
const SUIT_NAMES = { C: 'Clubs', D: 'Diamonds', H: 'Hearts', S: 'Spades', NT: 'No trumps' }
const SEAT_NAMES = { N: 'North', E: 'East', S: 'South', W: 'West' }

export default function DoubleDummyGrid({ analysis, onRetry, showHints = true }) {
	const ready = analysis?.status === 'ready' && isValidDoubleDummyTable(analysis.table)
	const failed = analysis?.status === 'error' || (analysis?.status === 'ready' && !ready)
	return (
		<section className="rounded-xl border border-slate-200 bg-white p-3" aria-label="Double-dummy analysis">
			<div className="flex items-center gap-2">
				<h4 className="text-sm font-semibold text-slate-800">Double-dummy tricks</h4>
				<HintBubble enabled={showHints} title="Reading the double-dummy grid">
					<p>Choose the declarer’s row and the trump suit (or NT) column. The number is the total tricks possible with perfect play and all four hands known.</p>
					<p>For example, 9 in North’s NT column means nine tricks in no trumps — enough for 3NT. It is a teaching reference, not a prediction of what your students will make or a difficulty grade.</p>
					<p>The grid is also included beside the hands in the teacher PDF.</p>
				</HintBubble>
			</div>
			<p className="mt-1 text-xs leading-relaxed text-slate-500">Total tricks (0–13) with perfect play and all cards known.</p>
			{ready ? (
				<table className="mt-2 w-full max-w-sm table-fixed text-center text-sm tabular-nums" aria-label="Double-dummy tricks by declarer and strain">
					<thead>
						<tr className="border-b border-slate-200">
							<th scope="col" className="py-1 text-left text-xs font-medium text-slate-500">Seat</th>
							{DOUBLE_DUMMY_STRAINS.map((strain) => <th key={strain} scope="col" aria-label={SUIT_NAMES[strain]} className={`py-1 font-semibold ${strain === 'D' || strain === 'H' ? 'text-rose-700' : 'text-slate-700'}`}>{SUIT_LABELS[strain]}</th>)}
						</tr>
					</thead>
					<tbody>
						{DOUBLE_DUMMY_SEATS.map((seat) => (
							<tr key={seat} className="border-b border-slate-100 last:border-0">
								<th scope="row" title={`${SEAT_NAMES[seat]} declares`} className="py-1 text-left font-semibold text-slate-600">{seat}</th>
								{DOUBLE_DUMMY_STRAINS.map((strain) => <td key={strain} className="py-1 text-slate-800">{analysis.table[strain][seat]}</td>)}
							</tr>
						))}
					</tbody>
				</table>
			) : (
				<div className="mt-3 text-xs text-slate-600" role="status" aria-live="polite">
					<p>{failed ? analysis?.error || 'Double-dummy analysis is unavailable.' : analysis?.status === 'calculating' ? 'Calculating tricks…' : 'Waiting to calculate tricks…'}</p>
					{failed && onRetry && <button type="button" onClick={onRetry} className="mt-2 rounded border border-slate-300 px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">Retry analysis</button>}
				</div>
			)}
		</section>
	)
}
