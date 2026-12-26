import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateRows } from 'specimen-dwc-validator';

const header = ['occurrenceID', 'eventDate', 'decimalLatitude', 'decimalLongitude'];
const at = (row, column, field, code) => ({ row, column, field, code });
const issues = (rows, profile) => validateRows(rows, profile).issues;
test('independent errors on row 2; later leap date and zero pair remain valid', () => {
  assert.deepEqual(issues([header, ['', '1900-02-29', '91', '0'], ['DEMO-2', '2000-02-29', 0, 0]]), [
    at(2, 1, 'occurrenceID', 'MISSING_REQUIRED_VALUE'), at(2, 2, 'eventDate', 'INVALID_DATE'),
    at(2, 3, 'decimalLatitude', 'OUT_OF_RANGE')]);
});
test('empty input locates missing header; header-only data is valid', () => {
  assert.deepEqual(issues([]), [at(1, 1, '', 'MISSING_HEADER')]);
  assert.deepEqual(issues([header]), []);
});
test('API and profile type violations throw TypeError', () => {
  for (const input of [null, 'sample', {}, [null]]) assert.throws(() => validateRows(input), TypeError);
  for (const profile of [null, [], 'foo', { requiredFields: 'id' }, { requiredFields: [null] }, { requireFields: [] }])
    assert.throws(() => validateRows([], profile), TypeError);
});
test('Gregorian boundaries do not roll over', () => {
  for (const date of ['2004-02-29', '1998-04-30', '0100-02-28']) assert.deepEqual(issues([header, ['X', date]]), []);
  for (const date of ['1900-02-29', '2001-02-29', '1998-04-31', '2022-00-01', '2022-12-00'])
    assert.equal(issues([header, ['X', date]])[0].code, 'INVALID_DATE');
});
test('partial dates and other forms flagged separately; no synthetic dates', () => {
  for (const date of ['2002', '2002-11']) assert.equal(issues([header, ['X', date]])[0].code, 'PARTIAL_DATE');
  for (const date of ['Nov 2002', '2002-11-01/2002-11-02', '2002-11-01T00:00Z'])
    assert.equal(issues([header, ['X', date]])[0].code, 'UNSUPPORTED_DATE_FORMAT');
  assert.equal(issues([header, ['X', '2002-13']])[0].code, 'INVALID_DATE');
});
test('coordinate bounds inclusive, negative and signed decimal degrees valid', () => {
  for (const [lat, lon] of [[-90, 180], ['+90', '-180'], ['-.25', ' +0.75 ']])
    assert.deepEqual(issues([header, ['EX', null, lat, lon]]), []);
  assert.deepEqual(issues([header, ['EX', null, '-90.1', '180.1']]).map(x => x.code), ['OUT_OF_RANGE','OUT_OF_RANGE']);
});
test('no accidental JS coercion or nonfinite values', () => {
  for (const bad of ['0x10', '1e2', '12N', '3,5', NaN, Infinity])
    assert.deepEqual(issues([header, ['S', '', '0', bad]]), [at(2,4,'decimalLongitude','INVALID_DECIMAL')]);
});
test('a single coordinate is an issue; both empty is fine', () => {
  assert.deepEqual(issues([header, ['S', '', '0', ' '], ['T', '', null, 0], ['U']]), [
    at(2,4,'decimalLongitude','INCOMPLETE_COORDINATE_PAIR'), at(3,3,'decimalLatitude','INCOMPLETE_COORDINATE_PAIR')]);
});
test('one missing coordinate header anchors on the supplied cell; empty values not flagged', () => {
  assert.deepEqual(issues([['decimalLatitude','occurrenceID'], ['','X'], ['35', 'Y']]),
    [at(3,1,'decimalLatitude','INCOMPLETE_COORDINATE_PAIR')]);
});
test('absent required column uses header-end insertion position, not row-level defects', () => {
  assert.deepEqual(issues([['eventDate'], ['1900-02-29']]), [
    at(1,2,'occurrenceID','MISSING_REQUIRED_COLUMN'), at(2,1,'eventDate','INVALID_DATE')]);
});
test('reordering, custom mandatory fields, duplicate required names; unrelated columns ignored', () => {
  const profile = { requiredFields: ['eventDate','custom','custom'] };
  assert.deepEqual(issues([['custom','ignored','eventDate'],[' ','other','2002-09-17']], profile),
    [at(2,1,'custom','MISSING_REQUIRED_VALUE')]);
  assert.deepEqual(issues([['other'],['x']], { requiredFields: [] }), []);
});
test('duplicates flagged without guessing; another unambiguous field is still checked', () => {
  assert.deepEqual(issues([['occurrenceID','eventDate',' eventDate ','decimalLatitude','decimalLongitude'],
    ['', '1900-02-29','2000-02-29',0,0]]), [
    at(1,3,'eventDate','DUPLICATE_HEADER'), at(2,1,'occurrenceID','MISSING_REQUIRED_VALUE')]);
});
test('malformed rows and cells keep precise position without stopping the batch', () => {
  assert.deepEqual(issues([header,null,['X',{},0,0,'overflow'],['Y','good?']]), [
    at(2,1,'','INVALID_ROW'),at(3,2,'eventDate','INVALID_CELL'),at(3,5,'','EXTRA_CELL'),at(4,2,'eventDate','UNSUPPORTED_DATE_FORMAT')]);
});
test('immutable original, deterministic issue order under reordered columns', () => {
  const rows = Object.freeze([Object.freeze(['decimalLongitude','eventDate','occurrenceID','decimalLatitude']),
    Object.freeze(['181','1970-02-30','  ',91])]);
  const snapshot = JSON.stringify(rows), first = validateRows(rows);
  assert.deepEqual(first.issues.map(x => x.column), [1,2,3,4]);
  assert.deepEqual(first, validateRows(rows));
  assert.equal(JSON.stringify(rows), snapshot);
});
test('year 0000 is INVALID_DATE at year, month, and day precision', () => {
  for (const date of ['0000', '0000-01', '0000-01-01']) {
    assert.deepEqual(issues([header, ['X', date]]), [at(2, 2, 'eventDate', 'INVALID_DATE')]);
  }
});
test('duplicate required and coordinate headers never guess which column wins', () => {
  assert.deepEqual(issues([['occurrenceID', 'occurrenceID'], ['', 'OK']]), [
    at(1, 2, 'occurrenceID', 'DUPLICATE_HEADER'),
  ]);
  assert.deepEqual(
    issues([['occurrenceID', 'decimalLatitude', 'decimalLatitude', 'decimalLongitude'], ['X', 91, 0, 0]]),
    [at(1, 3, 'decimalLatitude', 'DUPLICATE_HEADER')],
  );
});
test('multiple custom required columns missing and short row missing trailing required cell', () => {
  const profile = { requiredFields: ['occurrenceID', 'catalogNumber', 'eventDate'] };
  assert.deepEqual(issues([['occurrenceID', 'catalogNumber'], ['X']], profile), [
    at(1, 3, 'eventDate', 'MISSING_REQUIRED_COLUMN'),
    at(2, 2, 'catalogNumber', 'MISSING_REQUIRED_VALUE'),
  ]);
});
test('unnormalized dates report UNSUPPORTED_DATE_FORMAT; partial dates stay distinct', () => {
  for (const date of ['2020-7-5', '2020/07/05', '昭和60年7月12日', 2020]) {
    assert.deepEqual(issues([header, ['X', date]]), [at(2, 2, 'eventDate', 'UNSUPPORTED_DATE_FORMAT')]);
  }
  for (const date of ['2020', '2020-07']) {
    assert.deepEqual(issues([header, ['X', date]]), [at(2, 2, 'eventDate', 'PARTIAL_DATE')]);
  }
});
test('invalid headers, negative zero, scientific notation, and JS Number precision boundary', () => {
  assert.deepEqual(issues([['', 'occurrenceID'], ['v', 'OK']]), [at(1, 1, '', 'INVALID_HEADER')]);
  assert.deepEqual(issues([header, ['X', '', -0, -0]]), []);
  assert.deepEqual(issues([header, ['X', '', '1e-5', 0]]), [at(2, 3, 'decimalLatitude', 'INVALID_DECIMAL')]);
  // Documented IEEE 754 JS Number precision limit: '90.0000000000000001' rounds to 90 in Number().
  assert.deepEqual(issues([header, ['X', '', '90.0001', 0]]), [at(2, 3, 'decimalLatitude', 'OUT_OF_RANGE')]);
});
test('issue #1: decimal strings just outside coordinate bounds report OUT_OF_RANGE', () => {
  assert.deepEqual(
    issues([
      ['occurrenceID', 'decimalLatitude', 'decimalLongitude'],
      ['DEMO', '90.0000000000000001', '0'],
    ]),
    [at(2, 2, 'decimalLatitude', 'OUT_OF_RANGE')],
  );
  for (const [lat, lon, col, field] of [
    ['-90.0000000000000001', '0', 3, 'decimalLatitude'],
    ['+90.0000000000000001', '0', 3, 'decimalLatitude'],
    ['0', '180.0000000000000001', 4, 'decimalLongitude'],
    ['0', '-180.0000000000000001', 4, 'decimalLongitude'],
  ]) {
    assert.deepEqual(issues([header, ['DEMO', '', lat, lon]]), [at(2, col, field, 'OUT_OF_RANGE')], `${lat}, ${lon}`);
  }
  for (const [lat, lon] of [
    ['90.0000000000000000', '180.0000000000000000'],
    ['-90.0000000000000000', '-180.0000000000000000'],
    ['00090.000', '00180.000'],
    [90, 180],
    [-90, -180],
  ]) {
    assert.deepEqual(issues([header, ['DEMO', '', lat, lon]]), [], `${lat}, ${lon}`);
  }
});
