# specimen-dwc-validator

[English](README.md)

見出し付きの表でDarwin Coreの一部の列を点検します。

## 導入と使用例

```sh
npm install https://github.com/mush-dot-com/specimen-dwc-validator/archive/refs/tags/v0.1.1.tar.gz
```

```js
import { validateRows } from 'specimen-dwc-validator';
console.log(validateRows([['occurrenceID','eventDate'],['DEMO','1900-02-29']]));
```

occurrenceID、eventDate（YYYY-MM-DD）、decimalLatitude、decimalLongitudeを使用します。部分日付は報告対象です。完全準拠やIDの一意性は保証しません。

[TypeScript](index.d.ts) · [ESM](examples/basic.mjs)

## 開発

Node.jsでリポジトリのルートから実行できます。外部依存やビルドは不要です。

```sh
npm test
node examples/basic.mjs
```

[MIT](LICENSE)
