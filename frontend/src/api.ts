import {
  isEvaluateResponse,
  isExplainResponse,
  isExtractResponse,
  isSpeakResponse,
  type EvaluateResponse,
  type ExtractResponse,
  type ExplainResponse,
  type EligibilityStatus,
  type Language,
  type Profile,
  type Scheme,
  type SchemeRule,
  type SpeakResponse,
} from './types'

const API_URL = import.meta.env.VITE_API_URL?.trim() ?? ''
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'
const REQUEST_TIMEOUT_MS = 15_000

const DEMO_PROFILE: Profile = {
  age: 70,
  state: 'Delhi',
  district: null,
  livesAlone: true,
  householdSize: 1,
  incomeBand: 'under_1L',
  occupation: 'retired',
  hasRationCard: true,
  isWidow: null,
  hasDisability: false,
}

const MOCK_SCHEMES: Scheme[] = [
  {
    id: 'nfsa-foodgrains',
    verified: true,
    coverage: { level: 'national' },
    name: {
      en: 'National Food Security Act foodgrain entitlement',
      hi: 'राष्ट्रीय खाद्य सुरक्षा अधिनियम के तहत अनाज का अधिकार',
    },
    benefit: {
      en: 'Foodgrain entitlements for households identified by the state.',
      hi: 'राज्य द्वारा पहचाने गए परिवारों के लिए अनाज का अधिकार।',
    },
    winterRelevance: 'high',
    urgency: 'week',
    rules: [{
      field: 'hasRationCard',
      op: '==',
      value: true,
      fixable: true,
      label: { en: 'Has a ration card', hi: 'राशन कार्ड है' },
    }],
    documents: [{
      en: 'Ask your state food department which documents it accepts.',
      hi: 'स्वीकार किए जाने वाले दस्तावेज़ों के लिए राज्य के खाद्य विभाग से पूछें।',
    }],
    whereToApply: {
      en: 'Contact your state food department or a local fair-price shop.',
      hi: 'राज्य के खाद्य विभाग या स्थानीय उचित मूल्य की दुकान से संपर्क करें।',
    },
    source_url: 'https://nfsa.gov.in/portal/nfsa-act',
    last_verified: '2026-12-18',
    estimatedAnnualValueINR: 0,
  },
  {
    id: 'delhi-old-age-assistance',
    verified: true,
    coverage: { level: 'state', states: ['Delhi'] },
    name: { en: 'Delhi Old Age Assistance', hi: 'दिल्ली वृद्धावस्था सहायता' },
    benefit: {
      en: 'Monthly assistance may be available to older residents who meet Delhi conditions.',
      hi: 'दिल्ली की शर्तें पूरी करने वाले वरिष्ठ निवासियों को मासिक सहायता मिल सकती है।',
    },
    winterRelevance: 'high',
    urgency: 'week',
    rules: [
      {
        field: 'age',
        op: '>=',
        value: 61,
        fixable: false,
        label: { en: 'Age is above 60', hi: 'आयु 60 वर्ष से अधिक है' },
      },
      {
        field: 'incomeBand',
        op: '==',
        value: 'under_1L',
        fixable: false,
        label: { en: 'Annual family income is below ₹1 lakh', hi: 'वार्षिक पारिवारिक आय ₹1 लाख से कम है' },
      },
    ],
    documents: [{
      en: 'Check the current age, residence, income, and bank-document checklist.',
      hi: 'आयु, निवास, आय और बैंक दस्तावेज़ों की मौजूदा सूची जाँचें।',
    }],
    whereToApply: {
      en: 'Apply through Delhi e-District or ask your District Social Welfare Office.',
      hi: 'दिल्ली ई-डिस्ट्रिक्ट पर आवेदन करें या जिला समाज कल्याण कार्यालय से पूछें।',
    },
    source_url: 'https://socialwelfare.delhi.gov.in/social/financials-assistance-schemes',
    last_verified: '2026-12-18',
    estimatedAnnualValueINR: 0,
  },
]

function whitelistProfile(profile: Profile): Profile {
  return {
    age: profile.age,
    state: profile.state,
    district: profile.district,
    livesAlone: profile.livesAlone,
    householdSize: profile.householdSize,
    incomeBand: profile.incomeBand,
    occupation: profile.occupation,
    hasRationCard: profile.hasRationCard,
    isWidow: profile.isWidow,
    hasDisability: profile.hasDisability,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

async function call<T>(
  body: Record<string, unknown>,
  isResponse: (value: unknown) => value is T,
): Promise<T> {
  if (!API_URL) throw new Error('The API URL is not configured. Set VITE_API_URL or enable mock mode.')

  let response: Response
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new Error('The request took too long. Please try again.')
    }
    throw new Error('We could not reach Alaav right now. Please try again.')
  }

  let data: unknown
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!response.ok) {
    const message = isRecord(data) && typeof data.error === 'string'
      ? data.error
      : 'Something went wrong. Please try again.'
    throw new Error(message)
  }
  if (!isResponse(data)) throw new Error('Alaav returned an unexpected response. Please try again.')
  return data
}

function applyRule(value: Profile[keyof Profile], rule: SchemeRule): boolean | null {
  if (value === null) return null
  switch (rule.op) {
    case '>=':
      return typeof value === 'number' && typeof rule.value === 'number' && value >= rule.value
    case '<=':
      return typeof value === 'number' && typeof rule.value === 'number' && value <= rule.value
    case '==':
      return value === rule.value
    case '!=':
      return value !== rule.value
    case 'in':
      return Array.isArray(rule.value) && rule.value.includes(value)
    case 'not_in':
      return Array.isArray(rule.value) && !rule.value.includes(value)
  }
}

function mockResult(profile: Profile, scheme: Scheme) {
  const results = scheme.rules.map((rule) => ({
    rule,
    status: applyRule(profile[rule.field], rule),
  }))
  const failures = results.filter((result) => result.status === false)
  const unknown = results.filter((result) => result.status === null)
  const status: EligibilityStatus = failures.length === 0
    ? unknown.length ? 'maybe' : 'eligible'
    : failures.every((result) => result.rule.fixable) ? 'near_miss' : 'no'

  return {
    schemeId: scheme.id,
    status,
    passed: results.filter((result) => result.status === true).map((result) => result.rule.label),
    missing: results
      .filter((result) => result.status !== true)
      .map((result) => ({
        label: result.rule.label,
        kind: result.status === false ? 'fail' as const : 'unknown' as const,
      })),
  }
}

function mockEvaluate(profile: Profile): EvaluateResponse {
  const candidates = MOCK_SCHEMES
    .filter((scheme) =>
      scheme.coverage.level === 'national' ||
      (profile.state !== null && scheme.coverage.states.includes(profile.state))
    )
    .map((scheme) => ({ scheme, result: mockResult(profile, scheme) }))
    .filter((item) => item.result.status !== 'no')

  const coverageNotice = profile.state &&
    !MOCK_SCHEMES.some(
      (scheme) => scheme.coverage.level === 'state' && scheme.coverage.states.includes(profile.state!)
    )
    ? `State-specific schemes for ${profile.state} are coming soon.`
    : null

  return {
    groups: {
      doThisWeek: candidates.filter(
        (item) => item.result.status === 'eligible' && item.scheme.urgency === 'week'
      ),
      doThisMonth: candidates.filter(
        (item) => item.result.status === 'eligible' && item.scheme.urgency !== 'week'
      ),
      maybe: candidates.filter((item) => item.result.status === 'maybe'),
      nearMiss: candidates.filter((item) => item.result.status === 'near_miss'),
    },
    coverageNotice,
  }
}

export async function extract(text: string, lang: Language): Promise<ExtractResponse> {
  if (USE_MOCK) {
    if (text.trim().length === 0 || text.length > 600) {
      throw new Error('Please enter a message of 1–600 characters.')
    }
    return { profile: { ...DEMO_PROFILE } }
  }
  return call({ action: 'extract', text, lang }, isExtractResponse)
}

export async function evaluate(profile: Profile): Promise<EvaluateResponse> {
  if (USE_MOCK) return mockEvaluate(whitelistProfile(profile))
  return call({ action: 'evaluate', profile: whitelistProfile(profile) }, isEvaluateResponse)
}

export async function explain(
  profile: Profile,
  schemeId: string,
  lang: Language,
): Promise<ExplainResponse> {
  if (USE_MOCK) {
    const response = mockEvaluate(whitelistProfile(profile))
    const items = [
      ...response.groups.doThisWeek,
      ...response.groups.doThisMonth,
      ...response.groups.maybe,
      ...response.groups.nearMiss,
    ]
    const item = items.find(({ scheme }) => scheme.id === schemeId)
    const name = item?.scheme.name[lang] ?? 'this scheme'
    if (!item) {
      return {
        explanation: lang === 'hi'
          ? 'इस जानकारी से पात्रता तय नहीं हो सकी। कृपया सरकारी कार्यालय से पुष्टि करें।'
          : `There is not enough information to assess ${name}. Please confirm with the official office.`,
      }
    }
    const missing = item.result.missing.map(({ label }) => label[lang]).join(', ')
    return {
      explanation: missing
        ? lang === 'hi'
          ? `${name}: ${missing} की जानकारी नहीं मिली। अंतिम पात्रता की पुष्टि सरकारी कार्यालय से करें।`
          : `${name}: we still need to check ${missing}. Please confirm full eligibility with the official office.`
        : lang === 'hi'
          ? `${name} की कुछ शर्तें आपकी जानकारी से मेल खाती हैं। अंतिम पात्रता की पुष्टि सरकारी कार्यालय से करें।`
          : `${name} may fit the details you shared. Please confirm full eligibility with the official office.`,
    }
  }
  return call({ action: 'explain', profile: whitelistProfile(profile), schemeId, lang }, isExplainResponse)
}

export async function speak(text: string, lang: Language): Promise<SpeakResponse> {
  if (USE_MOCK) {
    if (text.trim().length === 0 || text.length > 300) {
      throw new Error('Please enter text of 1–300 characters.')
    }
    throw new Error('Audio playback is unavailable in mock mode. Connect the API to use speech.')
  }
  return call({ action: 'speak', text, lang }, isSpeakResponse)
}
