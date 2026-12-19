import { useEffect, useMemo, useState } from 'react'
import { catalog } from '../api'
import { getStateLabelKey } from '../features/indianStates'
import type { SchemeCatalogRecord } from '../types'
import { useT } from '../i18n/useT'
import { useAppContext } from '../state/AppContext'

type CoverageFilter = 'all' | 'national' | 'state'

export default function HowWeDecidePage() {
  const t = useT()
  const { language } = useAppContext()
  const [schemes, setSchemes] = useState<SchemeCatalogRecord[] | null>(null)
  const [search, setSearch] = useState('')
  const [coverage, setCoverage] = useState<CoverageFilter>('all')
  const [hasError, setHasError] = useState(false)
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    let active = true
    setSchemes(null)
    setHasError(false)
    catalog()
      .then((response) => {
        if (active) setSchemes(response.schemes)
      })
      .catch(() => {
        if (active) setHasError(true)
      })
    return () => { active = false }
  }, [retryToken])

  const visibleSchemes = useMemo(() => {
    if (!schemes) return []
    const query = search.trim().toLocaleLowerCase(language)
    return schemes.filter((scheme) => {
      const matchesName = scheme.name[language].toLocaleLowerCase(language).includes(query)
      const matchesCoverage = coverage === 'all' || scheme.coverage.level === coverage
      return matchesName && matchesCoverage
    })
  }, [coverage, language, schemes, search])

  return (
    <section className="how-decide-page">
      <p className="eyebrow">{t('how.eyebrow')}</p>
      <h1>{t('how.title')}</h1>
      <p className="page-intro">{t('how.intro')}</p>
      <p className="how-explanation">{t('how.aiExplanation')}</p>

      <div className="how-filters">
        <label>
          <span>{t('how.searchLabel')}</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('how.searchPlaceholder')}
          />
        </label>
        <label>
          <span>{t('how.coverageLabel')}</span>
          <select
            value={coverage}
            onChange={(event) => setCoverage(event.target.value as CoverageFilter)}
          >
            <option value="all">{t('how.coverageAll')}</option>
            <option value="national">{t('how.coverageNational')}</option>
            <option value="state">{t('how.coverageState')}</option>
          </select>
        </label>
      </div>

      {schemes === null && !hasError && (
        <p role="status">{t('how.loading')}</p>
      )}
      {hasError && (
        <div className="error-message" role="alert">
          <p>{t('how.error')}</p>
          <button type="button" onClick={() => setRetryToken((current) => current + 1)}>
            {t('how.retry')}
          </button>
        </div>
      )}
      {schemes !== null && visibleSchemes.length === 0 && (
        <p role="status">{t('how.empty')}</p>
      )}

      <div className="how-scheme-list">
        {visibleSchemes.map((scheme) => (
          <article className="how-scheme-card" key={scheme.id}>
            <h2>{scheme.name[language]}</h2>
            <p>{scheme.benefit[language]}</p>
            <p className="how-coverage">
              <strong>{t('how.coverageLabel')}:</strong>{' '}
              {scheme.coverage.level === 'national'
                ? t('how.coverageNational')
                : `${t('how.coverageState')}: ${scheme.coverage.states.map((state) => {
                  const labelKey = getStateLabelKey(state)
                  return labelKey ? t(labelKey) : state
                }).join(', ')}`}
            </p>
            <h3>{t('how.rulesTitle')}</h3>
            {scheme.rules.length
              ? (
                <ul>
                  {scheme.rules.map((rule, index) => (
                    <li key={`${rule.field}-${index}`}>
                      <span>{rule.label[language]}</span>
                      <span className={rule.fixable ? 'rule-fixable' : 'rule-fixed'}>
                        {rule.fixable ? t('how.mayBeChangeable') : t('how.notMarkedChangeable')}
                      </span>
                    </li>
                  ))}
                </ul>
              )
              : <p>{t('how.noRules')}</p>}
            <p className="how-fixable-note">{t('how.fixableMeaning')}</p>
            <dl className="how-source">
              <div>
                <dt>{t('how.lastVerified')}</dt>
                <dd>{scheme.last_verified || t('scheme.notVerified')}</dd>
              </div>
              <div>
                <dt>{t('how.source')}</dt>
                <dd>
                  <a href={scheme.source_url} target="_blank" rel="noopener noreferrer">
                    {t('how.openSource')}
                  </a>
                </dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </section>
  )
}
