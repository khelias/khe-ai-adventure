import { useRef, useState, type FormEvent } from 'react'
import type { Language, Mode } from '../../proxy/game/types'
import { CODE_LENGTH } from '../limits'
import { createRoom, joinRoom, type Outcome } from '../room/connection'
import { leftPlace, type Place } from '../room/useRoom'
import type { Strings } from '../strings'
import { Pawn, Table } from '../table/Table'
import { useBackGuard } from '../useBackGuard'
import { Refused } from './parts'

// The code in the TV's link is taken once, so leaving that game leads to the start.
function takeCode(): string {
  const url = new URL(window.location.href)
  const code = url.searchParams.get('kood')
  if (code === null) return ''
  url.searchParams.delete('kood')
  window.history.replaceState(null, '', url)
  return code.toUpperCase().slice(0, CODE_LENGTH)
}
let linked = takeCode()

export function Home({ language, strings, online, onEnter }: {
  language: Language
  strings: Strings
  online: boolean
  onEnter: (place: Place) => void
}) {
  const [code, setCode] = useState(linked)
  const [joining, setJoining] = useState(linked !== '')
  const [outcome, setOutcome] = useState<Outcome | 'noCode'>(null)
  const [busy, setBusy] = useState(false)
  const [left] = useState(leftPlace)
  // Counts up when the code is left: the answer to a code sent before that is not waited for.
  const attempt = useRef(0)
  const toStart = () => {
    attempt.current += 1
    setBusy(false)
    setJoining(false)
    setOutcome(null)
  }
  useBackGuard(joining, toStart)

  const enter = async (asking: ReturnType<typeof joinRoom>, tv: boolean) => {
    setBusy(true)
    const mine = attempt.current
    const seat = await asking
    if (mine !== attempt.current) return
    setBusy(false)
    if (seat === 'gone') setOutcome('noCode')
    else if (typeof seat === 'string') setOutcome(seat)
    else {
      linked = ''
      onEnter({ ...seat, tv })
    }
  }
  const begin = (mode: Mode, tv = false) => void enter(createRoom({ mode, language, kids: true }), tv)
  const join = (tv: boolean) => {
    if (code.length !== CODE_LENGTH) return
    // Back to its own place, where its player sits, not to a new one.
    if (left?.code === code && !left.tv && !tv) onEnter(left)
    else void enter(joinRoom(code), tv)
  }

  if (joining) {
    return (
      <div className="screen">
        <Table />
        <form className="words" onSubmit={(event: FormEvent) => { event.preventDefault(); join(false) }}>
          <h1>{strings.joinWithCode}</h1>
          <p>{strings.codeOnScreen}</p>
          <input
            className="field field--code"
            aria-label={strings.code}
            value={code}
            maxLength={CODE_LENGTH}
            autoFocus
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(event) => { setCode(event.target.value.toUpperCase().replace(/[^A-Z]/g, '')); setOutcome(null) }}
          />
          <Refused outcome={outcome} strings={strings} />
          <button type="submit" className="btn" disabled={busy || code.length !== CODE_LENGTH}>{strings.join}</button>
          <button type="button" className="btn btn--quiet" disabled={busy || code.length !== CODE_LENGTH} onClick={() => join(true)}>{strings.thisIsTv}</button>
          <button type="button" className="link" onClick={toStart}>{strings.back}</button>
        </form>
      </div>
    )
  }

  return (
    <div className="screen">
      <Table judge="granny" />
      <div className="home__pawns" aria-hidden="true">
        <Pawn color="red" /><Pawn color="teal" /><Pawn color="gold" />
      </div>
      <div className="words words--home">
        <h1 className="title">{strings.title}</h1>
        <p>{strings.intro}</p>
      </div>
      <div className="actions">
        {online ? <Refused outcome={outcome} strings={strings} /> : <p className="refused" role="status">{strings.offline}</p>}
        {left ? <button type="button" className="btn" onClick={() => onEnter(left)}>{strings.carryOn(left.code)}</button> : null}
        <button type="button" className={left ? 'btn btn--quiet' : 'btn'} disabled={busy} onClick={() => begin('phones')}>{strings.everyonesPhone}</button>
        <button type="button" className="btn btn--quiet" disabled={busy} onClick={() => begin('table')}>{strings.onePhone}</button>
        <div className="actions__row">
          <button type="button" className="link" onClick={() => setJoining(true)}>{strings.joinWithCode}</button>
          <button type="button" className="link" disabled={busy} onClick={() => begin('phones', true)}>{strings.thisIsTv}</button>
        </div>
        <p className="note">{strings.judgeNote}</p>
      </div>
    </div>
  )
}
