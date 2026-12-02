import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useBlocker } from 'react-router-dom'
import { CardButton, CrossTrick } from '../components/BridgeTablePieces'
import { CardBackArtwork } from '../components/PlayerCardThemes'
import { legalCardsForTurn } from '../components/bridgeTableHelpers'
import { orderHandForDisplay, seatName, suitSymbol } from '../player-v2/bridgeV2'
import { importPbnSet } from '../generator-v2/teachingSetFiles'
import { exitPlayerFullscreen, requestPlayerFullscreen, playerAcquiredFullscreen } from '../player-v2/playerPresentation'
import {
  SEATS, SUITS, handsFromCodes, validateLecture,
  createSession, playLectureCard, undoLectureCard, captureTeachingPoint, isExploring,
} from '../lecture/lectureModel'
import { lectureTemplates, freshLecture } from '../lecture/lectureLibrary'
import { createLectureFile, readLectureFile, LECTURE_FILE_ACCEPT } from '../lecture/lectureFiles'
import LectureExampleEditor from '../lecture/LectureExampleEditor'
import '../lecture/lecture.css'

const STORAGE_KEY = 'ralph-lecture-library-v1'
const newId = () => crypto.randomUUID()
const clone = (value) => JSON.parse(JSON.stringify(value))

function readLibrary() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    if (!Array.isArray(saved)) return []
    return saved.flatMap((entry) => {
      try { return [validateLecture(entry)] } catch { return [] }
    })
  } catch { return [] }
}

function blankExample() {
  return {
    id: newId(), title: 'My card illustration', kind: 'illustration',
    hands: { N: [], E: [], S: [], W: [] }, leader: 'S', declarer: 'S', trump: null, contract: '',
    points: [{ id: newId(), title: 'Look at these cards', caption: '', plays: [], visibleSeats: ['N', 'S'], focusSuit: null, highlightCards: [] }],
  }
}

function downloadLecture(lecture) {
  const file = createLectureFile(lecture)
  const blob = new Blob([file.contents], { type: file.type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function FilePickerDialog({ data, onChoose, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className="lecture-dialog" onCancel={(event) => { event.preventDefault(); onClose() }}>
    <div className="lecture-dialog-header"><div><p className="lecture-eyebrow">COPY FROM A PBN</p><h2>Choose one board</h2></div><button className="lecture-btn" onClick={onClose}>Cancel</button></div>
    <p className="lecture-help">Choose a board to turn into a separate teaching example. Its original PBN stays as it is.</p>
    <div className="lecture-board-list">{data.boards.map((board) => <button key={board.id} className="lecture-board-choice" onClick={() => onChoose(board)}>
      <strong>Board {board.number}</strong><span>Dealer {board.dealer} · {board.importedContract ? `${board.importedContract} by ${board.importedDeclarer || '?'}` : 'Choose the teaching contract afterwards'}</span>
    </button>)}</div>
  </dialog>
}

function LectureHand({ seat, example, session, onPlay, onReveal, onHighlight, highlighting }) {
  const allCards = session.play?.remaining?.[seat] || handsFromCodes(example.hands)[seat]
  const visible = session.visibleSeats.includes(seat)
  const cards = orderHandForDisplay(allCards, {}).filter((card) => !session.focusSuit || card.suit === session.focusSuit)
  const legal = new Set(legalCardsForTurn(session.play, seat).map((card) => card.id))
  const turn = session.play?.turnSeat === seat && allCards.length > 0
  const total = SEATS.reduce((sum, player) => sum + example.hands[player].length, 0)
  return <section aria-label={`${seatName(seat)} hand`} className={`lecture-hand lecture-hand-${seat} ${turn ? 'lecture-hand-turn' : ''} ${total > 28 ? 'lecture-hand-full' : ''}`}>
    <header><span><b>{seat}</b> {seatName(seat)}{turn && <em>To play</em>}</span><button aria-label={`${visible ? 'Hide' : 'Reveal'} ${seatName(seat)}`} onClick={() => onReveal(seat)}>{visible ? 'Hide' : 'Reveal'}</button></header>
    {visible ? <div className="lecture-holding">
      {SUITS.filter((suit) => cards.some((card) => card.suit === suit)).map((suit) => <div key={suit} className="lecture-suit" aria-label={`${seatName(seat)} ${suit}`}>
        {cards.filter((card) => card.suit === suit).map((card, index) => <CardButton key={card.id} card={card} stackIndex={index} fanStep={38}
          disabled={!highlighting && !legal.has(card.id)} playable={!highlighting && legal.has(card.id)} raisePlayable={false}
          tutorialFocus={session.highlightCards.includes(card.id)} onClick={() => highlighting ? onHighlight(card.id) : onPlay(seat, card.id)} />)}
      </div>)}
      {!cards.length && <span className="lecture-empty-holding">{session.focusSuit && allCards.length ? `No ${session.focusSuit.toLowerCase()} remaining` : example.kind === 'illustration' ? 'No selected cards' : 'No cards remaining'}</span>}
    </div> : <button className="lecture-hidden-hand" aria-label={`Reveal ${seatName(seat)} cards`} onClick={() => onReveal(seat)}><span><CardBackArtwork themeKey="broadcast" className="h-full w-full" /></span><span>{example.kind === 'illustration' ? 'Selected holding' : `${allCards.length} cards`}<small>Click to reveal</small></span></button>}
  </section>
}

function LectureTable({ example, session, onPlay, onReveal, onHighlight, highlighting }) {
  const remaining = session.play ? SEATS.reduce((sum, seat) => sum + session.play.remaining[seat].length, 0) : 0
  return <div className="lecture-table" aria-label="Teaching table">
    {SEATS.map((seat) => <LectureHand key={seat} {...{ seat, example, session, onPlay, onReveal, onHighlight, highlighting }} />)}
    <div className="lecture-table-centre">
      {session.play ? <><div className="lecture-trick"><CrossTrick trick={session.play.trick} winner={session.play.trickComplete ? session.lastWinner : null} turnSeat={remaining ? session.play.turnSeat : null} showStatus={false} /></div>
        <p className="lecture-trick-count">{remaining ? `${seatName(session.play.turnSeat)} ${session.play.trickComplete ? 'leads next' : 'to play'}` : 'Position complete'}<span>Declarer {session.play.tricksDecl} · Defence {session.play.tricksDef}</span></p></>
        : <div className="lecture-illustration-label"><span>Selected cards</span><p>Reveal and highlight the holding as you explain.</p></div>}
    </div>
  </div>
}

export default function Lectures() {
  const [library, setLibrary] = useState(readLibrary)
  const [lecture, setLecture] = useState(null)
  const [exampleIndex, setExampleIndex] = useState(0)
  const [session, setSession] = useState(null)
  const [presenting, setPresenting] = useState(false)
  const [highlighting, setHighlighting] = useState(false)
  const [editing, setEditing] = useState(null)
  const [pbnImport, setPbnImport] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pointTitle, setPointTitle] = useState('')
  const [pointCaption, setPointCaption] = useState('')
  const fileRef = useRef(null)
  const pbnRef = useRef(null)
  const ownsFullscreen = useRef(false)
  const example = lecture?.examples[exampleIndex]
  const point = example?.points[session?.pointIndex || 0]
  const exploring = example && session ? isExploring(example, session) : false
  const pointTextDirty = !!point && (pointTitle !== point.title || pointCaption !== point.caption)
  const blocker = useBlocker(pointTextDirty)

  const guardPointText = useCallback(() => {
    if (!pointTextDirty) return false
    setError('Finish your text edits first: choose Add teaching point, Update this point, or Discard text edits.')
    return true
  }, [pointTextDirty])

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    guardPointText()
    blocker.reset()
  }, [blocker, guardPointText])

  useEffect(() => {
    if (!pointTextDirty) return
    const beforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [pointTextDirty])

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(library)) }
    catch { setError('Browser storage is unavailable or full. Use Save lecture to keep your work in a file.') }
  }, [library])

  const storeLecture = useCallback((next) => {
    const validated = validateLecture(next)
    setLecture(validated)
    setLibrary((previous) => [validated, ...previous.filter((item) => item.id !== validated.id)])
    return validated
  }, [])

  const showSession = useCallback((nextExample, pointIndex = 0) => {
    setSession(createSession(nextExample, pointIndex))
    setPointTitle(nextExample.points[pointIndex].title)
    setPointCaption(nextExample.points[pointIndex].caption)
    setHighlighting(false)
    setError('')
  }, [])

  const openLecture = (next, makeCopy = false) => {
    if (guardPointText()) return
    const prepared = clone(next)
    if (makeCopy) prepared.id = newId()
    const saved = storeLecture(prepared)
    setExampleIndex(0)
    showSession(saved.examples[0])
    setMessage('Ready. You control every card and every reveal.')
  }

  const changeExample = (index) => {
    if (guardPointText()) return
    setExampleIndex(index)
    showSession(lecture.examples[index])
    setMessage('Example restored to its opening teaching point.')
  }

  const goToPoint = useCallback((index) => {
    if (!example || index < 0 || index >= example.points.length) return
    if (guardPointText()) return
    showSession(example, index)
    setMessage('')
  }, [example, showSession, guardPointText])

  const restore = useCallback(async () => {
    if (ownsFullscreen.current) {
      await exitPlayerFullscreen()
      ownsFullscreen.current = false
    }
    setPresenting(false)
  }, [])

  useEffect(() => {
    const onFullscreen = () => {
      if (ownsFullscreen.current && !document.fullscreenElement) {
        ownsFullscreen.current = false
        setPresenting(false)
      }
    }
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen)
      if (ownsFullscreen.current) void exitPlayerFullscreen()
    }
  }, [])

  useEffect(() => {
    const onKey = (event) => {
      if (!session || editing || pbnImport || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, textarea, select, [contenteditable="true"], dialog')) return
      if (event.key === 'Escape' && presenting) { event.preventDefault(); void restore() }
      else if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); goToPoint(session.pointIndex + 1) }
      else if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); goToPoint(session.pointIndex - 1) }
      else if (event.key.toLowerCase() === 'r') { event.preventDefault(); goToPoint(session.pointIndex) }
      else if (event.key.toLowerCase() === 'u' && session.plays.length) {
        event.preventDefault(); setSession((current) => undoLectureCard(example, current))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [session, editing, pbnImport, presenting, restore, goToPoint, example])

  const present = async () => {
    if (guardPointText()) return
    setPresenting(true)
    setHighlighting(false)
    const result = await requestPlayerFullscreen()
    ownsFullscreen.current = playerAcquiredFullscreen(result, document.fullscreenElement, document.documentElement)
  }

  const onPlay = (seat, cardId) => {
    try { setSession(playLectureCard(example, session, seat, cardId)); setError(''); setMessage('Live exploration. Return to teaching point whenever you are ready.') }
    catch (problem) { setError(problem.message) }
  }

  const onReveal = (seat) => setSession((current) => ({ ...current, visibleSeats: current.visibleSeats.includes(seat) ? current.visibleSeats.filter((item) => item !== seat) : [...current.visibleSeats, seat] }))
  const onHighlight = (cardId) => setSession((current) => ({ ...current, highlightCards: current.highlightCards.includes(cardId) ? current.highlightCards.filter((id) => id !== cardId) : [...current.highlightCards, cardId] }))

  const savePoint = (replace = false) => {
    try {
      const captured = captureTeachingPoint(session, { id: replace ? point.id : newId(), title: pointTitle.trim() || `Teaching point ${example.points.length + 1}`, caption: pointCaption })
      const next = clone(lecture)
      const points = next.examples[exampleIndex].points
      const index = replace ? session.pointIndex : session.pointIndex + 1
      points.splice(index, replace ? 1 : 0, captured)
      const saved = storeLecture(next)
      showSession(saved.examples[exampleIndex], index)
      setMessage(replace ? 'Teaching point updated, including its cards and reveal settings.' : 'Teaching point added after the current point.')
    } catch (problem) { setError(problem.message) }
  }

  const discardPointText = () => {
    setPointTitle(point.title)
    setPointCaption(point.caption)
    setError('')
    setMessage('Text edits discarded. Your cards, reveals and highlights are unchanged.')
  }

  const startEditing = (nextExample) => {
    if (guardPointText()) return
    setEditing(nextExample)
  }

  const pickFile = (ref) => {
    if (guardPointText()) return
    ref.current.click()
  }

  const returnToLibrary = () => {
    if (guardPointText()) return
    setLecture(null)
    setSession(null)
    setMessage('')
  }

  const saveExample = (nextExample) => {
    if (guardPointText()) return
    try {
      const copied = { ...nextExample, id: newId() }
      const next = lecture ? clone(lecture) : { format: 'ralph-lecture', version: 1, id: newId(), title: 'My lecture', examples: [] }
      next.examples.push(copied)
      const saved = storeLecture(next)
      setExampleIndex(saved.examples.length - 1)
      showSession(saved.examples.at(-1))
      setEditing(null)
      setMessage('New example created. Play or reveal the cards, then save your teaching points.')
    } catch (problem) { setError(problem.message) }
  }

  const duplicateExample = () => {
    if (guardPointText()) return
    try {
    const next = clone(lecture)
    const copy = { ...clone(example), id: newId(), title: `${example.title.slice(0, 153)} — copy` }
    copy.points = copy.points.map((item) => ({ ...item, id: newId() }))
    next.examples.push(copy)
    const saved = storeLecture(next)
    setExampleIndex(saved.examples.length - 1)
    showSession(saved.examples.at(-1))
    setMessage('Example copied with all its teaching points.')
    } catch (problem) { setError(problem.message) }
  }

  const handleFile = async (event, pbn = false) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (guardPointText()) return
    try {
      if (pbn) {
        if (file.size > 10 * 1024 * 1024) throw new Error('This PBN file is too large. Choose a file smaller than 10 MB.')
        setPbnImport(importPbnSet(await file.text(), { filename: file.name }))
      } else openLecture(await readLectureFile(file), true)
      setError('')
    } catch (problem) { setError(problem.message) }
  }

  const chooseBoard = (board) => {
    const contract = board.importedContract || ''
    const declarer = board.importedDeclarer || 'S'
    const trump = contract.includes('NT') ? null : ({ S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' }[contract.replace(/X+$/, '').at(-1)] || null)
    const copied = {
      id: newId(), title: `Board ${board.number}`, kind: 'deal',
      hands: Object.fromEntries(SEATS.map((seat) => [seat, board.hands[seat].map((card) => `${card.suitKey || card.suit[0]}${card.rank === '10' ? 'T' : card.rank}`)])),
      leader: SEATS[(SEATS.indexOf(declarer) + 1) % 4], declarer, trump, contract,
      points: [{ id: newId(), title: `Discuss board ${board.number}`, caption: board.notes || 'What would you play, and why?', plays: [], visibleSeats: ['N', 'S'], focusSuit: null, highlightCards: [] }],
    }
    setPbnImport(null)
    setEditing(copied)
  }

  const saveFile = () => {
    if (guardPointText()) return
    try { downloadLecture(lecture); setMessage(exploring ? 'Saved the prepared .ralph lecture. Use Add teaching point to keep your current exploration too.' : '.ralph lecture downloaded. Open it in Teach a topic on this or another device.'); setError('') }
    catch (problem) { setError(problem.message) }
  }

  return <div className={`lecture-app ${presenting ? 'lecture-presenting' : ''}`}>
    <input hidden ref={fileRef} type="file" accept={LECTURE_FILE_ACCEPT} onChange={(event) => handleFile(event)} />
    <input hidden ref={pbnRef} type="file" accept=".pbn,.txt" onChange={(event) => handleFile(event, true)} />
    <header className="lecture-header">
      <div><p className="lecture-eyebrow">RALPH · TEACH A TOPIC</p><h1>{lecture ? lecture.title : 'Bring your explanation to the table.'}</h1></div>
      <nav aria-label="Lecture actions">
        {presenting ? <button className="lecture-btn" onClick={restore}>Finish presenting · Esc</button> : <>
          <Link className="lecture-link" to="/" onClick={(event) => { if (guardPointText()) event.preventDefault() }}>Home</Link>
          {lecture && <><button className="lecture-btn" onClick={returnToLibrary}>Lecture library</button><button className="lecture-btn" onClick={saveFile}>Save lecture</button><button className="lecture-btn lecture-btn-gold" onClick={present}>Present lecture</button></>}
        </>}
      </nav>
    </header>
    {error && <div role="alert" className="lecture-notice lecture-error">{error}<button aria-label="Dismiss message" onClick={() => setError('')}>×</button></div>}
    {!lecture ? <main className="lecture-library">
      <div className="lecture-intro"><p>Short demonstrations for the whole room. Ask a question, play a card, reveal a hand. Everything waits for you.</p><div className="lecture-actions"><button className="lecture-btn" onClick={() => pickFile(fileRef)}>Open lecture</button><button className="lecture-btn" onClick={() => pickFile(pbnRef)}>Copy a PBN board</button><button className="lecture-btn" onClick={() => startEditing(blankExample())}>Arrange selected cards</button></div></div>
      <p className="lecture-help">Open a .ralph lecture or an earlier lecture JSON file. Lectures keep your teaching points and reveals; PBN files remain separate for the Player and Dealer4.</p>
      <h2>Start with a teaching example</h2>
      <div className="lecture-template-grid">{lectureTemplates.map((template, index) => <button className="lecture-template" key={template.id} onClick={() => openLecture(freshLecture(template.id), true)}>
        <span className="lecture-template-number">0{index + 1}</span><div><h3>{template.title}</h3><p>{index === 0 ? 'Compare two distributions. Let the room predict, then reveal where the king is.' : 'Show the value of losing the lead, establishing winners and preserving an entry.'}</p><span className="lecture-template-cta">Prepare this lecture →</span></div>
      </button>)}</div>
      {!!library.length && <><h2 className="lecture-saved-heading">Your saved work in this browser</h2><div className="lecture-saved-grid">{library.map((item) => <button className="lecture-saved-item" key={item.id} onClick={() => openLecture(item)}><strong>{item.title}</strong><span>{item.examples.length} example{item.examples.length === 1 ? '' : 's'} · Open →</span></button>)}</div></>}
      <p className="lecture-footnote">The Bridge Player is still available for individual practice and competition PBNs. <Link to="/player">Go to the player →</Link></p>
    </main> : <main className="lecture-workspace">
      {!presenting && <aside className="lecture-outline" aria-label="Lecture preparation">
        <label className="lecture-label">Lecture title<input key={lecture.id} className="lecture-field" defaultValue={lecture.title} maxLength={160} onBlur={(event) => { try { const title = event.target.value.trim() || lecture.title; storeLecture({ ...lecture, title }); event.target.value = title } catch (problem) { setError(problem.message) } }} /></label>
        <p className="lecture-eyebrow">EXAMPLES & TEACHING POINTS</p>
        {lecture.examples.map((item, index) => <div className={`lecture-example-item ${index === exampleIndex ? 'is-selected' : ''}`} key={item.id}>
          <button className="lecture-example-title" onClick={() => changeExample(index)} aria-current={index === exampleIndex ? 'true' : undefined}>{index + 1}. {item.title}</button>
          {index === exampleIndex && <ol>{item.points.map((entry, pointIndex) => <li key={entry.id}><button className={pointIndex === session.pointIndex ? 'is-current' : ''} aria-current={pointIndex === session.pointIndex ? 'step' : undefined} onClick={() => goToPoint(pointIndex)}><span>{pointIndex + 1}</span>{entry.title}</button></li>)}</ol>}
        </div>)}
        <div className="lecture-outline-actions"><button className="lecture-btn" onClick={duplicateExample}>Duplicate example</button><button className="lecture-btn" onClick={() => startEditing(clone(example))}>Change cards / variation</button><button className="lecture-btn" onClick={() => pickFile(pbnRef)}>Copy a PBN board</button><button className="lecture-btn" onClick={() => startEditing(blankExample())}>Arrange selected cards</button></div>
        <details className="lecture-help-details"><summary>How to prepare a lecture</summary><p>Play, reveal or highlight cards. Add a teaching point to remember that exact moment. Use Back and Next to rehearse.</p><p>Changing cards creates a separate example. The current example and its teaching points remain available.</p><p>Save lecture downloads a .ralph file containing your examples and teaching points. Open lecture also accepts earlier lecture JSON files. Your latest prepared work is kept in this browser.</p><p>Use the Generator's PBN export for Dealer4. A .ralph lecture is a separate teaching file.</p></details>
      </aside>}
      <section className="lecture-stage" aria-label="Current teaching example">
        <div className="lecture-stage-top"><label className="lecture-example-select">Example<select value={exampleIndex} onChange={(event) => changeExample(Number(event.target.value))}>{lecture.examples.map((item, index) => <option key={item.id} value={index}>{item.title}</option>)}</select></label><span className="lecture-position-type">{example.kind === 'illustration' ? 'Selected-card illustration' : example.kind === 'deal' ? `Full hand${example.contract ? ` · ${example.contract}` : ''}` : `${example.hands.N.length}-card teaching position · ${example.trump ? suitSymbol(example.trump) + ' trumps' : 'No trumps'}`}</span></div>
        <div className="lecture-caption"><span className="lecture-point-label">TEACHING POINT {session.pointIndex + 1} OF {example.points.length}{exploring && <b> · EXPLORING</b>}</span><h2>{point.title}</h2><p>{point.caption || 'Invite the room to discuss the cards.'}</p></div>
        <LectureTable {...{ example, session, onPlay, onReveal, onHighlight, highlighting }} />
        <div className="lecture-controls" aria-label="Teaching controls">
          <div className="lecture-actions"><button className="lecture-btn" disabled={session.pointIndex === 0} onClick={() => goToPoint(session.pointIndex - 1)}>← Back</button><button className="lecture-btn lecture-btn-gold" disabled={session.pointIndex >= example.points.length - 1} onClick={() => goToPoint(session.pointIndex + 1)}>Next point →</button><button className="lecture-btn" disabled={!session.plays.length} onClick={() => { setSession(undoLectureCard(example, session)); setError('') }}>Undo card</button><button className="lecture-btn" onClick={() => goToPoint(0)}>Reset example</button>{exploring && <button className="lecture-btn lecture-btn-return" onClick={() => goToPoint(session.pointIndex)}>Return to teaching point</button>}</div>
          <div className="lecture-actions lecture-view-controls"><button className={`lecture-btn ${highlighting ? 'lecture-btn-selected' : ''}`} aria-pressed={highlighting} onClick={() => setHighlighting(!highlighting)}>{highlighting ? 'Finish highlighting' : 'Highlight cards'}</button><button className="lecture-btn" onClick={() => setSession({ ...session, visibleSeats: [...SEATS] })}>Reveal all</button><label>Focus<select aria-label="Focus suit" value={session.focusSuit || ''} onChange={(event) => setSession({ ...session, focusSuit: event.target.value || null })}><option value="">All suits</option>{SUITS.map((suit) => <option key={suit}>{suit}</option>)}</select></label></div>
          <p className="lecture-control-help">{highlighting ? 'Click visible cards to add or remove a highlight.' : session.focusSuit ? `Showing ${session.focusSuit.toLowerCase()}. Other cards remain in the hands; choose All suits to play them.` : 'You control all four hands. Nothing plays automatically.'}<span>← → Teaching points · U Undo · R Return</span></p>
        </div>
        {!presenting && <div className="lecture-point-editor"><div><label className="lecture-label">Teaching point title<input className="lecture-field" value={pointTitle} onChange={(event) => setPointTitle(event.target.value)} maxLength={160} /></label><label className="lecture-label">Question or explanation for the room<textarea className="lecture-field" value={pointCaption} onChange={(event) => setPointCaption(event.target.value)} maxLength={10000} rows={2} /></label>{pointTextDirty && <div role="status" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950"><p className="mb-2">Text edits are not saved yet. Add a new teaching point or update this point to keep them.</p><button className="lecture-btn" onClick={discardPointText}>Discard text edits</button></div>}</div><div className="lecture-point-save"><button className="lecture-btn lecture-btn-gold" onClick={() => savePoint(false)}>Add teaching point</button><button className="lecture-btn" onClick={() => savePoint(true)}>Update this point</button><span>Remembers the cards, reveals, focus and highlights.</span></div></div>}
        {message && !presenting && <p role="status" className="lecture-status">{message}</p>}
      </section>
    </main>}
    {editing && <LectureExampleEditor example={editing} onSave={saveExample} onCancel={() => setEditing(null)} />}
    {pbnImport && <FilePickerDialog data={pbnImport} onChoose={chooseBoard} onClose={() => setPbnImport(null)} />}
  </div>
}
