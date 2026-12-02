// Shared table presentation. Playing and lecturing supply their own state and controls.
import React, { useMemo } from 'react'
import { CardBackArtwork, CardFaceArtwork } from './PlayerCardThemes'
import { cardThemeColourClasses } from './playerCardThemeConfig'
import { handHcp, orderHandForDisplay, seatName, suitSymbol } from '../player-v2/bridgeV2'
import { isRedSuitBoundary } from '../player-v2/cardDisplay'
import { displayCardKey, legalCardsForTurn } from './bridgeTableHelpers'

export function CardButton({
	card,
	disabled,
	onClick,
	overlap = false,
	stack = false,
	spreadHand = false,
	playable = false,
	playableMotion = '',
	presentationMode = false,
	raisePlayable = true,
	stackIndex = 0,
	cardThemeKey = 'broadcast',
	fanStep = null,
	tutorialFocus = false,
}) {
	const overlapStep = fanStep ?? (
		presentationMode ? (spreadHand ? 76 : 56) : (spreadHand ? 63 : 52)
	)
	return (
		<button
			disabled={disabled}
			onClick={onClick}
			aria-label={`${card.rank} of ${card.suit}${playable ? ', legal play' : ''}`}
			data-card-theme={cardThemeKey}
			data-card-suit={card.suit}
			style={{
				zIndex: stackIndex + 1,
				...(stackIndex > 0 && (overlap || Number.isFinite(fanStep))
					? { marginLeft: `calc(${overlapStep}px - var(--player-card-width))` }
					: {}),
			}}
			className={`player-v3-card relative flex shrink-0 flex-col items-start justify-between overflow-hidden rounded-lg border-2 bg-white font-black shadow-[0_8px_14px_rgba(0,0,0,0.36)] ring-1 ring-slate-100 transition-[transform,box-shadow,background-color] duration-150 ${
				presentationMode
					? 'h-[166px] px-2 py-3 text-[40px]'
					: 'h-[144px] px-1.5 py-2.5 text-[32px]'
			} ${cardThemeColourClasses(cardThemeKey, card.suit)} ${
				stack
					? presentationMode
						? `${spreadHand ? '-mt-[46px]' : '-mt-[82px]'} first:mt-0`
						: `${spreadHand ? '-mt-[40px]' : '-mt-[68px]'} first:mt-0`
					: ''
			} ${
				tutorialFocus
					? 'ring-4 ring-cyan-300 outline outline-4 outline-offset-2 outline-cyan-300 shadow-[0_0_28px_rgba(103,232,249,0.88)]'
					: ''
			} ${
				playable
					? `cursor-pointer ring-4 ring-amber-300 shadow-[0_14px_22px_rgba(0,0,0,0.42)] hover:bg-amber-50 ${
							raisePlayable ? playableMotion : ''
						}`
					: disabled
						? 'cursor-default'
						: 'cursor-pointer hover:-translate-y-1 hover:shadow-2xl'
			}`}>
			<CardFaceArtwork
				card={card}
				themeKey={cardThemeKey}
				presentationMode={presentationMode}
			/>
		</button>
	)
}

const playableMotionBySeat = {
	N: 'origin-top translate-y-4 hover:translate-y-5',
	E: 'origin-right -translate-x-4 hover:-translate-x-5',
	S: 'origin-bottom -translate-y-4 hover:-translate-y-5',
	W: 'origin-left translate-x-4 hover:translate-x-5',
}

export function SeatLabel({ seat, dealer, vul, role, active, presentationMode = false }) {
	return (
		<div
			className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-black shadow-lg ${
				presentationMode ? 'text-base' : 'text-xs'
			} ${
				active ? 'bg-amber-400 text-slate-950' : 'bg-slate-950/85 text-white'
			}`}>
			<span className="rounded bg-emerald-600 px-2 py-0.5 text-white">{seat}</span>
			<span>{seatName(seat)}</span>
			<span className={`${presentationMode ? 'text-sm' : 'text-[10px]'} font-bold opacity-80`}>
				{role}
			</span>
			{dealer === seat && (
				<span className={`${presentationMode ? 'text-sm' : 'text-[10px]'} rounded bg-white/20 px-1.5`}>
					D
				</span>
			)}
			{vul && (
				<span
					className={`${presentationMode ? 'text-sm' : 'text-[10px]'} rounded bg-rose-600 px-1.5 text-white`}>
					V
				</span>
			)}
		</div>
	)
}

export function ConcealedSeat({
	seat,
	count,
	dealer,
	vul,
	role,
	isTurn,
	openingLeader,
	presentationMode = false,
	cardThemeKey = 'broadcast',
}) {
	const cardLabel = count === 1 ? 'card' : 'cards'
	return (
		<section
			aria-label={`${seatName(seat)}, ${role}, concealed, ${count} ${cardLabel} remaining${
				isTurn ? ', to play' : ''
			}`}
			className={`player-v3-concealed-seat relative flex items-center gap-3 rounded-2xl border-2 transition-[background-color,border-color,box-shadow] duration-150 ${
				presentationMode ? 'min-h-[76px] min-w-[174px] px-4 py-3' : 'min-h-[64px] min-w-[148px] px-3 py-2'
			} ${
				isTurn
					? 'z-30 border-amber-300 bg-amber-200 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.34)]'
					: 'border-white/25 bg-slate-950/90 text-white shadow-[0_10px_20px_rgba(0,0,0,0.26)]'
			}`}>
			<div
				className={`shrink-0 overflow-hidden rounded-md shadow-md ${
					presentationMode ? 'h-12 w-[34px]' : 'h-10 w-[29px]'
				}`}>
				<CardBackArtwork themeKey={cardThemeKey} className="h-full w-full" />
			</div>
			<div className="min-w-0 leading-tight">
				<div className={`${presentationMode ? 'text-lg' : 'text-sm'} font-black`}>
					{seatName(seat)}
				</div>
				<div className={`${presentationMode ? 'text-base' : 'text-[11px]'} font-bold opacity-75`}>
					{role} · {count} {cardLabel}
				</div>
				<div className="mt-1 flex flex-wrap items-center gap-1">
					{isTurn && (
						<span
							role="status"
							aria-live="polite"
							className={`${presentationMode ? 'text-xs' : 'text-[10px]'} rounded bg-slate-950 px-1.5 py-0.5 font-black uppercase tracking-wide text-amber-200`}>
							To play
						</span>
					)}
					{openingLeader && (
						<span className={`${presentationMode ? 'text-xs' : 'text-[10px]'} rounded bg-amber-300 px-1.5 py-0.5 font-black uppercase tracking-wide text-slate-950`}>
							Opening lead
						</span>
					)}
					{dealer === seat && (
						<span className={`${presentationMode ? 'text-xs' : 'text-[10px]'} rounded bg-white/20 px-1.5 py-0.5 font-black`}>D</span>
					)}
					{vul && (
						<span className={`${presentationMode ? 'text-xs' : 'text-[10px]'} rounded bg-rose-600 px-1.5 py-0.5 font-black text-white`}>V</span>
					)}
				</div>
			</div>
		</section>
	)
}

export function HandPanel({
	seat,
	cards,
	visible,
	active,
	dealer,
	vul,
	onPlay,
	play,
	declarer,
	dummy,
	openingLeader,
	position,
	originalCards,
	presentationMode = false,
	trump,
	raiseLegalChoices = true,
	cardThemeKey = 'broadcast',
	suitLayout = null,
	tutorialFocusKeys = null,
}) {
	const sortedCards = useMemo(
		() =>
			orderHandForDisplay(cards, {
				isDummy: seat === dummy,
				inPlay: !!play,
				trump,
			}),
		[cards, dummy, play, seat, trump],
	)
	const isTurn = play?.turnSeat === seat
	const isPartnership = declarer && (seat === declarer || seat === dummy)
	const role = seat === declarer ? 'Declarer' : seat === dummy ? 'Dummy' : 'Defender'
	const isSideSeat = position === 'E' || position === 'W'
	const spreadHand = visible && isTurn && !presentationMode
	const useSuitLanes = !isSideSeat && !!isPartnership && !!play && !!suitLayout
	const cardRows = isSideSeat
		? [sortedCards.slice(0, 6), sortedCards.slice(6)]
		: [sortedCards]
	const playableMotion = playableMotionBySeat[position] || ''
	const legalCardIds = useMemo(
		() => new Set(legalCardsForTurn(play, seat).map((card) => card.id)),
		[play, seat],
	)
	if (!visible) {
		return (
			<ConcealedSeat
				seat={seat}
				count={(cards || []).length}
				dealer={dealer}
				vul={vul}
				role={role}
				isTurn={isTurn}
				openingLeader={openingLeader === seat}
				presentationMode={presentationMode}
				cardThemeKey={cardThemeKey}
			/>
		)
	}

	return (
		<section
			className={`player-v3-visible-hand ${isSideSeat ? 'player-v3-side-hand' : ''} relative flex w-fit max-w-full flex-col items-center justify-center rounded-2xl p-1 transition-[background-color,box-shadow] duration-150 ${
				isTurn
					? presentationMode
						? 'z-30 bg-amber-200/25 ring-4 ring-amber-300 shadow-[0_0_22px_rgba(251,191,36,0.3)]'
						: 'z-30 bg-amber-200/30 ring-4 ring-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.28)]'
					: ''
			} ${
				active && !isTurn ? 'ring-4 ring-amber-300/80' : ''
			} ${isPartnership ? 'shadow-[0_0_18px_rgba(14,165,233,0.14)]' : ''}`}>
			<div className="mb-0.5 flex flex-wrap items-center justify-center gap-1.5 text-center">
				<SeatLabel
					seat={seat}
					dealer={dealer}
					vul={vul}
					role={role}
					active={active || isTurn}
					presentationMode={presentationMode}
				/>
				{isTurn && (
					<span
						role="status"
						aria-live="polite"
						className={`${presentationMode ? 'text-sm' : 'text-[11px]'} rounded-full bg-amber-300 px-3 py-1 font-black uppercase tracking-wide text-slate-950 shadow-lg`}>
						To play
					</span>
				)}
				{openingLeader === seat && (
					<span
						className={`${presentationMode ? 'text-sm' : 'text-[11px]'} rounded-full bg-slate-950/80 px-3 py-1 font-black uppercase tracking-wide text-amber-200`}>
						Opening lead
					</span>
				)}
			</div>
			<div className="flex items-center">
				{useSuitLanes ? (
					<div className="player-v3-suit-strip flex items-center justify-center">
						{suitLayout.order.map((suit, suitIndex) => {
							const suitCards = sortedCards.filter((card) => card.suit === suit)
							const previousSuit = suitLayout.order[suitIndex - 1]
							return (
								<React.Fragment key={suit}>
									{suitIndex > 0 && (
										<div
											aria-hidden="true"
											className={`player-v3-suit-divider ${
												isRedSuitBoundary(previousSuit, suit)
													? 'player-v3-suit-divider--red-pair'
													: ''
											}`}
										/>
									)}
									<div
										aria-label={`${suitCards.length} ${suit}`}
										className="player-v3-suit-lane relative flex shrink-0 items-center"
										style={{ width: suitLayout.counts[suit]
											? `calc(var(--player-card-width) + ${(suitLayout.counts[suit] - 1) * suitLayout.step}px)`
											: `${suitLayout.emptyWidth}px` }}>
										{suitCards.length ? (
											suitCards.map((card, cardIndex) => {
												const legal = !!onPlay && isTurn && legalCardIds.has(card.id)
												return (
													<CardButton
														key={card.id}
														card={card}
														disabled={!legal}
														onClick={() => onPlay(seat, card.id)}
														playable={legal}
														playableMotion={playableMotion}
														spreadHand={spreadHand}
														presentationMode={presentationMode}
														raisePlayable={raiseLegalChoices}
														stackIndex={cardIndex}
												cardThemeKey={cardThemeKey}
												tutorialFocus={tutorialFocusKeys?.has(displayCardKey(card))}
												fanStep={suitLayout.step}
													/>
												)
											})
										) : (
											<div className="player-v3-suit-void flex h-14 w-full items-center justify-center rounded-lg border-2 border-dashed border-slate-950/35 bg-slate-950/10 text-lg font-black text-white/85">
												{suitSymbol(suit)} —
											</div>
										)}
									</div>
								</React.Fragment>
							)
						})}
					</div>
				) : (
				<div className={`flex items-center justify-center ${isSideSeat ? 'flex-col gap-3' : ''}`}>
					{cardRows.map((row, rowIndex) => (
						<div key={rowIndex} className="flex justify-center">
							{row.map((card, cardIndex) => {
								const legal = !!onPlay && isTurn && legalCardIds.has(card.id)
								return (
									<CardButton
										key={card.id}
										card={card}
										disabled={!legal}
										onClick={() => onPlay(seat, card.id)}
										overlap
										playable={legal}
										playableMotion={playableMotion}
										spreadHand={spreadHand}
										presentationMode={presentationMode}
										raisePlayable={raiseLegalChoices}
										stackIndex={cardIndex}
										cardThemeKey={cardThemeKey}
										tutorialFocus={tutorialFocusKeys?.has(displayCardKey(card))}
									/>
								)
							})}
						</div>
					))}
				</div>
				)}
			</div>
			<footer
				className={`player-v3-hand-hcp ${presentationMode ? 'text-sm' : 'text-[11px]'} mt-1 rounded bg-slate-950 px-2 py-0.5 font-black text-white`}>
				HCP {handHcp(originalCards || cards)}
			</footer>
		</section>
	)
}

function TrickCardSlot({
	seat,
	position = seat,
	trick,
	winner,
	size = 'md',
	cardThemeKey = 'broadcast',
}) {
	const item = (trick || []).find((entry) => entry.seat === seat)
	const dims =
		size === 'sm'
			? {
					card: 'h-[78px] w-[54px]',
					rank: 'text-2xl',
					suit: 'text-[11px]',
					radius: 'rounded-lg',
				}
			: size === 'lg'
				? {
						card: 'h-[126px] w-[86px]',
						rank: 'text-[44px]',
						suit: 'text-base',
						radius: 'rounded-xl',
					}
			: {
					card: 'h-[108px] w-[74px]',
					rank: 'text-4xl',
					suit: 'text-xs',
					radius: 'rounded-xl',
				}
	const rotateClass = position === 'E' ? 'rotate-6' : position === 'W' ? '-rotate-6' : ''
	if (!item) {
		return (
			<div
				aria-label={`${seatName(seat)} trick position empty`}
				className={`player-v3-trick-card ${dims.card} ${dims.radius} border-2 border-dashed border-white/28 bg-white/8 shadow-inner`}
			/>
		)
	}

	const isWinner = winner === item.seat
	const isDimmed = winner && !isWinner
	return (
		<div
			aria-label={`${seatName(item.seat)} played ${item.card.rank} of ${item.card.suit}${isWinner ? ', trick winner' : ''}`}
			data-card-theme={cardThemeKey}
			data-card-suit={item.card.suit}
			className={`player-v3-trick-card relative ${dims.card} ${dims.radius} ${rotateClass} ${cardThemeColourClasses(cardThemeKey, item.card.suit)} flex items-center justify-center overflow-hidden border-2 bg-white ${
				isWinner ? 'z-20 scale-105 ring-4 ring-amber-300' : ''
			} ${isDimmed ? 'opacity-55' : ''}`}
			style={{
				boxShadow:
					'0 14px 22px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.96), inset 0 -5px 16px rgba(0,0,0,0.10)',
			}}>
			<CardFaceArtwork card={item.card} themeKey={cardThemeKey} presentationMode={size === 'lg'} />
		</div>
	)
}

export function CrossTrick({
	trick,
	winner,
	turnSeat,
	contract,
	size = 'md',
	showStatus = true,
	showContract = true,
	rotated = false,
	cardThemeKey = 'broadcast',
}) {
	const played = (trick || []).length
	const large = size === 'lg'
	const visualSeats = rotated
		? { top: 'S', right: 'W', bottom: 'N', left: 'E' }
		: { top: 'N', right: 'E', bottom: 'S', left: 'W' }
	return (
		<div
			className="relative h-full w-full overflow-hidden rounded-2xl border-2 border-amber-400/80 shadow-[inset_0_0_30px_rgba(0,0,0,0.34),0_18px_38px_rgba(0,0,0,0.32)]"
			style={{
				background:
					'radial-gradient(circle at 28% 18%, rgba(41,199,132,0.42), rgba(6,78,59,0.92) 56%), radial-gradient(circle at 76% 80%, rgba(8,64,45,0.8), rgba(3,35,24,0.96) 58%)',
			}}>
			<div
				className="absolute inset-0 opacity-[0.07]"
				style={{
					backgroundImage:
						'repeating-linear-gradient(145deg, rgba(255,255,255,0.65) 0px, rgba(255,255,255,0.65) 1px, transparent 1px, transparent 8px)',
				}}
			/>
			{showContract && contract && (
				<div className="absolute right-2 top-2 rounded-md bg-white/14 px-2 py-0.5 text-xs font-black text-white">
					{contract}
				</div>
			)}
			<div className={`absolute left-1/2 -translate-x-1/2 ${large ? 'top-6' : 'top-5'}`}>
				<TrickCardSlot seat={visualSeats.top} position="N" trick={trick} winner={winner} size={size} cardThemeKey={cardThemeKey} />
			</div>
			<div className={`absolute top-1/2 -translate-y-1/2 ${large ? 'right-6' : 'right-5'}`}>
				<TrickCardSlot seat={visualSeats.right} position="E" trick={trick} winner={winner} size={size} cardThemeKey={cardThemeKey} />
			</div>
			<div className={`absolute left-1/2 -translate-x-1/2 ${large ? 'bottom-6' : 'bottom-5'}`}>
				<TrickCardSlot seat={visualSeats.bottom} position="S" trick={trick} winner={winner} size={size} cardThemeKey={cardThemeKey} />
			</div>
			<div className={`absolute top-1/2 -translate-y-1/2 ${large ? 'left-6' : 'left-5'}`}>
				<TrickCardSlot seat={visualSeats.left} position="W" trick={trick} winner={winner} size={size} cardThemeKey={cardThemeKey} />
			</div>
			{showStatus && (
				<div
					className={`player-v3-trick-status absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-300 bg-slate-950 text-center font-black uppercase leading-tight tracking-wide text-amber-100 ${
						large ? 'h-24 w-24 px-2 text-sm' : 'h-16 w-16 text-[9px]'
					}`}>
					{winner ? `Won by ${winner}` : turnSeat ? `Turn ${turnSeat}` : `${played}/4`}
				</div>
			)}
		</div>
	)
}

export function TrickPanel({ play, presentationMode = false, rotated = false, cardThemeKey = 'broadcast' }) {
	const trick = play?.trick || []
	const winner = play?.visualWinner || null
	return (
		<section
			className={`player-v3-trick-panel flex flex-col rounded-2xl border-2 border-amber-400 bg-emerald-950 p-2 text-white shadow-[0_18px_40px_rgba(0,0,0,0.34)] ${
				presentationMode
					? 'w-[clamp(460px,40vw,580px)]'
					: 'w-[clamp(420px,36vw,560px)]'
			}`}>
			<div
				className={`player-v3-trick-cross mx-auto w-full ${
					presentationMode
					? 'h-[clamp(300px,38vh,400px)]'
						: 'h-[clamp(260px,35vh,380px)]'
				}`}>
				<CrossTrick
					trick={trick}
					winner={winner}
					turnSeat={play?.turnSeat}
					contract={null}
					showContract={false}
					size={presentationMode ? 'lg' : 'md'}
					rotated={rotated}
					cardThemeKey={cardThemeKey}
				/>
			</div>
		</section>
	)
}

export function LastTrickPanel({
	trick,
	presentationMode = false,
	rotated = false,
	compact = false,
	cardThemeKey = 'broadcast',
}) {
	return (
		<aside
			className={`player-v3-last-trick player-v3-table-info ${compact ? 'player-v3-table-info-compact' : ''} rounded-2xl border-2 border-amber-400 bg-emerald-950 p-2 text-white shadow-2xl ${
				presentationMode ? 'w-[clamp(210px,14vw,254px)]' : 'w-[238px]'
			}`}>
			<div className="mb-1 flex items-center justify-between">
				<h2
					className={`${presentationMode ? 'text-base' : 'text-xs'} font-black uppercase tracking-wide text-amber-100`}>
					Last Trick
				</h2>
				<div
					className={`${presentationMode ? 'text-sm' : 'text-[10px]'} rounded-md bg-amber-300 px-2 py-0.5 font-black text-slate-950`}>
					{trick?.winner ? `To ${trick.winner}` : '-'}
				</div>
			</div>
			<div className="player-v3-last-trick-detail h-[198px] w-full">
				{trick ? (
					<CrossTrick
						trick={trick.cards}
						winner={trick.winner}
						turnSeat={null}
						size="sm"
						showStatus={false}
						rotated={rotated}
						cardThemeKey={cardThemeKey}
					/>
				) : (
					<div className="flex h-full items-center justify-center rounded-2xl border-2 border-dashed border-white/28 bg-white/8 text-center text-xs font-bold text-emerald-100">
						No previous trick
					</div>
				)}
			</div>
			<div className="player-v3-last-trick-summary hidden min-h-9 items-center gap-1.5 overflow-hidden rounded-xl border border-white/20 bg-white/8 px-2 py-1.5 text-sm font-black">
				{trick ? (
					trick.cards.map((item) => (
						<span
							key={`${item.seat}-${item.card.id}`}
							className={`rounded-md bg-white px-2 py-1 ${
								item.card.suit === 'Hearts' || item.card.suit === 'Diamonds'
									? 'text-rose-700'
									: 'text-slate-950'
							}`}>
							{item.seat} {item.card.rank}
							{suitSymbol(item.card.suit)}
						</span>
					))
				) : (
					<span className="text-emerald-100">No previous trick</span>
				)}
			</div>
		</aside>
	)
}
