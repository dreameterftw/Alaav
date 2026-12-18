import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  isEvaluateResponse,
  type EvaluateResponse,
  type Language,
  type PlanEntry,
  type PlanStatus,
  type Profile,
} from '../types'

const STORAGE_KEY = 'alaav:v1'
const EMPTY_PROFILE: Profile = {
  age: null,
  state: null,
  district: null,
  livesAlone: null,
  householdSize: null,
  incomeBand: null,
  occupation: null,
  hasRationCard: null,
  isWidow: null,
  hasDisability: null,
}

interface StoredState {
  version: 1
  language: Language
  largeText: boolean
  highContrast: boolean
  profile: Profile | null
  results: EvaluateResponse | null
  plan: PlanEntry[]
}

interface LoadedState {
  state: StoredState
  storageAvailable: boolean
}

interface AppContextValue extends StoredState {
  storageAvailable: boolean
  setLanguage: (language: Language) => void
  setLargeText: (largeText: boolean) => void
  setHighContrast: (highContrast: boolean) => void
  setProfile: (profile: Profile | null) => void
  setResults: (results: EvaluateResponse | null) => void
  setPlan: (plan: PlanEntry[]) => void
}

const DEFAULT_STATE: StoredState = {
  version: 1,
  language: 'en',
  largeText: false,
  highContrast: false,
  profile: null,
  results: null,
  plan: [],
}

const AppContext = createContext<AppContextValue | null>(null)

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isPlanStatus(value: unknown): value is PlanStatus {
  return value === 'to_do' ||
    value === 'documents_ready' ||
    value === 'applied' ||
    value === 'received'
}

function sanitizeProfile(value: unknown): Profile | null {
  if (!isRecord(value)) return null
  const numberInRange = (field: unknown, min: number, max: number) =>
    Number.isInteger(field) && Number(field) >= min && Number(field) <= max ? Number(field) : null
  const optionalBoolean = (field: unknown) => typeof field === 'boolean' ? field : null
  const optionalString = (field: unknown) => {
    if (typeof field !== 'string') return null
    const trimmed = field.trim()
    return trimmed && trimmed.length <= 100 ? trimmed : null
  }
  const incomeBand = ['under_1L', '1_3L', 'above_3L'].includes(String(value.incomeBand))
    ? value.incomeBand as Profile['incomeBand']
    : null
  const occupations = [
    'daily_wage',
    'farmer',
    'self_employed',
    'salaried',
    'homemaker',
    'retired',
    'unemployed',
    'other',
  ]
  const occupation = occupations.includes(String(value.occupation))
    ? value.occupation as Profile['occupation']
    : null

  return {
    age: numberInRange(value.age, 0, 120),
    state: optionalString(value.state),
    district: optionalString(value.district),
    livesAlone: optionalBoolean(value.livesAlone),
    householdSize: numberInRange(value.householdSize, 1, 30),
    incomeBand,
    occupation,
    hasRationCard: optionalBoolean(value.hasRationCard),
    isWidow: optionalBoolean(value.isWidow),
    hasDisability: optionalBoolean(value.hasDisability),
  }
}

function sanitizePlan(value: unknown): PlanEntry[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry): PlanEntry[] => {
    if (
      !isRecord(entry) ||
      typeof entry.schemeId !== 'string' ||
      !/^[a-z0-9-]{1,80}$/.test(entry.schemeId) ||
      !isPlanStatus(entry.status) ||
      typeof entry.savedAt !== 'string' ||
      !Number.isFinite(Date.parse(entry.savedAt))
    ) {
      return []
    }
    const docsDone = Array.isArray(entry.docsDone)
      ? [...new Set(entry.docsDone.filter(
        (index): index is number => Number.isInteger(index) && index >= 0 && index < 1000
      ))]
      : undefined
    const deadline = typeof entry.deadline === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(entry.deadline) &&
      Number.isFinite(Date.parse(`${entry.deadline}T00:00:00.000Z`)) &&
      new Date(`${entry.deadline}T00:00:00.000Z`).toISOString().slice(0, 10) === entry.deadline
      ? entry.deadline
      : undefined
    return [{
      schemeId: entry.schemeId,
      status: entry.status,
      savedAt: entry.savedAt,
      ...(docsDone === undefined ? {} : { docsDone }),
      ...(deadline === undefined ? {} : { deadline }),
    }]
  })
}

function sanitizeStoredState(value: unknown): StoredState {
  if (!isRecord(value) || value.version !== 1) return DEFAULT_STATE
  return {
    version: 1,
    language: value.language === 'hi' ? 'hi' : 'en',
    largeText: value.largeText === true,
    highContrast: value.highContrast === true,
    profile: sanitizeProfile(value.profile),
    results: isEvaluateResponse(value.results) ? value.results : null,
    plan: sanitizePlan(value.plan),
  }
}

export function loadState(fallback: StoredState = DEFAULT_STATE): LoadedState {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return { state: fallback, storageAvailable: false }
  }
  if (!raw) return { state: fallback, storageAvailable: true }
  try {
    return { state: sanitizeStoredState(JSON.parse(raw)), storageAvailable: true }
  } catch {
    return { state: fallback, storageAvailable: true }
  }
}

export function saveState(state: StoredState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1,
      language: state.language,
      largeText: state.largeText,
      highContrast: state.highContrast,
      profile: state.profile ? sanitizeProfile(state.profile) : null,
      results: state.results && isEvaluateResponse(state.results) ? state.results : null,
      plan: sanitizePlan(state.plan),
    }))
    return true
  } catch {
    return false
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [loaded] = useState(loadState)
  const [state, setState] = useState(loaded.state)
  const [storageAvailable, setStorageAvailable] = useState(loaded.storageAvailable)

  useEffect(() => {
    if (storageAvailable && !saveState(state)) setStorageAvailable(false)
  }, [state, storageAvailable])

  useEffect(() => {
    document.documentElement.lang = state.language
    document.documentElement.dataset.large = String(state.largeText)
    document.documentElement.dataset.contrast = state.highContrast ? 'high' : 'normal'
  }, [state.language, state.largeText, state.highContrast])

  const setLanguage = useCallback((language: Language) => {
    setState((current) => ({ ...current, language }))
  }, [])
  const setLargeText = useCallback((largeText: boolean) => {
    setState((current) => ({ ...current, largeText }))
  }, [])
  const setHighContrast = useCallback((highContrast: boolean) => {
    setState((current) => ({ ...current, highContrast }))
  }, [])
  const setProfile = useCallback((profile: Profile | null) => {
    setState((current) => ({ ...current, profile: profile ? sanitizeProfile(profile) : null }))
  }, [])
  const setResults = useCallback((results: EvaluateResponse | null) => {
    setState((current) => ({
      ...current,
      results: results && isEvaluateResponse(results) ? results : null,
    }))
  }, [])
  const setPlan = useCallback((plan: PlanEntry[]) => {
    setState((current) => ({ ...current, plan: sanitizePlan(plan) }))
  }, [])

  const value = useMemo<AppContextValue>(() => ({
    ...state,
    storageAvailable,
    setLanguage,
    setLargeText,
    setHighContrast,
    setProfile,
    setResults,
    setPlan,
  }), [
    state,
    storageAvailable,
    setLanguage,
    setLargeText,
    setHighContrast,
    setProfile,
    setResults,
    setPlan,
  ])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useAppContext(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useAppContext must be used within AppProvider')
  return context
}

export { EMPTY_PROFILE }
