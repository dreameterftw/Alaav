import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { extract } from '../api'
import { STATE_OPTIONS } from '../features/indianStates'
import { isSpeechRecognitionSupported, startSpeechRecognition } from '../features/speech'
import { EMPTY_PROFILE, useAppContext } from '../state/AppContext'
import { useT } from '../i18n/useT'
import type { IncomeBand, Occupation, Profile } from '../types'

const STEPS = [
  'location',
  'age',
  'livesAlone',
  'householdSize',
  'occupation',
  'incomeBand',
  'hasRationCard',
  'isWidow',
  'hasDisability',
] as const

type ProfileField = keyof Profile

const PROFILE_FIELDS: ProfileField[] = [
  'state',
  'district',
  'age',
  'livesAlone',
  'householdSize',
  'occupation',
  'incomeBand',
  'hasRationCard',
  'isWidow',
  'hasDisability',
]

const INCOME_BANDS: IncomeBand[] = ['under_1L', '1_3L', 'above_3L']
const INCOME_BAND_SET = new Set<string>(INCOME_BANDS)
const OCCUPATIONS: Occupation[] = [
  'daily_wage',
  'farmer',
  'self_employed',
  'salaried',
  'homemaker',
  'retired',
  'unemployed',
  'other',
]
const OCCUPATION_SET = new Set<string>(OCCUPATIONS)

function isIncomeBand(value: string): value is IncomeBand {
  return INCOME_BAND_SET.has(value)
}

function isOccupation(value: string): value is Occupation {
  return OCCUPATION_SET.has(value)
}

function asPartialProfile(profile: Profile): Partial<Profile> {
  const partial: Partial<Profile> = {}
  for (const field of PROFILE_FIELDS) {
    const value = profile[field]
    if (value !== null) Object.assign(partial, { [field]: value })
  }
  return partial
}

function parseBoolean(value: string): boolean | null {
  if (value === 'true') return true
  if (value === 'false') return false
  return null
}

export default function IntakePage() {
  const t = useT()
  const navigate = useNavigate()
  const {
    language,
    profile,
    setProfile,
  } = useAppContext()
  const answers = profile ?? EMPTY_PROFILE
  const [stepIndex, setStepIndex] = useState(0)
  const [freeText, setFreeText] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState('')
  const [micError, setMicError] = useState(false)
  const [extractedDraft, setExtractedDraft] = useState<Partial<Profile> | null>(null)
  const [listening, setListening] = useState(false)
  const stopListeningRef = useRef<(() => void) | null>(null)
  const questionRef = useRef<HTMLHeadingElement>(null)
  const hasMountedRef = useRef(false)
  const step = STEPS[stepIndex]
  const speechSupported = isSpeechRecognitionSupported()
  const finalStep = stepIndex === STEPS.length - 1
  const progressText = t('intake.progress')
    .replace('{current}', String(stepIndex + 1))
    .replace('{total}', String(STEPS.length))

  useEffect(() => {
    if (hasMountedRef.current) questionRef.current?.focus()
    else hasMountedRef.current = true
  }, [stepIndex, extractedDraft !== null])

  useEffect(() => () => stopListeningRef.current?.(), [])

  function updateProfile<K extends ProfileField>(field: K, value: Profile[K]) {
    setProfile({ ...answers, [field]: value })
  }

  function clearCurrentAnswer() {
    if (step === 'location') {
      setProfile({ ...answers, state: null, district: null })
      return
    }
    updateProfile(step, null)
  }

  function nextStep() {
    if (finalStep) {
      navigate('/results')
      return
    }
    setStepIndex((current) => Math.min(current + 1, STEPS.length - 1))
  }

  function skipStep() {
    clearCurrentAnswer()
    if (finalStep) {
      navigate('/results')
      return
    }
    setStepIndex((current) => Math.min(current + 1, STEPS.length - 1))
  }

  function previousStep() {
    setStepIndex((current) => Math.max(current - 1, 0))
  }

  async function handleExtract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = freeText.trim()
    if (!text) return

    stopListeningRef.current?.()
    stopListeningRef.current = null
    setListening(false)
    setExtractError('')
    setExtracting(true)
    try {
      const response = await extract(text, language)
      setExtractedDraft(asPartialProfile(response.profile))
    } catch {
      setExtractError(t('intake.extractError'))
    } finally {
      setExtracting(false)
    }
  }

  function toggleListening() {
    setMicError(false)
    if (stopListeningRef.current) {
      stopListeningRef.current()
      stopListeningRef.current = null
      setListening(false)
      return
    }

    const stop = startSpeechRecognition(
      language,
      (transcript) => {
        setFreeText((current) => `${current}${current.trim() ? ' ' : ''}${transcript}`.slice(0, 600))
      },
      () => {
        stopListeningRef.current = null
        setListening(false)
      },
      () => setMicError(true),
    )
    if (stop) {
      stopListeningRef.current = stop
      setListening(true)
    } else {
      setMicError(true)
    }
  }

  function setDraftField<K extends ProfileField>(field: K, value: Profile[K]) {
    setExtractedDraft((current) => current ? { ...current, [field]: value } : current)
  }

  function removeDraftField(field: ProfileField) {
    setExtractedDraft((current) => {
      if (!current) return current
      const updated = { ...current }
      delete updated[field]
      return updated
    })
  }

  function confirmExtractedProfile(goToResults: boolean) {
    if (!extractedDraft) return
    setProfile({ ...answers, ...extractedDraft })
    setExtractedDraft(null)
    if (goToResults) navigate('/results')
  }

  function renderDraftEditor(field: ProfileField) {
    const value = extractedDraft?.[field]
    const label = t(`intake.field.${field}`)
    const selectClassName = 'field-input chip-editor'

    if (field === 'state') {
      return (
        <select
          aria-label={label}
          className={selectClassName}
          id={`draft-${field}`}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => setDraftField('state', event.target.value || null)}
        >
          <option value="">{t('intake.chooseState')}</option>
          {STATE_OPTIONS.map(({ value, labelKey }) => (
            <option key={value} value={value}>{t(labelKey)}</option>
          ))}
        </select>
      )
    }
    if (field === 'district') {
      return (
        <input
          aria-label={label}
          className="field-input chip-editor"
          id={`draft-${field}`}
          maxLength={100}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => setDraftField('district', event.target.value || null)}
        />
      )
    }
    if (field === 'age' || field === 'householdSize') {
      return (
        <input
          aria-label={label}
          className="field-input chip-editor"
          id={`draft-${field}`}
          max={field === 'age' ? 120 : 30}
          min={field === 'age' ? 0 : 1}
          type="number"
          value={typeof value === 'number' ? value : ''}
          onChange={(event) => {
            const number = event.target.value === '' ? null : Number(event.target.value)
            if (field === 'age') setDraftField('age', number)
            else setDraftField('householdSize', number)
          }}
        />
      )
    }
    if (field === 'incomeBand') {
      return (
        <select
          aria-label={label}
          className={selectClassName}
          id={`draft-${field}`}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => setDraftField(
            'incomeBand',
            isIncomeBand(event.target.value) ? event.target.value : null,
          )}
        >
          <option value="">{t('intake.notProvided')}</option>
          {INCOME_BANDS.map((band) => (
            <option key={band} value={band}>{t(`intake.income.${band}`)}</option>
          ))}
        </select>
      )
    }
    if (field === 'occupation') {
      return (
        <select
          aria-label={label}
          className={selectClassName}
          id={`draft-${field}`}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => setDraftField(
            'occupation',
            isOccupation(event.target.value) ? event.target.value : null,
          )}
        >
          <option value="">{t('intake.notProvided')}</option>
          {OCCUPATIONS.map((occupation) => (
            <option key={occupation} value={occupation}>{t(`intake.occupation.${occupation}`)}</option>
          ))}
        </select>
      )
    }

    const booleanValue = typeof value === 'boolean' ? String(value) : ''
    const booleanField =
      field === 'livesAlone' ||
      field === 'hasRationCard' ||
      field === 'isWidow' ||
      field === 'hasDisability'
    if (booleanField) {
      return (
        <select
          aria-label={label}
          className={selectClassName}
          id={`draft-${field}`}
          value={booleanValue}
          onChange={(event) => {
            const next = parseBoolean(event.target.value)
            if (field === 'livesAlone') setDraftField('livesAlone', next)
            if (field === 'hasRationCard') setDraftField('hasRationCard', next)
            if (field === 'isWidow') setDraftField('isWidow', next)
            if (field === 'hasDisability') setDraftField('hasDisability', next)
          }}
        >
          <option value="">{t('intake.notProvided')}</option>
          <option value="true">{t('common.yes')}</option>
          <option value="false">{t('common.no')}</option>
        </select>
      )
    }
    return null
  }

  function renderAnswerOptions(field: 'livesAlone' | 'hasRationCard' | 'isWidow' | 'hasDisability') {
    const value = answers[field]
    return (
      <div className="choice-grid choice-grid-two" role="group" aria-label={t(`intake.field.${field}`)}>
        {[true, false].map((choice) => (
          <button
            aria-pressed={value === choice}
            className="choice-button"
            key={String(choice)}
            onClick={() => updateProfile(field, choice)}
            type="button"
          >
            {choice ? t('common.yes') : t('common.no')}
          </button>
        ))}
      </div>
    )
  }

  function renderQuestion() {
    switch (step) {
      case 'location':
        return (
          <>
            <label className="field-label" htmlFor="state-select">{t('intake.field.state')}</label>
            <select
              className="field-input"
              id="state-select"
              value={answers.state ?? ''}
              onChange={(event) => updateProfile('state', event.target.value || null)}
            >
              <option value="">{t('intake.chooseState')}</option>
              {STATE_OPTIONS.map(({ value, labelKey }) => (
                <option key={value} value={value}>{t(labelKey)}</option>
              ))}
            </select>
            <label className="field-label" htmlFor="district-input">{t('intake.field.district')}</label>
            <input
              autoComplete="address-level2"
              className="field-input"
              id="district-input"
              maxLength={100}
              value={answers.district ?? ''}
              onChange={(event) => updateProfile('district', event.target.value || null)}
            />
          </>
        )
      case 'age':
        return (
          <>
            <label className="field-label" htmlFor="age-input">{t('intake.field.age')}</label>
            <input
              className="field-input age-input"
              id="age-input"
              inputMode="numeric"
              max={120}
              min={0}
              type="number"
              value={answers.age ?? ''}
              onChange={(event) => {
                const value = event.target.value === '' ? null : Number(event.target.value)
                updateProfile('age', value)
              }}
            />
          </>
        )
      case 'livesAlone':
        return renderAnswerOptions('livesAlone')
      case 'householdSize':
        return (
          <>
            <label className="field-label" htmlFor="household-size-input">{t('intake.field.householdSize')}</label>
            <input
              className="field-input age-input"
              id="household-size-input"
              inputMode="numeric"
              max={30}
              min={1}
              type="number"
              value={answers.householdSize ?? ''}
              onChange={(event) => {
                const value = event.target.value === '' ? null : Number(event.target.value)
                updateProfile('householdSize', value)
              }}
            />
          </>
        )
      case 'occupation':
        return (
          <div className="choice-grid" role="group" aria-label={t('intake.field.occupation')}>
            {OCCUPATIONS.map((occupation) => (
              <button
                aria-pressed={answers.occupation === occupation}
                className="choice-button"
                key={occupation}
                onClick={() => updateProfile('occupation', occupation)}
                type="button"
              >
                {t(`intake.occupation.${occupation}`)}
              </button>
            ))}
          </div>
        )
      case 'incomeBand':
        return (
          <>
            <p className="why-note">{t('intake.whyAsk')}</p>
            <div className="choice-grid" role="group" aria-label={t('intake.field.incomeBand')}>
              {INCOME_BANDS.map((band) => (
                <button
                  aria-pressed={answers.incomeBand === band}
                  className="choice-button"
                  key={band}
                  onClick={() => updateProfile('incomeBand', band)}
                  type="button"
                >
                  {t(`intake.income.${band}`)}
                </button>
              ))}
            </div>
          </>
        )
      case 'hasRationCard':
        return renderAnswerOptions('hasRationCard')
      case 'isWidow':
        return (
          <>
            <p className="why-note">{t('intake.whyAsk')}</p>
            {renderAnswerOptions('isWidow')}
          </>
        )
      case 'hasDisability':
        return (
          <>
            <p className="why-note">{t('intake.whyAsk')}</p>
            {renderAnswerOptions('hasDisability')}
          </>
        )
    }
  }

  function handleQuestionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    nextStep()
  }

  return (
    <section className="intake-page flow-page">
      <p className="eyebrow">{t('intake.eyebrow')}</p>
      <h1>{t('intake.title')}</h1>

      <section aria-labelledby="free-text-title" className="free-text-panel">
        <h2 id="free-text-title">{t('intake.freeTextTitle')}</h2>
        <p>{t('intake.freeTextDescription')}</p>
        <form className="free-text-form" onSubmit={handleExtract}>
          <label className="visually-hidden" htmlFor="free-text-input">{t('intake.freeTextLabel')}</label>
          <textarea
            id="free-text-input"
            maxLength={600}
            rows={3}
            value={freeText}
            onChange={(event) => setFreeText(event.target.value.slice(0, 600))}
          />
          <div className="free-text-actions">
            {speechSupported && (
              <button
                aria-label={listening ? t('intake.stopMic') : t('intake.startMic')}
                aria-pressed={listening}
                className="button button-secondary"
                onClick={toggleListening}
                type="button"
              >
                {listening ? t('intake.stopMic') : t('intake.startMic')}
              </button>
            )}
            <span className="character-count">{freeText.length}/600</span>
            <button className="button button-primary" disabled={extracting || !freeText.trim()} type="submit">
              {extracting ? t('intake.extracting') : t('intake.extractButton')}
            </button>
          </div>
          {micError && <p className="form-message" role="status">{t('intake.micError')}</p>}
          {extractError && <p className="form-message error-text" role="alert">{extractError}</p>}
        </form>
      </section>

      {extractedDraft !== null ? (
        <section aria-labelledby="confirm-extract-title" className="question-card">
          <p className="progress-label">{t('intake.confirmStep')}</p>
          <h2 id="confirm-extract-title" ref={questionRef} tabIndex={-1}>{t('intake.confirmTitle')}</h2>
          <p>{t('intake.confirmDescription')}</p>
          {PROFILE_FIELDS.some((field) => extractedDraft[field] !== undefined) ? (
            <ul className="editable-chip-list">
              {PROFILE_FIELDS.filter((field) => extractedDraft[field] !== undefined).map((field) => (
                <li className="editable-chip" key={field}>
                  <label className="chip-label" htmlFor={`draft-${field}`}>{t(`intake.field.${field}`)}</label>
                  {renderDraftEditor(field)}
                  <button
                    aria-label={`${t('intake.removeField')} ${t(`intake.field.${field}`)}`}
                    className="text-button remove-chip"
                    onClick={() => removeDraftField(field)}
                    type="button"
                  >
                    {t('intake.removeField')}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="form-message">{t('intake.noExtractedFields')}</p>
          )}
          <div className="form-actions">
            <button className="button button-secondary" onClick={() => setExtractedDraft(null)} type="button">
              {t('common.cancel')}
            </button>
            <button className="button button-secondary" onClick={() => confirmExtractedProfile(false)} type="button">
              {t('intake.confirmAndContinue')}
            </button>
            <button className="button button-primary" onClick={() => confirmExtractedProfile(true)} type="button">
              {t('intake.confirmAndResults')}
            </button>
          </div>
        </section>
      ) : (
        <section aria-labelledby="question-title" className="question-card">
          <div aria-live="polite" className="progress-row">
            <span className="progress-label">{progressText}</span>
            <span>{Math.round(((stepIndex + 1) / STEPS.length) * 100)}%</span>
          </div>
          <div
            aria-label={progressText}
            aria-valuemax={STEPS.length}
            aria-valuemin={1}
            aria-valuenow={stepIndex + 1}
            className="progress-track"
            role="progressbar"
          >
            <span style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }} />
          </div>
          <form onSubmit={handleQuestionSubmit}>
            <h2 id="question-title" ref={questionRef} tabIndex={-1}>{t(`intake.question.${step}`)}</h2>
            {renderQuestion()}
            <div className="form-actions question-actions">
              <button
                className="button button-secondary"
                disabled={stepIndex === 0}
                onClick={previousStep}
                type="button"
              >
                {t('common.back')}
              </button>
              <button className="text-button" onClick={skipStep} type="button">
                {t('intake.skip')}
              </button>
              <button className="button button-primary" type="submit">
                {finalStep ? t('intake.seeBenefits') : t('common.continue')}
              </button>
            </div>
          </form>
        </section>
      )}
      <p className="privacy-hint">{t('intake.privacyHint')}</p>
    </section>
  )
}
