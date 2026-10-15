import test from 'node:test'
import assert from 'node:assert/strict'
import { createDeck, SEATS } from './generatorV2Engine.js'
import { generateGenerator2Pdf } from './generator2Pdf.js'

const STRAINS = ['C', 'D', 'H', 'S', 'NT']

function board(number, extra = {}) {
	const deck = createDeck()
	return {
		number,
		dealer: 'N',
		vul: 'None',
		hands: Object.fromEntries(SEATS.map((seat, index) => [seat, deck.slice(index * 13, (index + 1) * 13)])),
		auctionText: '1NT P 3NT P P P',
		notes: 'Keep the teaching notes and hand diagrams.',
		...extra,
	}
}

function textOnPage(doc, pageNumber) {
	return [...doc.internal.pages[pageNumber].join('\n').matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)]
		.map((match) => match[1].replace(/\\([\\()])/g, '$1'))
}

function doubleDummyText(text) {
	const start = text.indexOf('Double dummy')
	const end = text.findIndex((item, index) => index > start && item.startsWith('HCP:'))
	return text.slice(start, end)
}

test('teacher PDF prints all 20 double-dummy trick values including zero and thirteen', async () => {
	const table = Object.fromEntries(STRAINS.map((strain, col) => [strain,
		Object.fromEntries(SEATS.map((seat, row) => [seat, (col * 4 + row) % 14])),
	]))
	const boards = [board(1, { doubleDummy: { status: 'ready', table } })]
	const before = structuredClone(boards)
	const { doc } = await generateGenerator2Pdf(boards, {}, { save: false })
	const text = textOnPage(doc, 1)
	assert.deepEqual(doubleDummyText(text), [
		'Double dummy', '0-13 tricks', ...STRAINS,
		...SEATS.flatMap((seat) => [seat, ...STRAINS.map((strain) => String(table[strain][seat]))]),
	])
	assert.ok(text.some((line) => line.startsWith('HCP: NS ')))
	assert.deepEqual(boards, before, 'printing must not change hands or board metadata')
})

test('teacher PDF labels absent and incomplete double-dummy data without invented trick counts', async () => {
	const boards = [
		board(1),
		board(2, { doubleDummy: { status: 'ready', table: { C: { N: 0 } } } }),
	]
	const { doc } = await generateGenerator2Pdf(boards, {}, { save: false })
	const text = textOnPage(doc, 1)
	assert.deepEqual(doubleDummyText(text), ['Double dummy', '0-13 tricks', 'Not calculated', 'No trick estimates shown.'])
	const secondBoardText = text.slice(text.indexOf('Board 2'))
	assert.deepEqual(doubleDummyText(secondBoardText), ['Double dummy', '0-13 tricks', 'Result unavailable', 'No trick estimates shown.'])
})

test('unorganised PDFs keep two boards per page and follow the supplied print order', async () => {
	const { doc } = await generateGenerator2Pdf([board(3), board(1), board(2)], {}, { save: false })
	assert.equal(doc.getNumberOfPages(), 2)
	assert.deepEqual(textOnPage(doc, 1).filter((line) => /^Board \d+$/.test(line)), ['Board 3', 'Board 1'])
	assert.deepEqual(textOnPage(doc, 2).filter((line) => /^Board \d+$/.test(line)), ['Board 2'])
	assert.ok(!textOnPage(doc, 1).includes('Teacher distribution guide'), 'unorganised sets must start directly with hands')
})

test('graded boards start with a separate teacher guide followed by two-board hand pages', async () => {
	const difficulties = ['easy', 'easy', 'moderate', 'moderate', 'difficult', 'difficult', 'hard', 'hard']
	const boards = difficulties.map((difficulty, index) => board(index + 1, {
		difficulty,
		teachingPlanActive: true,
		originalNumber: index === 0 ? 8 : index + 1,
	}))
	const { doc } = await generateGenerator2Pdf(boards, { event: 'Class practice' }, { save: false })
	assert.equal(doc.getNumberOfPages(), 5, 'the guide must not consume space on the four hand pages')
	const firstHandPage = textOnPage(doc, 2)
	assert.ok(firstHandPage.includes('Easy | Pack A'))
	assert.ok(firstHandPage.includes('Easy | Pack B'))
	assert.ok(firstHandPage.includes('Originally board 8'))
	const guide = textOnPage(doc, 1).join('\n')
	assert.match(guide, /Teacher distribution guide/)
	assert.match(guide, /Full set: 1 > 2 > 3 > 4 > 5 > 6 > 7 > 8/)
	assert.match(guide, /Pack A.*1 \(Easy\) > 3 \(Moderate\) > 5 \(Difficult\) > 7 \(Hard\)/)
	assert.match(guide, /Pack B.*2 \(Easy\) > 4 \(Moderate\) > 6 \(Difficult\) > 8 \(Hard\)/)
	assert.match(guide, /This set has been renumbered/)
	assert.match(guide, /Declarer/)
	assert.match(guide, /Original/)
	assert.ok(!textOnPage(doc, 1).some((line) => /^Board \d+$/.test(line)), 'the guide must occupy page one without hand diagrams')
	for (let page = 2; page <= 5; page++) {
		assert.deepEqual(textOnPage(doc, page).filter((line) => /^Board \d+$/.test(line)), [`Board ${page * 2 - 3}`, `Board ${page * 2 - 2}`])
	}
})

test('all guide overflow stays before the hand pages for a large organised set', async () => {
	const boards = Array.from({ length: 48 }, (_, index) => board(index + 1, { difficulty: 'easy', teachingPlanActive: true }))
	const { doc } = await generateGenerator2Pdf(boards, {}, { save: false })
	const pages = Array.from({ length: doc.getNumberOfPages() }, (_, index) => textOnPage(doc, index + 1))
	const firstHandIndex = pages.findIndex((page) => page.includes('Board 1'))
	assert.ok(firstHandIndex >= 2, 'the fixture must exercise more than one guide page')
	assert.equal(pages.length, firstHandIndex + 24, 'all 48 hands must retain two boards per page after the guide')
	pages.slice(0, firstHandIndex).forEach((page) => {
		assert.ok(page.includes('Teacher distribution guide'))
		assert.ok(!page.some((line) => /^Board \d+$/.test(line)))
	})
	pages.slice(firstHandIndex).forEach((page, index) => {
		assert.ok(!page.includes('Teacher distribution guide'))
		assert.deepEqual(page.filter((line) => /^Board \d+$/.test(line)), [`Board ${index * 2 + 1}`, `Board ${index * 2 + 2}`])
	})
})

test('printed board notes consistently use the Teacher Notes label', async () => {
	const { doc } = await generateGenerator2Pdf([board(1), board(2, { notes: '' })], {}, { save: false })
	const text = textOnPage(doc, 1)
	assert.equal(text.filter((line) => line === 'Teacher Notes').length, 2)
	assert.ok(text.join(' ').includes('Keep the teaching notes and hand diagrams.'))
	assert.ok(text.includes('No teacher notes recorded.'))
	assert.ok(!text.some((line) => /comments/i.test(line)))
})
