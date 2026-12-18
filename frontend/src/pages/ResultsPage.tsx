import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { evaluate, explain } from '../api'
import { playSpeech, stopPlayback } from '../features/audio'
import { getStateLabelKey } from '../features/indianStates'
import { EMPTY_PROFILE, useAppContext } from '../state/AppContext'
import { useT } from '../i18n/useT'
import type { TranslationKey } from '../i18n/useT'
import type {
  EvaluatedScheme,
  EligibilityResult,
  EvaluateGroups,
  Language,
  Profile,
  Scheme,
} from '../types'

const GROUPS: Array<{
  key: keyof EvaluateGroups
  titleKey: 'results.week' | 'results.month' | 'results.maybe' | 'results.nearMiss'
}> = [
  { key: 'doThisWeek', titleKey: 'results.week' },
  { key: 'doThisMonth', titleKey: 'results.month' },
  { key: 'maybe', titleKey: 'results.maybe' },
  { key: 'nearMiss', titleKey: 'results.nearMiss' },
]

function formatEstimatedValue(value: number, language: Language): string {
  return new Intl.NumberFormat(language === 'hi' ? 'hi-IN' : 'en-IN', {
    currency: 'INR',
    maximumFractionDigits: 0,
    style: 'currency',
  }).format(value)
}

function fallbackWhy(
  result: EligibilityResult,
  language: Language,
  translate: (key: TranslationKey) => string,
) {
  const passed = result.passed.map((label) => label[language]).join(', ')
  const missing = result.missing.map(({ label }) => label[language]).join(', ')
  if (passed && missing) {
    return translate('results.explainMixedFallback')
      .replace('{passed}', passed)
      .replace('{missing}', missing)
  }
  if (passed) return translate('results.explainFallback').replace('{items}', passed)
  if (missing) return translate('results.explainMissingFallback').replace('{items}', missing)
  return translate('results.explainNoPassed')
}

function speechText(scheme: Scheme, language: Language): string {
  return `${scheme.name[language]}. ${scheme.benefit[language]}`.slice(0, 300)
}

function SchemeCard({
  item,
  profile,
  language,
}: {
  item: EvaluatedScheme
  profile: Profile
  language: Language
}) {
  const t = useT()
  const { plan, setPlan } = useAppContext()
  const { scheme, result } = item
  const [expanded, setExpanded] = useState(false)
  const [explanation, setExplanation] = useState('')
  const [explanationLoading, setExplanationLoading] = useState(false)
  const [explanationFallback, setExplanationFallback] = useState(false)
  const [speechLoading, setSpeechLoading] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [speechError, setSpeechError] = useState('')
  const isSaved = plan.some((entry) => entry.schemeId === scheme.id)
  const passedSummary = result.passed.slice(0, 2).map((label) => label[language]).join(', ')
  const urgencyIcon = scheme.urgency === 'week' ? '⏱' : scheme.urgency === 'month' ? '◷' : '…'
  const urgencyLabel = t(`scheme.urgency.${scheme.urgency}`)
  const noPassedSummary = result.status === 'near_miss'
    ? t('results.noPassedNearMiss')
    : t('results.explainNoPassed')

  useEffect(() => {
    if (!expanded) return
    let active = true
    setExplanation('')
    setExplanationFallback(false)
    setExplanationLoading(true)
    explain(profile, scheme.id, language)
      .then((response) => {
        if (active) setExplanation(response.explanation || fallbackWhy(result, language, t))
      })
      .catch(() => {
        if (!active) return
        setExplanation(fallbackWhy(result, language, t))
        setExplanationFallback(true)
      })
      .finally(() => {
        if (active) setExplanationLoading(false)
      })
    return () => {
      active = false
    }
  }, [expanded, language, profile, result.passed, scheme.id, t])

  useEffect(() => () => stopPlayback(false), [])

  function saveToPlan() {
    if (isSaved) return
    setPlan([
      ...plan,
      { schemeId: scheme.id, status: 'to_do', savedAt: new Date().toISOString() },
    ])
  }

  async function toggleSpeech() {
    if (playing) {
      stopPlayback()
      return
    }
    setSpeechError('')
    setSpeechLoading(true)
    try {
      const started = await playSpeech(
        speechText(scheme, language),
        language,
        () => setPlaying(false),
        () => {
          setPlaying(false)
          setSpeechError(t('audio.unavailable'))
        },
      )
      if (started) setPlaying(true)
    } catch {
      setSpeechError(t('audio.unavailable'))
    } finally {
      setSpeechLoading(false)
    }
  }

  return (
    <article className="scheme-card">
      <div className="scheme-card-heading">
        <div>
          <h3>{scheme.name[language]}</h3>
          {!scheme.verified && <span className="verification-note">{t('scheme.unverified')}</span>}
        </div>
        <span className="urgency-tag">
          <span aria-hidden="true">{urgencyIcon}</span> {urgencyLabel}
        </span>
      </div>
      <p className="scheme-benefit">{scheme.benefit[language]}</p>
      {scheme.estimatedAnnualValueINR > 0 && (
        <p className="estimated-value">
          {t('results.estimatedValue')}: {formatEstimatedValue(scheme.estimatedAnnualValueINR, language)}
        </p>
      )}
      <p className="qualifying-rules">
        <strong>{t('results.whyQualify')}:</strong>{' '}
        {passedSummary || noPassedSummary}
      </p>
      <div className="scheme-card-actions">
        <button
          aria-label={`${playing ? t('audio.stop') : t('audio.listen')} ${scheme.name[language]}`}
          aria-pressed={playing}
          className="button button-secondary"
          disabled={speechLoading}
          onClick={toggleSpeech}
          type="button"
        >
          {speechLoading ? t('audio.loading') : playing ? t('audio.stop') : t('audio.listen')}
        </button>
        <button
          aria-pressed={isSaved}
          className="button button-secondary"
          disabled={isSaved}
          onClick={saveToPlan}
          type="button"
        >
          {isSaved ? t('plan.saved') : t('plan.save')}
        </button>
        <Link className="button button-link" to={`/scheme/${encodeURIComponent(scheme.id)}`}>
          {t('results.details')}
        </Link>
      </div>
      {speechError && <p className="form-message" role="status">{speechError}</p>}
      <button
        aria-expanded={expanded}
        className="text-button explanation-toggle"
        onClick={() => setExpanded((current) => !current)}
        type="button"
      >
        {expanded ? t('results.hideWhy') : t('results.showWhy')}
      </button>
      {expanded && (
        <div className="explanation-panel" aria-live="polite">
          {explanationLoading
            ? <p>{t('results.explanationLoading')}</p>
            : (
              <>
                <p>{explanation}</p>
                {explanationFallback && <small>{t('results.explanationFallbackNote')}</small>}
              </>
            )}
        </div>
      )}
    </article>
  )
}

export default function ResultsPage() {
  const t = useT()
  const { profile, results, setResults, language } = useAppContext()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const currentProfile = profile ?? EMPTY_PROFILE

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(false)
    evaluate(currentProfile)
      .then((response) => {
        if (active) setResults(response)
      })
      .catch(() => {
        if (active) setError(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [attempt, currentProfile, setResults])

  const groups = results?.groups
  const hasResults = groups
    ? GROUPS.some(({ key }) => groups[key].length > 0)
    : false
  const coverageState = profile?.state
  const coverageStateLabelKey = coverageState ? getStateLabelKey(coverageState) : undefined
  const localizedCoverageState = coverageStateLabelKey ? t(coverageStateLabelKey) : coverageState
  const coverageNotice = !loading && !error && results?.coverageNotice
    ? coverageState
      ? t('results.coverageNotice').replace('{state}', localizedCoverageState ?? coverageState)
      : t('results.coverageNoticeGeneric')
    : null

  return (
    <section aria-busy={loading} className="results-page flow-page">
      <div className="disclaimer-banner" role="note">{t('results.disclaimer')}</div>
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">{t('results.eyebrow')}</p>
          <h1>{t('results.title')}</h1>
        </div>
        <Link className="button button-secondary" to="/intake">{t('results.edit')}</Link>
      </div>
      {coverageNotice && <p className="coverage-notice" role="status">{coverageNotice}</p>}

      {loading ? (
        <p aria-live="polite" className="loading-message">{t('results.loading')}</p>
      ) : error ? (
        <div className="error-panel" role="alert">
          <p>{t('results.error')}</p>
          <button className="button button-primary" onClick={() => setAttempt((value) => value + 1)} type="button">
            {t('common.retry')}
          </button>
        </div>
      ) : !hasResults ? (
        <div className="empty-results">
          <h2>{t('results.emptyTitle')}</h2>
          <p>{t('results.emptyBody')}</p>
          <Link className="button button-primary" to="/intake">{t('results.edit')}</Link>
        </div>
      ) : groups ? (
        <div className="result-groups">
          {GROUPS.map(({ key, titleKey }) => {
            const items = groups[key]
            if (items.length === 0) return null
            return (
              <section aria-labelledby={`group-${key}`} className="result-group" key={key}>
                <h2 id={`group-${key}`}>{t(titleKey)}</h2>
                <div className="scheme-card-list">
                  {items.map((item) => (
                    <SchemeCard
                      item={item}
                      key={item.scheme.id}
                      language={language}
                      profile={currentProfile}
                    />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
