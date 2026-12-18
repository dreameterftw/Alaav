import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { schemes as fetchSchemes } from '../api'
import { useT } from '../i18n/useT'
import { useAppContext } from '../state/AppContext'
import type { PlanEntry, PlanStatus, SchemeLookupRecord } from '../types'

const STATUSES: PlanStatus[] = ['to_do', 'documents_ready', 'applied', 'received']
const STATUS_ICONS: Record<PlanStatus, string> = {
  to_do: '○',
  documents_ready: '✓',
  applied: '↗',
  received: '★',
}

function formatEstimatedValue(value: number, language: 'en' | 'hi') {
  return new Intl.NumberFormat(language === 'hi' ? 'hi-IN' : 'en-IN', {
    currency: 'INR',
    maximumFractionDigits: 0,
    style: 'currency',
  }).format(value)
}

export default function PlanPage() {
  const t = useT()
  const { language, plan, setPlan, results } = useAppContext()
  const [schemes, setSchemes] = useState<SchemeLookupRecord[]>([])
  const [loading, setLoading] = useState(plan.length > 0)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const idsKey = plan.map((entry) => entry.schemeId).join('|')

  useEffect(() => {
    const ids = idsKey ? idsKey.split('|') : []
    let active = true
    if (ids.length === 0) {
      setSchemes([])
      setLoading(false)
      setError(false)
      return
    }
    setLoading(true)
    setError(false)
    fetchSchemes(ids)
      .then((response) => {
        if (active) setSchemes(response.schemes)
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
  }, [attempt, idsKey])

  const schemeById = useMemo(
    () => new Map(schemes.map((scheme) => [scheme.id, scheme])),
    [schemes],
  )
  const impact = plan.reduce((total, entry) => {
    if (entry.status !== 'applied' && entry.status !== 'received') return total
    return total + (schemeById.get(entry.schemeId)?.estimatedAnnualValueINR ?? 0)
  }, 0)
  const savedIds = new Set(plan.map((entry) => entry.schemeId))
  const received = plan.some((entry) => entry.status === 'received')
  const resultItems = results
    ? [
      ...results.groups.doThisWeek,
      ...results.groups.doThisMonth,
      ...results.groups.maybe,
      ...results.groups.nearMiss,
    ]
    : []
  const nextSuggestion = received
    ? resultItems.find((item) => !savedIds.has(item.scheme.id))
    : undefined

  function updateEntry(
    schemeId: string,
    changes: Partial<Pick<PlanEntry, 'status' | 'docsDone' | 'deadline'>>,
  ) {
    setPlan(plan.map((entry) =>
      entry.schemeId === schemeId ? { ...entry, ...changes } : entry
    ))
  }

  function toggleDocument(entry: PlanEntry, index: number, checked: boolean) {
    const completed = new Set(entry.docsDone ?? [])
    if (checked) completed.add(index)
    else completed.delete(index)
    updateEntry(entry.schemeId, { docsDone: [...completed].sort((a, b) => a - b) })
  }

  return (
    <section className="flow-page plan-page">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">{t('plan.eyebrow')}</p>
          <h1>{t('plan.title')}</h1>
        </div>
        <nav aria-label={t('plan.toolsLabel')} className="plan-tools">
          <Link className="button button-secondary" to="/kit">{t('plan.openKit')}</Link>
          <Link className="button button-secondary" to="/circle">{t('plan.openCircle')}</Link>
        </nav>
      </div>
      {impact > 0 && (
        <p className="impact-counter" role="status">
          {t('plan.impact').replace('{amount}', formatEstimatedValue(impact, language))}
        </p>
      )}

      {loading ? (
        <p aria-live="polite" className="loading-message">{t('plan.loading')}</p>
      ) : error ? (
        <div className="error-panel" role="alert">
          <p>{t('plan.error')}</p>
          <button
            className="button button-primary"
            onClick={() => setAttempt((value) => value + 1)}
            type="button"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : plan.length === 0 ? (
        <div className="empty-results">
          <h2>{t('plan.emptyTitle')}</h2>
          <p>{t('plan.emptyBody')}</p>
          <Link className="button button-primary" to="/start">{t('plan.start')}</Link>
        </div>
      ) : (
        <div className="plan-list">
          {plan.map((entry) => {
            const scheme = schemeById.get(entry.schemeId)
            if (!scheme) {
              return (
                <article className="plan-card" key={entry.schemeId}>
                  <h2>{t('plan.missingScheme')}</h2>
                  <button
                    className="text-button"
                    onClick={() => setPlan(plan.filter((item) => item.schemeId !== entry.schemeId))}
                    type="button"
                  >
                    {t('plan.remove')}
                  </button>
                </article>
              )
            }
            const completed = new Set(entry.docsDone ?? [])
            return (
              <article className="plan-card" key={entry.schemeId}>
                <div className="plan-card-heading">
                  <h2>{scheme.name[language]}</h2>
                  <Link to={`/scheme/${encodeURIComponent(scheme.id)}`}>{t('plan.details')}</Link>
                </div>
                <p>{scheme.benefit[language]}</p>
                <label className="plan-field-label" htmlFor={`status-${scheme.id}`}>
                  {t('plan.statusLabel')}
                </label>
                <select
                  className="field-input plan-status"
                  id={`status-${scheme.id}`}
                  value={entry.status}
                  onChange={(event) => {
                    const status = STATUSES.find((candidate) => candidate === event.target.value)
                    if (status) updateEntry(scheme.id, { status })
                  }}
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {STATUS_ICONS[status]} {t(`plan.status.${status}`)}
                    </option>
                  ))}
                </select>

                {scheme.documents.length > 0 && (
                  <fieldset className="plan-documents">
                    <legend>{t('plan.documents')}</legend>
                    {scheme.documents.map((document, index) => (
                      <label className="plan-document" key={`${index}-${document.en}`}>
                        <input
                          checked={completed.has(index)}
                          onChange={(event) => toggleDocument(entry, index, event.target.checked)}
                          type="checkbox"
                        />
                        <span>{document[language]}</span>
                      </label>
                    ))}
                  </fieldset>
                )}

                <label className="plan-field-label" htmlFor={`deadline-${scheme.id}`}>
                  {t('plan.deadline')}
                </label>
                <input
                  className="field-input plan-deadline"
                  id={`deadline-${scheme.id}`}
                  type="date"
                  value={entry.deadline ?? ''}
                  onChange={(event) => updateEntry(
                    scheme.id,
                    event.target.value ? { deadline: event.target.value } : { deadline: undefined },
                  )}
                />

                {entry.status === 'documents_ready' && (
                  <p className="next-action">
                    <strong>{t('plan.nextApply')}:</strong> {scheme.whereToApply[language]}
                  </p>
                )}
                <button
                  className="text-button plan-remove"
                  onClick={() => setPlan(plan.filter((item) => item.schemeId !== scheme.id))}
                  type="button"
                >
                  {t('plan.remove')}
                </button>
              </article>
            )
          })}
        </div>
      )}

      {!loading && !error && nextSuggestion && (
        <aside className="next-benefit-card">
          <p className="eyebrow">{t('plan.nextBenefit')}</p>
          <h2>{nextSuggestion.scheme.name[language]}</h2>
          <p>{nextSuggestion.scheme.benefit[language]}</p>
          <Link className="button button-secondary" to={`/scheme/${encodeURIComponent(nextSuggestion.scheme.id)}`}>
            {t('plan.viewSuggestion')}
          </Link>
        </aside>
      )}
    </section>
  )
}
