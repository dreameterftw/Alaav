import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { evaluate } from '../api'
import { playSpeech, stopPlayback } from '../features/audio'
import { EMPTY_PROFILE, useAppContext } from '../state/AppContext'
import { useT } from '../i18n/useT'
import type { EligibilityResult, EvaluateGroups, EvaluatedScheme, Language, Scheme, SchemeRule } from '../types'

type RuleStatus = 'pass' | 'fail' | 'unknown'

function sameLabel(left: { en: string; hi: string }, right: { en: string; hi: string }) {
  return left.en === right.en && left.hi === right.hi
}

function statusForRule(rule: SchemeRule, result: EligibilityResult): RuleStatus {
  if (result.passed.some((label) => sameLabel(label, rule.label))) return 'pass'
  const missing = result.missing.find((item) => sameLabel(item.label, rule.label))
  return missing?.kind ?? 'unknown'
}

function findEvaluatedScheme(groups: EvaluateGroups | null, id: string | undefined) {
  if (!groups || !id) return null
  const groupKeys: Array<keyof EvaluateGroups> = ['doThisWeek', 'doThisMonth', 'maybe', 'nearMiss']
  for (const key of groupKeys) {
    const items: EvaluatedScheme[] = groups[key]
    const found = items.find((item) => item.scheme.id === id)
    if (found) return found
  }
  return null
}

function speechText(scheme: Scheme, language: Language) {
  return `${scheme.name[language]}. ${scheme.benefit[language]}`.slice(0, 300)
}

export default function SchemePage() {
  const t = useT()
  const { id } = useParams()
  const { language, profile, results, setResults, plan, setPlan } = useAppContext()
  const [loading, setLoading] = useState(results === null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [speechLoading, setSpeechLoading] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [speechError, setSpeechError] = useState('')
  const currentProfile = profile ?? EMPTY_PROFILE

  useEffect(() => {
    if (results !== null) {
      setLoading(false)
      return
    }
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
  }, [attempt, currentProfile, results, setResults])

  useEffect(() => () => stopPlayback(false), [])

  const item = findEvaluatedScheme(results?.groups ?? null, id)
  const scheme = item?.scheme
  const result = item?.result
  const saved = scheme ? plan.some((entry) => entry.schemeId === scheme.id) : false
  const sourceIsValid = Boolean(scheme?.source_url && /^https:\/\/\S+$/i.test(scheme.source_url))
  const verifiedDate = scheme && /^\d{4}-\d{2}-\d{2}$/.test(scheme.last_verified)
    ? new Date(`${scheme.last_verified}T00:00:00Z`)
    : null
  const ruleLabels = (status: RuleStatus) => {
    if (!scheme || !result) return []
    return scheme.rules
      .filter((rule) => statusForRule(rule, result) === status)
      .map((rule) => rule.label[language])
  }

  function saveToPlan() {
    if (!scheme || saved) return
    setPlan([
      ...plan,
      { schemeId: scheme.id, status: 'to_do', savedAt: new Date().toISOString() },
    ])
  }

  async function toggleSpeech() {
    if (!scheme) return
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

  if (loading) {
    return <p aria-live="polite" className="loading-message flow-page">{t('scheme.loading')}</p>
  }
  if (error) {
    return (
      <section className="flow-page error-panel" role="alert">
        <p>{t('scheme.error')}</p>
        <button className="button button-primary" onClick={() => setAttempt((value) => value + 1)} type="button">
          {t('common.retry')}
        </button>
      </section>
    )
  }
  if (!scheme || !result) {
    return (
      <section className="flow-page not-found-panel">
        <p className="eyebrow">{t('errors.notFound')}</p>
        <h1>{t('scheme.notFoundTitle')}</h1>
        <p>{t('scheme.notFoundBody')}</p>
        <Link className="button button-primary" to="/results">{t('scheme.backToResults')}</Link>
      </section>
    )
  }

  const failedRules = ruleLabels('fail')
  const unknownRules = ruleLabels('unknown')
  const statusText = {
    pass: t('scheme.rulePass'),
    fail: t('scheme.ruleFail'),
    unknown: t('scheme.ruleUnknown'),
  }
  const statusIcon = { pass: '✓', fail: '!', unknown: '?' }

  return (
    <article className="scheme-detail flow-page">
      <div className="disclaimer-banner" role="note">{t('results.disclaimer')}</div>
      <Link className="back-link" to="/results">{t('scheme.backToResults')}</Link>
      <p className="eyebrow">{t('scheme.eyebrow')}</p>
      <h1>{scheme.name[language]}</h1>
      {!scheme.verified && <p className="verification-note">{t('scheme.unverified')}</p>}
      <p className="scheme-benefit detail-benefit">{scheme.benefit[language]}</p>

      <section aria-labelledby="eligibility-title" className="detail-section">
        <h2 id="eligibility-title">{t('scheme.eligibilityTitle')}</h2>
        {scheme.rules.length > 0 ? (
          <ul className="rule-list">
            {scheme.rules.map((rule, index) => {
              const status = statusForRule(rule, result)
              return (
                <li className={`rule-item rule-${status}`} key={`${rule.field}-${index}`}>
                  <span aria-hidden="true" className="rule-icon">{statusIcon[status]}</span>
                  <span className="rule-status">{statusText[status]}</span>
                  <span>{rule.label[language]}</span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p>{t('scheme.noRules')}</p>
        )}
      </section>

      {result.status === 'near_miss' && failedRules.length > 0 && (
        <section aria-labelledby="why-not-title" className="why-not-panel">
          <h2 id="why-not-title">{t('scheme.whyNot')}</h2>
          <p>{t('scheme.nearMissIntro')}</p>
          <ul>
            {failedRules.map((label) => <li key={label}>{label}</li>)}
          </ul>
          {scheme.documents[0] && (
            <p><strong>{t('scheme.whatToDo')}:</strong> {scheme.documents[0][language]}</p>
          )}
          <p><strong>{t('scheme.whereToAsk')}:</strong> {scheme.whereToApply[language]}</p>
        </section>
      )}

      {unknownRules.length > 0 && (
        <p className="unknown-note">
          <strong>{t('scheme.unknownInfo')}:</strong> {unknownRules.join(', ')}
        </p>
      )}

      <section aria-labelledby="documents-title" className="detail-section">
        <h2 id="documents-title">{t('scheme.documents')}</h2>
        {scheme.documents.length > 0 ? (
          <ul className="detail-list">
            {scheme.documents.map((document, index) => <li key={`${document.en}-${index}`}>{document[language]}</li>)}
          </ul>
        ) : (
          <p>{t('scheme.documentsUnknown')}</p>
        )}
      </section>

      <section aria-labelledby="where-title" className="detail-section">
        <h2 id="where-title">{t('scheme.whereToApply')}</h2>
        <p>{scheme.whereToApply[language]}</p>
      </section>

      <section className="source-details">
        {sourceIsValid ? (
          <p>
            <strong>{t('scheme.officialSource')}:</strong>{' '}
            <a href={scheme.source_url} rel="noopener noreferrer" target="_blank">{t('scheme.openSource')}</a>
          </p>
        ) : (
          <p>{t('scheme.sourcePending')}</p>
        )}
        <p>
          <strong>{t('scheme.lastVerified')}:</strong>{' '}
          {verifiedDate
            ? new Intl.DateTimeFormat(language === 'hi' ? 'hi-IN' : 'en-IN', {
              dateStyle: 'long',
              timeZone: 'UTC',
            }).format(verifiedDate)
            : t('scheme.notVerified')}
        </p>
      </section>

      <div className="scheme-card-actions detail-actions">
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
          aria-pressed={saved}
          className="button button-secondary"
          disabled={saved}
          onClick={saveToPlan}
          type="button"
        >
          {saved ? t('plan.saved') : t('plan.save')}
        </button>
      </div>
      {speechError && <p className="form-message" role="status">{speechError}</p>}
    </article>
  )
}
