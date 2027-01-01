import { useState } from 'react'
import type { Action, PlayerView, RoomView, RoundView } from '../../proxy/game/types'
import type { Outcome } from '../room/connection'
import type { Room } from '../room/useRoom'
import { useTimeUp } from '../room/useTimeUp'
import { useWakeLock } from '../room/useWakeLock'
import type { Strings } from '../strings'
import { Pawn, Table, type Standing } from '../table/Table'
import { Refused, Say, Timer } from './parts'

interface Props {
  room: Room
  view: RoomView
  round: RoundView
  strings: Strings
  tv: boolean
  // One device goes round the table.
  table: boolean
  // The one who rescues this round, their name, and everybody else.
  hero: PlayerView
  name: string
  others: PlayerView[]
  goOn: () => void
}
type TurnProps = Props & { player: PlayerView }

const at = (player: PlayerView, spot: Standing['spot']): Standing => ({ id: player.id, color: player.color, spot })
// The rescuer has the place's main spot.
const everyone = ({ hero, others }: Props): Standing[] => [hero, ...others].map(at)

function betting({ view, round }: Props): Standing[] {
  const count = { yes: 0, no: 0 }
  const bets = round.bets ?? {}
  return view.players.filter((p) => p.id in bets).map((p) => at(p, bets[p.id] ? count.yes++ : 6 + count.no++))
}
// Between the two felts, before a side is picked.
const UNDECIDED = { x: 0.5, y: 0.73, h: 0.2, over: true }

function Felts({ strings, side, onPick }: { strings: Strings; side?: boolean | null; onPick?: (saved: boolean) => void }) {
  return [true, false].map((saved) => {
    const label = saved ? strings.escapes : strings.fails
    const className = `felt felt--${saved ? 'yes' : 'no'}`
    return onPick ? (
      <button key={label} type="button" className={className} aria-pressed={side === saved} onClick={() => onPick(saved)}><span>{label}</span></button>
    ) : <div key={label} className={className}><span>{label}</span></div>
  })
}

function Waiting({ strings, who }: { strings: Strings; who: PlayerView[] }) {
  return (
    <ul className="waiting" aria-label={strings.waiting}>
      {who.map((p) => (
        <li key={p.id} className={p.waitedFor ? '' : 'is-done'}>
          <Pawn color={p.color} />
          <span>{p.name}</span>
          {p.away ? <small>{strings.away}</small> : null}
        </li>
      ))}
    </ul>
  )
}

function Trouble(props: Props) {
  const { view, round, strings, tv, table, name, goOn } = props
  const rescuer = view.mine.some((m) => m.id === round.rescuer)
  return (
    <div className="screen">
      <Table place={round.predicament.scene} pawns={everyone(props)} />
      <div className="words">
        {tv || table ? null : <h1>{rescuer ? strings.youRescue : strings.rescues(name)}</h1>}
        <p className="trouble">{round.predicament.text}</p>
      </div>
      {tv ? null : (
        <div className="actions">
          <p className="over">{rescuer || table ? strings.judgeTonight[round.judge] : strings.twistersThink}</p>
          {view.mayGoOn ? (
            <button type="button" className="btn" onClick={goOn}>{rescuer && !table ? strings.startThinking : strings.startThinkingName(name)}</button>
          ) : null}
        </div>
      )}
    </div>
  )
}

// The plan and the way out are the rescuer's, the twist anybody else's.
function Write({ room, view, round, strings, table, hero, name, player }: TurnProps) {
  const rescues = player.id === hero.id
  const answers = view.phase === 'answer'
  const words = answers ? { head: strings.whatNow, hint: strings.answerHint, button: strings.send }
    : rescues ? {
        head: table ? strings.howOutName(name) : strings.howOut,
        hint: table ? strings.planHintTable : strings.planHint,
        button: strings.planReady,
      }
      : { head: strings.whatWrong, hint: strings.twistHint(name), button: strings.sendSecret }
  const send = (text: string) => room.send({ type: 'write', player: player.id, round: round.number, phase: view.phase, text })
  return (
    <div className="screen">
      {rescues ? <Table place={round.predicament.scene} pawns={[at(hero, 0)]} /> : <Table />}
      <div className="words">
        <div className="head">
          <h1>{answers ? <span className="twist">{round.twist?.text} </span> : null}{words.head}</h1>
          <Timer room={room} strings={strings} />
        </div>
        <p>{words.hint}</p>
        <Say
          label={words.head}
          button={words.button}
          strings={strings}
          until={room.until}
          first={view.mine.find((m) => m.id === player.id)?.text ?? ''}
          rows={answers ? 2 : 3}
          onSend={send}
        />
      </div>
      {rescues ? null : <div className="big big--low"><Pawn color={player.color} /></div>}
      {answers ? null : <details className="reminder"><summary>{strings.whatHappened}</summary><p>{round.predicament.text}</p></details>}
    </div>
  )
}

function Bet({ room, view, round, strings, name, player }: TurnProps) {
  const [side, setSide] = useState(view.mine.find((m) => m.id === player.id)?.bet ?? null)
  const [outcome, setOutcome] = useState<Outcome>(null)
  const [busy, setBusy] = useState(false)
  const bet = async () => {
    if (side === null || busy) return
    setBusy(true)
    const action: Action = { type: 'bet', player: player.id, round: round.number, saved: side }
    setOutcome(await room.send(action))
    setBusy(false)
  }
  useTimeUp(room.until, () => void bet())
  return (
    <div className="screen screen--bets">
      <Table place="bets" pawns={[at(player, side === null ? UNDECIDED : side ? 0 : 6)]}>
        <Felts strings={strings} side={side} onPick={setSide} />
      </Table>
      <div className="words">
        <div className="head"><h1>{strings.willEscape(name)}</h1><Timer room={room} strings={strings} /></div>
        <p>{round.plan}</p>
        <p className="twist">{round.twist?.text}</p>
        <p className="note">{strings.betHint}</p>
      </div>
      <div className="actions">
        <Refused outcome={outcome} strings={strings} />
        <button type="button" className="btn" disabled={busy || side === null} onClick={() => void bet()}>{strings.ready}</button>
      </div>
    </div>
  )
}

function Turn(props: TurnProps) {
  useWakeLock()
  return props.view.phase === 'answer' && props.player.id !== props.hero.id ? <Bet {...props} /> : <Write {...props} />
}

// The players on this device, one after another; with several of them it goes from hand to hand.
function Hands(props: Props) {
  const { room, view, round, strings } = props
  const [holder, setHolder] = useState<string | null>(null)
  const mine = view.players.filter((p) => view.mine.some((m) => m.id === p.id))
  const open = mine.filter((p) => !p.done)
  const player = open.find((p) => p.id === holder) ?? open[0]

  if (!player) {
    const only = mine.length === 1 ? mine[0] : undefined
    return (
      <div className="screen">
        <Table />
        <div className="words">
          <h1>{strings.waiting}</h1>
          {only ? <button type="button" className="link" onClick={() => void room.send({ type: 'change', player: only.id, round: round.number, phase: view.phase })}>{strings.change}</button> : null}
        </div>
        <div className="on-table"><Waiting strings={strings} who={view.players} /></div>
      </div>
    )
  }
  if (mine.length > 1 && holder !== player.id) {
    return (
      <div className="screen">
        <Table />
        <div className="big"><Pawn color={player.color} /></div>
        <div className="words"><h1>{strings.handTo(player.name)}</h1><p>{strings.dontPeek}</p></div>
        <div className="actions"><button type="button" className="btn" onClick={() => setHolder(player.id)}>{strings.iAm(player.name)}</button></div>
      </div>
    )
  }
  return <Turn key={player.id} {...props} player={player} />
}

function TvWriting({ view, round, strings, room, hero, name }: Props) {
  return (
    <div className="screen">
      <Table place={round.predicament.scene} pawns={[at(hero, 0)]} />
      <div className="words">
        {view.phase === 'write' ? (
          <>
            <h1>{strings.thinksPlan(name)}</h1>
            <p>{round.predicament.text}</p>
            <p className="note">{strings.othersWrite}</p>
          </>
        ) : (
          <>
            <p className="trouble">{round.plan}</p>
            <h1 className="twist">{round.twist?.text}</h1>
            <p className="note">{strings.tvAnswer(name)}</p>
          </>
        )}
      </div>
      <div className="tv-row">
        <Timer room={room} strings={strings} />
        <Waiting strings={strings} who={view.players} />
      </div>
    </div>
  )
}

// One phone going round: whose twist the table laughed at most.
function TableTwist({ room, round, strings, others }: Props) {
  const [by, setBy] = useState<string | null>(null)
  useWakeLock()
  return (
    <div className="screen">
      <Table />
      <div className="words">
        <h1>{strings.whatWrong}</h1>
        <p className="trouble">{round.plan}</p>
        <p>{strings.twistHintTable}</p>
        <Say
          label={strings.whatWrong}
          button={strings.toBets}
          strings={strings}
          until={null}
          rows={2}
          onSend={(text) => (by ? room.send({ type: 'twist', by, round: round.number, text }) : Promise.resolve(null))}
        >
          <fieldset className="who">
            <legend>{strings.twistWho}</legend>
            {others.map((p) => (
              <label key={p.id}>
                <input type="radio" name="who" required checked={by === p.id} onChange={() => setBy(p.id)} />
                <Pawn color={p.color} />
                <span>{p.name}</span>
              </label>
            ))}
          </fieldset>
        </Say>
      </div>
    </div>
  )
}

function TableBet(props: Props) {
  const { room, view, round, strings, name, others, goOn } = props
  const bets = round.bets ?? {}
  return (
    <div className="screen screen--bets">
      <Table place="bets" pawns={betting(props)}><Felts strings={strings} /></Table>
      <div className="words">
        <h1>{strings.willEscape(name)}</h1>
        <p><span className="twist">{round.twist?.text}</span> {round.wayOut}</p>
        <p className="note">{strings.betHintTable}</p>
        <ul className="movers">
          {others.map((p) => {
            const now = bets[p.id]
            return (
              <li key={p.id}>
                <button type="button" onClick={() => void room.send({ type: 'bet', player: p.id, round: round.number, saved: !now })}>
                  <Pawn color={p.color} />
                  <span>{p.name}</span>
                  <small>{now === undefined ? '' : now ? strings.escapes : strings.fails}</small>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      <div className="actions"><button type="button" className="btn" disabled={!view.mayGoOn} onClick={goOn}>{strings.hear}</button></div>
    </div>
  )
}

function Reveal(props: Props) {
  const { view, round, strings, tv, name, goOn } = props
  return (
    <div className="screen screen--bets">
      <Table place="bets" pawns={betting(props)}><Felts strings={strings} /></Table>
      <div className="words">
        <h1>{round.wayOut ? `${name}: ${round.wayOut}` : strings.betsOn}</h1>
        {tv || !round.wayOut ? null : <p>{strings.betsOn}</p>}
      </div>
      {view.mayGoOn ? <div className="actions"><button type="button" className="btn" onClick={goOn}>{strings.hear}</button></div> : null}
    </div>
  )
}

function Thinking({ round, strings, text }: Props & { text: (judge: string) => string }) {
  return (
    <div className="screen">
      <Table judge={round.judge} />
      <div className={`words words--judge words--${round.judge}`} role="status"><h1>{text(strings.judgeName[round.judge])}</h1></div>
    </div>
  )
}

function Points({ view, round, strings, table }: Props) {
  const gained = round.gained ?? {}
  const only = view.mine.length === 1 && !table ? view.mine[0] : undefined
  if (only) {
    const why = [
      only.id === round.rescuer && round.verdict?.saved ? strings.why.rescue : null,
      round.twist?.by === only.id ? strings.why.twist : null,
      round.bets?.[only.id] === round.verdict?.saved ? strings.why.bet : null,
    ].filter(Boolean)
    const points = gained[only.id] ?? 0
    return (
      <p className="own-points over">
        {points ? <strong>{strings.points(points)}</strong> : null}
        <span>{points ? why.join(' ') : strings.noPoints}</span>
      </p>
    )
  }
  const earned = view.players.flatMap((p) => { const points = gained[p.id]; return points ? [{ ...p, points }] : [] })
  if (earned.length === 0) return <p className="own-points over">{strings.noPoints}</p>
  return (
    <ul className="points over">
      {earned.map((p) => <li key={p.id} aria-label={`${p.name} ${strings.points(p.points)}`}><Pawn color={p.color} />{strings.points(p.points)}</li>)}
    </ul>
  )
}

function Verdict(props: Props) {
  const { view, round, strings, goOn } = props
  const saved = round.verdict?.saved ?? false
  return (
    <div className="screen screen--verdict">
      <Table judge={round.judge} place={round.predicament.scene} pawns={everyone(props)} lost={!saved} />
      <div className={`words words--judge words--${round.judge}`}>
        <h1>{saved ? strings.saved : strings.lost}</h1>
        <p>{round.verdict?.text}</p>
      </div>
      <div className="actions">
        <Points {...props} />
        {view.mayGoOn ? <button type="button" className="btn" onClick={goOn}>{round.number === round.total ? strings.toEnd : strings.next}</button> : null}
      </div>
    </div>
  )
}

function End({ room, view, strings, tv }: Props) {
  const ranked = [...view.players].sort((a, b) => b.score - a.score)
  const winners = ranked.filter((p) => p.score === ranked[0]?.score)
  const names = new Intl.ListFormat(view.language, { type: 'conjunction' }).format(winners.map((p) => p.name))
  const by = view.players.find((p) => p.id === view.best?.by)
  return (
    <div className="screen">
      <Table place="podium" pawns={ranked.map((p, spot) => ({ ...at(p, spot), label: p.score }))} />
      <div className="words">
        <h1 className="title">{strings.won(names, winners.length > 1)}</h1>
        {view.best && by ? <><p>{strings.best(by.name)}</p><p className="twist trouble">{view.best.text}</p></> : null}
      </div>
      <ul className="unseen">{ranked.map((p) => <li key={p.id}>{p.name} {p.score}</li>)}</ul>
      {tv ? null : <div className="actions"><button type="button" className="btn" onClick={() => void room.send({ type: 'again' })}>{strings.again}</button></div>}
    </div>
  )
}

export function Play({ room, view, strings, tv }: { room: Room; view: RoomView; strings: Strings; tv: boolean }) {
  const { round, phase } = view
  const hero = view.players.find((p) => p.id === round?.rescuer)
  if (!round || !hero) return null
  const props: Props = {
    room, view, round, strings, tv, hero, name: hero.name,
    table: view.mode === 'table',
    others: view.players.filter((p) => p !== hero),
    goOn: () => void room.send({ type: 'next', round: round.number, phase }),
  }
  switch (phase) {
    case 'trouble': return <Trouble {...props} />
    case 'write':
    case 'answer':
      if (tv) return <TvWriting {...props} />
      return props.table ? <Turn key={`${round.number}-${phase}`} {...props} player={hero} /> : <Hands key={`${round.number}-${phase}`} {...props} />
    case 'picking': return <Thinking {...props} text={strings.picking} />
    case 'twist': return <TableTwist key={round.number} {...props} />
    case 'bet': return <TableBet {...props} />
    case 'reveal': return <Reveal {...props} />
    case 'judging': return <Thinking {...props} text={strings.thinks} />
    case 'verdict': return <Verdict {...props} />
    case 'end': return <End {...props} />
    case 'lobby': return null
  }
}
