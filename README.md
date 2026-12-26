# specimen-dwc-validator

[日本語](README.ja.md)

Check selected Darwin Core fields in a table with a header row.

## Install and use

```sh
npm install https://github.com/mush-dot-com/specimen-dwc-validator/archive/refs/tags/v0.1.1.tar.gz
```

```js
import { validateRows } from 'specimen-dwc-validator';
console.log(validateRows([['occurrenceID','eventDate'],['DEMO','1900-02-29']]));
```

Use occurrenceID, eventDate (YYYY-MM-DD), decimalLatitude and decimalLongitude. Partial dates are flagged. This local profile cannot certify compliance or ID uniqueness.

[TypeScript](index.d.ts) · [ESM](examples/basic.mjs)

## Development

Run from the repository root with Node.js. No build or external dependencies required.

```sh
npm test
node examples/basic.mjs
```

[MIT](LICENSE)
