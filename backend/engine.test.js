import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, getCoverageNotice, group, rank } from './engine.js';

const scheme = {
  id: 't1',
  coverage: { level: 'national' },
  urgency: 'week',
  winterRelevance: 'high',
  estimatedAnnualValueINR: 100,
  rules: [
    { field: 'age', op: '>=', value: 60, fixable: false, label: { en: 'Age 60+' } },
    { field: 'hasRationCard', op: '==', value: true, fixable: true, label: { en: 'Ration card' } },
  ],
};

test('eligible when all rules pass', () => {
  assert.equal(evaluate({ age: 70, hasRationCard: true }, scheme).status, 'eligible');
});

test('maybe when a field is unknown', () => {
  assert.equal(evaluate({ age: 70 }, scheme).status, 'maybe');
});

test('treats null as unknown', () => {
  assert.equal(evaluate({ age: 70, hasRationCard: null }, scheme).status, 'maybe');
});

test('near_miss when only fixable rules fail', () => {
  const result = evaluate({ age: 70, hasRationCard: false }, scheme);
  assert.equal(result.status, 'near_miss');
  assert.equal(result.missing[0].label.en, 'Ration card');
});

test('no when a non-fixable rule fails', () => {
  assert.equal(evaluate({ age: 40, hasRationCard: true }, scheme).status, 'no');
});

test('maybe when a scheme has no expressible profile rules', () => {
  assert.equal(evaluate({}, { ...scheme, rules: [] }).status, 'maybe');
});

test('does not call a mixed non-fixable and fixable failure a near miss', () => {
  assert.equal(evaluate({ age: 40, hasRationCard: false }, scheme).status, 'no');
});

test('supports every declared operator', () => {
  const cases = [
    ['>=', 5, 5, 'eligible'],
    ['<=', 5, 5, 'eligible'],
    ['==', 5, 5, 'eligible'],
    ['!=', 5, 4, 'eligible'],
    ['in', 'farmer', ['farmer', 'daily_wage'], 'eligible'],
    ['not_in', 'salaried', ['farmer', 'daily_wage'], 'eligible'],
  ];

  for (const [op, profileValue, ruleValue, expected] of cases) {
    const oneRuleScheme = {
      ...scheme,
      rules: [{
        field: 'value',
        op,
        value: ruleValue,
        fixable: false,
        label: { en: op },
      }],
    };
    assert.equal(evaluate({ value: profileValue }, oneRuleScheme).status, expected, op);
  }
});

test('throws for an unknown operator when the field is known', () => {
  const invalidScheme = {
    ...scheme,
    rules: [{ field: 'age', op: '>', value: 5, fixable: false, label: { en: 'Age' } }],
  };
  assert.throws(() => evaluate({ age: 6 }, invalidScheme), /Unknown op > in t1/);
});

test('rank drops no results and sorts eligible results first', () => {
  const ranked = rank(
    { age: 70, hasRationCard: true },
    [
      scheme,
      {
        ...scheme,
        id: 't2',
        rules: [{ field: 'age', op: '<=', value: 18, fixable: false, label: { en: 'x' } }],
      },
    ]
  );
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].scheme.id, 't1');
});

test('rank filters out state schemes for other states', () => {
  const national = { ...scheme, coverage: { level: 'national' } };
  const delhi = {
    ...scheme,
    id: 'delhi',
    coverage: { level: 'state', states: ['Delhi'] },
  };
  assert.deepEqual(
    rank({ age: 70, hasRationCard: true, state: 'Delhi' }, [national, delhi])
      .map((item) => item.scheme.id),
    ['t1', 'delhi']
  );
  assert.deepEqual(
    rank({ age: 70, hasRationCard: true, state: 'Maharashtra' }, [national, delhi])
      .map((item) => item.scheme.id),
    ['t1']
  );
});

test('coverage notice is shown when a state has no state-specific records', () => {
  assert.equal(
    getCoverageNotice({ state: 'Maharashtra' }, [{ coverage: { level: 'national' } }]),
    'State-specific schemes for Maharashtra are coming soon.'
  );
  assert.equal(
    getCoverageNotice(
      { state: 'Delhi' },
      [{ coverage: { level: 'state', states: ['Delhi'] } }]
    ),
    null
  );
});

test('group separates eligible, maybe, and near-miss results', () => {
  const ranked = rank(
    { age: 70, hasRationCard: false },
    [
      {
        ...scheme,
        id: 'maybe',
        rules: [{
          field: 'district',
          op: '==',
          value: 'Example',
          fixable: false,
          label: { en: 'Lives in the district' },
        }],
      },
      { ...scheme, id: 'eligible', urgency: 'month', rules: [scheme.rules[0]] },
      {
        ...scheme,
        id: 'near-miss',
        rules: [{ ...scheme.rules[1], field: 'hasRationCard' }],
      },
    ]
  );
  const grouped = group(ranked);
  assert.equal(grouped.doThisWeek.length, 0);
  assert.equal(grouped.doThisMonth.length, 1);
  assert.equal(grouped.maybe.length, 1);
  assert.equal(grouped.nearMiss.length, 1);
});
