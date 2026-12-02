# Ralph Bridge Teaching App — User Guide

Updated 30 November 2026. This guide describes the current screens reached from
Home. The in-app **Instructions** page covers preparation and printing;
**Guide** in the Player opens the detailed Player Guide.

## Prepare a set in the Generator

Choose a teaching topic, board count and starting number in **Teaching Brief**.
Check **ACOL Defaults** for the class, or use **Custom Constraints** to target
point ranges. Generate the set, then review the individual hands. A **Fallback**
badge means a hand may not meet the requested topic exactly.

**Hide settings** collapses the left panel. **Show settings**, with its arrow,
reopens it. The browser remembers your choice. With **Show help buttons**
enabled, click or tap a question mark for a short explanation. Close it with
**Got it**, Escape or a click outside.

The **Manual Board Builder** also lets you select, drag or type known cards into
N, E, S and W. **Random Fill** completes the unplaced cards without moving your
choices. **Add Board** adds a complete deal to the generated list;
**Add Random Board** adds a fresh random deal.

For each board:

- Leave **Keep** selected to include it in exports and **Play Kept**. Unticking
  it preserves the board while leaving it out of the set.
- **Regenerate** replaces the hand; **Remove** deletes it after confirmation.
- Review its auction. **Blank** leaves it empty, **Suggest** offers a reference,
  and **Apply** fills the auction. A blank auction is valid: you can bid the hand
  or set a contract in the Player.
- Write your teaching point or questions in **Teacher Notes**. These print in
  the teacher PDF.

Use **Remove all boards** beside the export buttons to start afresh. After
confirmation it clears kept and excluded boards, while preserving your teaching settings.

Recent Generator work is normally restored from the same browser, including
board grades and order. Browser storage is not a permanent backup. Download
the PBN and teacher PDF before the session.

## Reopen and adjust saved boards

Use **Open PBN** in **Open or save a set** at the top of the Generator to reopen
an earlier dealing file. Use **Open teaching set** for a `.ralph.json` file saved
with this app. If boards are already on screen, opening a file asks before
replacing them. Cancel and **Save teaching set** first to keep the current work.
An invalid file leaves the current set unchanged.

1. Find the board and select **Edit cards**.
2. Click one card, then a card in a different hand. They swap immediately and
   all four hands still have 13 cards. Repeat for any further adjustments.
3. **Undo swap** reverses the latest swap. **Cancel** discards all changes in
   the editor. **Save changes** replaces only that board's cards.
4. Check the edited board's auction and **Teacher Notes**, then select
   **Mark lesson reviewed**. Points and double-dummy results refresh for the
   new deal. Export and play wait until this review is done.

Other boards, board numbers, dealer, vulnerability and set order are preserved.
For an imported auction starting at a different seat from the dealer, correct
or clear the auction before marking it reviewed.

**Save teaching set** downloads all boards, including those with Keep unticked,
plus Teacher Notes, auctions, difficulty grades, order and teaching settings.
Open it again with **Open teaching set**. It has no seven-day browser-autosave
expiry. Download a fresh teaching set after making changes.

**Export Dealer4 PBN** downloads the kept boards for the dealing machine. After
opening a file, its download name includes `-revised`; the app does not overwrite
the original file. **Export PDF** prints the kept boards for teaching. Older PBN
files cannot restore notes or grades that were never saved in them. Extra PBN
annotations and recorded play are retained as source references in teaching
files; they are not replayed or included in Dealer4 exports.

[Download Ralph's illustrated editing guide (PDF)](public/guides/ralph-editing-saved-boards.pdf).

## Arrange boards and packs

Expand **Organise boards**. Each kept board has four optional labels:
**Easy, Moderate, Difficult, Hard**. Click one to select it; click the selected
label again to return to **Unrated**. Judge difficulty for the particular class.
High-card points and double-dummy results do not assign these grades.

**Pair by difficulty** puts similar grades beside one another, with unrated
hands last. The up/down arrows let you adjust the order manually. The app shows
the full play order and two alternating packs, A and B, including each pack's
starting board. It flags missing or uneven grades instead of assuming the packs
are equally suitable.

With two appropriate hands at each level, a newly numbered set looks like this:

| Difficulty | Odd pack | Even pack |
| --- | --- | --- |
| Easy | Board 1 | Board 2 |
| Moderate | Board 3 | Board 4 |
| Difficult | Board 5 | Board 6 |
| Hard | Board 7 | Board 8 |

With three physical copies of the eight boards:

- **Three tables:** each receives 1–8 and progresses Easy, Easy, Moderate,
  Moderate, Difficult, Difficult, Hard, Hard.
- **Four to six tables:** split the copies into odd and even packs. Each table
  starts with its first listed board and progresses Easy → Moderate → Difficult
  → Hard. Swap packs after completing the four boards.

Declarer is shown where a completed auction establishes it. Check the seats as
well as the grades to spread declarer practice; grading alone cannot guarantee
the same experience for all four players.

### Boards already physically dealt

Moving or pairing boards changes their play and print order while preserving
their numbers, dealer, vulnerability and cards. Use the displayed **Pack A / B**
lists to distribute them. Those packs are labelled odd/even only when their
actual board numbers match. **Undo last change** is available until you edit a
board elsewhere.

### Renumber before dealing a fresh set

Use the separate **Renumber before dealing** action. Choose a starting number
and inspect the old/new number, dealer and vulnerability preview before applying.

- Cards stay in their original compass seats.
- The new numbers use the standard dealer and vulnerability cycle.
- When the dealer changes, the previous auction and suggested auction are
  cleared because their calls belong to the old dealer sequence.
- A dealer or vulnerability change flags the auction and **Teacher Notes** for
  review. Notes are preserved for you to check and edit.
- Follow the review link to each affected board and choose **Mark lesson
  reviewed** when satisfied. Export and play remain unavailable for affected
  boards until reviewed.
- Duplicate numbers are rejected. A new number cannot clash with an excluded
  board; choose another range or remove that excluded board first.

For an already-dealt set, use the ordinary move controls and pack lists so the
screen continues to match the numbered plastic boards.

## Read the double-dummy grid

**Double-dummy tricks** shows total tricks from **0 to 13**, for each declarer
N/E/S/W in clubs, diamonds, hearts, spades and no-trumps. It assumes all cards
are known and both sides play perfectly. It is not a forecast of the class's
result, a contract level, or a difficulty rating.

The app calculates the grid in the background. A failed calculation offers
**Retry analysis**. PDF export waits for pending results and clearly marks any
unavailable table.

## Print the teacher reference and export for Dealer4

**Export PDF** includes kept boards in the current order. The established hand
diagram sizes and two-board A4 layout are retained. Each hand still shows its
HCP; a dedicated double-dummy area also shows partnership totals. **Teacher
Notes** remain in a separate area.

When a set has been graded or organised, the **Teacher distribution guide is
page one**. It gives the full play order, Pack A and B sequences, grades,
declarer where established, and original numbers where relevant. The board
pages follow. This full-hand reference is intended for the teacher.

**Export Dealer4 PBN** produces the strict dealing format. The current board
order and any explicitly applied new numbers are reflected in that file.
Auctions, notes, grades, pack instructions and double-dummy tables are not
added to it.

Use **Play** or **Play Kept** to open generated hands directly in the Player,
including their available Teacher Notes and auctions. The Player's own **Save PBN**
saves the current board with its teaching auction and contract; use the
Generator's **Export Dealer4 PBN** for the physical dealing machine.

## Teach a topic in a short lecture

Choose **Teach a topic** on Home, or open `/teach`. This is a separate workspace
for bringing a short explanation to life. The normal Bridge Player still opens
and plays PBNs, competition hands and guided lessons as before.

Start with **A finesse: position changes the result** or **Establish a long
suit—and keep an entry**. Each opens an editable copy with two contrasting
examples. These are five-card and six-card teaching positions in no-trumps;
the trick counts describe those remaining cards, not a full-deal contract
score. The long-suit comparison uses the displayed defensive replies.

1. Use **Back** and **Next point** to move between prepared teaching moments.
   Each restores its cards, reveals, focused suit and highlights immediately.
2. Click legal cards to explore a suggestion from the room. You control all
   four seats; nothing plays automatically. **Undo card** reverses one play.
3. Use each hand's **Reveal** or **Hide**, or **Reveal all**. **Focus** shows one
   suit without removing the other cards. Choose **All suits** when you need
   to play a card in another suit.
4. Choose **Highlight cards**, click visible cards to outline them, then
   **Finish highlighting** before playing again.
5. **Return to teaching point** restores the current saved moment after an
   exploration. **Reset example** returns to its first teaching point.

To prepare your own sequence, play, reveal or highlight the cards and enter a
**Teaching point title** and **Question or explanation for the room**.
**Add teaching point** saves that exact moment after the current point.
**Update this point** replaces the current point with the moment now shown.
Title and explanation edits remain drafts until you choose one of these point
buttons. Navigation and file saving wait until you add or update the point, or
choose **Discard text edits**. Discarding text leaves the displayed cards and
settings unchanged.

**Duplicate example** copies an example with all its teaching points.
**Change cards / variation** opens a card editor and saves a separate example
with a fresh opening position. Click one card in each of two hands to swap
them, use **Undo card change** if needed, then **Save new example**. The original
example and its prepared sequence stay available. Rehearse the changed cards
and add new teaching points for that variation.

**Copy a PBN board** lets you select one board from a file and review its cards,
first player, declarer and optional contract in the editor. It becomes a separate
lecture example; the original PBN is unchanged. This does not import a recorded
auction or play sequence into the lecture.

**Arrange selected cards** starts a new example. Choose **Playable hand** for
13 cards per seat or equal smaller hands for a legal end position. Choose
**Selected cards** for a diagram containing only the holdings you need; it can
be revealed and highlighted but cannot be played or scored. Cards omitted from
an illustration are not treated as actual voids.

**Present lecture** hides the preparation panels while keeping the teaching
controls available. The title and explanation remain visible to the audience;
there is no private speaker-notes or second-screen presenter view. Use
**Finish presenting · Esc** to return. Arrow keys or Page Up/Page Down move
between points, **U** undoes a card, and **R** returns to the current saved
point. These shortcuts do not operate inside editing fields.

Prepared work appears under **Your saved work in this browser**. Live
explorations are temporary until saved as a teaching point. **Save lecture**
downloads a portable `.ralph` file; **Open lecture** opens an editable copy on
this or another device. Earlier `.ralph-lecture.json` and lecture `.json` files
still open. A `.ralph` file contains the cards, captions, prepared play,
reveals, focus and highlights for the lecture. It is separate from the
Generator's Dealer4-compatible `.pbn` export; use PBN for the dealing machine
and normal Player. Browser storage is not a permanent
backup, so save a file after preparing your lecture. Lecture play and editing
use no AI calls or remote service; loading the app still requires its normal
web delivery, and this is not an installed offline app.

To move a lecture between computers, finish **Add teaching point** or
**Update this point**, choose **Save lecture**, then copy the downloaded
`.ralph` file. On the other computer, open **Teach a topic → Open lecture**
and select that file. Open it through the app; installing a system file
association or double-click launcher is not required. The readable file format
is documented in [Ralph lecture format](documents/ralph-file-format.md).

## Use the Player with a teaching group

A short shared demonstration can follow the physical tables' play:

1. Open one of today's boards with **Play**, or **Load PBN** in the Player.
2. Choose **Start bidding** and let the class discuss South's calls. North,
   East and West bid automatically until South's turn. To concentrate on play,
   choose **Set a contract instead**.
3. Check the displayed contract, declarer, opening leader and learner role.
   **Confirm contract**, then **Start play**. Dummy appears after the opening
   lead.
4. Ask the room for a plan. **Pause computers** stops automatic pacing;
   **Computer card** advances one computer card when available. Use **Teacher
   tools** to reveal a hand for discussion.
5. Choose **Present table** for the projector. **Replay hand** returns to the
   opening lead so the group can compare another line.

If a recorded auction is present, **Compare recorded auction** opens a separate,
read-only reference. Returning to practice preserves South's auction. The
practice bidder provides an ACOL foundation, but does not model every convention
or competitive decision. Review its suggestions as teaching examples.

The learner controls South and, when North/South declare, their partnership's
cards. When North declares, the table rotates to put North at the bottom. When
North/South defend, North plays automatically. Computer play runs locally using
available information and possible hidden deals; it can make mistakes and can
differ from perfect-information double dummy.

### Display and presentation

- Concealed hands show a seat marker, a small card-back swatch and the number
  of cards remaining, without revealing their HCP or cards.
- Aligned suit lanes help compare the partnership hands. Dummy places trumps
  at the left, or clubs in no-trumps. Only legal cards can be played.
- The hand on turn has an amber surround. **Lower legal choices** and **Raise
  legal choices** change the cue without playing a card.
- The current trick and **Last Trick** panel let the class follow the play.
- **Teacher tools** offers four felt colours and five card designs: Broadcast
  clarity, Classic courts, Jumbo bridge, Linen heritage and Four-colour
  teaching. The browser remembers the selection.
- **Present table** requests fullscreen and hides surrounding controls.
  **Restore normal view · Esc** returns to the usual screen. If fullscreen is
  unavailable, the clean presentation still works within the page.

### Keyboard shortcuts

Use these with focus on the table, rather than inside a button or text field:

| Key | Action |
| --- | --- |
| Return | Next call in the recorded-auction comparison |
| Right Arrow | Next recorded call, or one computer card when available |
| Left Arrow | Previous recorded call, or undo one card in play |
| Up Arrow | Reveal/hide the partner of the current teaching hand |
| Space | Show all recorded calls, or toggle visible hands during play |
| R | Replay the recorded auction, or restart the hand |
| P | Present the table / restore the normal view |
| Page Up / Page Down, or [ / ] | Previous / next board |

A passed-out auction has no card-play phase. Use **Restart auction**, move to
another board, or set a teaching contract instead.

## Bridge Play School

Choose **Guided Lessons** on Home. The original lessons cover planning, entries,
finesses, suit combinations, trumps, defence and ACOL bidding from beginner to
expert level. Filter by topic and level, then start a lesson.

At the key decision, choose an answer before revealing the principle. Relevant
visible cards are highlighted on the table. Completion progress is saved in the
current browser. The lessons run locally without an account or AI requests.
**Download course PBN** exports the deals for separate classroom use.

## Competition replays and optional Coach

**Play a famous final** opens attributed competition sets. Start at the first
board or choose a random one. After playing, the result panel compares your
North–South score with the published table results: higher is better for
North–South. Making a contract and outperforming the expert tables are separate
questions; read the score differences alongside the contract result.

Ordinary play, guided lessons and competition comparisons are free and do not
require a Coach account. The optional **AI Coach** supplies a requested nudge at
an eligible learner decision. It requires authorised access and never runs
automatically. Dismiss the sign-in/contact offer to continue playing normally.

## Common questions

**Why didn't the board number change when I moved it?** Moving preserves the
physical board identity. Follow the Pack A/B lists, or use the separate renumber
preview before dealing a new set.

**Why is export disabled?** Read the message above the boards. An affected lesson
may still need review after renumbering, or a board number may be invalid or
duplicated.

**Why did my auction disappear after renumbering?** A changed dealer changes who
made each call. Review the hand and enter an appropriate auction, or leave it
blank for later bidding. The Teacher Notes are preserved for review.

**Why does the Dealer4 file omit the teaching material?** It is the compact
dealing file. Use the teacher PDF for notes and analysis, or Play Kept for the
teaching view.

**Why does the computer take fewer tricks than double dummy?** The grid assumes
perfect play with every card known. Practice play uses incomplete information
and can also make mistakes; the difference can be useful for discussion.

**How do I report a problem?** Note the board number, the action taken and any
message shown. Keep the PBN and teacher PDF so the hand can be reproduced.
