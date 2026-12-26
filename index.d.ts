export type DwcCell = string | number | null;
export interface LocalProfile { readonly requiredFields?: readonly string[]; }
export type IssueCode = 'MISSING_HEADER' | 'INVALID_HEADER' | 'DUPLICATE_HEADER' | 'MISSING_REQUIRED_COLUMN'
  | 'MISSING_REQUIRED_VALUE' | 'INVALID_ROW' | 'INVALID_CELL' | 'EXTRA_CELL'
  | 'INVALID_DATE' | 'PARTIAL_DATE' | 'UNSUPPORTED_DATE_FORMAT'
  | 'INVALID_DECIMAL' | 'OUT_OF_RANGE' | 'INCOMPLETE_COORDINATE_PAIR';
export interface Issue { row: number; column: number; field: string; code: IssueCode; }
export interface ValidationResult { issues: Issue[]; }
export declare function validateRows(
  rows: readonly [readonly string[], ...(readonly DwcCell[])[]] | readonly (readonly DwcCell[])[],
  profile?: LocalProfile
): ValidationResult;
