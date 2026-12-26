// No I/O, system clock, Date parsing, external vocabulary, or mutation of source rows.
const ID = 'occurrenceID';
const DATE = 'eventDate';
const LAT = 'decimalLatitude';
const LON = 'decimalLongitude';
const isBlank = value => value == null || (typeof value === 'string' && value.trim() === '');
const isCell = value => value === null || typeof value === 'string' || typeof value === 'number';

function requiredFields(profile = {}) {
  if (profile == null || typeof profile !== 'object' || Array.isArray(profile) ||
      Object.keys(profile).some(key => key !== 'requiredFields')) {
    throw new TypeError('profile must be an object with optional requiredFields');
  }
  const fields = profile.requiredFields === undefined ? [ID] : profile.requiredFields;
  if (!Array.isArray(fields)) throw new TypeError('requiredFields must be an array of field names');
  const unique = new Set();
  for (const field of fields) {
    if (typeof field !== 'string' || !field.trim()) throw new TypeError('required field names must be nonblank strings');
    unique.add(field.trim());
  }
  return unique;
}

function daysInMonth(year, month) {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function dateIssue(value) {
  if (typeof value !== 'string') return 'UNSUPPORTED_DATE_FORMAT';
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value.trim());
  if (!match) return 'UNSUPPORTED_DATE_FORMAT';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1) return 'INVALID_DATE';
  if (match[2] !== undefined && (month < 1 || month > 12)) return 'INVALID_DATE';
  if (match[3] === undefined) return 'PARTIAL_DATE';
  return day >= 1 && day <= daysInMonth(year, month) ? null : 'INVALID_DATE';
}

function exceedsDecimalLimit(text, limit) {
  const unsigned = text.replace(/^[+-]/, '');
  const [rawInt = '0', frac = ''] = unsigned.split('.');
  const intPart = rawInt.replace(/^0+(?=\d)/, '') || '0';
  const limitStr = String(limit);
  if (intPart.length !== limitStr.length) return intPart.length > limitStr.length;
  if (intPart !== limitStr) return intPart > limitStr;
  return /[1-9]/.test(frac);
}

function coordinateIssue(value, limit) {
  // Decimal degrees only: do not coerce booleans, blanks, hex, or DMS.
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed)) return 'INVALID_DECIMAL';
    return exceedsDecimalLimit(trimmed, limit) ? 'OUT_OF_RANGE' : null;
  }
  const number = Number(value);
  if (!Number.isFinite(number)) return 'INVALID_DECIMAL';
  return Math.abs(number) <= limit ? null : 'OUT_OF_RANGE';
}

/** Check a labelled matrix against a local profile; positions include the header row. */
export function validateRows(rows, profile) {
  if (!Array.isArray(rows)) throw new TypeError('rows must be an array');
  const required = requiredFields(profile);
  const issues = [];
  const issue = (row, column, field, code) => issues.push({ row, column, field, code });
  const finish = () => ({ issues: issues.sort((a, b) => a.row - b.row || a.column - b.column) });
  if (rows.length === 0) {
    issue(1, 1, '', 'MISSING_HEADER');
    return finish();
  }
  const header = rows[0];
  if (!Array.isArray(header)) throw new TypeError('the header must be an array');
  const indexes = new Map();
  const duplicates = new Set();
  for (let i = 0; i < header.length; i++) {
    if (typeof header[i] !== 'string' || !header[i].trim()) {
      issue(1, i + 1, '', 'INVALID_HEADER');
      continue;
    }
    const name = header[i].trim();
    if (indexes.has(name)) {
      issue(1, i + 1, name, 'DUPLICATE_HEADER');
      duplicates.add(name);
    } else {
      indexes.set(name, i);
    }
  }
  for (const name of required) {
    if (!indexes.has(name)) issue(1, header.length + 1, name, 'MISSING_REQUIRED_COLUMN');
  }
  const usableIndex = name => duplicates.has(name) ? undefined : indexes.get(name);
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const line = i + 1;
    if (!Array.isArray(row)) {
      issue(line, 1, '', 'INVALID_ROW');
      continue;
    }
    const badCells = new Set();
    for (let c = 0; c < row.length; c++) {
      if (c >= header.length) {
        issue(line, c + 1, '', 'EXTRA_CELL');
      } else if (c in row && !isCell(row[c])) {
        issue(line, c + 1, typeof header[c] === 'string' ? header[c].trim() : '', 'INVALID_CELL');
        badCells.add(c);
      }
    }
    for (const field of required) {
      const c = usableIndex(field);
      if (c !== undefined && !badCells.has(c) && isBlank(row[c])) issue(line, c + 1, field, 'MISSING_REQUIRED_VALUE');
    }
    const date = usableIndex(DATE);
    if (date !== undefined && !badCells.has(date) && !isBlank(row[date])) {
      const code = dateIssue(row[date]);
      if (code) issue(line, date + 1, DATE, code);
    }
    const lat = usableIndex(LAT), lon = usableIndex(LON);
    const present = c => c !== undefined && !badCells.has(c) && !isBlank(row[c]);
    for (const [field, c, limit] of [[LAT, lat, 90], [LON, lon, 180]]) {
      if (!present(c)) continue;
      const code = coordinateIssue(row[c], limit);
      if (code) issue(line, c + 1, field, code);
    }
    // Report at the missing cell, or at the supplied coordinate when the partner has no header.
    if (!(duplicates.has(LAT) || duplicates.has(LON) || badCells.has(lat) || badCells.has(lon)) && present(lat) !== present(lon)) {
      const missingLat = !present(lat);
      const missing = missingLat ? lat : lon;
      const supplied = missingLat ? lon : lat;
      issue(line, (missing ?? supplied) + 1, missing === undefined ? (missingLat ? LON : LAT) : (missingLat ? LAT : LON), 'INCOMPLETE_COORDINATE_PAIR');
    }
  }
  return finish();
}
