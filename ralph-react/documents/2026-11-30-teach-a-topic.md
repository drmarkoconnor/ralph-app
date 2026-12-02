# Teach a topic — phase one

Implemented locally on 30 November 2026. Deployment and classroom acceptance
are separate from the implementation checks recorded below.

## Purpose and scope

Ralph gives a short didactic lecture using Word or PowerPoint diagrams. This
workspace lets him reveal cards, demonstrate a chosen line, ask a question and
compare a variation while conducting that same lecture. It is a third entry
point alongside preparing boards and playing a hand, rather than a replacement
for the existing Player or a requirement to teach every board in a PBN.

Home links to **Teach a topic** at `/teach`. The existing Player routes,
South-practice workflow, competition library, guided lessons, Coach access and
Dealer4 exports retain their existing purpose and behaviour.

## Implemented workflow

- Start from an original prepared lecture, open a saved lecture file, copy one
  board from a PBN, or arrange selected cards.
- Choose an example, then a saved teaching point. **Back**, **Next point** and
  the outline restore exact prepared moments; they do not depend on playing
  through preceding points.
- Manually play legal cards from all four seats. There is no computer player,
  automatic pacing or AI coach in this workspace.
- Reveal or hide each hand, reveal all, focus on one suit, and outline visible
  cards. Focus changes the view only; hidden suits remain part of legal play.
- Explore a student suggestion, undo a card, reset to the first point, or return
  to the current prepared point. A live detour does not overwrite the lesson.
- **Add teaching point** inserts the current position and display settings
  after the selected point. **Update this point** replaces it. Both capture the
  title and caption drafts together with the table position. Navigation and
  file saving wait for **Add teaching point**, **Update this point** or
  **Discard text edits**; leaving a text field does not change a saved point.
- **Duplicate example** preserves its entire sequence. **Change cards /
  variation** saves a separate example with a new opening point, leaving the
  source example and its sequence intact. Later scripts are not copied onto
  changed cards, where they might no longer be legal or explain the same idea.
- The editor supports two-card swaps, adding unassigned cards to a selected
  hand, returning a selected card to the deck and undoing card changes.
- Presentation hides preparation panels but retains the teaching controls.
  Point titles and captions are audience-facing. There is no private presenter
  view or private speaker-notes field.

Keyboard navigation uses Left/Right or Page Up/Page Down for points, U for undo,
R for the current saved point, and Escape to leave presentation. Editing fields
and dialogs do not trigger lecture shortcuts. Fullscreen is requested through
the existing presentation helper; the presentation layout also works when the
browser cannot enter fullscreen.

## Prepared content

`lectureLibrary.js` exports two original templates and a `freshLecture` copy
function. Opening a template creates separately editable work.

1. **A finesse: position changes the result.** Two five-card no-trump positions
   retain the learner's holdings and the same set of 20 cards. West's club king
   and East's club three exchange places. Both lines lead a low club towards
   North's ace and queen; the queen wins in the first position and loses in the
   second. The question precedes the reveal of the missing honour.
2. **Establish a long suit—and keep an entry.** Two scripts use the same six-card
   no-trump ending. One removes the two top club honours and uses a retained
   heart entry to reach the established clubs. The other spends the entry early.
   Under the displayed defensive replies, North–South take four versus three
   of the six remaining tricks. This is a comparison of the shown lines, not a
   claim of optimal play against every possible defence.

These are labelled teaching positions. The app counts tricks within the
position; it does not report a full-deal contract score for them.

## Data and validation

The version-one lecture format contains a title and examples. Each example has
its initial cards, leader, trump, declarer, optional contract and teaching
points. A point stores a complete play prefix from the initial position,
visible seats, focused suit, highlighted cards, title and caption.

There are three explicit example kinds:

- `deal`: exactly 13 distinct cards in each hand.
- `position`: equal remaining hands of 1–13 cards, with no duplicate cards.
- `illustration`: selected holdings, allowing uneven or empty hands. It has no
  play state, legal trick play or scoring. Missing cards are not treated as
  actual voids.

Playable examples use normal turn order, ownership, follow-suit and trick-winner
rules. Every saved point's full play prefix is validated before opening a file.
Canonical card IDs use a suit letter and rank, with `T` for ten. Invalid files,
unsupported versions, duplicate cards, inconsistent contracts and illegal
scripts are rejected.

PBN import reuses the established importer, then copies one chosen board into
the lecture editor. The original PBN is unchanged. Auction and recorded play
are not converted into lecture steps; the teacher sets up and rehearses those
steps explicitly. Lecture files are not sent through the Dealer4 export path.

Prepared lectures are kept in the current browser under
`ralph-lecture-library-v1`, without automatically removing older lectures.
Storage limits depend on the browser; if saving fails, the workspace asks the
teacher to export a file. **Save lecture** exports
validated `.ralph` files (the native extension added on 2 December 2026);
**Open lecture** imports an editable copy with a
new library identity. Browser storage can be unavailable or cleared. Temporary
live play, reveals or highlights require **Add teaching point** or **Update
this point** to become part of the portable lesson.

The version-one JSON payload is unchanged. Earlier `.ralph-lecture.json` and
lecture `.json` files still open; newly saved files use `.ralph`. See
[the file-format specification](ralph-file-format.md) for authoring examples,
validation rules and the separate Dealer4/PBN boundary.

The lecture runtime uses no AI calls, account or remote persistence service.
This does not imply a service worker, installed PWA or guaranteed offline loading
of the web app.

## Code boundaries

- `src/pages/Lectures.jsx` owns lecture UI state, preparation, presentation and
  browser persistence independently of `PlayerV2`.
- `src/lecture/lectureModel.js` validates the format and supplies deterministic
  sessions, legal manual play, undo, point capture and restoration.
- `src/lecture/LectureExampleEditor.jsx` builds copied variations and selected
  holdings without mutating a Generator or Player board.
- `src/lecture/lectureLibrary.js` holds the original templates and captions.
- `src/components/BridgeTablePieces.jsx` and `bridgeTableHelpers.js` expose
  existing card/table visuals and helpers for both surfaces. Artwork and
  presentation utilities are reused.
- The lecture model reuses the pure `manualPlayEngine.js` rules. It does not
  use the Player's practice reducer, computer-decision scheduling or Coach.

Shared visuals should remain behaviour-neutral. Future changes to lecture
controls or partial positions belong in the lecture layer, without changing
ordinary PBN play rules or automation.

## Verification and remaining scope

At verification on 30 November and 1 December, all 16 lecture-model/library tests passed. They cover
all-seat manual play, legality, exact point restoration, independent variations,
file validation, illustration restrictions, all prepared scripts and the stated
finesse/long-suit outcomes. Existing Player, Generator and Coach suites and the
competition-library check also passed during implementation. The production
build and targeted ESLint checks passed.

Browser checks verified the finesse opening, manual play from East, the correct
winner in both layouts, undo, restoration of a prepared point including reveals,
and saving a copied variation after swapping two cards. The presentation layout
was checked at 1280 × 720, with controls clear of South's cards. A file-picker
check stalled before the session interruption; browser control was unavailable
when work resumed. File-picker import/export, the final text-draft guards and
the mobile layout therefore still need an end-to-end browser walkthrough.
Portable-format validation and round trips are covered by the automated tests.
Classroom and projector acceptance with Ralph remains a separate check.

On 2 December, browser checks confirmed that unsaved point text blocks point
navigation and that **Add teaching point** preserves the previous question and
cards. The browser download-event tool stalled, so an end-to-end file-picker
check remains outstanding. The release checks passed: 21 lecture/file tests,
77 Player tests, 77 Generator tests, 63 Coach tests, the 30-deal competition
check, targeted ESLint and the production build. The native `.ralph` format and
legacy JSON round trips are documented in `ralph-file-format.md`; the Generator
and Dealer4 exporter files are unchanged.

Later candidates, after Ralph rehearses a real short lecture, include richer
example/point ordering and removal, a second-screen presenter view, additional
teaching topics and importing structured lecture material. Phase one does not
import Word or PowerPoint, provide an animation timeline, synchronise lectures
across devices automatically or assign student homework. The immediate test is
whether Ralph can prepare a short explanation, vary it in response to a question
and recover the intended teaching point without losing his place.
