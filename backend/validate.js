import fs from 'node:fs';

const schemes = JSON.parse(fs.readFileSync(new URL('./data/schemes.json', import.meta.url), 'utf8'));
const FIELDS = {
  age: { type: 'number' },
  state: { type: 'string' },
  district: { type: 'string' },
  livesAlone: { type: 'boolean' },
  householdSize: { type: 'number' },
  incomeBand: { type: 'string', values: ['under_1L', '1_3L', 'above_3L'] },
  occupation: {
    type: 'string',
    values: [
      'daily_wage',
      'farmer',
      'self_employed',
      'salaried',
      'homemaker',
      'retired',
      'unemployed',
      'other',
    ],
  },
  hasRationCard: { type: 'boolean' },
  isWidow: { type: 'boolean' },
  hasDisability: { type: 'boolean' },
};
const OPS = new Set(['>=', '<=', '==', '!=', 'in', 'not_in']);
const LOCALES = ['en', 'hi'];
const requiredFields = [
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
const strict = process.argv.includes('--strict');
let errors = 0;
const err = (id, message) => {
  errors++;
  console.error(`✗ ${id}: ${message}`);
};

function hasEnglishAndHindi(value) {
  return value !== null &&
    typeof value === 'object' &&
    LOCALES.every((locale) => typeof value[locale] === 'string' && value[locale].trim());
}

if (!Array.isArray(schemes)) {
  console.error('✗ schemes: expected a JSON array');
  process.exit(1);
}
if (strict && schemes.length < 10) {
  err('schemes', 'strict validation requires at least 10 records');
}

const ids = new Set();
for (const scheme of schemes) {
  const id = typeof scheme.id === 'string' && scheme.id ? scheme.id : '(missing id)';
  for (const key of requiredFields) {
    if (scheme[key] === undefined || scheme[key] === null) err(id, `missing ${key}`);
  }
  if (ids.has(id)) err(id, 'duplicate id');
  ids.add(id);

  for (const field of ['name', 'benefit', 'whereToApply']) {
    if (!hasEnglishAndHindi(scheme[field])) err(id, `${field} needs en+hi text`);
  }
  if (!Array.isArray(scheme.rules)) err(id, 'rules must be an array');
  if (!Array.isArray(scheme.documents) || !scheme.documents.length) {
    err(id, 'documents must be a non-empty array');
  } else {
    for (const document of scheme.documents) {
      if (!hasEnglishAndHindi(document)) err(id, 'each document needs en+hi text');
    }
  }
  if (!['high', 'medium', 'low'].includes(scheme.winterRelevance)) {
    err(id, `invalid winterRelevance ${scheme.winterRelevance}`);
  }
  if (!['week', 'month', 'later'].includes(scheme.urgency)) {
    err(id, `invalid urgency ${scheme.urgency}`);
  }
  if (scheme.coverage?.level === 'national') {
    if (scheme.coverage.states !== undefined) {
      err(id, 'national coverage must not specify states');
    }
  } else if (scheme.coverage?.level === 'state') {
    if (!Array.isArray(scheme.coverage.states) || scheme.coverage.states.length === 0) {
      err(id, 'state coverage needs a non-empty states array');
    }
  } else {
    err(id, 'coverage.level must be national or state');
  }
  if (typeof scheme.estimatedAnnualValueINR !== 'number' || scheme.estimatedAnnualValueINR < 0) {
    err(id, 'estimatedAnnualValueINR must be a non-negative number');
  }

  for (const rule of Array.isArray(scheme.rules) ? scheme.rules : []) {
    const field = FIELDS[rule.field];
    if (!field) err(id, `unknown field ${rule.field}`);
    if (!OPS.has(rule.op)) err(id, `unknown op ${rule.op}`);
    if (typeof rule.fixable !== 'boolean') err(id, `fixable must be boolean (${rule.field})`);
    if (!hasEnglishAndHindi(rule.label)) err(id, `rule label needs en+hi (${rule.field})`);
    const values = ['in', 'not_in'].includes(rule.op)
      ? rule.value
      : [rule.value];
    if (['in', 'not_in'].includes(rule.op) && !Array.isArray(rule.value)) {
      err(id, `${rule.op} value must be an array (${rule.field})`);
    } else if (field) {
      if (['>=', '<='].includes(rule.op) && field.type !== 'number') {
        err(id, `${rule.op} only supports numeric fields (${rule.field})`);
      }
      for (const value of Array.isArray(values) ? values : []) {
        if (typeof value !== field.type) {
          err(id, `rule value must be ${field.type} (${rule.field})`);
          break;
        }
        if (field.values && !field.values.includes(value)) {
          err(id, `invalid value ${value} for ${rule.field}`);
          break;
        }
      }
    }
  }

  if (strict) {
    if (scheme.verified !== true) err(id, 'not verified');
    if (JSON.stringify(scheme).includes('TODO_VERIFY')) err(id, 'contains TODO_VERIFY');
    if (typeof scheme.source_url !== 'string' || !/^https:\/\//.test(scheme.source_url)) {
      err(id, 'source_url must be an https link');
    }
    if (
      typeof scheme.last_verified !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(scheme.last_verified) ||
      Number.isNaN(Date.parse(`${scheme.last_verified}T00:00:00Z`)) ||
      new Date(`${scheme.last_verified}T00:00:00Z`).toISOString().slice(0, 10) !== scheme.last_verified
    ) {
      err(id, 'last_verified must be YYYY-MM-DD');
    }
  }
}

console.log(errors ? `${errors} problem(s)` : `OK (${schemes.length} schemes)`);
process.exit(errors ? 1 : 0);
