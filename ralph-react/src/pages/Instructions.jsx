import { Link } from 'react-router-dom'

function GuideSection({ id, title, children }) {
	return <section id={id} className="scroll-mt-5 space-y-3 border-t border-slate-200 pt-6"><h2 className="text-xl font-bold text-slate-900">{title}</h2>{children}</section>
}

export default function Instructions() {
	return (
		<main className="min-h-screen bg-slate-50 px-4 py-8 text-sm leading-6 text-slate-700">
			<div className="mx-auto max-w-4xl space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
				<header className="space-y-3">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<h1 className="text-3xl font-black text-slate-950">Ralph Bridge Teaching Guide</h1>
						<Link to="/" className="font-semibold text-sky-700 hover:underline">Back to Home</Link>
					</div>
					<p>Prepare a set for physical tables, print a teacher reference, or discuss a hand together on screen. This guide covers the current Generator, Player and guided lessons.</p>
					<p className="text-xs text-slate-500">Updated 29 November 2026</p>
					<nav aria-label="Guide sections" className="flex flex-wrap gap-x-4 gap-y-2 font-semibold text-sky-700">
						<a href="#prepare" className="hover:underline">Prepare boards</a>
						<a href="#edit" className="hover:underline">Reopen and edit</a>
						<a href="#organise" className="hover:underline">Arrange packs</a>
						<a href="#print" className="hover:underline">Print and Dealer4</a>
						<a href="#player" className="hover:underline">Teach with the Player</a>
						<a href="#lessons" className="hover:underline">Lessons and competitions</a>
						<a href="#help" className="hover:underline">Common questions</a>
					</nav>
				</header>

				<GuideSection id="prepare" title="1. Prepare a teaching set">
					<p>Open <Link to="/generator-v2" className="font-semibold text-sky-700 underline">Generator</Link>. Choose a topic, number of boards and starting board number in Teaching Brief. Check the ACOL Defaults for your class, then generate a set. Custom Constraints lets you target point ranges.</p>
					<p><strong>Hide settings</strong> collapses the left panel; <strong>Show settings</strong> and its arrow reopen it. The browser remembers your choice. With <strong>Show help buttons</strong> enabled, click or tap a question mark for a short explanation. Close it with Got it, Escape or a click outside.</p>
					<ul className="list-disc space-y-2 pl-5">
						<li><strong>Manual Board Builder:</strong> place known cards into N, E, S and W by selecting, dragging or typing them. Random Fill completes the unplaced cards without moving your choices. Add Board adds a complete deal to the list; Add Random Board adds a fresh random deal.</li>
						<li><strong>Keep:</strong> include a board in exports and Play Kept. Untick it to leave it out without deleting it. Regenerate replaces a hand; Remove deletes it from the current set after confirmation.</li>
						<li><strong>Remove all boards:</strong> clear the whole set, including excluded boards, after confirmation. Your teaching settings are kept so you can start afresh.</li>
						<li><strong>Auction:</strong> Blank leaves it empty, Suggest offers a reference, and Apply fills the auction for you. Review automatic suggestions. An empty auction is valid; you can bid the hand or set a contract in the Player.</li>
						<li><strong>Teacher Notes:</strong> add the teaching point, likely difficulty or questions to ask. These notes appear on the teacher PDF. Review any board marked Fallback because it may not meet the requested topic exactly.</li>
					</ul>
				</GuideSection>

				<GuideSection id="edit" title="Reopen a saved set and tweak a board">
					<p>At the top of the Generator, choose <strong>Open PBN</strong> for an earlier dealing file, or <strong>Open teaching set</strong> for a saved <strong>.ralph.json</strong> file. Opening a file asks before replacing boards already on screen; cancel and save the current teaching set first if you want to keep it. An invalid file leaves your work unchanged.</p>
					<ol className="list-decimal space-y-2 pl-5">
						<li>Find the board and choose <strong>Edit cards</strong>.</li>
						<li>Click one card, then one in a different hand. They swap, keeping 13 cards per hand. Use <strong>Undo swap</strong> to reverse the last swap, or <strong>Cancel</strong> to discard the draft.</li>
						<li>Choose <strong>Save changes</strong>. Check the auction and Teacher Notes, then select <strong>Mark lesson reviewed</strong>. Points and double-dummy results refresh. Other boards and their order, numbers, dealer and vulnerability stay as they were.</li>
						<li>Choose <strong>Save teaching set</strong> to keep all boards, notes, auctions, grades and settings for next time. This includes excluded boards. Use <strong>Export Dealer4 PBN</strong> for the kept boards to deal, or <strong>Export PDF</strong> for the teacher reference.</li>
					</ol>
					<p>Revised PBN downloads have a new filename. Your original file stays safe. A PBN can restore only the information it contains; notes and grades omitted from an older dealing file cannot be recovered. Teaching-set files remain usable beyond the browser's seven-day autosave period.</p>
					<p><a href="/guides/ralph-editing-saved-boards.pdf" className="font-bold text-sky-700 underline" download>Download Ralph's illustrated editing guide (PDF)</a></p>
				</GuideSection>

				<GuideSection id="organise" title="2. Arrange boards for three or more tables">
					<p>Expand <strong>Organise boards</strong>. Give each kept hand an optional <strong>Easy, Moderate, Difficult or Hard</strong> label relative to this class. Click a selected label again to return to Unrated. These are your teaching judgements; they are not calculated from high-card points or double dummy.</p>
					<p><strong>Pair by difficulty</strong> puts similar levels together, with unrated hands last. Use the up/down arrows for manual adjustments. Both actions change the play and print order while preserving physical board numbers, cards, dealer and vulnerability. <strong>Undo last change</strong> is available until you edit a board elsewhere.</p>
					<p>With two suitable hands at each level, a newly numbered set has this progression:</p>
					<div className="overflow-x-auto">
						<table className="w-full border-collapse text-left">
							<caption className="sr-only">An eight-board paired progression</caption>
							<thead><tr className="border-b border-slate-300 bg-slate-50"><th className="p-2">Difficulty</th><th className="p-2">Odd pack</th><th className="p-2">Even pack</th></tr></thead>
							<tbody>{[['Easy', 1, 2], ['Moderate', 3, 4], ['Difficult', 5, 6], ['Hard', 7, 8]].map(([grade, odd, even]) => <tr key={grade} className="border-b border-slate-100"><th className="p-2 font-semibold">{grade}</th><td className="p-2">Board {odd}</td><td className="p-2">Board {even}</td></tr>)}</tbody>
						</table>
					</div>
					<ul className="list-disc space-y-2 pl-5">
						<li><strong>Three tables, three copies:</strong> each table receives 1–8 and progresses Easy, Easy, Moderate, Moderate, Difficult, Difficult, Hard, Hard.</li>
						<li><strong>Four to six tables, the same three copies:</strong> split each copy into odds and evens. Each table starts with the first board in its pack and progresses Easy → Moderate → Difficult → Hard. Swap packs after all four boards.</li>
						<li><strong>Boards already dealt:</strong> follow the displayed Pack A and Pack B lists. Their numbers may be mixed; odd/even labels appear only when the actual board numbers match.</li>
					</ul>
					<p>Missing or uneven grades are flagged. Rearrangement cannot create a matching hand at a missing level. Declarer is shown when established by a completed auction; check the seats as well as the grades to spread the learning opportunities.</p>
					<h3 className="text-base font-bold text-slate-900">Changing the physical board numbers before dealing</h3>
					<p><strong>Renumber before dealing</strong> is a separate action. Its preview shows old and new numbers, dealer and vulnerability. Cards remain in their compass seats; the new numbers use the standard board cycle. Where the dealer changes, the old auction and suggestion are cleared. A dealer or vulnerability change requires a review of that board’s auction and Teacher Notes.</p>
					<p>After applying the preview, use the review link to inspect each affected board and choose <strong>Mark lesson reviewed</strong>. Export and play remain unavailable for affected boards until reviewed. The app also prevents duplicate numbers and new numbers that clash with an excluded board. Use the ordinary move controls for boards already in their numbered plastic units.</p>
				</GuideSection>

				<GuideSection id="print" title="3. Double dummy, teacher PDFs and Dealer4">
					<p>The <strong>Double-dummy tricks</strong> grid shows the total tricks, from 0 to 13, theoretically available to each declarer in clubs, diamonds, hearts, spades and no-trumps. It assumes all cards are known and both sides play perfectly. It is a teaching reference, not a prediction of a learner’s result or a difficulty rating.</p>
					<p>Analysis runs in the background. Use Retry analysis if a calculation fails. PDF export waits for pending calculations; any unavailable result is labelled explicitly.</p>
					<ul className="list-disc space-y-2 pl-5">
						<li><strong>Export PDF:</strong> prints the kept boards in the current order. Hand diagrams retain the existing two-board A4 layout. The double-dummy grid has its own information area with partnership HCP totals, and each hand retains its individual HCP. Teacher Notes remain separate.</li>
						<li><strong>Organised sets:</strong> the PDF begins with the teacher distribution guide on page one. It lists the full play order, both packs, grades, declarer where known and original numbers where relevant. The board pages follow. The guide and full hands are intended for the teacher.</li>
						<li><strong>Export Dealer4 PBN:</strong> produces the strict dealing file, with the current board order and any explicitly applied numbering. Teacher Notes, auctions, grades, pack instructions and double-dummy tables are kept out of this file.</li>
						<li><strong>Play / Play Kept:</strong> opens the selected board or kept set directly in the Player, including available Teacher Notes and auctions. Use this route when you want the teaching material as well as the cards.</li>
					</ul>
					<p>The Player’s separate <strong>Save PBN</strong> saves the current board with its teaching auction and contract. For the physical dealing machine, use the Generator’s <strong>Export Dealer4 PBN</strong>.</p>
				</GuideSection>

				<GuideSection id="player" title="4. Use one hand for a group discussion">
					<p>The Player can be a shared demonstration after the physical tables have played. For example, open one of today’s hands, ask the room to agree an opening lead or plan, play a few cards, then replay to compare another idea.</p>
					<ol className="list-decimal space-y-2 pl-5">
						<li>Open a generated board with Play, or load a PBN file in the <Link to="/player" className="font-semibold text-sky-700 underline">Player</Link>.</li>
						<li>Choose Start bidding to let the class decide South’s calls while the other seats bid automatically. Alternatively, choose Set a contract instead to concentrate on card play.</li>
						<li>Check the contract, declarer, opening leader and learner role. Confirm the contract, then Start play. Dummy appears after the opening lead.</li>
						<li>Use Pause computers and Computer card to control the pace. Open Teacher tools to reveal a hand for discussion, change the felt or card design, or lower the raised legal choices.</li>
						<li>Choose Present table for a clean projected view. Use Replay hand to start again from the opening lead; Restore normal view or Escape returns to the usual controls.</li>
					</ol>
					<p>A recorded auction is available as a separate comparison and does not replace South’s practice auction. Computer card play works locally from what a player could know and possible hidden deals; it can differ from the perfect-information double-dummy result.</p>
					<p>See the <Link to="/player/help" className="font-semibold text-sky-700 underline">Player Guide</Link> for the full controls, keyboard shortcuts and display options.</p>
				</GuideSection>

				<GuideSection id="lessons" title="5. Guided lessons, competition replays and Coach">
					<p><Link to="/lessons" className="font-semibold text-sky-700 underline">Bridge Play School</Link> contains original lessons from beginner to expert. Filter by topic and level, start a lesson, and choose an answer at the key decision before revealing the principle. Important visible cards are highlighted on the table. Progress is remembered in this browser; lessons need no account or AI request. Download course PBN provides the deals for separate use.</p>
					<p><Link to="/competitions" className="font-semibold text-sky-700 underline">Play a famous final</Link> opens free, attributed competition sets. At the end of a hand, compare your North–South score with the published table results. A higher North–South score is better; a made contract alone does not determine the comparison.</p>
					<p>The optional <strong>AI Coach</strong> offers a requested nudge at an eligible learner decision. It requires authorised Coach access and never runs automatically. The sign-in or contact offer can be dismissed without interrupting ordinary play, lessons or competition comparisons.</p>
				</GuideSection>

				<GuideSection id="help" title="6. Common questions">
					<dl className="space-y-4">
						<div><dt className="font-bold text-slate-900">The board moved, but its number did not change.</dt><dd>That preserves the physical board you may already have dealt. Follow the pack lists, or use Renumber before dealing when preparing a fresh set.</dd></div>
						<div><dt className="font-bold text-slate-900">Export is disabled after renumbering.</dt><dd>Read the message above the boards. Review each flagged auction and Teacher Notes, then mark the lesson reviewed. Duplicate or invalid board numbers also need correcting.</dd></div>
						<div><dt className="font-bold text-slate-900">The Dealer4 file has no notes or auction.</dt><dd>This is intentional: it is the compact dealing file. Use the teacher PDF for printed notes or Play Kept for the teaching view.</dd></div>
						<div><dt className="font-bold text-slate-900">Will refreshing lose my set?</dt><dd>The Generator normally restores recent work saved in this browser, including grades and order. That is not a permanent backup: browser storage can be cleared. Download the PBN and teacher PDF before the session.</dd></div>
						<div><dt className="font-bold text-slate-900">An auction passed out.</dt><dd>Restart the auction or move to the next board. For a card-play lesson, set a contract instead.</dd></div>
					</dl>
				</GuideSection>
			</div>
		</main>
	)
}
