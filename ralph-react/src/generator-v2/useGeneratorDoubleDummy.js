import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import DdsWorker from '../workers/ddsWorker.js?worker&inline'
import { doubleDummyError, inspectGeneratorDoubleDummyDeal } from './generatorDoubleDummy.js'
import { createGeneratorDoubleDummyQueue } from './generatorDoubleDummyQueue.js'

export default function useGeneratorDoubleDummy(boards) {
	const queueRef = useRef(null)
	const [byFingerprint, setByFingerprint] = useState({})
	const inspected = useMemo(() => boards.map((board) => ({ id: board.id, ...inspectGeneratorDoubleDummyDeal(board) })), [boards])

	useEffect(() => {
		const queue = createGeneratorDoubleDummyQueue({
			createWorker: () => new DdsWorker(),
			onChange: (fingerprint, analysis) => setByFingerprint((previous) => ({ ...previous, [fingerprint]: analysis })),
		})
		queueRef.current = queue
		return () => {
			queueRef.current = null
			queue.dispose()
		}
	}, [])

	useEffect(() => {
		queueRef.current?.retainBoards(boards)
		for (const board of boards) queueRef.current?.analyse(board)
	}, [boards])

	const analysisById = useMemo(() => Object.fromEntries(inspected.map(({ id, fingerprint, error }) => [
		id,
		error ? doubleDummyError(error) : byFingerprint[fingerprint] || { status: 'queued' },
	])), [inspected, byFingerprint])

	const retry = useCallback((id) => {
		const board = boards.find((item) => item.id === id)
		if (board) return queueRef.current?.analyse(board, { retry: true })
	}, [boards])

	const prepareForExport = useCallback(async (items) => {
		const queue = queueRef.current
		return Promise.all(items.map(async (board) => ({
			...board,
			doubleDummy: queue ? await queue.analyse(board, { forExport: true }) : doubleDummyError('Double-dummy analysis is unavailable.'),
		})))
	}, [])

	return { analysisById, retry, prepareForExport }
}
