const OPS = {
  '>=': (a, b) => a >= b,
  '<=': (a, b) => a <= b,
  '==': (a, b) => a === b,
  '!=': (a, b) => a !== b,
  in: (a, b) => Array.isArray(b) && b.includes(a),
  not_in: (a, b) => Array.isArray(b) && !b.includes(a),
};

export function evaluate(profile, scheme) {
  const results = scheme.rules.map((rule) => {
    const value = profile[rule.field];
    if (value === undefined || value === null) return { rule, status: 'unknown' };
    const operation = OPS[rule.op];
    if (!operation) throw new Error(`Unknown op ${rule.op} in ${scheme.id}`);
    return { rule, status: operation(value, rule.value) ? 'pass' : 'fail' };
  });

  const fails = results.filter((result) => result.status === 'fail');
  const unknown = results.filter((result) => result.status === 'unknown');

  let status;
  if (fails.length === 0) status = unknown.length || results.length === 0 ? 'maybe' : 'eligible';
  else if (fails.every((result) => result.rule.fixable)) status = 'near_miss';
  else status = 'no';

  return {
    schemeId: scheme.id,
    status,
    passed: results.filter((result) => result.status === 'pass').map((result) => result.rule.label),
    missing: [...fails, ...unknown].map((result) => ({
      label: result.rule.label,
      kind: result.status,
    })),
  };
}

const STATUS_ORDER = { eligible: 0, maybe: 1, near_miss: 2 };
const URGENCY_ORDER = { week: 0, month: 1, later: 2 };
const WINTER_ORDER = { high: 0, medium: 1, low: 2 };

function covers(scheme, profile) {
  return scheme.coverage.level === 'national' ||
    (profile.state && scheme.coverage.states.includes(profile.state));
}

export function getCoverageNotice(profile, schemes) {
  if (
    !profile.state ||
    schemes.some(
      (scheme) => scheme.coverage.level === 'state' && scheme.coverage.states.includes(profile.state)
    )
  ) {
    return null;
  }
  return `State-specific schemes for ${profile.state} are coming soon.`;
}

export function rank(profile, schemes) {
  return schemes
    .filter((scheme) => covers(scheme, profile))
    .map((scheme) => ({ scheme, result: evaluate(profile, scheme) }))
    .filter((item) => item.result.status !== 'no')
    .sort((a, b) =>
      STATUS_ORDER[a.result.status] - STATUS_ORDER[b.result.status] ||
      URGENCY_ORDER[a.scheme.urgency] - URGENCY_ORDER[b.scheme.urgency] ||
      WINTER_ORDER[a.scheme.winterRelevance] - WINTER_ORDER[b.scheme.winterRelevance] ||
      (b.scheme.estimatedAnnualValueINR || 0) - (a.scheme.estimatedAnnualValueINR || 0)
    );
}

export function group(ranked) {
  return {
    doThisWeek: ranked.filter(
      (item) => item.result.status === 'eligible' && item.scheme.urgency === 'week'
    ),
    doThisMonth: ranked.filter(
      (item) => item.result.status === 'eligible' && item.scheme.urgency !== 'week'
    ),
    maybe: ranked.filter((item) => item.result.status === 'maybe'),
    nearMiss: ranked.filter((item) => item.result.status === 'near_miss'),
  };
}
