const STATES_AND_UTS = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

function normalizeStateName(value) {
  return value.trim().toLocaleLowerCase('en-IN').replace(/[.]/g, '').replace(/\s+/g, ' ');
}

const STATE_NAMES = new Map(STATES_AND_UTS.map((state) => [normalizeStateName(state), state]));
const STATE_ALIASES = new Map([
  ['a and n', 'Andaman and Nicobar Islands'],
  ['a&n', 'Andaman and Nicobar Islands'],
  ['andaman and nicobar', 'Andaman and Nicobar Islands'],
  ['andaman & nicobar islands', 'Andaman and Nicobar Islands'],
  ['dadra nagar haveli', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['daman and diu', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['dnhdd', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['dilli', 'Delhi'],
  ['nct', 'Delhi'],
  ['nct delhi', 'Delhi'],
  ['nct of delhi', 'Delhi'],
  ['new delhi', 'Delhi'],
  ['दिल्ली', 'Delhi'],
  ['j&k', 'Jammu and Kashmir'],
  ['jammu & kashmir', 'Jammu and Kashmir'],
  ['jammu kashmir', 'Jammu and Kashmir'],
  ['orissa', 'Odisha'],
  ['pondicherry', 'Puducherry'],
  ['uttaranchal', 'Uttarakhand'],
]);

const INCOME_BANDS = new Set(['under_1L', '1_3L', 'above_3L']);
const OCCUPATIONS = new Set([
  'daily_wage',
  'farmer',
  'self_employed',
  'salaried',
  'homemaker',
  'retired',
  'unemployed',
  'other',
]);

function integerInRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max ? value : null;
}

function optionalString(value, maxLength = 100) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= maxLength ? trimmed : null;
}

function canonicalState(value) {
  const state = optionalString(value);
  if (!state) return null;
  const normalized = normalizeStateName(state);
  return STATE_NAMES.get(normalized) ?? STATE_ALIASES.get(normalized) ?? null;
}

function optionalBoolean(value) {
  return typeof value === 'boolean' ? value : null;
}

function optionalEnum(value, allowedValues) {
  return typeof value === 'string' && allowedValues.has(value) ? value : null;
}

export function sanitizeProfile(raw) {
  const input = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};

  return {
    age: integerInRange(input.age, 0, 120),
    state: canonicalState(input.state),
    district: optionalString(input.district),
    livesAlone: optionalBoolean(input.livesAlone),
    householdSize: integerInRange(input.householdSize, 1, 30),
    incomeBand: optionalEnum(input.incomeBand, INCOME_BANDS),
    occupation: optionalEnum(input.occupation, OCCUPATIONS),
    hasRationCard: optionalBoolean(input.hasRationCard),
    isWidow: optionalBoolean(input.isWidow),
    hasDisability: optionalBoolean(input.hasDisability),
  };
}
