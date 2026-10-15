import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'

export default function HintBubble({ enabled = true, children, title = 'Quick help' }) {
	const dialog = useRef(null)
	const titleId = useId()
	if (!enabled || !children) return null
	return (
		<span className="inline-flex align-middle">
			<button
				type="button"
				aria-label={`Help: ${title}`}
				aria-haspopup="dialog"
				onClick={(event) => { event.preventDefault(); event.stopPropagation(); dialog.current?.showModal() }}
				className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-slate-300 bg-white text-xs font-black leading-none text-slate-700 shadow-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600">
				?
			</button>
			{createPortal(
				<dialog ref={dialog} aria-labelledby={titleId} onClick={(event) => {
					event.stopPropagation()
					const bounds = event.currentTarget.getBoundingClientRect()
					if (event.target === event.currentTarget && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) dialog.current?.close()
				}} className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-sm overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-left text-slate-800 shadow-2xl backdrop:bg-slate-950/40">
					<h2 id={titleId} className="text-lg font-black text-slate-950">{title}</h2>
					<div className="mt-3 space-y-3 text-sm font-normal leading-relaxed">{children}</div>
					<button type="button" onClick={() => dialog.current?.close()} className="mt-5 rounded-md bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600">Got it</button>
				</dialog>, document.body,
			)}
		</span>
	)
}
