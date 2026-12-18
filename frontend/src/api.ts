import {
  isCatalogResponse,
  isEvaluateResponse,
  isExplainResponse,
  isExtractResponse,
  isSchemesResponse,
  isSpeakResponse,
  type EvaluateResponse,
  type CatalogResponse,
  type ExtractResponse,
  type ExplainResponse,
  type EligibilityStatus,
  type Language,
  type Profile,
  type Scheme,
  type SchemeLookupRecord,
  type SchemeCatalogRecord,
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
  incomeBand: null,
  occupation: 'retired',
  hasRationCard: false,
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
      en: 'For a new ration card, ask the state food department which identity, residence, and household documents it currently accepts.',
      hi: 'नए राशन कार्ड के लिए राज्य के खाद्य विभाग से पूछें कि अभी कौन-से पहचान, निवास और परिवार संबंधी दस्तावेज़ स्वीकार किए जाते हैं।',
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
    id: 'nsap-old-age',
    verified: true,
    coverage: { level: 'national' },
    name: {
      en: 'National Social Assistance: old-age pension',
      hi: 'राष्ट्रीय सामाजिक सहायता: वृद्धावस्था पेंशन',
    },
    benefit: {
      en: "National old-age social assistance is listed by the Government of India's NSAP portal. Poverty-list identification and state/UT procedures also apply and must be confirmed locally.",
      hi: 'भारत सरकार के एनएसएपी पोर्टल पर राष्ट्रीय वृद्धावस्था सामाजिक सहायता सूचीबद्ध है। गरीबी सूची में पहचान और राज्य/केंद्रशासित प्रदेश की प्रक्रिया भी लागू होती है, जिसकी स्थानीय पुष्टि ज़रूरी है।',
    },
    winterRelevance: 'high',
    urgency: 'week',
    rules: [{
      field: 'age',
      op: '>=',
      value: 60,
      fixable: false,
      label: { en: 'Age 60 or above', hi: 'आयु 60 वर्ष या अधिक' },
    }],
    documents: [{
      en: 'Ask the state/UT social-welfare office for its current poverty-list, age-proof, and application-document requirements.',
      hi: 'गरीबी सूची, आयु प्रमाण और आवेदन के मौजूदा दस्तावेज़ों की आवश्यकताओं के लिए राज्य/केंद्रशासित प्रदेश के समाज कल्याण कार्यालय से पूछें।',
    }],
    whereToApply: {
      en: 'Contact the state/UT social-welfare department or district office.',
      hi: 'राज्य/केंद्रशासित प्रदेश के समाज कल्याण विभाग या जिला कार्यालय से संपर्क करें।',
    },
    source_url: 'https://nsap.dord.gov.in/guidelines.jsp',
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

let catalogPromise: Promise<CatalogResponse> | null = null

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
    const passed = item.result.passed.map((label) => label[lang])
    const failed = item.result.missing
      .filter(({ kind }) => kind === 'fail')
      .map(({ label }) => label[lang])
    const unknown = item.result.missing
      .filter(({ kind }) => kind === 'unknown')
      .map(({ label }) => label[lang])

    if (lang === 'hi') {
      const details = [
        passed.length ? `आपकी दी जानकारी में ${passed.join(', ')} मेल खाता है` : '',
        failed.length ? `ये शर्तें पूरी नहीं होतीं: ${failed.join(', ')}` : '',
        unknown.length ? `इन शर्तों की जानकारी नहीं मिली: ${unknown.join(', ')}` : '',
      ].filter(Boolean)
      const first = details.length
        ? `${name}: ${details.join('; ')}।`
        : `${name} के लिए दी गई जानकारी से पात्रता तय नहीं हो सकी।`
      return { explanation: `${first} अंतिम पात्रता की पुष्टि सरकारी कार्यालय से करें।` }
    }

    const details = [
      passed.length ? `${passed.join(', ')} match the details you shared` : '',
      failed.length ? `${failed.join(', ')} do not currently match` : '',
      unknown.length ? `we do not know whether ${unknown.join(', ')} apply` : '',
    ].filter(Boolean)
    const first = details.length
      ? `${name}: ${details.join('; ')}.`
      : `There is not enough profile information to assess ${name}.`
    return { explanation: `${first} Please confirm full eligibility with the official office.` }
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

function publicScheme(scheme: Scheme): SchemeLookupRecord {
  return {
    id: scheme.id,
    name: scheme.name,
    benefit: scheme.benefit,
    urgency: scheme.urgency,
    winterRelevance: scheme.winterRelevance,
    documents: scheme.documents,
    whereToApply: scheme.whereToApply,
    source_url: scheme.source_url,
    last_verified: scheme.last_verified,
    estimatedAnnualValueINR: scheme.estimatedAnnualValueINR,
    coverage: scheme.coverage,
  }
}

function publicCatalogScheme(scheme: Scheme): SchemeCatalogRecord {
  return {
    id: scheme.id,
    name: scheme.name,
    benefit: scheme.benefit,
    urgency: scheme.urgency,
    winterRelevance: scheme.winterRelevance,
    rules: scheme.rules,
    documents: scheme.documents,
    whereToApply: scheme.whereToApply,
    source_url: scheme.source_url,
    last_verified: scheme.last_verified,
    coverage: scheme.coverage,
  }
}

export async function catalog(): Promise<CatalogResponse> {
  if (catalogPromise) return catalogPromise
  if (USE_MOCK) {
    catalogPromise = Promise.resolve({
      schemes: MOCK_SCHEMES.map(publicCatalogScheme),
    })
    return catalogPromise
  }

  catalogPromise = call({ action: 'catalog' }, isCatalogResponse)
  try {
    return await catalogPromise
  } catch (error) {
    catalogPromise = null
    throw error
  }
}

export async function schemes(ids: string[]) {
  if (
    ids.some((id) => typeof id !== 'string' || id.trim().length === 0 || id.length > 80)
  ) {
    throw new Error('Please provide valid scheme IDs.')
  }
  const uniqueIds = [...new Set(ids)]
  if (USE_MOCK) {
    const schemeById = new Map(MOCK_SCHEMES.map((scheme) => [scheme.id, scheme]))
    return {
      schemes: uniqueIds
        .map((id) => schemeById.get(id))
        .filter((scheme): scheme is Scheme => scheme !== undefined)
        .map(publicScheme),
    }
  }
  const batches: string[][] = []
  for (let index = 0; index < uniqueIds.length; index += 30) {
    batches.push(uniqueIds.slice(index, index + 30))
  }
  const responses = await Promise.all(
    batches.map((batch) => call({ action: 'schemes', ids: batch }, isSchemesResponse)),
  )
  return { schemes: responses.flatMap((response) => response.schemes) }
}
