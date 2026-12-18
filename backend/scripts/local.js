import { handler } from '../index.js';

const profile = {
  age: 70,
  state: 'Delhi',
  district: 'North Delhi',
  livesAlone: true,
  householdSize: 1,
  incomeBand: 'under_1L',
  occupation: 'retired',
  hasRationCard: true,
  isWidow: null,
  hasDisability: false,
};

const event = {
  requestContext: { http: { method: 'POST' } },
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ action: 'evaluate', profile }),
  isBase64Encoded: false,
};
const result = await handler(event);
const body = JSON.parse(result.body);
console.log(JSON.stringify({
  statusCode: result.statusCode,
  coverageNotice: body.coverageNotice,
  groups: Object.fromEntries(
    Object.entries(body.groups || {}).map(([name, items]) => [
      name,
      items.map(({ scheme, result: evaluation }) => ({
        id: scheme.id,
        name: scheme.name.en,
        status: evaluation.status,
      })),
    ])
  ),
}, null, 2));
if (result.statusCode !== 200) process.exitCode = 1;
