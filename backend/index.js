import fs from 'node:fs';
import { evaluate, getCoverageNotice, group, rank } from './engine.js';
import { llm } from './lib/bedrock.js';
import { speak } from './lib/polly.js';
import { EXPLAIN_SYSTEM, EXTRACT_SYSTEM } from './lib/prompts.js';
import { sanitizeProfile } from './lib/profile.js';

const MAX_BODY_BYTES = 8 * 1024;
const MAX_TEXT_CHARS = 600;
const MAX_SPEECH_CHARS = 300;
const schemes = JSON.parse(fs.readFileSync(new URL('./data/schemes.json', import.meta.url), 'utf8'));
const schemeById = new Map(schemes.map((scheme) => [scheme.id, scheme]));
const visibleSchemeFields = [
  'id',
  'verified',
  'coverage',
  'name',
  'benefit',
  'winterRelevance',
  'urgency',
  'rules',
  'documents',
  'whereToApply',
  'source_url',
  'last_verified',
  'estimatedAnnualValueINR',
];
const schemeLookupFields = [
  'id',
  'name',
  'benefit',
  'urgency',
  'winterRelevance',
  'documents',
  'whereToApply',
  'source_url',
  'last_verified',
  'estimatedAnnualValueINR',
  'coverage',
];
const schemeCatalogFields = [
  'id',
  'name',
  'benefit',
  'urgency',
  'winterRelevance',
  'rules',
  'documents',
  'whereToApply',
  'source_url',
  'last_verified',
  'coverage',
];

class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

function response(statusCode, payload) {
  return {
    statusCode,
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  };
}

export function parseJson(text) {
  const cleaned = text.replace(/```json|```/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < start) return {};
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function readRequestBody(event) {
  if (typeof event.body !== 'string') throw new ApiError(400, 'A JSON request body is required.');

  let text = event.body;
  if (event.isBase64Encoded) {
    const normalized = text.replace(/=+$/, '');
    const decoded = Buffer.from(text, 'base64');
    if (decoded.toString('base64').replace(/=+$/, '') !== normalized) {
      throw new ApiError(400, 'The request body is not valid base64.');
    }
    if (decoded.byteLength > MAX_BODY_BYTES) {
      throw new ApiError(413, 'The request is too large. Please shorten it and try again.');
    }
    text = decoded.toString('utf8');
  } else if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) {
    throw new ApiError(413, 'The request is too large. Please shorten it and try again.');
  }

  try {
    const body = JSON.parse(text);
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      throw new Error('Expected a JSON object');
    }
    return body;
  } catch {
    throw new ApiError(400, 'The request body must be valid JSON.');
  }
}

function getLanguage(value) {
  if (value !== 'hi' && value !== 'en') {
    throw new ApiError(400, 'Choose Hindi (hi) or English (en).');
  }
  return value;
}

function getRequiredText(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ApiError(400, `Please provide ${field}.`);
  }
  if (value.length > maxLength) {
    throw new ApiError(400, `${field} must be ${maxLength} characters or fewer.`);
  }
  return value.trim();
}

function selectSchemeFields(scheme) {
  return Object.fromEntries(visibleSchemeFields.map((field) => [field, scheme[field]]));
}

function selectSchemeLookupFields(scheme) {
  return Object.fromEntries(schemeLookupFields.map((field) => [field, scheme[field]]));
}

function selectSchemeCatalogFields(scheme) {
  return {
    ...Object.fromEntries(schemeCatalogFields.map((field) => [field, scheme[field]])),
    rules: scheme.rules.map((rule) => ({
      field: rule.field,
      op: rule.op,
      value: rule.value,
      label: rule.label,
      fixable: rule.fixable,
    })),
  };
}

function buildEvaluation(profile) {
  const ranked = rank(profile, schemes);
  const grouped = group(ranked);
  const groups = Object.fromEntries(
    Object.entries(grouped).map(([name, items]) => [
      name,
      items.map(({ scheme, result }) => ({ scheme: selectSchemeFields(scheme), result })),
    ])
  );
  return {
    groups,
    coverageNotice: getCoverageNotice(profile, schemes),
  };
}

function localizedText(value, lang) {
  return value?.[lang] || value?.en || '';
}

function templateExplanation(scheme, result, lang) {
  const schemeName = localizedText(scheme.name, lang);
  const passed = result.passed.map((label) => localizedText(label, lang)).filter(Boolean);
  const failed = result.missing
    .filter((item) => item.kind === 'fail')
    .map((item) => localizedText(item.label, lang))
    .filter(Boolean);
  const unknown = result.missing
    .filter((item) => item.kind === 'unknown')
    .map((item) => localizedText(item.label, lang))
    .filter(Boolean);

  if (lang === 'hi') {
    const details = [
      passed.length
        ? `आपकी दी जानकारी ${passed.length === 1 ? 'इस शर्त' : 'इन शर्तों'} से मेल खाती है: ${passed.join(', ')}`
        : '',
      failed.length
        ? `आपकी दी जानकारी ${failed.length === 1 ? 'इस शर्त' : 'इन शर्तों'} से मेल नहीं खाती: ${failed.join(', ')}`
        : '',
      unknown.length
        ? `${unknown.length === 1 ? 'इस शर्त' : 'इन शर्तों'} की पुष्टि नहीं हो सकी: ${unknown.join(', ')}`
        : '',
    ].filter(Boolean);
    const first = details.length
      ? `${details.join('; ')}।`
      : `${schemeName} के लिए दी गई जानकारी से पात्रता तय नहीं हो सकी।`;
    return `${first} कार्यालय में पात्रता की पुष्टि करें।`;
  }

  const details = [
    passed.length
      ? `You appear to meet ${passed.length === 1 ? 'the condition' : 'these conditions'}: ${passed.join(', ')}`
      : '',
    failed.length
      ? `You do not appear to meet ${failed.length === 1 ? 'the condition' : 'these conditions'}: ${failed.join(', ')}`
      : '',
    unknown.length
      ? `We could not confirm ${unknown.length === 1 ? 'the condition' : 'these conditions'}: ${unknown.join(', ')}`
      : '',
  ].filter(Boolean);
  const first = details.length
    ? `${details.join('; ')}.`
    : `There is not enough profile information to assess ${schemeName}.`;
  return `${first} Please confirm at the office.`;
}

function limitSentences(text, maxSentences = 2) {
  const sentences = text.trim().match(/[^.!?।]+[.!?।]?/g) || [];
  return sentences.map((sentence) => sentence.trim()).filter(Boolean).slice(0, maxSentences).join(' ');
}

async function handleAction(body) {
  switch (body.action) {
    case 'extract': {
      const text = getRequiredText(body.text, 'text', MAX_TEXT_CHARS);
      const lang = getLanguage(body.lang);
      let output;
      try {
        output = await llm(
          EXTRACT_SYSTEM,
          JSON.stringify({ lang, text }),
          { maxTokens: 300 }
        );
      } catch {
        throw new ApiError(502, 'We could not read that message right now. Please try again.');
      }
      return { profile: sanitizeProfile(parseJson(output)) };
    }
    case 'evaluate': {
      const profile = sanitizeProfile(body.profile);
      return buildEvaluation(profile);
    }
    case 'explain': {
      const profile = sanitizeProfile(body.profile);
      const schemeId = getRequiredText(body.schemeId, 'schemeId', 100);
      const lang = getLanguage(body.lang);
      const scheme = schemeById.get(schemeId);
      if (!scheme) throw new ApiError(404, 'We could not find that scheme.');

      const availableForState = scheme.coverage.level === 'national' ||
        (profile.state && scheme.coverage.states.includes(profile.state));
      if (!availableForState) {
        throw new ApiError(404, 'This scheme is not listed for the selected state or profile.');
      }
      const result = evaluate(profile, scheme);

      const context = JSON.stringify({
        scheme: selectSchemeFields(scheme),
        result,
        lang,
      });
      let explanation;
      try {
        explanation = limitSentences(await llm(EXPLAIN_SYSTEM, context, { maxTokens: 140 }));
      } catch {
        explanation = templateExplanation(scheme, result, lang);
      }
      if (!explanation) explanation = templateExplanation(scheme, result, lang);
      return { explanation };
    }
    case 'speak': {
      const text = getRequiredText(body.text, 'text', MAX_SPEECH_CHARS);
      const lang = getLanguage(body.lang);
      try {
        return await speak(text, lang);
      } catch {
        throw new ApiError(502, 'Voice playback is unavailable right now. Please try again later.');
      }
    }
    case 'schemes': {
      if (!Array.isArray(body.ids) || body.ids.length > 30) {
        throw new ApiError(400, 'Please provide up to 30 scheme IDs.');
      }
      if (body.ids.some((id) =>
        typeof id !== 'string' || id.trim().length === 0 || id.length > 80
      )) {
        throw new ApiError(400, 'Each scheme ID must be a non-empty string of 80 characters or fewer.');
      }
      const uniqueIds = [...new Set(body.ids)];
      return {
        schemes: uniqueIds
          .map((id) => schemeById.get(id))
          .filter(Boolean)
          .map(selectSchemeLookupFields),
      };
    }
    case 'catalog':
      return { schemes: schemes.map(selectSchemeCatalogFields) };
    default:
      throw new ApiError(400, 'Choose one of these actions: extract, evaluate, explain, speak, schemes, or catalog.');
  }
}

export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod;
  if (method !== 'POST') return response(405, { error: 'Please use a POST request.' });

  try {
    const body = readRequestBody(event);
    return response(200, await handleAction(body));
  } catch (error) {
    if (error instanceof ApiError) return response(error.statusCode, { error: error.message });
    console.error('API request failed', error instanceof Error ? error.name : 'UnknownError');
    return response(500, { error: 'Something went wrong. Please try again later.' });
  }
}
