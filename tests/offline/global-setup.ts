import { execFileSync } from 'node:child_process'
import { BUILD_DIR } from './paths'

export default function globalSetup(): void {
  // Vite through node: npx is a `.cmd` shim on Windows, which cannot be spawned without a shell.
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', BUILD_DIR, '--emptyOutDir'], {
    stdio: 'inherit',
  })
}
