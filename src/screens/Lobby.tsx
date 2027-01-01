import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { renderSVG } from 'uqr'
import type { RoomView } from '../../proxy/game/types'
import { hrefWithLanguage } from '../i18n/language'
import { FEWEST, MAX_NAME_LENGTH, MOST } from '../limits'
import type { Outcome } from '../room/connection'
import { useNames, type Names } from '../room/useNames'
import type { Room } from '../room/useRoom'
import type { Strings } from '../strings'
import { Pawn, Table } from '../table/Table'
import { Cross, Refused } from './parts'

function AddPlayer({ label, button, strings, names }: {
  label: string
  button: string
  strings: Strings
  names: ReturnType<typeof useNames>
}) {
  const input = useRef<HTMLInputElement>(null)
  // A name that came back is selected, so that a next name already on its way replaces it.
  useLayoutEffect(() => {
    if (names.back !== null && document.activeElement === input.current) input.current?.select()
  }, [names.back])
  const submit = (event: FormEvent) => {
    event.preventDefault()
    names.submit()
  }
  return (
    <form className="add" onSubmit={submit}>
      <input
        ref={input}
        className="field"
        aria-label={label}
        placeholder={label}
        value={names.text}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        enterKeyHint="done"
        // The field of the first name gave way to this one while the next names were being typed.
        autoFocus={names.text !== '' || names.waiting.length > 0}
        onChange={(event) => names.type(event.target.value)}
      />
      <button type="submit" className="btn btn--add" disabled={!names.text.trim()}>{button}</button>
      <RefusedNames names={names} inField={names.back} strings={strings} />
    </form>
  )
}

// A refusal says whose it is, unless that name is in the field beside it.
function RefusedNames({ names, inField, strings }: { names: Names; inField: string | null; strings: Strings }) {
  return (
    <p className="refused" role="alert">
      {names.refused.map(({ name, outcome }) => (
        <span key={name}>{name === inField ? '' : `${name}: `}{strings.refusals[outcome]}</span>
      ))}
    </p>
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
  const [outcome, setOutcome] = useState<Outcome>(null)
  const table = view.mode === 'table'
  const full = view.players.length >= MOST
  const own = new Set(view.mine.map((m) => m.id))
  const ownNames = view.players.filter((p) => own.has(p.id)).map((p) => p.name)
  const names = useNames(room.send, ownNames)
  const coming = names.waiting.some((name) => !ownNames.includes(name))
  const adding = names.open || names.text !== '' || coming || names.refused.length > 0

  if (!table && own.size === 0) {
    return (
      <div className="screen">
        <Table />
        <div className="words">
          <h1>{strings.whatName}</h1>
          <AddPlayer label={strings.yourName} button={strings.join} strings={strings} names={names} />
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
        {full ? <RefusedNames names={names} inField={null} strings={strings} /> : null}
        {!full && (table || adding) ? (
          <AddPlayer label={strings.playerName} button={strings.addPlayer} strings={strings} names={names} />
        ) : null}
        {!full && !table && !adding ? <button type="button" className="link" onClick={names.begin}>{strings.addToPhone}</button> : null}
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
          disabled={view.players.length < FEWEST || coming}
          onClick={() => void room.send({ type: 'start' }).then(setOutcome)}
        >
          {strings.start}
        </button>
      </div>
    </div>
  )
}
