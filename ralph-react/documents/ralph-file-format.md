# Ralph lecture files, version 1

The native teaching file extension is **`.ralph`**. A file is readable UTF-8
JSON with `"format": "ralph-lecture"` and `"version": 1`. It contains a complete
portable lecture, including its initial cards, teaching points, captions,
prepared plays and display settings. It has no dependency on another PBN file.

This gives the teaching workspace its own format without changing the
Generator's Dealer4-compatible PBN export. **`.pbn` remains the dealing and
normal Player format.** A `.ralph` file must not be sent to Dealer4 or renamed
to `.pbn`. Use **Copy a PBN board** in Teach a topic to create a lecture example
from an existing PBN; that leaves the source PBN unchanged.

The initial release used `.ralph-lecture.json`. Those files and lecture files
ending in `.json` remain supported because the version-one payload is unchanged.
New downloads end in `.ralph`. Parsing validates content, not a filename or
browser MIME type. An ordinary JSON file or a PBN renamed `.ralph` is rejected.
The Generator's existing `.ralph.json` teaching-set files use a different
`"format": "ralph-teaching-set"` payload and still belong in **Open teaching
set**. They are not lecture files, and their export is unchanged.

## Save and open

1. In **Teach a topic**, prepare examples and use **Add teaching point** or
   **Update this point** to save their exact cards, text and display settings.
2. Choose **Save lecture**. This downloads `<lecture title>.ralph`.
3. Copy that file to another computer if needed.
4. Choose **Teach a topic → Open lecture** and select the file. It opens as a
   separate editable lecture; the supplied file is not modified.

Browser storage remains a convenience copy, not a substitute for saving a
file. Live exploration is excluded until captured as a teaching point. The
web app must be available to open the file; this format does not install an
operating-system double-click association or make the app load offline.

## Creating a file by hand or with an assistant

Save the following complete example as `Where is the king.ralph`, using plain
UTF-8 text. It demonstrates a two-card position rather than a full deal. At the
first point the defenders are concealed; at the second, the demonstrated
finesse loses to East's king. A teacher can explore a different play and return
to either prepared point.

```json
{
  "format": "ralph-lecture",
  "version": 1,
  "id": "where-is-the-king",
  "title": "Where is the king?",
  "examples": [
    {
      "id": "king-with-east",
      "title": "The king sits over the queen",
      "kind": "position",
      "hands": {
        "N": ["SA", "SQ"],
        "E": ["SK", "S3"],
        "S": ["S2", "H2"],
        "W": ["SJ", "H3"]
      },
      "leader": "S",
      "trump": null,
      "declarer": "S",
      "contract": "",
      "points": [
        {
          "id": "question",
          "title": "Can the queen win?",
          "caption": "South leads the two of spades. Where would you want the king to be?",
          "plays": [],
          "visibleSeats": ["N", "S"],
          "focusSuit": "Spades",
          "highlightCards": ["SQ"]
        },
        {
          "id": "reveal",
          "title": "East can beat the queen",
          "caption": "In this line East wins with the king. The finesse is a chance, not a guarantee.",
          "plays": [
            { "seat": "S", "cardId": "S2" },
            { "seat": "W", "cardId": "SJ" },
            { "seat": "N", "cardId": "SQ" },
            { "seat": "E", "cardId": "SK" }
          ],
          "visibleSeats": ["N", "E", "S", "W"],
          "focusSuit": "Spades",
          "highlightCards": []
        }
      ]
    }
  ]
}
```

Use the fields exactly as shown. JSON has no comments or trailing commas. In
repository tooling, `parseLecture` and `serializeLecture` from
`src/lecture/lectureModel.js` validate the data. `createLectureFile` and
`readLectureFile` from `src/lecture/lectureFiles.js` supply the native filename,
JSON download content and browser-file import.

## Fields and limits

| Field | Meaning and accepted values |
| --- | --- |
| `format`, `version` | Exactly `"ralph-lecture"` and `1`. Unsupported versions are rejected. |
| `id` | A non-empty string, at most 100 characters. Example IDs must be unique within the lecture; point IDs within their example. |
| `title` | A non-empty string, at most 160 characters, for a lecture, example or point. |
| `examples` | 1–64 examples in display order. |
| `kind` | `deal`, `position` or `illustration`, as described below. |
| `hands` | All four keys `N`, `E`, `S`, `W`, each containing 0–13 card codes; no duplicate cards across the example. |
| Card codes | Suit `S`, `H`, `D`, `C` followed by rank `A`, `K`, `Q`, `J`, `T`, `9`–`2`; use `ST` for ten of spades. |
| `leader` | Seat `N`, `E`, `S` or `W` that plays first from the initial position. |
| `trump` | `null` for no trumps, otherwise `Spades`, `Hearts`, `Diamonds` or `Clubs`. |
| `declarer` | Seat used to group declarer's and defenders' trick counts. |
| `contract` | Empty string, or a contract such as `3NT`, `4S`, `2HX`, `1NTXX`. Its strain must agree with `trump`. This does not turn an ending into a scored full deal. |
| `points` | 1–100 prepared points per example, in display order. |
| `caption` | Plain audience-facing text, at most 10,000 characters; may be empty. It is never executed as HTML. |
| `plays` | 0–52 `{ "seat", "cardId" }` moves, always the complete sequence from this example's initial cards to this point. It is not a delta from the previous point. |
| `visibleSeats` | Array of distinct seats to show; other hands are concealed. May be empty. |
| `focusSuit` | A full suit name or `null` to display all suits. It only filters the display. |
| `highlightCards` | Array of distinct card codes belonging to the example. A card is outlined while visible in a hand. May be empty. |

`deal` requires exactly 13 cards in each hand. `position` requires equal
non-empty hands of 1–13 cards. Both use legal turn order, ownership, follow-suit
and trick-winner rules. Each point's full play history is replayed and checked
on import, so points can be visited independently.

`illustration` allows selected holdings, including unequal or empty seats,
but requires at least one card overall. Every point must have `"plays": []`.
It supports reveal, focus and highlight without legal play or scoring. An
omitted suit is not treated as an actual void in a full hand.

The maximum UTF-8 file size is 2 MiB (2,097,152 bytes). Strings are trimmed;
card codes are canonicalised. The importer copies only known fields into the
lecture; unknown fields are not preserved. Files carry no scripts, embedded
media, executable actions, credentials or external resource dependencies.

To compare a changed card layout, create a second example with different cards
and independently valid points. Do not copy a play history onto cards it no
longer fits. The app's **Change cards / variation** follows this rule by starting
the copied layout with a fresh opening point.
