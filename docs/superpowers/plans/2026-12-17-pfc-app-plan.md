# PFC管理アプリ 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 材料と量(g)から料理全体と1人前のkcal・P・F・Cを正確に計算し、レシピ保存・1日の記録・書き出し/読み込みができる、オフライン動作のPWAを作る。

**Architecture:** Vite + React + TypeScript のSPA。栄養計算は画面に依存しない純粋関数（`src/domain/`）に置き、テストで固める。データは端末内のIndexedDB（Dexie）に保存し、画面は`src/domain`と`src/db`を呼ぶだけにする。PWA化（vite-plugin-pwa）とGitHub Pagesへのデプロイは最後の段階で足す。

**Tech Stack:** Vite, React, TypeScript, Vitest, @testing-library/react, @testing-library/user-event, fake-indexeddb, ESLint, Dexie, react-router-dom（HashRouter）, vite-plugin-pwa, SheetJS (`xlsx`、変換スクリプトのみ・dev依存。npm レジストリ版 0.18.5 は古いので、公式 CDN の tgz から入れる), tsx（変換スクリプトの実行）, GitHub Actions, GitHub Pages

**Repository:** `riam111/pfc-app`（公開リポジトリ・確定）。GitHub Pages の URL は `https://riam111.github.io/pfc-app/`、Vite の `base` は `/pfc-app/`。

**Spec:** `docs/superpowers/specs/2026-12-17-pfc-app-design.md`（承認済み。判断を変えないこと。細部はこの計画の「Global Constraints」「Review Focus」を優先して読む）

## Global Constraints

- 栄養値は必ず材料と量から計算する。料理名だけから数値を推測する処理は作らない（設計書 §2 アンチゴール）。
- エネルギーは成分表の「エネルギー（kcal）」列をそのまま使う。PFCは「たんぱく質」「脂質」「炭水化物」の従来列だけを使う（オーナー決定・確定）。組成ベースの列（「アミノ酸組成によるたんぱく質」「脂肪酸のトリアシルグリセロール当量」「利用可能炭水化物（単糖当量）」「利用可能炭水化物（質量計）」「差引き法による利用可能炭水化物」）は使わない（設計書 §5.1）。
- PFC比率（%）はエネルギー比（P×4・F×9・C×4 の割合、合計100）で出す（確定）。
- 「1個あたり」で登録した自作食材の kcal・P・F・C は **1個あたりの値** として保存し、計算は「1個あたり値 × 個数」で行う。1個の重さ（`gramsPerPiece`）は任意の参考情報で、計算には使わない（設計書 §5.3）。
- レシピの材料行は、選んだ時点の食品の栄養値（100gあたり、または1個あたり）をコピーして持つ。成分表データの再生成や自作食材の編集・削除があっても、保存済みレシピの計算は壊れない（自作食材を編集しても既存レシピの値は自動では変わらない）。
- 表示の丸め: kcalは整数、PFCは小数1桁。丸めは表示時だけ行い、保存値・内部計算は丸めない（設計書 §8 の目安を採用）。
- 「Tr」→0、「(数値)」→その数値、「-」→0かつ「データなし」フラグ（設計書 §5.1）。
- 出典は画面に「日本食品標準成分表（八訂）増補2023年 文部科学省」と表示する（設計書 §5.1）。
- 目標値・目標比較・ログイン・クラウド同期は作らない（設計書 §2 非ゴール）。
- 費用0円。リポジトリは公開リポジトリ `riam111/pfc-app`。GitHub Pages の `base` は `/pfc-app/`。ルーターは HashRouter。
- 日付キー（`YYYY-MM-DD`）は端末のローカル時刻で作る。`Date.prototype.toISOString()` は UTC なので使わない（日本時間の0時〜9時に前日扱いになるため）。
- 1日の記録は、追加時点の栄養値をコピーして保存する。レシピを後で編集しても過去の記録は変えない（設計書 §5.4）。
- 書き出し/読み込みは1つのJSONファイルで行う（設計書 §5.5）。

## Review Focus

設計書から読み取れる、テストが見落としやすい入力・状況のうち、利用者が困りやすいもの（最も可能性が高い順）。各行の検証テストは該当タスクに組み込んである。

1. 量が空欄・0・負の数・非数（例: "abc"）のとき → 計算が NaN にならず、エラー表示または0として扱い、画面が壊れない（Task 5, Task 16）。
2. 「何人前」が0または空欄のとき → 1人前あたりの値で0除算せず、エラーとして扱う（Task 5, Task 16）。
3. 0.5人前・0.5個のような小数の入力 → そのまま掛け算に使われ、表示が正しい（Task 5, Task 18）。
4. 同じ食品を材料に2回入れた場合、または自作食材の名前が成分表の食品名と同じ場合 → 重複行として正しく合計され、検索で区別できる（Task 5, Task 14, Task 16）。
5. 書き出したJSONを別の端末で読み込んだとき、形式が違う・壊れている・古いバージョンの場合 → 既存データを消さずに、分かりやすいエラーを出す（Task 11, Task 19）。

## Stage Overview

| 段階 | タスク | 依存 | ブランチ（例） |
|---|---|---|---|
| ① 土台・成分表・栄養計算 | Task 1–6 | なし（mainから分岐） | `feat/stage1-foundation` |
| ② データ保存 | Task 7–12 | ① 済み（型と`foods.json`を使う） | `feat/stage2-storage` |
| ③ 画面 | Task 13–20 | ② 済み（DB・書き出し/読み込みを呼ぶ） | `feat/stage3-ui` |
| ④ PWA・デプロイ | Task 21–23 | ③ 済み（画面をそのままオフライン化する） | `feat/stage4-pwa-deploy` |

- 各段階は前段階の**PRがmainにマージされてから**開始する（段階どうしは依存関係があるため、並行は不可）。
- 段階内のタスクは番号順に進める。
- 各段階は独立したPRで出し、そのPRだけで `npm run lint && npm test && npm run build` が通ること。
- 実装ワーカーはPRを作るところまで行う。**マージはコーディネーター（またはオーナー）が行う**ので、ワーカーはマージしない。
- 各タスクはテスト先行（失敗するテスト → 失敗の確認 → 実装 → 成功の確認 → コミット）で進める。ワークフロー（YAML）だけは単体テストを書けないので、構文チェックとCI結果で確認する。

## 成分表データの入手元（決定事項）

- 入手元（文部科学省・日本食品標準成分表（八訂）増補2023年のページ）: `https://www.mext.go.jp/a_menu/syokuhinseibun/mext_00001.html`（本表・成分表編の入口）。食品成分データベース（`https://fooddb.mext.go.jp/`）は参照用。
- 使うファイル（候補）: 本表の Excel（`.xlsx`）。ページ上のリンクは次の2つで、**Task 3でどちらが「食品成分表 本表」の全食品を含むか実ファイルを開いて確定する**:
  - `https://www.mext.go.jp/content/20260327-mxt_kagsei-mext-000029402_02.xlsx`（第2章 データ）
  - `https://www.mext.go.jp/content/20260327-mxt_kagsei-mext-000029402_13.xlsx`（炭水化物成分表編の本表。全食品を含まない想定）
- ファイルの選び方: 全食品（約2,500品目。増補2023年は2,538品目の想定）が1シートに並び、下の4列がすべてある方を使う。両方とも条件を満たさない場合だけ、作業を止めて質問する。
- 使う列（**オーナー決定・確定**。従来の列）:

  | 取り出す値 | 使う列（見出し） | 成分識別子（見出し行にあれば照合に使う） | 使わない列（取り違えに注意） |
  |---|---|---|---|
  | エネルギー | 「エネルギー（kcal）」 | `ENERC_KCAL` | 「エネルギー（kJ）」`ENERC` |
  | たんぱく質 | 「たんぱく質」 | `PROT-` | 「アミノ酸組成によるたんぱく質」`PROTCAA` |
  | 脂質 | 「脂質」 | `FAT-` | 「脂肪酸のトリアシルグリセロール当量」`FATNLEA` |
  | 炭水化物 | 「炭水化物」 | `CHOCDF-` | 「利用可能炭水化物（単糖当量）」`CHOAVLM`、「利用可能炭水化物（質量計）」`CHOAVL`、「差引き法による利用可能炭水化物」`CHOAVLDF-` |

  見出しは複数行に分かれていることがある。列の位置は番号で決め打ちせず、見出し行（成分識別子の行があればそれ）から探して定数に書く。列の**選択**はこの表で確定済みなので迷わないこと。ファイルの構造が想定と違い、表のどの列にも対応づけられない場合だけ作業を止めて質問する。
- 利用条件: 出典を明記する（「日本食品標準成分表（八訂）増補2023年から引用（又は出典）」の形式。設計書 §6）。
- ダウンロードした Excel はリポジトリにコミットしない（`.gitignore` に `*.xlsx` を入れ、リポジトリ外か `.cache/` に置く）。

---

## ① 土台・成分表・栄養計算

### Task 1: プロジェクト土台（Vite + React + TS、Vitest、ESLint）

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `eslint.config.js`, `src/main.tsx`, `src/App.tsx`
- Create: `src/App.test.tsx`
- Create: `src/test/setup.ts`

**Interfaces:**
- Consumes: なし
- Produces: npm scripts `dev` / `build` / `test`（`vitest run`）/ `lint`。`src/App.tsx` が `export default function App()`（仮の見出しを表示）。Vitest は jsdom 環境・`globals: true`（`describe`/`it`/`expect` を import なしで使える。`tsconfig.app.json` の `types` に `vitest/globals` を足す）。`src/test/setup.ts` で `@testing-library/jest-dom/vitest` を読み込み、`process.env.TZ = 'Asia/Tokyo'` を設定する（日付テストを日本時間で固定するため）。
- `.gitignore` に `node_modules`, `dist`, `*.xlsx`, `.cache/` を入れる。

- [ ] **Step 1: 土台だけを作る（Appの中身はまだ書かない）**

Vite の React-TS テンプレートで土台を作り、Vitest（jsdom）・@testing-library/react・@testing-library/user-event・@testing-library/jest-dom・ESLint（typescript-eslint, react-hooks）を入れて `npm install` する。`App` はテンプレートのまま、または空の `<div />` にしておく。

- [ ] **Step 2: 失敗するテストを書く**

`src/App.test.tsx`:
```tsx
import { render, screen } from '@testing-library/react'
import App from './App'

it('shows the app title', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'PFC管理' })).toBeInTheDocument()
})
```

- [ ] **Step 3: テストが失敗することを確認する**

Run: `npx vitest run src/App.test.tsx`
Expected: FAIL（見出し「PFC管理」が見つからない）

- [ ] **Step 4: `App` を実装する**

`App` は見出し「PFC管理」だけを表示する。

- [ ] **Step 5: テストが通ることを確認する**

Run: `npm test && npm run lint && npm run build`
Expected: すべて成功（exit 0）

- [ ] **Step 6: コミット**

```bash
git add -A
git commit -m "chore: scaffold Vite React TS app with Vitest and ESLint"
```

### Task 2: GitHub Actions でテストを実行する

**Files:**
- Create: `.github/workflows/test.yml`

**Interfaces:**
- Consumes: Task 1 の npm scripts（`npm ci`, `lint`, `test`, `build`）
- Produces: pull_request と main への push で動く `test` ジョブ（Node 22 LTS。`actions/setup-node` の `node-version: 22`）

- [ ] **Step 1: 失敗確認の代わりに、ワークフローの検証コマンドを決める**

検証は `actionlint` 相当の構文確認（`npx --yes @action-validator/cli .github/workflows/test.yml` などでも可）と、PRのActions実行結果で行う。ローカルで実行できない部分はPRのCI結果で確認する。

- [ ] **Step 2: ワークフローを書く**

`on: [pull_request, push(branches: main)]`、`actions/checkout`、`actions/setup-node`（cache: npm）、`npm ci`、`npm run lint`、`npm test`、`npm run build` の順。

- [ ] **Step 3: 検証**

Run: `npx --yes @action-validator/cli .github/workflows/test.yml`
Expected: エラーなし。加えて、PRを作成した後にActionsの `test` ジョブが成功していること。

- [ ] **Step 4: コミット**

```bash
git add .github/workflows/test.yml
git commit -m "ci: run lint, tests and build on pull requests"
```

### Task 3: 成分表の変換スクリプト

**Files:**
- Create: `src/data/types.ts`（`FoodRecord` 型。画面側とスクリプトの両方が使うので `src/` に置く）
- Create: `scripts/parse-value.ts`（数値パース関数だけを切り出す）
- Create: `scripts/parse-value.test.ts`
- Create: `scripts/food-rows.ts`（見出しから列を探す関数と、行 → `FoodRecord` の変換。Excel を読まない純粋関数）
- Create: `scripts/food-rows.test.ts`
- Create: `scripts/build-foods.ts`（Excel を読み、`food-rows.ts` を呼んで `src/data/foods.json` に書き出す薄い入口）
- Modify: `package.json`（`xlsx` と `tsx` を devDependencies に追加、`"build:foods": "tsx scripts/build-foods.ts"` を追加）
- Modify: `tsconfig.node.json`（`include` に `scripts` を足し、`npm run build` の型チェック対象にする。`types` に `vitest/globals` と `node` を足す。`src/data/types.ts` を import して TS6307（別プロジェクトのファイル）が出たら、そのファイルも `include` に足す）

**Interfaces:**
- Consumes: 成分表の Excel ファイル（ローカルパスを引数で受け取る。リポジトリにはコミットしない）
- Produces:
  - `parseValue(raw: unknown): { value: number; noData: boolean }`
  - 変換結果の型 `FoodRecord`（`src/data/types.ts`。Task 4 以降が使う）:
    `{ id: string; name: string; kcal: number; protein: number; fat: number; carbs: number; noData: boolean }`
    （`id` は食品番号の文字列で、先頭の0を残す。例 `'01001'`。`noData` は4列のどれかが「-」または空欄なら true）
  - `COLUMNS`: 上の「使う列」の表を定数にしたもの（見出し名と成分識別子）
  - `findColumns(headerRows: unknown[][]): { id: number; name: number; kcal: number; protein: number; fat: number; carbs: number }` — 見出し行から列番号を探す。見つからない列があれば例外
  - `rowsToFoods(rows: unknown[][], cols: ReturnType<typeof findColumns>): FoodRecord[]` — 食品番号が空の行（見出し・注記）は飛ばす

- [ ] **Step 0: 準備（コードは書かない）**

`xlsx` は SheetJS 公式の配布から入れる: `npm i -D https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`（npm レジストリの `xlsx` は 0.18.5 で止まっており既知の脆弱性がある）。`npm i -D tsx`。上の「成分表データの入手元」から Excel を `.cache/` にダウンロードし、どちらのファイルを使うかと、見出し行の構造（何行目に見出し・成分識別子があるか）を確認する。

- [ ] **Step 1: 失敗するテストを書く**

`scripts/parse-value.test.ts`:
```ts
import { parseValue } from './parse-value'

it.each([
  ['Tr', { value: 0, noData: false }],
  ['(Tr)', { value: 0, noData: false }],
  ['(3.2)', { value: 3.2, noData: false }],
  ['(0)', { value: 0, noData: false }],
  ['-', { value: 0, noData: true }],
  ['12.5', { value: 12.5, noData: false }],
  [12.5, { value: 12.5, noData: false }],
  ['', { value: 0, noData: true }],
  [undefined, { value: 0, noData: true }],
])('parseValue(%j) -> %j', (input, expected) => {
  expect(parseValue(input)).toEqual(expected)
})
```

`scripts/food-rows.test.ts`（列の取り違えを防ぐテスト。見出しは実ファイルの構造に合わせて直してよいが、**紛らわしい列を必ず含める**）:
```ts
import { findColumns, rowsToFoods } from './food-rows'

const header = [
  ['食品群', '食品番号', '索引番号', '食品名', '廃棄率', 'エネルギー（kJ）', 'エネルギー（kcal）', '水分',
   'アミノ酸組成によるたんぱく質', 'たんぱく質', '脂肪酸のトリアシルグリセロール当量', 'コレステロール', '脂質',
   '利用可能炭水化物（単糖当量）', '利用可能炭水化物（質量計）', '差引き法による利用可能炭水化物', '食物繊維総量', '糖アルコール', '炭水化物'],
]
const row = ['01', '01001', '1', 'アマランサス 玄穀', '0', '1452', '343', '13.5',
  '(11.3)', '12.7', '5.0', '(0)', '6.0', '63.5', '57.8', '59.9', '7.4', '-', '64.9']

it('picks the traditional columns, not the composition-based ones', () => {
  const cols = findColumns(header)
  const [food] = rowsToFoods([row], cols)
  expect(food).toEqual({ id: '01001', name: 'アマランサス 玄穀', kcal: 343, protein: 12.7, fat: 6.0, carbs: 64.9, noData: false })
})

it('marks noData when one of the four values is "-"', () => {
  const cols = findColumns(header)
  const r = [...row]; r[12] = '-'
  expect(rowsToFoods([r], cols)[0]).toMatchObject({ fat: 0, noData: true })
})

it('skips rows without a food number and throws when a column is missing', () => {
  const cols = findColumns(header)
  expect(rowsToFoods([['', '', '', '注記']], cols)).toEqual([])
  expect(() => findColumns([header[0].filter((h) => h !== '炭水化物')])).toThrow()
})
```
（上の行の数値はテスト用の値でよい。実ファイルの見出しが成分識別子の行を持つ場合は、`findColumns` を識別子優先で探す実装にし、テストの見出しにも識別子の行を足す）

- [ ] **Step 2: テストが失敗することを確認する**

Run: `npx vitest run scripts`
Expected: FAIL（`parse-value` と `food-rows` が存在しない）

- [ ] **Step 3: 実装する**

`parseValue` は「Tr」「(Tr)」→0、「(数値)」→その数値、「-」・空欄・undefined→0 かつ `noData: true`、数値・数値文字列→そのまま。`findColumns` は「使う列」の表に従い、**見出しの完全一致**（全角・半角括弧の違いは正規化してよい）で探す。「たんぱく質」で部分一致させると「アミノ酸組成によるたんぱく質」に当たるので、部分一致は使わない。`build-foods.ts` は Excel の最初のシート（または本表のシート）を `XLSX.utils.sheet_to_json(sheet, { header: 1 })` で配列にし、見出し行と本体行に分けて `findColumns` → `rowsToFoods` を呼び、`src/data/foods.json` に書き出して件数を表示する。

- [ ] **Step 4: テストが通ることを確認する**

Run: `npx vitest run scripts`
Expected: PASS

- [ ] **Step 5: 変換を実行できることを確認する**

Run: `npm run build:foods -- .cache/<ダウンロードした本表>.xlsx`
Expected: `src/data/foods.json` が作られ、標準出力に件数（約2,500前後）が出る。

- [ ] **Step 6: コミット**

```bash
git add scripts src/data/types.ts package.json package-lock.json tsconfig.node.json .gitignore
git commit -m "feat: add food composition table conversion script"
```

（`src/data/foods.json` は Task 4 でコミットする）

### Task 4: 同梱する食品データ（foods.json）の検証

**Files:**
- Create: `src/data/foods.json`（Task 3 の変換結果）
- Create: `src/data/foods.test.ts`

**Interfaces:**
- Consumes: Task 3 の `FoodRecord`（`src/data/types.ts`）
- Produces: `src/data/foods.json`（配列）。`src/data/foods.ts` が `export const foods: FoodRecord[]` を返す（JSON の import のみ。`import data from './foods.json'` を `as FoodRecord[]` で型付けする。必要なら tsconfig の `resolveJsonModule` を有効にする）。

- [ ] **Step 1: 失敗するテストを書く**

`src/data/foods.test.ts`:
```ts
import { foods } from './foods'

it('has roughly 2500 items, unique ids and no NaN values', () => {
  expect(foods.length).toBeGreaterThan(2400)
  expect(new Set(foods.map((f) => f.id)).size).toBe(foods.length)
  for (const f of foods) {
    expect(f.id).toMatch(/^\d{5}$/)
    expect(Number.isFinite(f.kcal)).toBe(true)
    expect(Number.isFinite(f.protein)).toBe(true)
    expect(Number.isFinite(f.fat)).toBe(true)
    expect(Number.isFinite(f.carbs)).toBe(true)
  }
})

it('contains the chicken breast used in the spec example with the traditional-column values', () => {
  const hit = foods.find((f) => f.name.includes('にわとり') && f.name.includes('若どり') && f.name.includes('むね') && f.name.includes('皮なし') && f.name.includes('生'))
  expect(hit).toBeDefined()
  // 期待値は Excel の該当行（食品番号 11220 の想定）の「エネルギー（kcal）」「たんぱく質」「脂質」「炭水化物」列を目で読んで書く。
  // 「アミノ酸組成によるたんぱく質」など組成ベースの列の値になっていたら列の取り違え。
  expect(hit).toMatchObject({ kcal: /* Excel の値 */, protein: /* Excel の値 */, fat: /* Excel の値 */, carbs: /* Excel の値 */ })
})
```

- [ ] **Step 2: テストが失敗することを確認する**

Run: `npx vitest run src/data/foods.test.ts`
Expected: FAIL（`foods.ts` が存在しない）

- [ ] **Step 3: `foods.ts` を作り、`foods.json` をコミットする**

`foods.ts` は `foods.json` を型付きで re-export するだけ。`foods.json` は Task 3 で生成したものを置く。

- [ ] **Step 4: テストが通ることを確認する**

Run: `npx vitest run src/data/foods.test.ts`
Expected: PASS

- [ ] **Step 5: コミット**

```bash
git add src/data
git commit -m "feat: bundle food composition data (MEXT 8th edition 2023 supplement)"
```

### Task 5: 栄養計算ロジック

**Files:**
- Create: `src/domain/types.ts`（`FoodRef`, `Ingredient`, `Nutrition`）
- Create: `src/domain/nutrition.ts`
- Create: `src/domain/nutrition.test.ts`

**Interfaces:**
- Consumes: Task 4 の `FoodRecord`（材料の `food` は `FoodRecord` または自作食材から作る。変換は Task 14 の `buildCandidates` が行う）
- Produces（exact）:
  - `type FoodRef = { key?: string; name: string; kcal: number; protein: number; fat: number; carbs: number; unit: 'g' | 'piece'; gramsPerPiece?: number }`
    （`key` は Task 12・Task 14 と同じ一意キー: 成分表は `'mext:' + 食品番号`、自作は `'custom:' + id`。`unit: 'g'` のとき kcal〜carbs は100gあたり、`unit: 'piece'` のときは1個あたりの値）
  - `type Ingredient = { food: FoodRef; amount: number }`
    （`amount` は g、または `unit: 'piece'` のとき個数。0.5 なども可）
  - `type Nutrition = { kcal: number; protein: number; fat: number; carbs: number }`
  - `computeIngredientNutrition(ing: Ingredient): Nutrition` — `unit: 'g'` は「100gあたりの値 × amount / 100」、`unit: 'piece'` は「1個あたりの値 × amount」。`gramsPerPiece` は計算に使わない
  - `computeRecipe(ingredients: Ingredient[], servings: number): { total: Nutrition; perServing: Nutrition }`
  - `pfcRatio(n: Nutrition): { protein: number; fat: number; carbs: number }` — エネルギー比（P×4, F×9, C×4 の割合、%、合計100）
  - `roundForDisplay(n: Nutrition): { kcal: number; protein: number; fat: number; carbs: number }` — kcal 整数、PFC 小数1桁

- [ ] **Step 1: 失敗するテストを書く**

`src/domain/nutrition.test.ts` に最低限次を書く（数値はテスト用の値）:
```ts
import { computeIngredientNutrition, computeRecipe, pfcRatio, roundForDisplay } from './nutrition'

const chicken = { name: '鶏むね', kcal: 108, protein: 22.3, fat: 1.5, carbs: 0, unit: 'g' as const }
const protein = { name: 'プロテイン', kcal: 120, protein: 24, fat: 1.5, carbs: 3, unit: 'piece' as const }

it('scales per-100g values by amount', () => {
  const r = computeIngredientNutrition({ food: chicken, amount: 200 })
  expect(r.kcal).toBeCloseTo(216)
  expect(r.protein).toBeCloseTo(44.6)
})

it('divides the recipe total by servings', () => {
  const r = computeRecipe([{ food: chicken, amount: 200 }], 2)
  expect(r.perServing.kcal).toBeCloseTo(108)
})

it('throws on servings <= 0 (review focus 2)', () => {
  expect(() => computeRecipe([{ food: chicken, amount: 200 }], 0)).toThrow()
})

it('treats NaN or negative amounts as an error (review focus 1)', () => {
  expect(() => computeIngredientNutrition({ food: chicken, amount: NaN })).toThrow()
  expect(() => computeIngredientNutrition({ food: chicken, amount: -1 })).toThrow()
})

it('accepts fractional servings such as 0.5 (review focus 3)', () => {
  const r = computeRecipe([{ food: chicken, amount: 200 }], 0.5)
  expect(r.perServing.kcal).toBeCloseTo(432)
})

it('counts the same food listed twice (review focus 4)', () => {
  const r = computeRecipe([{ food: chicken, amount: 100 }, { food: chicken, amount: 100 }], 1)
  expect(r.total.kcal).toBeCloseTo(216)
})

it('multiplies per-piece values by the count, with or without gramsPerPiece', () => {
  expect(computeIngredientNutrition({ food: protein, amount: 0.5 }).kcal).toBeCloseTo(60)
  expect(computeIngredientNutrition({ food: { ...protein, gramsPerPiece: 30 }, amount: 2 }).protein).toBeCloseTo(48)
})

it('returns zeros for a recipe without ingredients', () => {
  expect(computeRecipe([], 1).total).toEqual({ kcal: 0, protein: 0, fat: 0, carbs: 0 })
})

it('computes PFC energy ratio (P*4, F*9, C*4) that sums to 100', () => {
  const ratio = pfcRatio({ kcal: 0, protein: 25, fat: 0, carbs: 25 })
  expect(ratio.protein).toBeCloseTo(50)
  expect(ratio.carbs).toBeCloseTo(50)
  const r2 = pfcRatio({ kcal: 216, protein: 44.6, fat: 3, carbs: 0 })
  expect(r2.protein + r2.fat + r2.carbs).toBeCloseTo(100)
  expect(pfcRatio({ kcal: 0, protein: 0, fat: 0, carbs: 0 })).toEqual({ protein: 0, fat: 0, carbs: 0 })
})

it('rounds kcal to integer and PFC to one decimal only for display', () => {
  expect(roundForDisplay({ kcal: 216.4, protein: 44.56, fat: 3.04, carbs: 0.01 })).toEqual({ kcal: 216, protein: 44.6, fat: 3.0, carbs: 0.0 })
})
```

- [ ] **Step 2: テストが失敗することを確認する**

Run: `npx vitest run src/domain/nutrition.test.ts`
Expected: FAIL（モジュールが存在しない）

- [ ] **Step 3: 実装する**

各関数を Interfaces の型どおりに実装する。`amount` が NaN・負・非有限のときは例外を投げる（画面側で捕まえて表示する）。`amount` が 0 は許して 0 を返す。`servings` が 0 以下・NaN・非有限なら例外。PFC比率は `P×4`・`F×9`・`C×4` の和を分母にする（成分表の kcal 列は分母に使わない）。分母が 0 のときは全部 0 を返す。`piece` 単位は「1個あたりの値 × 個数」で、`gramsPerPiece` の有無に関係なく計算できる（設計書 §5.3 で1個の重さは任意のため）。

- [ ] **Step 4: テストが通ることを確認する**

Run: `npx vitest run src/domain/nutrition.test.ts`
Expected: PASS

- [ ] **Step 5: コミット**

```bash
git add src/domain
git commit -m "feat: add nutrition calculation (recipe totals, per serving, PFC ratio)"
```

### Task 6: ① の完了確認

**Files:** なし（確認のみ）

- [ ] **Step 1: 全体を実行する**

Run: `npm run lint && npm test && npm run build`
Expected: すべて成功。GitHub Actionsの `test` ジョブが緑であること。

- [ ] **Step 2: PRを作成する**（マージはコーディネーターが行う。mainにマージされたら ② を開始できる）

---

## ② データ保存（IndexedDB / Dexie）

前提: ① が main にマージ済み。`FoodRef`・`Ingredient`・`Nutrition`・`FoodRecord` の型と `foods` を使う。

### Task 7: Dexie のスキーマとテスト環境

**Files:**
- Create: `src/db/db.ts`（`class PfcDb extends Dexie`）
- Create: `src/db/db.test.ts`
- Create: `src/db/types.ts`（`CustomFood`, `Recipe`, `DiaryEntry`）
- Modify: `src/test/setup.ts`（先頭で `fake-indexeddb/auto` を import し、`afterEach` で既定インスタンス `db` の全テーブルを `clear()` する。画面テストどうしでデータが残らないようにするため）
- Modify: `package.json`（dexie を dependencies、fake-indexeddb を devDependencies）

**Interfaces:**
- Consumes: Task 5 の `Ingredient`, `Nutrition`
- Produces（exact）:
  - `type CustomFood = { id?: number; name: string; unit: 'g' | 'piece'; kcal: number; protein: number; fat: number; carbs: number; gramsPerPiece?: number; createdAt: number }`
  - `type Recipe = { id?: number; name: string; servings: number; ingredients: Ingredient[]; memo: string; favorite: boolean; createdAt: number; updatedAt: number }`
  - `type DiaryEntry = { id?: number; date: string /* YYYY-MM-DD */; label: string; kind: 'recipe' | 'food'; servings?: number; amount?: number; unit?: 'g' | 'piece'; nutrition: Nutrition; createdAt: number }`（`kind: 'recipe'` は `servings`、`kind: 'food'` は `amount` と `unit` を持つ。`nutrition` は記録時点のコピー）
  - `type RecentFood = { key: string; usedAt: number }`
  - `class PfcDb extends Dexie` with tables `customFoods`, `recipes`, `diary`, `recentFoods`
  - `export const db = new PfcDb()`（アプリ全体で使う既定インスタンス。画面はこれを使う）
- DB 名: `pfc-app`、version 1。

- [ ] **Step 1: 失敗するテストを書く**

`db.test.ts` で、各テーブルに1件 `add` して `count()` が1になることを確認する（既定インスタンス `db` を使い、`afterEach` の clear に任せる）。

- [ ] **Step 2: 失敗を確認する**

Run: `npx vitest run src/db/db.test.ts`
Expected: FAIL（`db.ts` が存在しない）

- [ ] **Step 3: 実装する**

Interfaces どおりに `db.ts` と `types.ts` を書く。`recipes` は `++id, favorite, updatedAt`、`diary` は `++id, date`、`customFoods` は `++id, name`、`recentFoods` は `key, usedAt` のインデックスにする。

- [ ] **Step 4: テストが通ることを確認する**

Run: `npx vitest run src/db`
Expected: PASS

- [ ] **Step 5: コミット**

```bash
git add src/db src/test package.json package-lock.json
git commit -m "feat: add Dexie database schema"
```

### Task 8: 自作食材の CRUD

**Files:**
- Create: `src/db/customFoods.ts`
- Create: `src/db/customFoods.test.ts`

**Interfaces:**
- Consumes: Task 7 の `PfcDb`, `CustomFood`
- Produces（exact）:
  - `addCustomFood(db: PfcDb, input: Omit<CustomFood, 'id' | 'createdAt'>): Promise<number>`
  - `updateCustomFood(db: PfcDb, id: number, patch: Partial<Omit<CustomFood, 'id' | 'createdAt'>>): Promise<void>`
  - `deleteCustomFood(db: PfcDb, id: number): Promise<void>`
  - `listCustomFoods(db: PfcDb): Promise<CustomFood[]>`

- [ ] **Step 1: 失敗するテストを書く**

追加→一覧に出る、更新で kcal が変わる、削除で一覧から消える、の3件。`unit: 'piece'` で `gramsPerPiece` 無しは追加できる（任意項目）ことも確認する。`kcal` などが NaN・負の数なら例外になることも確認する（画面の検証漏れに備える）。

- [ ] **Step 2: 失敗を確認する**

Run: `npx vitest run src/db/customFoods.test.ts`
Expected: FAIL

- [ ] **Step 3: 実装する**

`createdAt` は `Date.now()` を入れる。

- [ ] **Step 4: 通す**

Run: `npx vitest run src/db/customFoods.test.ts`
Expected: PASS

- [ ] **Step 5: コミット**

```bash
git add src/db/customFoods.ts src/db/customFoods.test.ts
git commit -m "feat: add custom food repository"
```

### Task 9: レシピの CRUD・お気に入り・複製

**Files:**
- Create: `src/db/recipes.ts`
- Create: `src/db/recipes.test.ts`

**Interfaces:**
- Consumes: Task 7 の `PfcDb`, `Recipe`
- Produces（exact）:
  - `saveRecipe(db: PfcDb, input: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'> & { id?: number }): Promise<number>` — `id` 無しは新規、有りは更新（`updatedAt` を更新、`createdAt` は保持）
  - `getRecipe(db: PfcDb, id: number): Promise<Recipe | undefined>`
  - `deleteRecipe(db: PfcDb, id: number): Promise<void>`
  - `setFavorite(db: PfcDb, id: number, favorite: boolean): Promise<void>`
  - `duplicateRecipe(db: PfcDb, id: number): Promise<number>` — 名前に「（コピー）」を付け、`favorite` は false にする
  - `listRecipes(db: PfcDb, opts?: { favoriteOnly?: boolean }): Promise<Recipe[]>` — 更新日時の新しい順。料理名での絞り込みはここでは行わず、Task 17 で Task 14 の `filterRecipesByName` を使う（表記ゆれの正規化を1か所にまとめるため）

- [ ] **Step 1: 失敗するテストを書く**

保存→取得、更新で `updatedAt` が変わり `createdAt` が変わらない、お気に入り絞り込み、複製で名前に「（コピー）」が付き favorite が false で材料・メモが同じ、一覧が更新日時の新しい順、削除で取得できなくなる、の6件。`updatedAt` の比較は `vi.useFakeTimers()` と `vi.setSystemTime()` で時刻を進めて行う（同じミリ秒で保存されて比較が不安定にならないように）。`servings` が 0 以下・NaN なら `saveRecipe` は例外。

- [ ] **Step 2: 失敗を確認する**

Run: `npx vitest run src/db/recipes.test.ts`
Expected: FAIL

- [ ] **Step 3: 実装する**

- [ ] **Step 4: 通す**

Run: `npx vitest run src/db/recipes.test.ts`
Expected: PASS

- [ ] **Step 5: コミット**

```bash
git add src/db/recipes.ts src/db/recipes.test.ts
git commit -m "feat: add recipe repository with favorites and duplicate"
```

### Task 10: 1日の記録（diary）

**Files:**
- Create: `src/db/diary.ts`
- Create: `src/db/diary.test.ts`

**Interfaces:**
- Consumes: Task 7 の `PfcDb`, `DiaryEntry`, `Recipe`。Task 5 の `FoodRef`, `computeRecipe`, `computeIngredientNutrition`
- Produces（exact）:
  - `addRecipeEntry(db: PfcDb, recipe: Recipe, date: string, servings: number): Promise<number>` — `servings` > 0。栄養値は `computeRecipe(recipe.ingredients, recipe.servings).perServing × servings` をコピーして保存する。`label` は料理名。
  - `addFoodEntry(db: PfcDb, food: FoodRef, date: string, amount: number): Promise<number>` — `computeIngredientNutrition` で計算して保存。`label` は食品名、`unit` は `food.unit`
  - `listEntriesByDate(db: PfcDb, date: string): Promise<DiaryEntry[]>`
  - `dayTotal(entries: DiaryEntry[]): Nutrition`
  - `deleteEntry(db: PfcDb, id: number): Promise<void>`

- [ ] **Step 1: 失敗するテストを書く**

- 0.5人前で追加すると、栄養値が 1人前の半分になる（review focus 3）
- 追加後にレシピの材料を変えても、既存の記録の kcal は変わらない（設計書 §5.4）
- `dayTotal` が同日の合計を返す。別の日は含まない。空配列なら全部0
- 日付文字列 `YYYY-MM-DD` で絞り込める
- 「1個あたり」の食品を 0.5 個で追加すると、1個あたり値の半分になる
- `deleteEntry` で消える
- `servings`/`amount` が 0 以下・NaN なら例外になり、何も保存されない

- [ ] **Step 2: 失敗を確認する**

Run: `npx vitest run src/db/diary.test.ts`
Expected: FAIL

- [ ] **Step 3: 実装する**

記録時点の値をコピーして保存する。`servings`/`amount` が 0 以下・NaN のときは例外。

- [ ] **Step 4: 通す**

Run: `npx vitest run src/db/diary.test.ts`
Expected: PASS

- [ ] **Step 5: コミット**

```bash
git add src/db/diary.ts src/db/diary.test.ts
git commit -m "feat: add daily diary repository with snapshot nutrition"
```

### Task 11: 書き出し・読み込み（バックアップ JSON）

**Files:**
- Create: `src/io/backup.ts`
- Create: `src/io/backup.test.ts`

**Interfaces:**
- Consumes: Task 7 の `PfcDb` とテーブル全体
- Produces（exact）:
  - `type BackupFile = { app: 'pfc-app'; schemaVersion: 1; exportedAt: string; customFoods: CustomFood[]; recipes: Recipe[]; diary: DiaryEntry[] }`（`recentFoods` は書き出さない。端末ごとの履歴なので）
  - `class BackupError extends Error`（`message` は利用者に見せる日本語）
  - `exportBackup(db: PfcDb): Promise<BackupFile>`
  - `parseBackup(text: string): BackupFile` — JSON 解析、`app` と `schemaVersion` の確認、必須配列の存在確認。不正なら `BackupError`（メッセージは日本語）を投げる
  - `importBackup(db: PfcDb, backup: BackupFile, mode: 'replace' | 'merge'): Promise<{ recipes: number; diary: number; customFoods: number }>` — `replace` は全テーブル（`recentFoods` を含む）を消してから、id を保ったまま入れる。`merge` は既存に追加する（id を外して振り直す）。**トランザクションで一括**（途中失敗で中途半端にならない）。merge で自作食材の id が変わると、レシピの材料の `food.key`（`'custom:' + 旧id`）は古いままになるが、材料は栄養値のコピーを持つので計算には影響しない（Global Constraints）

- [ ] **Step 1: 失敗するテストを書く**

- export → parse → replace import で、件数と内容が一致する
- merge は既存データを残して追加する
- `parseBackup` は壊れたJSON・`app` 違い・`schemaVersion` 違い（古い・新しいの両方）・配列欠落のすべてで `BackupError` を投げる（review focus 5）
- 読み込み中に例外が出たら、既存データは変わらない（replace でも）。例外の起こし方の例: `replace` で同じ `id` のレシピを2件含むバックアップを読み込むと `bulkAdd` が失敗する → 既存のレシピ件数と内容が読み込み前と同じであることを確かめる
- 書き出し → 読み込み後も、レシピの材料（`FoodRef` の値）と記録の `nutrition` がそのまま残る

- [ ] **Step 2: 失敗を確認する**

Run: `npx vitest run src/io/backup.test.ts`
Expected: FAIL

- [ ] **Step 3: 実装する**

`db.transaction('rw', db.tables, ...)` を使う。

- [ ] **Step 4: 通す**

Run: `npx vitest run src/io/backup.test.ts`
Expected: PASS

- [ ] **Step 5: コミット**

```bash
git add src/io
git commit -m "feat: add JSON backup export and import"
```

### Task 12: 最近使った食材

**Files:**
- Create: `src/db/recentFoods.ts`
- Create: `src/db/recentFoods.test.ts`

**Interfaces:**
- Consumes: Task 7 の `PfcDb`（`recentFoods` テーブル）
- Produces（exact）:
  - `touchRecentFood(db: PfcDb, key: string): Promise<void>` — `key` は食材の一意キー（成分表は `'mext:' + id`、自作は `'custom:' + id`）
  - `listRecentFoodKeys(db: PfcDb, limit: number): Promise<string[]>` — 新しい順

- [ ] **Step 1: 失敗するテストを書く**: 3件触って順番が新しい順になる。同じkeyは重複しない。`limit` で件数が切られる。
- [ ] **Step 2: 失敗確認** → `npx vitest run src/db/recentFoods.test.ts` FAIL
- [ ] **Step 3: 実装**
- [ ] **Step 4: 通す** → `npx vitest run src/db/recentFoods.test.ts` PASS
- [ ] **Step 5: コミット**

```bash
git add src/db/recentFoods.ts src/db/recentFoods.test.ts
git commit -m "feat: track recently used foods"
```

② 完了: `npm run lint && npm test && npm run build` が通ること。PRを作る（マージはコーディネーターが行う）。

---

## ③ 画面

前提: ② が main にマージ済み。画面は `src/domain` と `src/db` と `src/io` を呼ぶだけにし、計算や保存のロジックを画面側に書かない。

### Task 13: アプリ骨格（下部タブ・ルーティング）

**Files:**
- Create: `src/ui/AppShell.tsx`（下部タブ: 材料・レシピ・記録・設定）
- Create: `src/ui/AppShell.test.tsx`
- Modify: `src/App.tsx`（AppShell を表示し、Task 1 の見出しテストを置き換える）
- Modify: `package.json`（react-router-dom を追加。ルーターは HashRouter）

**Interfaces:**
- Consumes: Task 7 の既定インスタンス `db`
- Produces: ルート `#/foods`, `#/recipes`, `#/recipes/new`, `#/recipes/:id`, `#/recipes/:id/edit`, `#/diary`, `#/settings`。`#/` は `#/diary` へリダイレクトする（毎日使うのは記録なので）。この時点では各ルートは見出しだけの仮画面にし、Task 15〜19 で本物の画面に差し替える。HashRouter を使う理由: GitHub Pages で直接URLを開いたり再読み込みしたりしても404にならないため（オーナー確認済み）。

- [ ] **Step 1: 失敗するテストを書く**: 下部タブに「材料」「レシピ」「記録」「設定」の4つのリンクがある。「記録」を押すと `#/diary` になる。`#/` を開くと記録の画面になる。Task 1 の `App.test.tsx` は「下部タブが表示される」テストに書き換える。
- [ ] **Step 2: 失敗確認** → `npx vitest run src/ui/AppShell.test.tsx` FAIL
- [ ] **Step 3: 実装**（タブは片手で押せる大きさにする。配色は builder 判断: 設計書 §8）
- [ ] **Step 4: 通す** → `npx vitest run src/ui` PASS
- [ ] **Step 5: コミット**

```bash
git add src/ui src/App.tsx src/App.test.tsx package.json package-lock.json
git commit -m "feat: add app shell with bottom tabs and hash routing"
```

### Task 14: 材料の検索（表記ゆれ対応・最近使った食材・自作食材）

**Files:**
- Create: `src/domain/search.ts`
- Create: `src/domain/search.test.ts`
- Create: `src/domain/aliases.ts`（検索用の別名辞書。よく使う食材だけ）
- Create: `src/ui/FoodSearch.tsx`
- Create: `src/ui/FoodSearch.test.tsx`

**Interfaces:**
- Consumes: Task 4 の `foods`、Task 7 の `CustomFood`、Task 8 の `listCustomFoods`、Task 12 の `listRecentFoodKeys`・`touchRecentFood`
- Produces（exact）:
  - `type SearchCandidate = FoodRef & { key: string; source: 'mext' | 'custom'; noData?: boolean }`（Task 5 の `FoodRef` に、必須の `key`・出どころ・データなしの印を足したもの。そのまま `Ingredient.food` に入れられる）
  - `buildCandidates(foods: FoodRecord[], customFoods: CustomFood[]): SearchCandidate[]` — 成分表は `key: 'mext:' + id`・`unit: 'g'`、自作は `key: 'custom:' + id`・自作食材の `unit` と `gramsPerPiece` をそのまま使う
  - `normalizeForSearch(text: string): string` — `normalize('NFKC')` のあと、カタカナをひらがなに、空白（全角含む）を除去、小文字化
  - `aliases: Record<string, string[]>`（`aliases.ts`。キーは食品番号、値は別名。例 `{ '11220': ['とりむね', '鶏むね', '鶏胸肉', 'むね肉'] }`。食品番号は Task 4 の foods.json で確認して書く）
  - `searchFoods(query: string, candidates: SearchCandidate[], opts?: { recentKeys?: string[]; limit?: number }): SearchCandidate[]` — 正規化した検索語が、正規化した食品名または別名に**部分一致**する候補を返す。並び順は「最近使った食材（`recentKeys` の順）→ 別名に一致 → 食品名の先頭に近い一致 → その他」。空の検索語は `[]`。`limit` の既定は50
  - `filterRecipesByName<T extends { name: string }>(recipes: T[], query: string): T[]` — 料理名を `normalizeForSearch` して部分一致（Task 17 が使う）
  - `FoodSearch` コンポーネント: props `{ onSelect: (c: SearchCandidate) => void }`。検索語が空のときは最近使った食材（最大10件）を出す。候補の行には食品名・100gあたり（または1個あたり）の kcal を出し、自作食材には「自作」、`noData` の食品には「一部データなし」の印を付ける（review focus 4、設計書 §5.1）。選ばれたら `touchRecentFood(db, c.key)` を呼んでから `onSelect` を呼ぶ

- [ ] **Step 1: 失敗するテストを書く**（検索ロジック）

```ts
import { buildCandidates, normalizeForSearch, searchFoods, filterRecipesByName } from './search'
import { foods } from '../data/foods'

const candidates = buildCandidates(foods, [])
const isTarget = (h: { name: string }) =>
  h.name.includes('若どり') && h.name.includes('むね') && h.name.includes('皮なし') && h.name.includes('生')

it('normalizes kana, width and spaces', () => {
  expect(normalizeForSearch('トリ　ムネ ＡＢＣ')).toBe('とりむねabc')
})

it.each(['とりむね', '鶏むね', '鶏 むね', 'トリムネ'])('finds 若どり むね 皮なし 生 within the top 10 by %s', (q) => {
  expect(searchFoods(q, candidates).slice(0, 10).some(isTarget)).toBe(true)
})

it('returns nothing for an empty query', () => {
  expect(searchFoods('', candidates)).toEqual([])
  expect(searchFoods('   ', candidates)).toEqual([])
})

it('keeps a custom food and a MEXT food with the same name as separate candidates (review focus 4)', () => {
  const mext = candidates.find((c) => c.name.includes('アマランサス'))!
  const both = buildCandidates(foods, [{ id: 1, name: mext.name, unit: 'g', kcal: 1, protein: 1, fat: 1, carbs: 1, createdAt: 0 }])
  const hits = searchFoods('あまらんさす', both)
  expect(hits.filter((h) => h.name === mext.name).map((h) => h.source).sort()).toEqual(['custom', 'mext'])
})

it('puts recently used foods first', () => {
  const hits = searchFoods('むね', candidates)
  const last = hits[hits.length - 1]
  expect(searchFoods('むね', candidates, { recentKeys: [last.key] })[0].key).toBe(last.key)
})

it('filters recipes by name with kana normalization', () => {
  expect(filterRecipesByName([{ name: 'チキンカレー' }, { name: '味噌汁' }], 'ちきん')).toEqual([{ name: 'チキンカレー' }])
})
```

`src/ui/FoodSearch.test.tsx`: 検索語を入力すると候補が出る、候補を押すと `onSelect` が呼ばれ、その食材が `recentFoods` に入る、検索語が空のときは最近使った食材が出る、自作食材に「自作」の印が出る。

- [ ] **Step 2: 失敗確認** → `npx vitest run src/domain/search.test.ts src/ui/FoodSearch.test.tsx` FAIL
- [ ] **Step 3: 実装**: カタカナ→ひらがなは Unicode 範囲（U+30A1〜U+30F6 を −0x60）の変換で行う。食品名の「［］」「＜＞」などの記号は、正規化で除いても残してもよい（テストが通ること）。2,500件程度なので、候補の正規化済み文字列は最初に1回だけ作って使い回す。
- [ ] **Step 4: 通す** → `npx vitest run src/domain src/ui/FoodSearch.test.tsx` PASS
- [ ] **Step 5: コミット**

```bash
git add src/domain/search.ts src/domain/search.test.ts src/domain/aliases.ts src/ui/FoodSearch.tsx src/ui/FoodSearch.test.tsx
git commit -m "feat: add food search with kana normalization and aliases"
```

### Task 15: 材料タブ（自作食材の登録・一覧・編集・削除）

**Files:**
- Create: `src/ui/CustomFoodForm.tsx`, `src/ui/CustomFoodForm.test.tsx`
- Create: `src/ui/FoodsPage.tsx`, `src/ui/FoodsPage.test.tsx`
- Modify: `src/ui/AppShell.tsx`（`#/foods` の仮画面を `FoodsPage` に差し替える）

**Interfaces:**
- Consumes: Task 8 の `addCustomFood`, `updateCustomFood`, `deleteCustomFood`, `listCustomFoods`。Task 14 の `FoodSearch`
- Produces:
  - `CustomFoodForm` props `{ initial?: CustomFood; onSaved: (id: number) => void; onCancel?: () => void }`。入力は名前、単位（「100gあたり」か「1個あたり」）、kcal・P・F・C（選んだ単位あたりの値）、1個の重さ（g、任意。「1個あたり」のときだけ出す）。`initial` があれば編集（`updateCustomFood`）、無ければ新規（`addCustomFood`）
  - `FoodsPage`（ルート `#/foods`）: 上に `FoodSearch`（選ぶと100gあたり／1個あたりの kcal・P・F・C を表示するだけ）、下に自作食材の一覧（編集・削除）と「自作食材を追加」ボタン

- [ ] **Step 1: 失敗するテストを書く**
  - `CustomFoodForm`: 名前が空なら保存ボタンが無効。「1個あたり」で1個の重さを空のまま保存すると `onSaved` が呼ばれ、DB に `unit: 'piece'` で入る。kcal に「abc」や負の数を入れるとエラーが出て保存されない（review focus 1）。`initial` を渡すと値が入った状態で開き、保存で更新される
  - `FoodsPage`: 自作食材が一覧に出る。削除は確認ダイアログ（`window.confirm` を `vi.spyOn` で差し替える）を経てから実行され、キャンセルすると消えない
- [ ] **Step 2: 失敗確認** → `npx vitest run src/ui/CustomFoodForm.test.tsx src/ui/FoodsPage.test.tsx` FAIL
- [ ] **Step 3: 実装**: 数値欄は `inputMode="decimal"`（スマホで数字キーボードを出す）。
- [ ] **Step 4: 通す** → `npx vitest run src/ui` PASS
- [ ] **Step 5: コミット**

```bash
git add src/ui/CustomFoodForm.tsx src/ui/CustomFoodForm.test.tsx src/ui/FoodsPage.tsx src/ui/FoodsPage.test.tsx src/ui/AppShell.tsx
git commit -m "feat: add foods tab with custom food registration"
```

### Task 16: レシピ編集（材料の追加・量・結果の表示）

**Files:**
- Create: `src/ui/RecipeEditor.tsx`
- Create: `src/ui/RecipeEditor.test.tsx`
- Create: `src/ui/NutritionSummary.tsx`（kcal・P・F・C と PFC比率の表示。Task 17・Task 18 でも使う）
- Modify: `src/ui/AppShell.tsx`（`#/recipes/new` と `#/recipes/:id/edit` を差し替える）

**Interfaces:**
- Consumes: Task 5 の `computeRecipe`, `pfcRatio`, `roundForDisplay`。Task 9 の `saveRecipe`, `getRecipe`。Task 14 の `FoodSearch`, `SearchCandidate`。Task 15 の `CustomFoodForm`
- Produces: ルート `#/recipes/new` と `#/recipes/:id/edit` の画面。入力は料理名、何人前（小数可）、材料の行（食材名・量・単位「g」または「個」・行の削除）、メモ（作り方などの自由記述）。料理全体と1人前の2つの `NutritionSummary` を出す。保存すると `#/recipes/:id` へ移る。`NutritionSummary` props `{ title: string; nutrition: Nutrition }`（中で `roundForDisplay` と `pfcRatio` を呼ぶ。比率は整数%で表示）。
- 材料の行には `FoodSearch` で選んだ `SearchCandidate` をそのまま `Ingredient.food` として入れる（栄養値のコピーを持つ。Global Constraints）。

- [ ] **Step 1: 失敗するテストを書く**
  - 材料を追加し、量に「200」を入れると合計のkcalが表示される
  - 量が空欄・「abc」・負の数のとき、結果欄にエラーが出て画面が壊れない（review focus 1）
  - 何人前が 0 または空欄のとき、保存ボタンが押せず、1人前の値が出ない（review focus 2）
  - 同じ食材を2回追加すると、合計が2行分になる（review focus 4）
  - 「1個あたり」の自作食材は量の単位が「個」になり、0.5 を入れられる（review focus 3）
  - 料理名・何人前・材料・メモを入れて保存すると DB にレシピが入り、`#/recipes/:id` に移る。`#/recipes/:id/edit` で開くと保存済みの値が入っている
- [ ] **Step 2: 失敗確認** → `npx vitest run src/ui/RecipeEditor.test.tsx` FAIL
- [ ] **Step 3: 実装**: 計算は Task 5 の関数だけを呼ぶ。例外は画面で捕まえてエラー文を表示する。量の入力欄は `inputMode="decimal"`。材料検索の画面から自作食材をその場で登録できるように、`CustomFoodForm` を開くボタンを置く。
- [ ] **Step 4: 通す** → `npx vitest run src/ui` PASS
- [ ] **Step 5: コミット**

```bash
git add src/ui/RecipeEditor.tsx src/ui/RecipeEditor.test.tsx src/ui/NutritionSummary.tsx src/ui/AppShell.tsx
git commit -m "feat: add recipe editor with live nutrition summary"
```

### Task 17: レシピ一覧・詳細（お気に入り・検索・複製・削除）

**Files:**
- Create: `src/ui/RecipeList.tsx`, `src/ui/RecipeList.test.tsx`
- Create: `src/ui/RecipeDetail.tsx`, `src/ui/RecipeDetail.test.tsx`
- Modify: `src/ui/AppShell.tsx`（`#/recipes` と `#/recipes/:id` を差し替える）

**Interfaces:**
- Consumes: Task 9 の `listRecipes`, `getRecipe`, `setFavorite`, `duplicateRecipe`, `deleteRecipe`。Task 5 の `computeRecipe`。Task 14 の `filterRecipesByName`。Task 16 の `NutritionSummary`
- Produces: ルート `#/recipes`（一覧。お気に入りの絞り込み、料理名での検索、各行に1人前の kcal、「新しいレシピ」ボタン）、`#/recipes/:id`（詳細。材料の一覧、料理全体・1人前・PFC比率、メモ、複製、お気に入り切替、削除、編集へのリンク）

- [ ] **Step 1: 失敗するテストを書く**
  - お気に入りフィルタで、お気に入り以外が消える
  - 料理名の検索語を入れると、一致するレシピだけが出る（カタカナ・ひらがなの違いを吸収する）
  - 複製ボタンで「（コピー）」付きのレシピができ、その詳細に移る
  - 削除は確認ダイアログを経てから実行される（確認をキャンセルすると消えない）
  - 存在しない id の詳細を開くと「見つかりません」と出て画面が壊れない
- [ ] **Step 2: 失敗確認** → `npx vitest run src/ui/Recipe` FAIL
- [ ] **Step 3: 実装**
- [ ] **Step 4: 通す** → `npx vitest run src/ui` PASS
- [ ] **Step 5: コミット**

```bash
git add src/ui/RecipeList.tsx src/ui/RecipeList.test.tsx src/ui/RecipeDetail.tsx src/ui/RecipeDetail.test.tsx src/ui/AppShell.tsx
git commit -m "feat: add recipe list and detail with favorites and duplicate"
```

### Task 18: 1日の記録画面

**Files:**
- Create: `src/ui/DiaryPage.tsx`, `src/ui/DiaryPage.test.tsx`
- Create: `src/domain/date.ts`, `src/domain/date.test.ts`（日付の前後移動、`YYYY-MM-DD` 変換）
- Modify: `src/ui/AppShell.tsx`（`#/diary` を差し替える）

**Interfaces:**
- Consumes: Task 10 の `addRecipeEntry`, `addFoodEntry`, `listEntriesByDate`, `dayTotal`, `deleteEntry`。Task 9 の `listRecipes`。Task 14 の `FoodSearch`, `filterRecipesByName`。Task 16 の `NutritionSummary`
- Produces（exact）: `shiftDate(date: string, days: number): string`、`todayKey(now?: Date): string`（端末のローカル時刻で `YYYY-MM-DD` を作る。`toISOString` は使わない）、`isDateKey(s: string): boolean`。ルート `#/diary`（`?date=YYYY-MM-DD` で日付指定可。無い・不正なときは今日）。画面には、その日の合計（`NutritionSummary`）、記録の一覧（各行に名前・量または何人前・kcal、削除ボタン）、「レシピから追加」「食材から追加」の2つのボタンを出す。

- [ ] **Step 1: 失敗するテストを書く**
  - `shiftDate('2026-12-31', 1)` が `'2027-01-01'`、`shiftDate('2026-03-01', -1)` が `'2026-02-28'`、`shiftDate('2028-03-01', -1)` が `'2028-02-29'`
  - `todayKey(new Date(2026, 11, 17, 0, 30))` が `'2026-12-17'`（setup で TZ を Asia/Tokyo にしているので、UTC で作る実装だと `'2026-12-16'` になって失敗する）
  - `isDateKey('2026-12-17')` は true、`isDateKey('2026-13-01')`・`isDateKey('abc')` は false
  - 保存済みレシピから 0.5人前を追加すると、その日の合計に反映される（review focus 3）
  - 食材を直接選んで 150g 追加できる（間食）
  - 記録を削除すると合計から消える
  - 「前の日」「次の日」で日付が変わり、その日の記録だけが出る
  - 合計の kcal は整数、PFC は小数1桁で表示される
- [ ] **Step 2: 失敗確認** → `npx vitest run src/domain/date.test.ts src/ui/DiaryPage.test.tsx` FAIL
- [ ] **Step 3: 実装**: カレンダーは `<input type="date">` を使う（追加の部品を入れない）。レシピから追加するときは、お気に入りを上に出し、料理名で絞り込めるようにする（設計書 §2 アンチゴール: 保存済みレシピからの記録を素早く）。
- [ ] **Step 4: 通す** → `npx vitest run src/domain src/ui` PASS
- [ ] **Step 5: コミット**

```bash
git add src/domain/date.ts src/domain/date.test.ts src/ui/DiaryPage.tsx src/ui/DiaryPage.test.tsx src/ui/AppShell.tsx
git commit -m "feat: add daily diary page with date navigation"
```

### Task 19: 設定・出典表示・書き出し/読み込み画面

**Files:**
- Create: `src/ui/SettingsPage.tsx`, `src/ui/SettingsPage.test.tsx`
- Modify: `src/ui/AppShell.tsx`（`#/settings` を差し替える）

**Interfaces:**
- Consumes: Task 11 の `exportBackup`, `parseBackup`, `importBackup`, `BackupError`。Task 18 の `todayKey`
- Produces: ルート `#/settings`。出典テキスト（固定文字列）: 「日本食品標準成分表（八訂）増補2023年 文部科学省」。書き出しは `backup-YYYY-MM-DD.json`（日付は `todayKey()`）を Blob と `<a download>` でダウンロードさせる。読み込みは `<input type="file" accept="application/json,.json">` でファイル選択→「置き換え」「追加」を選ばせる→実行→件数を表示。

- [ ] **Step 1: 失敗するテストを書く**
  - 画面に出典の文字列がそのまま出る（Global Constraints のとおり）
  - 書き出しボタンで `exportBackup` の内容がダウンロードされる（`URL.createObjectURL` をモックし、ファイル名が `backup-YYYY-MM-DD.json` であることを確かめる）
  - 壊れたJSONを選ぶと、`BackupError` のメッセージが出て、既存データの件数が変わらない（review focus 5）
  - 正しいファイルで「追加」を選ぶと件数が表示され、データが増える
  - 「置き換え」は確認を挟んでから実行され、キャンセルすると何も変わらない
- [ ] **Step 2: 失敗確認** → `npx vitest run src/ui/SettingsPage.test.tsx` FAIL
- [ ] **Step 3: 実装**: ファイルの文字列は `file.text()` で読む。
- [ ] **Step 4: 通す** → `npx vitest run src/ui` PASS
- [ ] **Step 5: コミット**

```bash
git add src/ui/SettingsPage.tsx src/ui/SettingsPage.test.tsx src/ui/AppShell.tsx
git commit -m "feat: add settings page with source credit and backup import/export"
```

### Task 20: ③ の完了確認

- [ ] **Step 1: 全体を実行する**

Run: `npm run lint && npm test && npm run build`
Expected: すべて成功。

- [ ] **Step 2: 手動確認**（PCブラウザの幅を縦スマホ寸法に合わせる）

Run: `npm run dev` を起動し、自作食材の登録→材料検索（「とりむね」）→レシピ作成・保存→レシピから0.5人前を記録→食材を直接記録→前の日・次の日の移動→設定で書き出し→「追加」で読み込み、までを1回通す。結果を PR の説明に書く。

- [ ] **Step 3: PRを作成する**（マージはコーディネーターが行う）

---

## ④ PWA化とGitHub Pagesへの自動デプロイ

前提: ③ が main にマージ済み。

### Task 21: PWA（vite-plugin-pwa）とオフライン動作、base パス

**Files:**
- Create: `src/pwa/manifest.ts`（manifest の設定オブジェクトと `BASE` 定数。`vite.config.ts` とテストの両方が import する）
- Create: `src/pwa/manifest.test.ts`
- Modify: `vite.config.ts`（`base: BASE`（= `'/pfc-app/'`）を設定し、VitePWA プラグインを追加。`src/pwa/manifest.ts` を import して TS6307 が出たら、`tsconfig.node.json` の `include` に足す）
- Modify: `index.html`（iOS 用の `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">`（Vite が base を付ける）と `<meta name="theme-color">`）
- Modify: `src/main.tsx`（起動時に `navigator.storage?.persist?.()` を1回呼ぶ。ブラウザによるデータ自動削除を起きにくくするため。設計書 §2 アンチゴール）
- Create: `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/apple-touch-icon.png`（180×180）

**Interfaces:**
- Consumes: Task 13 の HashRouter（オフラインでも `index.html` だけで動く）
- Produces:
  - `export const BASE = '/pfc-app/'`（リポジトリ `riam111/pfc-app` の GitHub Pages のパス。確定）
  - `export const manifest`（vite-plugin-pwa の `manifest` オプションに渡すオブジェクト）: `name: 'PFC管理'`, `short_name: 'PFC管理'`, `display: 'standalone'`, `start_url: BASE`, `scope: BASE`, `lang: 'ja'`, アイコン 192・512（`src` は `icons/icon-192.png` のような相対パスにし、base の下で解決されるようにする）
  - ビルドで `dist/manifest.webmanifest` と Service Worker（全アセットを precache）ができる

- [ ] **Step 1: 失敗するテストを書く**: `src/pwa/manifest.test.ts` で `manifest` を import し、`name` が 'PFC管理'、`display` が 'standalone'、`start_url` と `scope` が `'/pfc-app/'`、アイコンに 192 と 512 があることを確かめる。（`dist/` を読むテストにはしない。CI と `npm test` はビルドより先に動くため、`dist/` が無くて失敗する）
- [ ] **Step 2: 失敗確認** → `npx vitest run src/pwa` FAIL（`manifest.ts` がまだない）
- [ ] **Step 3: 実装**: vite-plugin-pwa を `registerType: 'autoUpdate'`、`manifest`（上のオブジェクト）、`workbox.globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}']` で設定する。foods.json は import で JS に含まれるので、JS の precache に入る。ビルド時に「precache の上限（既定 2MiB）を超えたファイルがある」という警告が出たら、`workbox.maximumFileSizeToCacheInBytes` を上げる。
- [ ] **Step 4: 通す** → `npx vitest run src/pwa` PASS。さらに `npm run build` の後、`dist/manifest.webmanifest` と `dist/sw.js` があり、`dist/index.html` のアセットのパスが `/pfc-app/` で始まることを確かめる。
- [ ] **Step 5: オフラインの手動確認**: `npm run preview` で `http://localhost:4173/pfc-app/` を開き、ブラウザでオフライン（DevTools の Network → Offline）にして再読み込みし、材料検索・レシピ作成・記録が動くことを確認する。結果をPRに書く。
- [ ] **Step 6: コミット**

```bash
git add vite.config.ts index.html src/main.tsx public src/pwa package.json package-lock.json
git commit -m "feat: make app installable and offline with vite-plugin-pwa"
```

### Task 22: GitHub Pages へのデプロイワークフロー

**Files:**
- Create: `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: Task 1 の npm スクリプト、Task 21 の `base: '/pfc-app/'`
- Produces: main への push（と手動実行 `workflow_dispatch`）で、lint・テスト → build → GitHub Pages デプロイ。デプロイ先 `https://riam111.github.io/pfc-app/`。

- [ ] **Step 1: 検証方法を決める**: ワークフローの構文は `npx --yes @action-validator/cli .github/workflows/deploy.yml` で確認する。実デプロイはマージ後にActionsで確認する。
- [ ] **Step 2: ワークフローを書く**: ジョブは2つ。
  - `build`: `actions/checkout` → `actions/setup-node`（cache: npm）→ `npm ci` → `npm run lint` → `npm test` → `npm run build` → `actions/configure-pages` → `actions/upload-pages-artifact`（`path: dist`）
  - `deploy`: `needs: build`、`environment: { name: github-pages, url: ${{ steps.deployment.outputs.page_url }} }`、`actions/deploy-pages`（`id: deployment`）
  - ワークフロー全体に `permissions: { contents: read, pages: write, id-token: write }` と `concurrency: { group: pages, cancel-in-progress: false }`。
  - 注意: `needs:` は同じワークフロー内のジョブしか指せないので、Task 2 の `test.yml` のジョブを `needs: test` で待つことはできない。テストは `build` ジョブの中で実行する。
- [ ] **Step 3: 検証**: 上記の構文チェック。
- [ ] **Step 4: 手作業の項目（ワーカーは行わない）**: リポジトリの Settings → Pages → Source を「GitHub Actions」にする。**コーディネーターが gh で行う**。PR の説明に「マージ前に Pages の Source を GitHub Actions にすること」と書いておく。
- [ ] **Step 5: コミット**

```bash
git add .github/workflows/deploy.yml
git commit -m "ci: deploy to GitHub Pages after tests pass on main"
```

### Task 23: ④ の完了確認

- [ ] **Step 1: 全体を実行する**: `npm run lint && npm test && npm run build`
- [ ] **Step 2: PRを作成する**（マージはコーディネーターが行う。マージ前に Task 22 Step 4 の Pages 設定が済んでいること）
- [ ] **Step 3: マージ後**、Actions の deploy が成功し、`https://riam111.github.io/pfc-app/` が開けることを確認する（コーディネーター）。
- [ ] **Step 4: 実機確認（オーナー）**: スマホの Safari（iOS）と Chrome（Android）でホーム画面に追加し、機内モードでも起動して記録できること、設定画面の書き出しでファイルが保存できることを確認する。

---

## 決定事項（計画時に迷い、オーナー・コーディネーターが確定したもの）

- **使う列**: 成分表の従来の「エネルギー（kcal）」「たんぱく質」「脂質」「炭水化物」の列（オーナー決定）。「利用可能炭水化物」「アミノ酸組成によるたんぱく質」などの組成ベースの列は使わない。列の対応は「成分表データの入手元」の表を参照。
- **PFC比率**: エネルギー比（P×4・F×9・C×4 の割合）。重量比ではない。
- **ルーター**: HashRouter（GitHub Pages で直接URLを開いたときの404を避けるため）。
- **リポジトリ名と base**: `riam111/pfc-app`。GitHub Pages の `base` は `/pfc-app/`（Task 21 で設定）。
- **GitHub Pages の有効化**（Source: GitHub Actions）: コーディネーターが gh で行う手作業の項目（Task 22 Step 4）。
- **「1個あたり」の自作食材**: 1個あたりの値 × 個数で計算し、1個の重さは計算に使わない（設計書 §5.3 で重さは任意のため）。
- **レシピの材料**: 選んだ時点の食品の栄養値をコピーして持つ（自作食材の編集・削除や書き出し/読み込みで計算が壊れないように）。

## 実装時に確かめること（builder の判断）

- **Excelの入手先**: 文部科学省のページに複数のExcelがあるため、Task 3 Step 0 で「全食品が並び、4列がすべてある」方を選ぶ。URLは文部科学省の公式ページから取得した（2026-12-17時点）。
- **ブランチ名**: 段階ごとに `feat/stage1-foundation` などを提案した。計画PRは `plan/initial`。
- **検索の別名辞書**: 中身（どの食材に別名を付けるか）は Task 14 の実装時に builder が決める（設計書 §8）。ただし設計書の例（「とりむね」「鶏むね」「鶏 むね」）は必ず通ること。
