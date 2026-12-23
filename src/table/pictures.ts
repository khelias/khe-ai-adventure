const files = import.meta.glob<string>('../assets/table/*.webp', { eager: true, query: '?url', import: 'default' })
export const picture = (name: string) => files[`../assets/table/${name}.webp`]

// The shape a phone held upright takes the tall room for.
export const TALL = '(max-aspect-ratio: 46/100)'

// Loaded and decoded ahead, so a judge does not come in after the light has changed. A scene is
// known only when its round starts, and the service worker keeps those.
const ready: HTMLImageElement[] = []
export function preload() {
  if (ready.length) return
  const shape = window.matchMedia(TALL).matches ? 'tall' : 'wide'
  for (const name of ['bets', 'podium', ...['empty', 'granny', 'pirate', 'official', 'child'].map((who) => `room-${shape}-${who}`)]) {
    const image = new Image()
    image.src = picture(name) ?? ''
    image.decode().catch(() => {})
    ready.push(image)
  }
}
