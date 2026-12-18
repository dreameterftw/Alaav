import { useEffect, useMemo, useState } from 'react'
import { schemes as fetchSchemes } from '../api'
import { decodePlan, encodePlan, type SharedPlanItem } from '../features/circle'
import { useT } from '../i18n/useT'
import { useAppContext } from '../state/AppContext'
import type { PlanStatus, SchemeLookupRecord } from '../types'

const STATUS_ICONS: Record<PlanStatus, string> = {
  to_do: '○',
  documents_ready: '✓',
  applied: '↗',
  received: '★',
}

function isPlanHash(): boolean {
  return window.location.hash.startsWith('#plan=')
}

export default function CirclePage() {
  const t = useT()
  const { language, plan } = useAppContext()
  const [shareUrl, setShareUrl] = useState('')
  const [copyMessage, setCopyMessage] = useState('')
  const [sharedItems, setSharedItems] = useState<SharedPlanItem[] | null>(null)
  const [invalidLink, setInvalidLink] = useState(false)
  const [sharedSchemes, setSharedSchemes] = useState<SchemeLookupRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const sharedIdsKey = sharedItems?.map((item) => item.id).join('|') ?? null
  const schemeById = useMemo(
    () => new Map(sharedSchemes.map((scheme) => [scheme.id, scheme])),
    [sharedSchemes],
  )

  useEffect(() => {
    function readSharedLink() {
      if (!isPlanHash()) {
        setSharedItems(null)
        setInvalidLink(false)
        return
      }
      const token = window.location.hash.slice('#plan='.length)
      const decoded = decodePlan(token)
      setInvalidLink(decoded === null)
      setSharedItems(decoded)
    }

    readSharedLink()
    window.addEventListener('hashchange', readSharedLink)
    return () => window.removeEventListener('hashchange', readSharedLink)
  }, [])

  useEffect(() => {
    if (sharedItems === null || sharedItems.length === 0) {
      setSharedSchemes([])
      setLoading(false)
      return
    }
    const ids = sharedIdsKey ? sharedIdsKey.split('|') : []
    let active = true
    setLoading(true)
    setLoadError(false)
    fetchSchemes(ids)
      .then((response) => {
        if (active) setSharedSchemes(response.schemes)
      })
      .catch(() => {
        if (active) setLoadError(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [attempt, sharedIdsKey, sharedItems])

  function createLink() {
    const token = encodePlan(plan.slice(0, 30).map(({ schemeId, status }) => ({
      id: schemeId,
      status,
    })))
    setShareUrl(`${window.location.origin}${window.location.pathname}#plan=${token}`)
    setCopyMessage('')
  }

  async function copyLink() {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopyMessage(t('circle.copied'))
    } catch {
      setCopyMessage(t('circle.copyFallback'))
    }
  }

  const whatsappUrl = shareUrl
    ? `https://wa.me/?text=${encodeURIComponent(`${t('circle.shareText')} ${shareUrl}`)}`
    : ''

  if (sharedItems !== null || invalidLink) {
    const visibleItems = sharedItems?.flatMap((item) => {
      const scheme = schemeById.get(item.id)
      return scheme ? [{ item, scheme }] : []
    }) ?? []

    return (
      <section className="flow-page circle-page">
        <p className="eyebrow">{t('circle.eyebrow')}</p>
        <h1>{t('circle.sharedTitle')}</h1>
        {invalidLink ? (
          <div className="empty-results" role="status">
            <h2>{t('circle.invalidTitle')}</h2>
            <p>{t('circle.invalidBody')}</p>
          </div>
        ) : (
          <>
            <p className="circle-privacy-note">{t('circle.privacyNote')}</p>
            {loading ? (
              <p aria-live="polite" className="loading-message">{t('circle.loading')}</p>
            ) : loadError ? (
              <div className="error-panel" role="alert">
                <p>{t('circle.error')}</p>
                <button
                  className="button button-primary"
                  onClick={() => setAttempt((value) => value + 1)}
                  type="button"
                >
                  {t('common.retry')}
                </button>
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="empty-results">
                <h2>{t('circle.noSchemes')}</h2>
                <p>{t('circle.noSchemesBody')}</p>
              </div>
            ) : (
              <div className="circle-list">
                {visibleItems.map(({ item, scheme }, index) => (
                  <article className="circle-card" key={`${item.id}-${index}`}>
                    <h2>{scheme.name[language]}</h2>
                    <p className="circle-status">
                      <span aria-hidden="true">{STATUS_ICONS[item.status]}</span>{' '}
                      {t(`plan.status.${item.status}`)}
                    </p>
                    <p>{scheme.benefit[language]}</p>
                    <p className="circle-nudge">
                      <strong>{t('circle.nudgeLabel')}:</strong> {t(`circle.nudge.${item.status}`)}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    )
  }

  return (
    <section className="flow-page circle-page">
      <p className="eyebrow">{t('circle.eyebrow')}</p>
      <h1>{t('circle.title')}</h1>
      <p className="page-intro">{t('circle.description')}</p>
      <p className="circle-privacy-note">{t('circle.privacyNote')}</p>
      {plan.length === 0 ? (
        <div className="empty-results">
          <h2>{t('circle.emptyTitle')}</h2>
          <p>{t('circle.emptyBody')}</p>
        </div>
      ) : (
        <div className="circle-share-panel">
          <button className="button button-primary" onClick={createLink} type="button">
            {t('circle.createLink')}
          </button>
          {plan.length > 30 && <p role="status">{t('circle.limitNotice')}</p>}
          {shareUrl && (
            <div className="circle-link-result">
              <label className="plan-field-label" htmlFor="circle-share-url">{t('circle.linkLabel')}</label>
              <input
                className="field-input"
                id="circle-share-url"
                readOnly
                value={shareUrl}
                onFocus={(event) => event.currentTarget.select()}
              />
              <div className="form-actions">
                <button className="button button-secondary" onClick={copyLink} type="button">
                  {t('circle.copyLink')}
                </button>
                <a className="button button-secondary" href={whatsappUrl} rel="noopener noreferrer" target="_blank">
                  {t('circle.shareWhatsApp')}
                </a>
              </div>
              {copyMessage && <p role="status">{copyMessage}</p>}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
