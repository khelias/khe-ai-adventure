import type { CSSProperties, ReactNode } from 'react'
import type { Color, JudgeId, Scene } from '../../proxy/game/types'
import layers from './layers.json'
import { picture, TALL } from './pictures'

export type Place = Scene | 'podium' | 'bets'
interface Spot { x: number; y: number; h: number; over: boolean }
// `spot` is one of the place's own; a pawn that belongs to none yet gives its own.
export interface Standing { id: string; color: Color; spot: number | Spot; label?: ReactNode }

interface Layout { front: boolean; spots: Spot[] }
const places = layers.places as Record<Place, Layout>
const percent = (share: number) => `${(share * 100).toFixed(2)}%`

const placeBox = {
  '--place-x': layers.place.x - 0.5,
  '--place-y': layers.place.y,
  '--place-w': layers.place.w,
  '--place-h': layers.place.h,
} as CSSProperties
const foot = `translate(${percent(-layers.pawn.x)}, ${percent(-layers.pawn.y)})`

export function Pawn({ color }: { color: Color }) {
  return <img className="pawn" src={picture(`pawn-${color}`)} alt="" draggable={false} />
}

// The lit table: a room with or without a judge's shadow on its wall, a place on the table and the
// pawns on it. Everything is measured from the screen's height, so the parts always meet.
export function Table({ judge = null, place, pawns = [], lost = false, children }: {
  judge?: JudgeId | null
  place?: Place | undefined
  pawns?: Standing[]
  // Dimmed: the plan did not work.
  lost?: boolean
  // Laid over the place, in shares of its picture.
  children?: ReactNode
}) {
  const at = place && places[place]
  const stand = (over: boolean) => at && pawns.map((pawn) => {
    const spot = typeof pawn.spot === 'number' ? at.spots[pawn.spot] : pawn.spot
    if (!spot || spot.over !== over) return null
    return (
      <span
        key={pawn.id}
        className="standing"
        style={{ transform: foot, left: percent(spot.x), top: percent(spot.y), height: percent(spot.h), zIndex: Math.round(spot.y * 100) }}
      >
        <Pawn color={pawn.color} />
        {pawn.label !== undefined ? <span className="standing__label">{pawn.label}</span> : null}
      </span>
    )
  })
  const room = judge ?? 'empty'
  return (
    <div className={lost ? 'table table--lost' : 'table'}>
      <picture key={room}>
        <source media={TALL} srcSet={picture(`room-tall-${room}`)} />
        <img className="table__room" src={picture(`room-wide-${room}`)} alt="" />
      </picture>
      {place && at ? (
        <div className="table__place" key={place} style={placeBox}>
          <img src={picture(place)} alt="" />
          <div className="table__pawns" aria-hidden="true">{stand(false)}</div>
          {at.front ? <img src={picture(`${place}-front`)} alt="" /> : null}
          <div className="table__pawns" aria-hidden="true">{stand(true)}</div>
          {children}
        </div>
      ) : null}
    </div>
  )
}
