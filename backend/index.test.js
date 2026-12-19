import test from 'node:test';
import assert from 'node:assert/strict';
import { handler, parseJson } from './index.js';

function post(body, isBase64Encoded = false) {
  const rawBody = JSON.stringify(body);
  return {
    requestContext: { http: { method: 'POST' } },
    body: isBase64Encoded ? Buffer.from(rawBody).toString('base64') : rawBody,
    isBase64Encoded,
  };
}

test('evaluate action sanitizes profile and returns grouped national and Delhi results', async () => {
  const result = await handler(post({
    action: 'evaluate',
    profile: {
      age: 70,
      state: 'Dilli',
      incomeBand: 'under_1L',
      hasRationCard: true,
      isWidow: false,
      address: 'must be ignored',
    },
  }, true));

  assert.equal(result.statusCode, 200);
  const body = JSON.parse(result.body);
  assert.equal(body.coverageNotice, null);
  assert.ok(body.groups.doThisWeek.some((item) => item.scheme.id === 'delhi-old-age-assistance'));
  assert.ok(body.groups.doThisWeek.some((item) => item.scheme.id === 'nsap-old-age'));
  assert.ok(body.groups.doThisWeek.some((item) => item.scheme.id === 'nfsa-foodgrains'));
  const record = body.groups.doThisWeek.find(
    (item) => item.scheme.id === 'delhi-old-age-assistance'
  );
  assert.equal(record.result.status, 'eligible');
  assert.equal(Object.hasOwn(body, 'profile'), false);
});

test('evaluate action returns national results and a notice for an uncovered state', async () => {
  const result = await handler(post({
    action: 'evaluate',
    profile: { age: 70, state: 'Odisha' },
  }));
  const body = JSON.parse(result.body);

  assert.equal(result.statusCode, 200);
  assert.equal(body.coverageNotice, 'State-specific schemes for Odisha are coming soon.');
  assert.ok(body.groups.doThisWeek.some((item) => item.scheme.coverage.level === 'national'));
  assert.equal(
    Object.values(body.groups).flat().some((item) => item.scheme.coverage.level === 'state'),
    false
  );
});

test('explain action explains server-evaluated ineligibility without Bedrock', async () => {
  const previousModelId = process.env.MODEL_ID;
  const previousBedrockRegion = process.env.BEDROCK_REGION;
  process.env.MODEL_ID = '';
  process.env.BEDROCK_REGION = '';
  try {
    const result = await handler(post({
      action: 'explain',
      profile: { age: 30, state: 'Delhi' },
      schemeId: 'nsap-old-age',
      lang: 'en',
    }));
    const body = JSON.parse(result.body);

    assert.equal(result.statusCode, 200);
    assert.match(body.explanation, /You do not appear to meet the condition: Age 60 or above\./);
    assert.ok((body.explanation.match(/[.!?।](?:\s|$)/g) || []).length <= 2);
  } finally {
    if (previousModelId === undefined) delete process.env.MODEL_ID;
    else process.env.MODEL_ID = previousModelId;
    if (previousBedrockRegion === undefined) delete process.env.BEDROCK_REGION;
    else process.env.BEDROCK_REGION = previousBedrockRegion;
  }
});

test('explain fallback describes matching conditions naturally in English and Hindi', async () => {
  const previousModelId = process.env.MODEL_ID;
  const previousBedrockRegion = process.env.BEDROCK_REGION;
  process.env.MODEL_ID = '';
  process.env.BEDROCK_REGION = '';
  try {
    const english = await handler(post({
      action: 'explain',
      profile: { age: 70, state: 'Delhi' },
      schemeId: 'nsap-old-age',
      lang: 'en',
    }));
    const hindi = await handler(post({
      action: 'explain',
      profile: { age: 70, state: 'Delhi' },
      schemeId: 'nsap-old-age',
      lang: 'hi',
    }));

    assert.equal(JSON.parse(english.body).explanation,
      'You appear to meet the condition: Age 60 or above. Please confirm at the office.');
    assert.equal(JSON.parse(hindi.body).explanation,
      'आपकी दी जानकारी इस शर्त से मेल खाती है: आयु 60 वर्ष या अधिक। कार्यालय में पात्रता की पुष्टि करें।');
  } finally {
    if (previousModelId === undefined) delete process.env.MODEL_ID;
    else process.env.MODEL_ID = previousModelId;
    if (previousBedrockRegion === undefined) delete process.env.BEDROCK_REGION;
    else process.env.BEDROCK_REGION = previousBedrockRegion;
  }
});

test('rejects non-POST requests and malformed JSON', async () => {
  const methodResult = await handler({ httpMethod: 'GET', body: '{}' });
  const jsonResult = await handler({
    requestContext: { http: { method: 'POST' } },
    body: '{',
  });

  assert.equal(methodResult.statusCode, 405);
  assert.equal(jsonResult.statusCode, 400);
});

test('rejects request bodies over 8KB, including decoded base64 bodies', async () => {
  const regular = await handler({
    requestContext: { http: { method: 'POST' } },
    body: ' '.repeat(8 * 1024 + 1),
  });
  const encoded = await handler({
    requestContext: { http: { method: 'POST' } },
    body: Buffer.alloc(8 * 1024 + 1).toString('base64'),
    isBase64Encoded: true,
  });

  assert.equal(regular.statusCode, 413);
  assert.equal(encoded.statusCode, 413);
});

test('enforces text limits and supported languages', async () => {
  const longText = await handler(post({
    action: 'speak',
    text: 'a'.repeat(301),
    lang: 'en',
  }));
  const invalidLanguage = await handler(post({
    action: 'speak',
    text: 'Hello',
    lang: 'fr',
  }));

  assert.equal(longText.statusCode, 400);
  assert.equal(invalidLanguage.statusCode, 400);
});

test('schemes action returns only the public fields for known IDs', async () => {
  const result = await handler(post({
    action: 'schemes',
    ids: ['nsap-old-age'],
  }));
  const body = JSON.parse(result.body);

  assert.equal(result.statusCode, 200);
  assert.deepEqual(Object.keys(body.schemes[0]).sort(), [
    'benefit',
    'coverage',
    'documents',
    'estimatedAnnualValueINR',
    'id',
    'last_verified',
    'name',
    'source_url',
    'urgency',
    'whereToApply',
    'winterRelevance',
  ].sort());
  assert.equal(body.schemes[0].id, 'nsap-old-age');
});

test('schemes action skips unknown IDs and de-duplicates known IDs', async () => {
  const result = await handler(post({
    action: 'schemes',
    ids: ['unknown', 'nsap-old-age', 'nsap-old-age'],
  }));

  assert.equal(result.statusCode, 200);
  assert.deepEqual(
    JSON.parse(result.body).schemes.map((scheme) => scheme.id),
    ['nsap-old-age']
  );
});

test('schemes action accepts the 30-ID limit', async () => {
  const result = await handler(post({
    action: 'schemes',
    ids: Array.from({ length: 30 }, () => 'nsap-old-age'),
  }));
  const body = JSON.parse(result.body);

  assert.equal(result.statusCode, 200);
  assert.deepEqual(body.schemes.map((scheme) => scheme.id), ['nsap-old-age']);
});

test('schemes action rejects invalid ID lists', async (t) => {
  const cases = [
    'nsap-old-age',
    Array.from({ length: 31 }, () => 'nsap-old-age'),
    [42],
    [''],
    ['x'.repeat(81)],
  ];

  for (const ids of cases) {
    await t.test(JSON.stringify(ids).slice(0, 100), async () => {
      const result = await handler(post({ action: 'schemes', ids }));
      const body = JSON.parse(result.body);
      assert.equal(result.statusCode, 400);
      assert.equal(typeof body.error, 'string');
    });
  }
});

test('catalog action returns only the public catalog fields and rules', async () => {
  const result = await handler(post({ action: 'catalog' }));
  const body = JSON.parse(result.body);

  assert.equal(result.statusCode, 200);
  assert.ok(body.schemes.length > 0);
  assert.deepEqual(Object.keys(body.schemes[0]).sort(), [
    'benefit',
    'coverage',
    'documents',
    'id',
    'last_verified',
    'name',
    'rules',
    'source_url',
    'urgency',
    'whereToApply',
    'winterRelevance',
  ].sort());
  assert.equal(body.schemes.some((scheme) => 'verified' in scheme), false);
  assert.equal(body.schemes.some((scheme) => 'estimatedAnnualValueINR' in scheme), false);
  assert.equal(Object.hasOwn(body, 'profile'), false);
  assert.ok(body.schemes.every((scheme) =>
    scheme.rules.every((rule) =>
      Object.keys(rule).sort().join(',') === 'field,fixable,label,op,value' &&
      typeof rule.field === 'string' &&
      typeof rule.op === 'string' &&
      typeof rule.fixable === 'boolean' &&
      typeof rule.label.en === 'string' &&
      typeof rule.label.hi === 'string'
    )
  ));
});

test('parseJson accepts fenced JSON and safely rejects invalid responses', () => {
  assert.deepEqual(parseJson('```json\n{"age": 70}\n```'), { age: 70 });
  assert.deepEqual(parseJson('not json'), {});
  assert.deepEqual(parseJson('[1, 2]'), {});
});
