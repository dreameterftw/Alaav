import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { schemes as fetchSchemes } from '../api'
import { useT } from '../i18n/useT'
import { useAppContext } from '../state/AppContext'
import type { SchemeLookupRecord } from '../types'

function isHttpsUrl(value: string) {
  return /^https:\/\/\S+$/i.test(value)
}

export default function KitPage() {
  const t = useT()
  const { language, plan } = useAppContext()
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

  const documents = useMemo(() => {
    const unique = new Map<string, string>()
    for (const scheme of schemes) {
      for (const document of scheme.documents) {
        const label = document[language].trim()
        if (label) unique.set(label.toLocaleLowerCase(language), label)
      }
    }
    return [...unique.values()]
  }, [language, schemes])

  function shareOnWhatsApp() {
    const names = schemes.slice(0, 10).map((scheme) => `• ${scheme.name[language]}`)
    const more = schemes.length > 10
      ? `\n${t('kit.moreSchemes').replace('{count}', String(schemes.length - 10))}`
      : ''
    const summary = [
      t('kit.shareTitle'),
      ...names,
      more,
      `${t('kit.shareLinkLabel')}: ${window.location.origin}`,
    ].filter(Boolean).join('\n')
    window.open(`https://wa.me/?text=${encodeURIComponent(summary)}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <section className="flow-page kit-page">
      <div className="no-print">
        <p className="eyebrow">{t('kit.eyebrow')}</p>
        <div className="page-heading-row">
          <h1>{t('kit.title')}</h1>
          <div className="kit-actions">
            <button className="button button-primary" onClick={() => window.print()} type="button">
              {t('kit.print')}
            </button>
            <button
              className="button button-secondary"
              disabled={schemes.length === 0 || loading || error}
              onClick={shareOnWhatsApp}
              type="button"
            >
              {t('kit.share')}
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <p aria-live="polite" className="loading-message no-print">{t('kit.loading')}</p>
      ) : error ? (
        <div className="error-panel no-print" role="alert">
          <p>{t('kit.error')}</p>
          <button
            className="button button-primary"
            onClick={() => setAttempt((value) => value + 1)}
            type="button"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : schemes.length === 0 ? (
        <div className="empty-results no-print">
          <h2>{t('kit.emptyTitle')}</h2>
          <p>{t('kit.emptyBody')}</p>
          <Link className="button button-primary" to="/plan">{t('kit.goToPlan')}</Link>
        </div>
      ) : (
        <article className="printable-sheet">
          <header className="kit-print-header">
            <p className="eyebrow">{t('kit.eyebrow')}</p>
            <h1>{t('kit.title')}</h1>
            <p>{t('kit.date')}: {new Intl.DateTimeFormat(language === 'hi' ? 'hi-IN' : 'en-IN', {
              dateStyle: 'long',
            }).format(new Date())}</p>
          </header>

          <div className="disclaimer-banner banner">{t('results.disclaimer')}</div>
          <section aria-labelledby="kit-schemes-title" className="kit-section">
            <h2 id="kit-schemes-title">{t('kit.schemes')}</h2>
            <ol>
              {schemes.map((scheme) => (
                <li key={scheme.id}>{scheme.name[language]}</li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="kit-documents-title" className="kit-section">
            <h2 id="kit-documents-title">{t('kit.documents')}</h2>
            {documents.length > 0 ? (
              <ul>
                {documents.map((document) => <li key={document}>{document}</li>)}
              </ul>
            ) : (
              <p>{t('kit.documentsUnknown')}</p>
            )}
          </section>

          <section aria-labelledby="kit-apply-title" className="kit-section">
            <h2 id="kit-apply-title">{t('kit.whereToApply')}</h2>
            <ul>
              {schemes.map((scheme) => (
                <li key={scheme.id}>
                  <strong>{scheme.name[language]}:</strong> {scheme.whereToApply[language]}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="kit-sources-title" className="kit-section">
            <h2 id="kit-sources-title">{t('kit.sources')}</h2>
            <ul>
              {schemes.map((scheme) => (
                <li key={scheme.id}>
                  <strong>{scheme.name[language]}:</strong>{' '}
                  {isHttpsUrl(scheme.source_url)
                    ? <a href={scheme.source_url}>{scheme.source_url}</a>
                    : t('kit.sourceUnknown')}
                </li>
              ))}
            </ul>
          </section>
        </article>
      )}
    </section>
  )
}
