import { loadMealPlanTags, loadVnFood } from '../../app/foodData'
import type { MealPlanOptions, VnMealPlan } from '../../engine/vnMealPlanner'
import type { PlanAnswer, PlanRequest } from './planWorker'

export class NoPlanError extends Error {}

/** Searches in a worker of its own; aborting stops it at once. */
export async function planDay(options: MealPlanOptions, signal: AbortSignal): Promise<VnMealPlan> {
  const [data, tags] = await Promise.all([loadVnFood(), loadMealPlanTags()])
  signal.throwIfAborted()
  const worker = new Worker(new URL('./planWorker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise<VnMealPlan>((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      worker.onerror = (event) => reject(new Error(event.message || 'The planner stopped'))
      worker.onmessage = ({ data: answer }: MessageEvent<PlanAnswer>) => {
        if ('plan' in answer) resolve(answer.plan)
        else reject(answer.failed === 'unavailable' ? new NoPlanError(answer.message) : new Error(answer.message))
      }
      worker.postMessage({ data, tags, options } satisfies PlanRequest)
    })
  } finally {
    worker.terminate()
  }
}
