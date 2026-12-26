import assert from 'node:assert/strict';
import { validateRows } from 'specimen-dwc-validator';
const rows = [
  ['occurrenceID', 'eventDate', 'decimalLatitude', 'decimalLongitude'],
  ['', '1900-02-29', '91', '0'],
  ['DEMO-OK', '2000-02-29', '0', '0'],
];
const { issues } = validateRows(rows);
assert.deepEqual(issues.map(({ row, column, code }) => [row, column, code]), [
  [2, 1, 'MISSING_REQUIRED_VALUE'], [2, 2, 'INVALID_DATE'], [2, 3, 'OUT_OF_RANGE'],
]);
console.table(issues);
