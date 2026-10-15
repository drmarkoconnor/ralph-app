import { doubleDummyError, inspectGeneratorDoubleDummyDeal, isValidDoubleDummyTable } from './generatorDoubleDummy.js'

// A single worker runs one table at a time. Keeping this queue independent of
// React also makes timeout, cancellation and cache correctness testable.
export function createGeneratorDoubleDummyQueue({ createWorker, onChange = () => {}, timeoutMs = 45000 }) {
	const records = new Map()
	const pending = []
	let worker = null
	let active = null
	let sequence = 0
	let disposed = false

	function publish(record, analysis) {
		record.analysis = analysis
		if (!disposed) onChange(record.fingerprint, analysis)
	}

	function stopWorker() {
		if (worker) {
			worker.onmessage = null
			worker.onerror = null
			worker.onmessageerror = null
			worker.terminate()
			worker = null
		}
	}

	function finish(analysis, restartWorker = false) {
		if (!active) return
		const record = active
		active = null
		clearTimeout(record.timer)
		if (restartWorker) stopWorker()
		publish(record, analysis)
		record.resolve(analysis)
		queueMicrotask(pump)
	}

	function pump() {
		if (disposed || active || !pending.length) return
		active = pending.shift()
		const record = active
		publish(record, { status: 'calculating' })
		try {
			if (!worker) {
				worker = createWorker()
				worker.onmessage = ({ data }) => {
					if (disposed || !active || data?.id !== active.requestId) return
					if (data.ok && isValidDoubleDummyTable(data.table)) {
						finish({ status: 'ready', table: data.table })
					} else {
						finish(doubleDummyError('Double-dummy analysis is unavailable. Please try again.'), true)
					}
				}
				worker.onerror = (event) => {
					event.preventDefault?.()
					finish(doubleDummyError('The double-dummy solver could not run. Please try again.'), true)
				}
				worker.onmessageerror = () => finish(doubleDummyError('The double-dummy result could not be read. Please try again.'), true)
			}
			record.requestId = ++sequence
			record.timer = setTimeout(() => finish(doubleDummyError('Double-dummy analysis took too long. Please try again.'), true), timeoutMs)
			worker.postMessage({ id: record.requestId, action: 'compute', deal: record.deal })
		} catch {
			finish(doubleDummyError('The double-dummy solver could not start. Please try again.'), true)
		}
	}

	function analyse(board, { retry = false, forExport = false } = {}) {
		if (disposed) return Promise.resolve(doubleDummyError('Double-dummy analysis was cancelled.'))
		const inspected = inspectGeneratorDoubleDummyDeal(board)
		if (inspected.error) return Promise.resolve(doubleDummyError(inspected.error))
		const cached = records.get(inspected.fingerprint)
		if (cached && !(retry && cached.analysis.status === 'error')) {
			if (forExport) cached.forExport = true
			return cached.promise
		}
		let resolve
		const promise = new Promise((done) => { resolve = done })
		const record = { ...inspected, promise, resolve, forExport }
		records.set(record.fingerprint, record)
		publish(record, { status: 'queued' })
		pending.push(record)
		queueMicrotask(pump)
		return promise
	}

	function retainBoards(boards) {
		const wanted = new Set(boards.map((board) => inspectGeneratorDoubleDummyDeal(board).fingerprint).filter(Boolean))
		const obsolete = (record) => !record.forExport && !wanted.has(record.fingerprint)
		// Replacing a generated set should not leave its slowest old board in
		// front of the new set. An export already in progress keeps its snapshot.
		for (let index = pending.length - 1; index >= 0; index -= 1) {
			const record = pending[index]
			if (!obsolete(record)) continue
			pending.splice(index, 1)
			records.delete(record.fingerprint)
			record.resolve(doubleDummyError('Double-dummy analysis was cancelled.'))
		}
		if (active && obsolete(active)) {
			records.delete(active.fingerprint)
			finish(doubleDummyError('Double-dummy analysis was cancelled.'), true)
		}
	}

	function dispose() {
		if (disposed) return
		disposed = true
		stopWorker()
		if (active) clearTimeout(active.timer)
		for (const record of records.values()) {
			if (record.analysis.status === 'queued' || record.analysis.status === 'calculating') {
				record.resolve(doubleDummyError('Double-dummy analysis was cancelled.'))
			}
		}
		active = null
		pending.length = 0
	}

	return { analyse, retainBoards, dispose }
}
