import { useId, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { MAX_TEXT_LENGTH } from '../limits'
import type { Outcome } from '../room/connection'
import type { Room } from '../room/useRoom'
import { useSecondsLeft } from '../room/useSecondsLeft'
import { useTimeUp } from '../room/useTimeUp'
import type { Strings } from '../strings'

const ROUND = 2 * Math.PI * 27

function Ring({ until, lasts, strings }: { until: number; lasts: number; strings: Strings }) {
  const seconds = useSecondsLeft(until)
  return (
    <div className="timer" role="timer" aria-label={strings.seconds(seconds)}>
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r="27" />
        <circle className="timer__left" cx="30" cy="30" r="27" strokeDasharray={ROUND} strokeDashoffset={ROUND * (1 - Math.min(1, (seconds * 1000) / lasts))} />
      </svg>
      <span>{seconds}</span>
    </div>
  )
}

export function Timer({ room, strings }: { room: Room; strings: Strings }) {
  return room.until === null || room.lasts === null ? null : <Ring until={room.until} lasts={room.lasts} strings={strings} />
}

export function Cross() {
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
}

export function Refused({ outcome, strings }: { outcome: Outcome | 'noCode'; strings: Strings }) {
  const text = outcome && strings.refusals[outcome]
  return <p className="refused" role="alert">{text}</p>
}

// One text and its button. When the clock runs out, what is typed is sent as it is.
export function Say({ label, button, strings, until, first = '', rows = 3, children, onSend }: {
  label: string
  button: string
  strings: Strings
  until: number | null
  first?: string
  rows?: number
  children?: ReactNode
  onSend: (text: string) => Promise<Outcome>
}) {
  const [text, setText] = useState(first)
  const [outcome, setOutcome] = useState<Outcome>(null)
  const [busy, setBusy] = useState(false)
  const id = useId()

  const send = async () => {
    setBusy(true)
    const how = await onSend(text)
    setBusy(false)
    setOutcome(how)
  }
  useTimeUp(until, () => { if (text.trim() && !busy) void send() })

  return (
    <form className="say" onSubmit={(event: FormEvent) => { event.preventDefault(); void send() }}>
      <label htmlFor={id} className="unseen">{label}</label>
      <textarea
        id={id}
        rows={rows}
        style={{ '--rows': rows } as CSSProperties}
        value={text}
        maxLength={MAX_TEXT_LENGTH}
        enterKeyHint="done"
        onChange={(event) => { setText(event.target.value); setOutcome(null) }}
        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); if (text.trim() && !busy) event.currentTarget.form?.requestSubmit() } }}
      />
      {children}
      <Refused outcome={outcome} strings={strings} />
      <button type="submit" className="btn" disabled={busy || !text.trim()}>{button}</button>
    </form>
  )
}
