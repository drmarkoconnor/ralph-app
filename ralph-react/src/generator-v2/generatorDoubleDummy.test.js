import test from 'node:test'
import assert from 'node:assert/strict'
import { createDeck } from './generatorV2Engine.js'
import { DOUBLE_DUMMY_SEATS, DOUBLE_DUMMY_STRAINS, inspectGeneratorDoubleDummyDeal, isValidDoubleDummyTable } from './generatorDoubleDummy.js'
import { createGeneratorDoubleDummyQueue } from './generatorDoubleDummyQueue.js'

function board(id = 'first') {
	const deck = createDeck()
	return { id, number: 1, dealer: 'N', hands: Object.fromEntries(DOUBLE_DUMMY_SEATS.map((seat, index) => [seat, deck.slice(index * 13, (index + 1) * 13)])) }
}

function changedBoard() {
	const next = board('second')
	;[next.hands.N[0], next.hands.E[0]] = [next.hands.E[0], next.hands.N[0]]
	return next
}

function table() {
	return Object.fromEntries(DOUBLE_DUMMY_STRAINS.map((strain, index) => [strain, Object.fromEntries(DOUBLE_DUMMY_SEATS.map((seat, seatIndex) => [seat, (index * 4 + seatIndex) % 14]))]))
}

function fakeWorkers() {
	const workers = []
	const createWorker = () => {
		const instance = {
			messages: [],
			terminated: false,
			postMessage(message) { this.messages.push(message) },
			terminate() { this.terminated = true },
			reply(result = table()) { this.onmessage?.({ data: { id: this.messages.at(-1).id, ok: true, table: result } }) },
		}
		workers.push(instance)
		return instance
	}
	return { workers, createWorker }
}

const tick = () => new Promise((resolve) => queueMicrotask(resolve))

test('DDS adapter canonicalizes suits/ranks and keys exact seated cards, not metadata or card order', () => {
	const original = board()
	const imported = structuredClone(original)
	imported.number = 17
	imported.dealer = 'W'
	imported.vul = 'All'
	for (const hand of Object.values(imported.hands)) {
		hand.reverse()
		for (const card of hand) {
			delete card.suit
			delete card.id
			if (card.rank === '10') card.rank = 'T'
		}
	}
	const normalized = inspectGeneratorDoubleDummyDeal(imported)
	assert.equal(normalized.fingerprint, inspectGeneratorDoubleDummyDeal(original).fingerprint)
	assert.equal(normalized.deal.dealer, 'N')
	assert.equal(normalized.deal.hands.N[0].suit, 'Spades')
	assert.ok(normalized.deal.hands.N.some((card) => card.rank === '10'))
	assert.notEqual(normalized.fingerprint, inspectGeneratorDoubleDummyDeal(changedBoard()).fingerprint)
	assert.deepEqual(original, board())
})

test('incomplete, repeated or invalid cards never reach the DDS adapter', () => {
	const missing = board()
	missing.hands.W.pop()
	assert.match(inspectGeneratorDoubleDummyDeal(missing).error, /13 cards/)
	const duplicate = board()
	duplicate.hands.W[0] = duplicate.hands.N[0]
	assert.match(inspectGeneratorDoubleDummyDeal(duplicate).error, /52 different/)
	const badRank = board()
	badRank.hands.S[0].rank = '14'
	assert.match(inspectGeneratorDoubleDummyDeal(badRank).error, /invalid card/)
	assert.match(inspectGeneratorDoubleDummyDeal({}).error, /13 cards/)
})

test('table validation requires every seat and strain, retaining raw zero and thirteen', () => {
	const result = table()
	assert.equal(result.C.N, 0)
	assert.equal(result.S.E, 13)
	assert.equal(isValidDoubleDummyTable(result), true)
	for (const invalid of ['', null, undefined, -1, 14, 6.5, '7']) {
		assert.equal(isValidDoubleDummyTable({ ...result, NT: { ...result.NT, W: invalid } }), false)
	}
	assert.equal(isValidDoubleDummyTable({ C: result.C }), false)
})

test('queue serializes work and shares in-flight/cache results across renamed boards', async () => {
	const fake = fakeWorkers()
	const updates = []
	const queue = createGeneratorDoubleDummyQueue({ ...fake, onChange: (key, state) => updates.push([key, state.status]) })
	try {
		const first = queue.analyse(board())
		const same = queue.analyse({ ...board('renamed'), number: 8 })
		const second = queue.analyse(changedBoard())
		assert.equal(first, same)
		await tick()
		assert.equal(fake.workers.length, 1)
		assert.equal(fake.workers[0].messages.length, 1)
		fake.workers[0].reply()
		assert.deepEqual(await first, { status: 'ready', table: table() })
		await tick()
		assert.equal(fake.workers[0].messages.length, 2)
		fake.workers[0].reply()
		assert.equal((await second).status, 'ready')
		assert.equal(queue.analyse(board()), first)
		assert.equal(fake.workers[0].messages.length, 2)
		assert.deepEqual(updates.map(([, status]) => status), ['queued', 'queued', 'calculating', 'ready', 'calculating', 'ready'])
	} finally { queue.dispose() }
})

test('invalid deals and malformed solver results are unavailable instead of fabricated grids', async () => {
	const fake = fakeWorkers()
	const queue = createGeneratorDoubleDummyQueue(fake)
	try {
		assert.equal((await queue.analyse({})).status, 'error')
		assert.equal(fake.workers.length, 0)
		const result = queue.analyse(board())
		await tick()
		fake.workers[0].reply({ C: { N: 7 } })
		assert.equal((await result).status, 'error')
		assert.equal(fake.workers[0].terminated, true)
		const retry = queue.analyse(board(), { retry: true })
		await tick()
		assert.equal(fake.workers.length, 2)
		fake.workers[1].reply()
		assert.equal((await retry).status, 'ready')
	} finally { queue.dispose() }
})

test('timeout terminates a stuck solver, resolves the export wait and continues with a fresh worker', async () => {
	const fake = fakeWorkers()
	const queue = createGeneratorDoubleDummyQueue({ ...fake, timeoutMs: 10 })
	try {
		const stuck = queue.analyse(board())
		const next = queue.analyse(changedBoard())
		assert.match((await stuck).error, /too long/)
		await tick()
		assert.equal(fake.workers[0].terminated, true)
		assert.equal(fake.workers.length, 2)
		fake.workers[1].reply()
		assert.equal((await next).status, 'ready')
	} finally { queue.dispose() }
})

test('disposal cancels active and queued export waits without publishing to an unmounted hook', async () => {
	const fake = fakeWorkers()
	const updates = []
	const queue = createGeneratorDoubleDummyQueue({ ...fake, onChange: (_, state) => updates.push(state.status) })
	const first = queue.analyse(board())
	const second = queue.analyse(changedBoard())
	await tick()
	const count = updates.length
	queue.dispose()
	assert.equal(fake.workers[0].terminated, true)
	assert.match((await first).error, /cancelled/)
	assert.match((await second).error, /cancelled/)
	assert.equal(updates.length, count)
	assert.match((await queue.analyse(board())).error, /cancelled/)
	await tick()
	assert.equal(fake.workers.length, 1)
})

test('worker startup failure settles cleanly and can be retried', async () => {
	let attempts = 0
	const queue = createGeneratorDoubleDummyQueue({ createWorker: () => { attempts += 1; throw new Error('blocked') } })
	try {
		assert.equal((await queue.analyse(board())).status, 'error')
		assert.equal((await queue.analyse(board(), { retry: true })).status, 'error')
		assert.equal(attempts, 2)
	} finally { queue.dispose() }
})

test('replacing boards cancels obsolete work and ignores stale results from the old solver', async () => {
	const fake = fakeWorkers()
	const queue = createGeneratorDoubleDummyQueue(fake)
	try {
		const old = queue.analyse(board())
		const replacement = changedBoard()
		await tick()
		const staleHandler = fake.workers[0].onmessage
		queue.retainBoards([replacement])
		const next = queue.analyse(replacement)
		await tick()
		assert.match((await old).error, /cancelled/)
		assert.equal(fake.workers[0].terminated, true)
		staleHandler({ data: { id: 1, ok: true, table: table() } })
		fake.workers[1].reply()
		assert.equal((await next).status, 'ready')
	} finally { queue.dispose() }
})

test('an export in progress retains its snapshot when screen boards are cleared', async () => {
	const fake = fakeWorkers()
	const queue = createGeneratorDoubleDummyQueue(fake)
	try {
		const first = queue.analyse(board())
		const exporting = queue.analyse(board(), { forExport: true })
		const unused = queue.analyse(changedBoard())
		await tick()
		queue.retainBoards([])
		assert.match((await unused).error, /cancelled/)
		assert.equal(fake.workers[0].terminated, false)
		fake.workers[0].reply()
		assert.equal((await exporting).status, 'ready')
		assert.equal(first, exporting)
	} finally { queue.dispose() }
})
