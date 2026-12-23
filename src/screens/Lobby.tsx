import { useState, type FormEvent } from 'react'
import { renderSVG } from 'uqr'
import type { RoomView } from '../../proxy/game/types'
import { hrefWithLanguage } from '../i18n/language'
import { FEWEST, MAX_NAME_LENGTH, MOST } from '../limits'
import type { Outcome } from '../room/connection'
import type { Room } from '../room/useRoom'
import type { Strings } from '../strings'
import { Pawn, Table } from '../table/Table'
import { Cross, Refused } from './parts'

function AddPlayer({ label, button, strings, own = [], send, onDone }: {
  label: string
  button: string
  strings: Strings
  // The names on this phone already: the server takes one of them again for a repeated request.
  own?: string[]
  send: Room['send']
  onDone?: () => void
}) {
  const [name, setName] = useState('')
  const [outcome, setOutcome] = useState<Outcome>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || busy) return
    if (own.includes(name.trim())) return setOutcome('taken')
    setBusy(true)
    const how = await send({ type: 'join', name })
    setBusy(false)
    setOutcome(how)
    if (how === null) {
      setName('')
      onDone?.()
    }
  }
  return (
    <form className="add" onSubmit={(event) => void submit(event)}>
      <input
        className="field"
        aria-label={label}
        placeholder={label}
        value={name}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(event) => { setName(event.target.value); setOutcome(null) }}
      />
      <button type="submit" className="btn btn--add" disabled={busy || !name.trim()}>{button}</button>
      <Refused outcome={outcome} strings={strings} />
    </form>
  )
}

function Kids({ view, strings, send }: { view: RoomView; strings: Strings; send: Room['send'] }) {
  const [asking, setAsking] = useState(false)
  const ask = asking && view.kids
  return (
    <div className="kids">
      <label>
        <span>{strings.kids}</span>
        <input
          type="checkbox"
          role="switch"
          checked={view.kids}
          onChange={() => { if (view.kids) setAsking(!asking); else { setAsking(false); void send({ type: 'kids', on: true }) } }}
        />
      </label>
      {ask ? (
        <div className="kids__ask">
          <p>{strings.kidsOff}</p>
          <button type="button" className="btn btn--quiet" onClick={() => void send({ type: 'kids', on: false })}>{strings.kidsOffYes}</button>
        </div>
      ) : null}
      {view.kids && !ask ? <p className="note">{strings.kidsNote}</p> : null}
    </div>
  )
}

export function TvLobby({ view, strings }: { view: RoomView; strings: Strings }) {
  const address = window.location.origin + hrefWithLanguage(`/adventure/?kood=${view.code}`, view.language)
  return (
    <div className="screen screen--tv-lobby">
      <Table judge="granny" />
      <div className="tv-lobby__pawns">
        {view.players.map((p) => <span key={p.id}><Pawn color={p.color} /><b>{p.name}</b></span>)}
      </div>
      <div className="words">
        <h1 className="title">{strings.title}</h1>
        <p>{strings.tvOpen}</p>
        <div className="tv-lobby__code">
          <strong className="code">{view.code}</strong>
          <span className="qr" dangerouslySetInnerHTML={{ __html: renderSVG(address, { border: 2 }) }} />
        </div>
        {view.players.length === 0 ? <p>{strings.tvWaiting}</p> : null}
      </div>
    </div>
  )
}

export function Lobby({ room, view, strings, onWatch }: { room: Room; view: RoomView; strings: Strings; onWatch: () => void }) {
  const [adding, setAdding] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>(null)
  const table = view.mode === 'table'
  const full = view.players.length >= MOST
  const own = new Set(view.mine.map((m) => m.id))

  if (!table && own.size === 0) {
    return (
      <div className="screen">
        <Table />
        <div className="words">
          <h1>{strings.whatName}</h1>
          <AddPlayer label={strings.yourName} button={strings.join} strings={strings} send={room.send} />
          <button type="button" className="link" onClick={onWatch}>{strings.thisIsTv}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="screen">
      <Table />
      <div className="words">
        <h1>{strings.lobby}</h1>
        {table ? null : <p className="lobby__code"><span>{strings.code}</span> <strong className="code">{view.code}</strong></p>}
        <ul className="players">
          {view.players.map((p) => (
            <li key={p.id} className={p.away ? 'is-away' : ''}>
              <Pawn color={p.color} />
              <span>{p.name}{p.away ? <small> {strings.away}</small> : null}</span>
              {own.has(p.id) || p.away || view.host ? (
                <button type="button" className="remove" aria-label={strings.remove(p.name)} onClick={() => void room.send({ type: 'leave', player: p.id })}>
                  <Cross />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        {!full && (table || adding) ? (
          <AddPlayer label={strings.playerName} button={strings.addPlayer} strings={strings} own={view.players.filter((p) => own.has(p.id)).map((p) => p.name)} send={room.send} onDone={() => setAdding(false)} />
        ) : null}
        {!full && !table && !adding ? <button type="button" className="link" onClick={() => setAdding(true)}>{strings.addToPhone}</button> : null}
        {view.watching > 0 && !table ? (
          <p className="note watching">
            {strings.watching(view.watching)}
            <button type="button" className="link" onClick={() => void room.send({ type: 'clear' })}>{strings.sendAway}</button>
          </p>
        ) : null}
      </div>
      <div className="actions">
        <Kids view={view} strings={strings} send={room.send} />
        {view.players.length < FEWEST ? <p className="note">{strings.needMore}</p> : null}
        <Refused outcome={outcome} strings={strings} />
        <button
          type="button"
          className="btn"
          disabled={view.players.length < FEWEST}
          onClick={() => void room.send({ type: 'start' }).then(setOutcome)}
        >
          {strings.start}
        </button>
      </div>
    </div>
  )
}
