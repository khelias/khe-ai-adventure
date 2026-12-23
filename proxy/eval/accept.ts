// Makes a finished run the one the game is held to.
//   npm run eval:accept <runs/.../run.json, or accepted.json after a change to the graders>
import { readFileSync, writeFileSync } from 'node:fs'
import { ACCEPTED, check, type Run } from './check.ts'
import { gradersHash } from './fingerprint.ts'
import { summarise, told } from './grade.ts'

const [from] = process.argv.slice(2)
if (!from) throw new Error('npm run eval:accept <run.json>')
const run = { ...(JSON.parse(readFileSync(from, 'utf8')) as Run), graders: gradersHash() }
const wrong = await check(run)
if (wrong.length) {
  console.log(`Not accepted:\n${wrong.map((one) => `- ${one}`).join('\n')}`)
  process.exitCode = 1
} else {
  const { answers, ...about } = run
  writeFileSync(ACCEPTED, `${JSON.stringify(about, null, 1).slice(0, -2)},\n "answers": [\n${answers.map((one) => `  ${JSON.stringify(one)}`).join(',\n')}\n ]\n}\n`)
  console.log(`Accepted: ${told(summarise(answers))}`)
}
