// Bakes the named springs into CSS `linear()` tokens. Run: pnpm --filter lovely-alert gen:springs
import { writeFileSync } from 'node:fs'
import { springTokensCss } from '../src/motion/spring.ts'

const target = new URL('../src/styles/springs.css', import.meta.url)
writeFileSync(target, springTokensCss())
console.log(`wrote ${target.pathname}`)
