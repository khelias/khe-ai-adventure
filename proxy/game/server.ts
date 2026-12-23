import express, { type NextFunction, type Request, type Response } from 'express'
import { createAddresses, type AddressLimits } from './addresses.ts'
import { claudeJudge, type Asked } from './claude.ts'
import { writtenJudge, type Judge } from './judge.ts'
import { createRooms, type RoomsOptions } from './rooms.ts'
import { roomRoutes } from './routes.ts'
import { costOf, createSpending } from './spending.ts'

// Localhost lets `npm run dev`, `npm run preview` and the tests reach a local server.
const ORIGINS = /^(https:\/\/games\.khe\.ee|http:\/\/(localhost|127\.0\.0\.1):\d+)$/

function fromTheGame(req: Request, res: Response, next: NextFunction) {
  let from = req.get('origin')
  if (!from) {
    try { from = new URL(req.get('referer') ?? '').origin } catch { from = '' }
  }
  if (ORIGINS.test(from)) next()
  else res.status(403).json({ error: 'forbidden' })
}

export function createServer(judge: Judge, { perAddress, ...options }: Omit<RoomsOptions, 'judge'> & { perAddress?: AddressLimits } = {}) {
  const rooms = createRooms({ judge, ...options })
  const addresses = createAddresses(perAddress, options.dice?.now)
  const app = express()
  app.disable('x-powered-by')
  app.get('/healthz', (_req, res) => void res.json({ ok: true }))
  app.use('/rooms', fromTheGame, roomRoutes(rooms, addresses))
  app.use((err: { status?: number; message?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err)
    const status = err.status && err.status < 500 ? err.status : 500
    if (status === 500) console.error('room error', err.message)
    res.status(status).json({ error: 'bad' })
  })
  return { app, rooms }
}

if (import.meta.main) {
  const port = Number(process.env.PORT) || 3000
  const withAi = Boolean(process.env.ANTHROPIC_API_KEY)
  // The written judge lets every text through, so the public game does not run on it.
  if (!withAi && process.env.NODE_ENV === 'production') {
    console.error('proxy: error ANTHROPIC_API_KEY is not set, so nobody would read the texts')
    process.exit(1)
  }
  // Six players' game costs about seven cents (docs/model-strategy.md).
  const perDay = Number(process.env.JUDGE_DOLLARS_PER_DAY || 3)
  if (!(perDay >= 0)) throw new Error('JUDGE_DOLLARS_PER_DAY is not a number')
  const spending = createSpending(perDay)
  const onAsked = (asked: Asked) => {
    const cost = costOf(asked)
    spending.add(cost, asked.owner)
    const { what, model, ms, input, output, failed } = asked
    if (!failed) console.log(`judge ok: what=${what} model=${model} ms=${ms} in=${input} out=${output} cost=${cost.toFixed(5)}`)
  }
  const { app, rooms } = withAi
    ? createServer(claudeJudge({ onAsked, mayAsk: spending.left }), { open: (owner) => spending.left('verdict', owner) })
    : createServer(writtenJudge())
  const server = app.listen(port, () => console.log(`rooms listening on :${port}, judge ${withAi ? 'claude' : 'written'}`))
  // A deploy ends the rooms; the phones are told at once instead of finding a dead line.
  process.on('SIGTERM', () => {
    rooms.stop()
    server.close(() => process.exit(0))
  })
}
