export type Language = 'en' | 'hi'

export type IncomeBand = 'under_1L' | '1_3L' | 'above_3L'

export type Occupation =
  | 'daily_wage'
  | 'farmer'
  | 'self_employed'
  | 'salaried'
  | 'homemaker'
  | 'retired'
  | 'unemployed'
  | 'other'

export interface Profile {
  age: number | null
  state: string | null
  district: string | null
  livesAlone: boolean | null
  householdSize: number | null
  incomeBand: IncomeBand | null
  occupation: Occupation | null
  hasRationCard: boolean | null
  isWidow: boolean | null
  hasDisability: boolean | null
}

export interface LocalizedText {
  en: string
  hi: string
}

export type RuleOperator = '>=' | '<=' | '==' | '!=' | 'in' | 'not_in'
export type RuleValue = number | string | boolean | Array<string | number | boolean>
export type ProfileField = keyof Profile

export interface SchemeRule {
  field: ProfileField
  op: RuleOperator
  value: RuleValue
  fixable: boolean
  label: LocalizedText
}

export interface Scheme {
  id: string
  verified: boolean
  coverage: { level: 'national' } | { level: 'state'; states: string[] }
  name: LocalizedText
  benefit: LocalizedText
  winterRelevance: 'high' | 'medium' | 'low'
  urgency: 'week' | 'month' | 'later'
  rules: SchemeRule[]
  documents: LocalizedText[]
  whereToApply: LocalizedText
  source_url: string
  last_verified: string
  estimatedAnnualValueINR: number
}

export type EligibilityStatus = 'eligible' | 'maybe' | 'near_miss' | 'no'

export interface EligibilityResult {
  schemeId: string
  status: EligibilityStatus
  passed: LocalizedText[]
  missing: Array<{ label: LocalizedText; kind: 'fail' | 'unknown' }>
}

export interface EvaluatedScheme {
  scheme: Scheme
  result: EligibilityResult
}

export interface EvaluateGroups {
  doThisWeek: EvaluatedScheme[]
  doThisMonth: EvaluatedScheme[]
  maybe: EvaluatedScheme[]
  nearMiss: EvaluatedScheme[]
}

export interface EvaluateResponse {
  groups: EvaluateGroups
  coverageNotice: string | null
}

export interface PlanEntry {
  schemeId: string
  status: PlanStatus
  savedAt: string
  docsDone?: number[]
  deadline?: string
}

export type PlanStatus = 'to_do' | 'documents_ready' | 'applied' | 'received'

export interface SchemeLookupRecord {
  id: string
  name: LocalizedText
  benefit: LocalizedText
  urgency: 'week' | 'month' | 'later'
  winterRelevance: 'high' | 'medium' | 'low'
  documents: LocalizedText[]
  whereToApply: LocalizedText
  source_url: string
  last_verified: string
  estimatedAnnualValueINR: number
  coverage: Scheme['coverage']
}

export type SchemeCatalogRecord = Pick<
  Scheme,
  | 'id'
  | 'name'
  | 'benefit'
  | 'urgency'
  | 'winterRelevance'
  | 'rules'
  | 'documents'
  | 'whereToApply'
  | 'source_url'
  | 'last_verified'
  | 'coverage'
>

export interface SchemesResponse {
  schemes: SchemeLookupRecord[]
}

export interface CatalogResponse {
  schemes: SchemeCatalogRecord[]
}

export interface ExtractResponse {
  profile: Profile
}

export interface ExplainResponse {
  explanation: string
}

export type SpeakResponse =
  | { audioBase64: string; mime: 'audio/mpeg' }
  | { error: 'audio_unavailable' }

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isLocalizedText(value: unknown): value is LocalizedText {
  return isRecord(value) && typeof value.en === 'string' && typeof value.hi === 'string'
}

function isProfile(value: unknown): value is Profile {
  if (!isRecord(value)) return false
  const nullable = (field: string, isValid: (value: unknown) => boolean) =>
    value[field] === null || isValid(value[field])
  return nullable('age', (field) => Number.isInteger(field) && Number(field) >= 0 && Number(field) <= 120) &&
    nullable('state', (field) => typeof field === 'string') &&
    nullable('district', (field) => typeof field === 'string') &&
    nullable('livesAlone', (field) => typeof field === 'boolean') &&
    nullable('householdSize', (field) => Number.isInteger(field) && Number(field) >= 1 && Number(field) <= 30) &&
    nullable('incomeBand', (field) => ['under_1L', '1_3L', 'above_3L'].includes(String(field))) &&
    nullable('occupation', (field) => [
      'daily_wage',
      'farmer',
      'self_employed',
      'salaried',
      'homemaker',
      'retired',
      'unemployed',
      'other',
    ].includes(String(field))) &&
    nullable('hasRationCard', (field) => typeof field === 'boolean') &&
    nullable('isWidow', (field) => typeof field === 'boolean') &&
    nullable('hasDisability', (field) => typeof field === 'boolean')
}

function isSchemeRule(value: unknown): value is SchemeRule {
  if (!isRecord(value)) return false
  return typeof value.field === 'string' &&
    ['>=', '<=', '==', '!=', 'in', 'not_in'].includes(String(value.op)) &&
    (typeof value.value === 'number' ||
      typeof value.value === 'string' ||
      typeof value.value === 'boolean' ||
      (Array.isArray(value.value) &&
        value.value.every((item) =>
          typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean'
        ))) &&
    typeof value.fixable === 'boolean' &&
    isLocalizedText(value.label)
}

function isScheme(value: unknown): value is Scheme {
  if (!isRecord(value) || !isRecord(value.coverage)) return false
  const validCoverage = value.coverage.level === 'national' ||
    (value.coverage.level === 'state' &&
      Array.isArray(value.coverage.states) &&
      value.coverage.states.every((state) => typeof state === 'string'))
  return typeof value.id === 'string' &&
    typeof value.verified === 'boolean' &&
    validCoverage &&
    isLocalizedText(value.name) &&
    isLocalizedText(value.benefit) &&
    ['high', 'medium', 'low'].includes(String(value.winterRelevance)) &&
    ['week', 'month', 'later'].includes(String(value.urgency)) &&
    Array.isArray(value.rules) &&
    value.rules.every(isSchemeRule) &&
    Array.isArray(value.documents) &&
    value.documents.every(isLocalizedText) &&
    isLocalizedText(value.whereToApply) &&
    typeof value.source_url === 'string' &&
    typeof value.last_verified === 'string' &&
    typeof value.estimatedAnnualValueINR === 'number'
}

function isSchemeLookupRecord(value: unknown): value is SchemeLookupRecord {
  if (!isRecord(value) || !isRecord(value.coverage)) return false
  const validCoverage = value.coverage.level === 'national' ||
    (value.coverage.level === 'state' &&
      Array.isArray(value.coverage.states) &&
      value.coverage.states.every((state) => typeof state === 'string'))
  return typeof value.id === 'string' &&
    isLocalizedText(value.name) &&
    isLocalizedText(value.benefit) &&
    ['week', 'month', 'later'].includes(String(value.urgency)) &&
    ['high', 'medium', 'low'].includes(String(value.winterRelevance)) &&
    Array.isArray(value.documents) &&
    value.documents.every(isLocalizedText) &&
    isLocalizedText(value.whereToApply) &&
    typeof value.source_url === 'string' &&
    typeof value.last_verified === 'string' &&
    typeof value.estimatedAnnualValueINR === 'number' &&
    validCoverage
}

function isSchemeCatalogRecord(value: unknown): value is SchemeCatalogRecord {
  if (!isRecord(value) || !isRecord(value.coverage)) return false
  const validCoverage = value.coverage.level === 'national' ||
    (value.coverage.level === 'state' &&
      Array.isArray(value.coverage.states) &&
      value.coverage.states.every((state) => typeof state === 'string'))
  return typeof value.id === 'string' &&
    isLocalizedText(value.name) &&
    isLocalizedText(value.benefit) &&
    ['week', 'month', 'later'].includes(String(value.urgency)) &&
    ['high', 'medium', 'low'].includes(String(value.winterRelevance)) &&
    Array.isArray(value.rules) &&
    value.rules.every(isSchemeRule) &&
    Array.isArray(value.documents) &&
    value.documents.every(isLocalizedText) &&
    isLocalizedText(value.whereToApply) &&
    typeof value.source_url === 'string' &&
    typeof value.last_verified === 'string' &&
    validCoverage
}

export function isSchemesResponse(value: unknown): value is SchemesResponse {
  return isRecord(value) &&
    Array.isArray(value.schemes) &&
    value.schemes.every(isSchemeLookupRecord)
}

export function isCatalogResponse(value: unknown): value is CatalogResponse {
  return isRecord(value) &&
    Array.isArray(value.schemes) &&
    value.schemes.every(isSchemeCatalogRecord)
}

function isEligibilityResult(value: unknown): value is EligibilityResult {
  if (!isRecord(value)) return false
  return typeof value.schemeId === 'string' &&
    ['eligible', 'maybe', 'near_miss', 'no'].includes(String(value.status)) &&
    Array.isArray(value.passed) &&
    value.passed.every(isLocalizedText) &&
    Array.isArray(value.missing) &&
    value.missing.every((item) =>
      isRecord(item) &&
      isLocalizedText(item.label) &&
      (item.kind === 'fail' || item.kind === 'unknown')
    )
}

function isEvaluatedScheme(value: unknown): value is EvaluatedScheme {
  return isRecord(value) && isScheme(value.scheme) && isEligibilityResult(value.result)
}

export function isEvaluateResponse(value: unknown): value is EvaluateResponse {
  if (!isRecord(value) || !isRecord(value.groups)) return false
  const groups = value.groups
  const groupNames: Array<keyof EvaluateGroups> = ['doThisWeek', 'doThisMonth', 'maybe', 'nearMiss']
  const validGroups = groupNames.every((name) => {
    const items = groups[name]
    return Array.isArray(items) && items.every(isEvaluatedScheme)
  })
  return validGroups && (value.coverageNotice === null || typeof value.coverageNotice === 'string')
}

export function isExtractResponse(value: unknown): value is ExtractResponse {
  return isRecord(value) && isProfile(value.profile)
}

export function isExplainResponse(value: unknown): value is ExplainResponse {
  return isRecord(value) && typeof value.explanation === 'string'
}

export function isSpeakResponse(value: unknown): value is SpeakResponse {
  return isRecord(value) &&
    ((typeof value.audioBase64 === 'string' && value.mime === 'audio/mpeg') ||
      value.error === 'audio_unavailable')
}
