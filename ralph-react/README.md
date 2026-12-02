<h1>Ralph Bridge Teaching App</h1>

Purpose-built tool for creating, annotating, exporting and teaching custom
bridge deals with automated ACOL auction guidance.

Key features:

- Teaching-topic Generator with configurable ACOL settings and a manual card builder
- Collapsible settings, Teacher Notes and background double-dummy trick tables
- Optional difficulty grades, paired progression, manual board ordering and safe
  renumbering before dealing
- Teacher PDF with a page-one distribution guide for organised sets, followed by
  the established two-board hand diagrams, notes and double-dummy grids
- Strict Dealer4 PBN export for physical dealing, separate from teaching material
- Classroom Player V3 with South practice bidding, contract check, card play,
  replay and clean presentation mode
- Separate **Teach a topic** lecture workspace at `/teach`, sharing the Player's
  card visuals while giving the teacher manual control of every seat
- Editable finesse and long-suit examples, saved teaching points, reveal and
  highlight controls, card variations, and portable `.ralph` lecture files
  ([version-one file format](documents/ralph-file-format.md)); earlier lecture
  JSON files remain readable, and Dealer4 PBN export is unchanged
- Human-style local computer play using sampled hidden deals and DDS, without
  revealing concealed hands or making paid API calls
- Compact, authenticated manual AI Coach for eligible bidding and play decisions
- Free, attributed competition replay library with published table-score
  comparison; optional Coach nudges retain the normal owner/subscriber access rules
- Free Bridge Play School with 45 original teaching deals, guided
  ask–commit–reveal prompts, graphical card emphasis and local progress; it makes
  no AI/API calls

Full non-technical user documentation: see <a href="./HELP.md">HELP.md</a>.
The rendered guides are `/instructions` and `/player/help`.
The lecture workflow is described in `HELP.md` and
`documents/2026-11-30-teach-a-topic.md`.

Developer quick start:

1. Install deps: `npm install`
2. Run dev server: `npm run dev`
3. Build: `npm run build`

Structure overview:

- `src/pages/GeneratorV2.jsx` – Current teaching-set generator and manual builder
- `src/generator-v2/boardOrganisation.js` – Ordering, pack plans and renumber review
- `src/generator-v2/generator2Pdf.js` – Teacher distribution guide and board PDF
- `src/pages/Instructions.jsx` – In-app preparation and teaching guide
- `src/pages/PlayerHelp.jsx` – Detailed in-app Player Guide
- `src/pages/PlayerV2.jsx` – Current classroom teaching / play interface
- `src/pages/Lectures.jsx` – Separate lecture preparation and presentation controller
- `src/components/BridgeTablePieces.jsx` – Shared card, hand and trick visuals
- `src/lecture/lectureModel.js` – Validated lecture files and deterministic manual play
- `src/lecture/LectureExampleEditor.jsx` – Full-hand, end-position and illustration editor
- `src/lecture/lectureLibrary.js` – Original finesse and long-suit lecture examples
- `src/player-v2/humanComputerPlay.js` – Spoiler-safe sampled computer-play engine
- `src/pages/Competitions.jsx` – Curated competition replay catalogue
- `src/pages/Tutorials.jsx` – Offline guided lesson catalogue
- `src/tutorials/tutorialLibrary.js` – Original deterministic teaching deals and prose
- `scripts/competition-pbns/` – Allowlisted static competition pack importer
- `src/generator-v2/generatorV2Engine.js` – Generator topics and ACOL suggestions
- `src/pbn/dealer4.js` – Strict Dealer4 serialization

License: Internal teaching aid (add a LICENSE file if distributing externally).

For a reproducible issue, include the board number, action, displayed message
and relevant PBN file.
