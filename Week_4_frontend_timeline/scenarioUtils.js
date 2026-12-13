/**
 * Scenario-only visual emphasis. This intentionally does not alter GNN outputs,
 * classify future events, or represent a verified time-based forecast.
 */
export function getNodeScenarioStyle(predictedDelayDays, horizonDays) {
  const delay = Number(predictedDelayDays)
  const hasPositiveDelay = Number.isFinite(delay) && delay > 0
  const multiplier = horizonDays / 30

  return {
    radius: hasPositiveDelay
      ? 6 + Math.min(3, delay * 0.12 * multiplier)
      : 6,
    strokeWidth: hasPositiveDelay ? 1 + 0.25 * multiplier : 1,
  }
}

export function getLinkScenarioStyle(source, target, delayById, horizonDays) {
  const sourceId = typeof source === 'object' ? source.id : source
  const targetId = typeof target === 'object' ? target.id : target
  const sourceDelay = Number(delayById.get(sourceId))
  const targetDelay = Number(delayById.get(targetId))
  const touchesPredictedDelay =
    (Number.isFinite(sourceDelay) && sourceDelay > 0) ||
    (Number.isFinite(targetDelay) && targetDelay > 0)

  const multiplier = horizonDays / 30
  return {
    opacity: touchesPredictedDelay ? 0.35 + 0.08 * multiplier : 0.28,
    width: touchesPredictedDelay ? 1.2 + 0.25 * multiplier : 1,
  }
}
