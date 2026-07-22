// Rule-based crop advisory engine (Phase 4).
//
// Turns a crop's growth stage + the 5-day forecast into a few actionable
// advisories, reusing the existing risk engine (assessActivityRisk) and growth
// stage logic (getGrowthStage). Deterministic and offline — no API key. The
// engine returns structured advisories with i18n message keys + raw values; the
// UI formats dates/labels in the active language. A future LLM layer could wrap
// this by enriching the same structured output.

import type { ActivityType, Crop, WeatherData } from '../types'
import { assessActivityRisk } from './riskEngine'
import { getGrowthStage, type GrowthStage } from './cropStatus'
import { formatDate } from './date'

export type AdvisoryLevel = 'good' | 'caution' | 'warning'

export interface Advisory {
  /** Stable id for React keys / de-duping. */
  id: string
  level: AdvisoryLevel
  /** i18n key under advisory.msg.* */
  messageKey: string
  /** Activity the advisory is about (for translating the action verb). */
  activityType?: ActivityType
  /** ISO (yyyy-mm-dd) of the relevant forecast day, if any. */
  dayIso?: string
  /** Rounded temperature, when the advisory is temperature-driven. */
  temp?: number
  /** Rain probability as a percentage, when rain-driven. */
  rainPct?: number
}

/** The activity each growth stage is most sensitive to this week. */
const STAGE_ACTIVITY: Record<GrowthStage, ActivityType> = {
  germination: 'IRRIGATE',
  vegetative: 'FERTILIZE',
  flowering: 'SPRAY',
  maturity: 'HARVEST',
}

const SEVERITY: Record<AdvisoryLevel, number> = { warning: 0, caution: 1, good: 2 }

/**
 * Produce up to three advisories for a crop given the forecast. Empty when there
 * is no forecast (e.g. the crop's window is beyond the ~5-day horizon).
 */
export function getCropAdvisories(
  crop: Crop,
  weather: WeatherData[],
  now: Date = new Date(),
): Advisory[] {
  if (!weather || weather.length === 0) return []

  const stage = getGrowthStage(crop, now)
  const activityType = STAGE_ACTIVITY[stage]
  const advisories: Advisory[] = []

  // 1) Best day for the stage-appropriate activity across the forecast window.
  const scored = weather.map((w) => ({ w, r: assessActivityRisk(activityType, w) }))
  const best = scored.reduce((a, b) => (b.r.riskScore < a.r.riskScore ? b : a))
  if (best.r.riskLevel === 'LOW') {
    advisories.push({
      id: 'window',
      level: 'good',
      messageKey: 'advisory.msg.goodWindow',
      activityType,
      dayIso: formatDate(best.w.date),
    })
  } else {
    advisories.push({
      id: 'noWindow',
      level: best.r.riskLevel === 'HIGH' ? 'warning' : 'caution',
      messageKey: 'advisory.msg.noGoodWindow',
      activityType,
    })
  }

  // 2) Heat warning — earliest day at/above 35°C.
  const hot = weather.find((w) => w.tempC >= 35)
  if (hot) {
    advisories.push({
      id: 'heat',
      level: 'warning',
      messageKey: 'advisory.msg.heat',
      dayIso: formatDate(hot.date),
      temp: hot.tempRounded,
    })
  }

  // 3) Heavy-rain caution — earliest day with high precipitation probability.
  const rain = weather.find((w) => w.precipitationProbability >= 0.7)
  if (rain) {
    advisories.push({
      id: 'rain',
      level: 'caution',
      messageKey: 'advisory.msg.rain',
      dayIso: formatDate(rain.date),
      rainPct: Math.round(rain.precipitationProbability * 100),
    })
  }

  return advisories.sort((a, b) => SEVERITY[a.level] - SEVERITY[b.level]).slice(0, 3)
}

/** MUI color name for an advisory level. */
export const advisoryColor = (level: AdvisoryLevel): 'success' | 'warning' | 'error' =>
  level === 'good' ? 'success' : level === 'caution' ? 'warning' : 'error'
