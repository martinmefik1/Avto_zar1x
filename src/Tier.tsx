import { ProMark, LiteMark, GoMark } from './BrandIcons.tsx'
import { Verified } from './Driver.tsx'
import type { Plan } from '../shared/model.ts'
export const labelPlan = (tier: Plan) => (tier === 'Lite' ? 'Лайт' : tier)
export const paidTier = (v: string) => (v === 'lite' ? 'Lite' : v === 'go' ? 'Go' : 'Pro')
export function TierIcon({ level, size = 16 }: { level: Plan | 'OWNER'; size?: number }) {
  if (level === 'Free') return null
  if (level === 'OWNER') return <Verified size={size}/>
  const Icon = { Pro: ProMark, Go: GoMark, Lite: LiteMark }[level]
  return <Icon size={size} strokeWidth={2.25} aria-hidden="true" />
}
export const quota: Record<Plan, number> = { Free: 1, Lite: 3, Go: 5, Pro: Infinity }
