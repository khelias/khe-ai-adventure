import { useEffect, useRef, useState } from 'react'
import { SiteFooter } from '@khelias/ui/react'
import { ROOMS, roomHref } from '@khelias/ui/rooms'
import type { Language } from '../proxy/game/types'
import { AppSiteHeader } from './components/AppSiteHeader'
import { hrefWithLanguage, keepUrlLanguage, loadInitialLanguage, persistLanguagePreference } from './i18n/language'
import { useRoom, type Room } from './room/useRoom'
import { Home } from './screens/Home'
import { Lobby, TvLobby } from './screens/Lobby'
import { Cross } from './screens/parts'
import { Play } from './screens/Play'
import { STRINGS, type Strings } from './strings'
import { preload } from './table/pictures'
import { Table } from './table/Table'
import { useBackGuard, useSheetBack } from './useBackGuard'
import { useOnline } from './useOnline'

const gamesRoom = ROOMS.find((room) => room.id === 'games')

function Leave({ open, strings, onStay, onLeave }: { open: boolean; strings: Strings; onStay: () => void; onLeave: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useSheetBack(open, onStay)
  useEffect(() => {
    if (open) dialog.current?.showModal()
    else dialog.current?.close()
  }, [open])
  return (
    <dialog ref={dialog} className="leave" aria-labelledby="leave-title" onClose={onStay} onClick={(event) => { if (event.target === dialog.current) onStay() }}>
      <div>
        <h2 id="leave-title">{strings.leaveSure}</h2>
        <button type="button" className="btn" onClick={onStay}>{strings.stay}</button>
        <button type="button" className="btn btn--quiet" onClick={onLeave}>{strings.leaveGame}</button>
      </div>
    </dialog>
  )
}

function InRoom({ room, tv, strings, onEnter, onLeave }: {
  room: Room
  // Shown as on a TV: big, and with nothing to press.
  tv: boolean
  strings: Strings
  onEnter: (place: Room['place']) => void
  onLeave: () => void
}) {
  const [leaving, setLeaving] = useState(false)
  const { view, link, place } = room
  const gone = link === 'gone'
  useEffect(preload, [])
  useBackGuard(!gone, () => setLeaving(true))

  if (gone) {
    return (
      <div className="screen">
        <Table />
        <div className="words"><h1>{strings.gone}</h1><p>{strings.goneNote}</p></div>
        <div className="actions"><button type="button" className="btn" onClick={onLeave}>{strings.home}</button></div>
      </div>
    )
  }
  // In the lobby the places are given up too; in a game the others play on around them.
  const getUp = () => {
    if (view?.phase === 'lobby') for (const { id } of view.mine) void room.send({ type: 'leave', player: id })
    onLeave()
  }
  const outside = view && !tv && view.phase !== 'lobby' && view.mine.length === 0
  return (
    <>
      {!view ? <div className="screen"><Table /></div>
        : outside ? (
          <div className="screen">
            <Table />
            <div className="words"><h1>{strings.alreadyOn}</h1></div>
            <div className="actions"><button type="button" className="btn" onClick={() => onEnter({ ...place, watches: true })}>{strings.watch}</button></div>
          </div>
        )
        : view.phase !== 'lobby' ? <Play room={room} view={view} strings={strings} tv={tv} />
        : tv ? <TvLobby view={view} strings={strings} />
        : <Lobby room={room} view={view} strings={strings} onWatch={() => onEnter({ ...place, tv: true })} />}
      <button type="button" className="leave-button" aria-label={strings.leaveGame} onClick={() => setLeaving(true)}>
        <Cross />
      </button>
      {link === 'lost' ? <p className="lost-line" role="status">{strings.reconnecting}</p> : null}
      <Leave open={leaving} strings={strings} onStay={() => setLeaving(false)} onLeave={getUp} />
    </>
  )
}

export default function App() {
  const [language, setLanguage] = useState<Language>(loadInitialLanguage)
  const online = useOnline()
  const { room, enter, leave } = useRoom()
  // A room speaks the language it was started in, on every screen.
  const spoken = room?.view?.language ?? language
  const strings = STRINGS[spoken]

  useEffect(() => { document.documentElement.lang = spoken }, [spoken])
  useEffect(() => { document.title = `${strings.appTitle} | KHE Games` }, [strings])
  useEffect(() => {
    const onPopState = () => keepUrlLanguage(language)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [language])

  if (room) {
    const { place, view } = room
    const tv = place.tv || Boolean(place.watches && view && view.phase !== 'lobby' && view.mine.length === 0)
    return <main className={tv ? 'app app--room app--tv' : 'app app--room'}><InRoom key={place.key} room={room} tv={tv} strings={strings} onEnter={enter} onLeave={leave} /></main>
  }

  return (
    <div className="app app--home">
      <AppSiteHeader language={language} onLanguageChange={(next) => { persistLanguagePreference(next); setLanguage(next) }} />
      <main><Home language={language} strings={strings} online={online} onEnter={enter} /></main>
      <SiteFooter
        label={strings.footer.label}
        home={{ label: 'KHE.ee', href: roomHref('home', language) }}
        links={[
          { label: gamesRoom?.name[language] ?? 'KHE Games', href: roomHref('games', language) },
          { label: 'GitHub', href: 'https://github.com/khelias/khe-ai-adventure', icon: 'github' },
          { label: 'LinkedIn', href: 'https://www.linkedin.com/in/kaido-henrik-elias/', icon: 'linkedin' },
          { label: strings.footer.privacy, href: hrefWithLanguage('/privacy', language) },
        ]}
        lines={[{ text: strings.footer.hosting }]}
      />
    </div>
  )
}
