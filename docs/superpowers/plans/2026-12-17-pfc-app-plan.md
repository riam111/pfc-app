# PFC管理アプリ 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 材料と量(g)から料理全体と1人前のkcal・P・F・Cを正確に計算し、レシピ保存・1日の記録・書き出し/読み込みができる、オフライン動作のPWAを作る。

**Architecture:** Vite + React + TypeScript のSPA。栄養計算は画面に依存しない純粋関数（`src/domain/`）に置き、テストで固める。データは端末内のIndexedDB（Dexie）に保存し、画面は`src/domain`と`src/db`を呼ぶだけにする。PWA化（vite-plugin-pwa）とGitHub Pagesへのデプロイは最後の段階で足す。

**Tech Stack:** Vite, React, TypeScript, Vitest, @testing-library/react, fake-indexeddb, ESLint, Dexie, vite-plugin-pwa, SheetJS (`xlsx`、変換スクリプトのみ・dev依存), GitHub Actions, GitHub Pages

**Spec:** `docs/superpowers/specs/2026-12-17-pfc-app-design.md`（承認済み。判断を変えないこと。細部はこの計画の「Global Constraints」「Review Focus」を優先して読む）

## Global Constraints

- 栄養値は必ず材料と量から計算する。料理名だけから数値を推測する処理は作らない（設計書 §2 アンチゴール）。
- エネルギーは成分表の「エネルギー（kcal）」列をそのまま使う。PFCは「たんぱく質」「脂質」「炭水化物」の従来列だけを使う。組成ベースの列は使わない（設計書 §5.1）。
- 表示の丸め: kcalは整数、PFCは小数1桁。丸めは表示時だけ行い、保存値・内部計算は丸めない（設計書 §8 の目安を採用）。
- 「Tr」→0、「(数値)」→その数値、「-」→0かつ「データなし」フラグ（設計書 §5.1）。
- 出典は画面に「日本食品標準成分表（八訂）増補2023年 文部科学省」と表示する（設計書 §5.1）。
- 目標値・目標比較・ログイン・クラウド同期は作らない（設計書 §2 非ゴール）。
- 費用0円。リポジトリは公開リポジトリ（riam111アカウント）。
- 1日の記録は、追加時点の栄養値をコピーして保存する。レシピを後で編集しても過去の記録は変えない（設計書 §5.4）。
- 書き出し/読み込みは1つのJSONファイルで行う（設計書 §5.5）。

## Review Focus

設計書から読み取れる、テストが見落としやすい入力・状況のうち、利用者が困りやすいもの（最も可能性が高い順）。各行の検証テストは該当タスクに組み込んである。

1. 量が空欄・0・負の数・非数（例: "abc"）のとき → 計算が NaN にならず、エラー表示または0として扱い、画面が壊れない（Task 5, Task 16）。
2. 「何人前」が0または空欄のとき → 1人前あたりの値で0除算せず、エラーとして扱う（Task 5, Task 16）。
3. 0.5人前・0.5個のような小数の入力 → そのまま掛け算に使われ、表示が正しい（Task 5, Task 18）。
4. 同じ食品を材料に2回入れた場合、または自作食材の名前が成分表の食品名と同じ場合 → 重複行として正しく合計され、検索で区別できる（Task 5, Task 14）。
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
- 各段階は独立したPRで出し、そのPRだけでテストと`npm run build`が通ること。

## 成分表データの入手元（決定事項）

- 入手元（文部科学省・日本食品標準成分表（八訂）増補2023年のページ）: `https://www.mext.go.jp/a_menu/syokuhinseibun/mext_00001.html`（本表・成分表編の入口）。食品成分データベース（`https://fooddb.mext.go.jp/`）は参照用。
- 使うファイル（候補）: 本表の Excel（`.xlsx`）。ページ上のリンクは次の2つで、**Task 3でどちらが「食品成分表 本表」の全食品を含むか実ファイルを開いて確定する**:
  - `https://www.mext.go.jp/content/20260327-mxt_kagsei-mext-000029402_02.xlsx`（第2章 データ）
  - `https://www.mext.go.jp/content/20260327-mxt_kagsei-mext-000029402_13.xlsx`（炭水化物成分表編の本表。全食品を含まない想定）
- 使う列（従来の列）:
  - エネルギー: 「エネルギー（kcal）」列（kJ列と混同しない）
  - たんぱく質: 「たんぱく質」列
  - 脂質: 「脂質」列
  - 炭水化物: 「炭水化物」列。八訂系は差引き法と単糖当量など複数の炭水化物列があるため、**従来の「炭水化物」に当たる列を実ファイルで確定し、その列名を`scripts/`の定数に書く**。確定できない場合は Task 3 で作業を止めて質問する（推測で選ばない）。
- 利用条件: 出典を明記する（「日本食品標準成分表（八訂）増補2023年から引用（又は出典）」の形式。設計書 §6）。

---

## ① 土台・成分表・栄養計算

### Task 1: プロジェクト土台（Vite + React + TS、Vitest、ESLint）

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `eslint.config.js`, `src/main.tsx`, `src/App.tsx`
- Create: `src/App.test.tsx`
- Create: `src/test/setup.ts`

**Interfaces:**
- Consumes: なし
- Produces: npm scripts `dev` / `build` / `test`（`vitest run`）/ `lint`。`src/App.tsx` が `export default function App()`（仮の見出しを表示）。Vitest の jsdom 環境と `@testing-library/jest-dom` のセットアップが `src/test/setup.ts` にある。

- [ ] **Step 1: 失敗するテストを書く**

`src/App.test.tsx`:
```tsx
it('shows the app title', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'PFC管理' })).toBeInTheDocument()
})
```

- [ ] **Step 2: テストが失敗することを確認する**

Run: `npm install` の後 `npx vitest run src/App.test.tsx`
Expected: FAIL（`App` が未定義、または依存がない）

- [ ] **Step 3: 土台を作り、`App` を実装する**

Vite のReact-TSテンプレートを使い、Vitest（jsdom）・@testing-library/react・@testing-library/jest-dom・ESLint（typescript-eslint, react-hooks）を入れる。`App` は見出し「PFC管理」だけを表示する。

- [ ] **Step 4: テストが通ることを確認する**

Run: `npm test && npm run lint && npm run build`
Expected: すべて成功（exit 0）

- [ ] **Step 5: コミット**

```bash
git add -A
git commit -m "chore: scaffold Vite React TS app with Vitest and ESLint"
```

### Task 2: GitHub Actions でテストを実行する

**Files:**
- Create: `.github/workflows/test.yml`

**Interfaces:**
- Consumes: Task 1 の npm scripts（`npm ci`, `lint`, `test`, `build`）
- Produces: pull_request と main への push で動く `test` ジョブ（Node LTS）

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
- Create: `scripts/build-foods.ts`（変換本体。純粋関数を含む）
- Create: `scripts/parse-value.ts`（数値パース関数だけを切り出す）
- Create: `scripts/parse-value.test.ts`
- Modify: `package.json`（`xlsx` を devDependencies に追加、`"build:foods": "tsx scripts/build-foods.ts"` を追加）

**Interfaces:**
- Consumes: 成分表の Excel ファイル（ローカルパスを引数で受け取る。リポジトリにはコミットしない）
- Produces:
  - `parseValue(raw: unknown): { value: number; noData: boolean }`
  - 変換結果の型 `FoodRecord`（Task 4 と Task 5 が使う）:
    `{ id: string; name: string; kcal: number; protein: number; fat: number; carbs: number; noData: boolean }`

- [ ] **Step 1: 失敗するテストを書く**

`scripts/parse-value.test.ts`:
```ts
import { parseValue } from './parse-value'

it.each([
  ['Tr', { value: 0, noData: false }],
  ['(3.2)', { value: 3.2, noData: false }],
  ['-', { value: 0, noData: true }],
  ['12.5', { value: 12.5, noData: false }],
  [12.5, { value: 12.5, noData: false }],
  [undefined, { value: 0, noData: true }],
])('parseValue(%j) -> %j', (input, expected) => {
  expect(parseValue(input)).toEqual(expected)
})
```

- [ ] **Step 2: テストが失敗することを確認する**

Run: `npx vitest run scripts/parse-value.test.ts`
Expected: FAIL（`parse-value` が存在しない）

- [ ] **Step 3: `parseValue` と変換本体を実装する**

`parseValue` だけを `parse-value.ts` に置く。変換本体（`build-foods.ts`）は、Excelの各行から `FoodRecord` を作り、`src/data/foods.json` に書き出す。列名の定数は Global Constraints の「使う列」に従い、Task 3 の冒頭で実ファイルの見出し行を確認してから書く。見出しが一致しない場合は作業を止めて質問する。

- [ ] **Step 4: テストが通ることを確認する**

Run: `npx vitest run scripts/parse-value.test.ts`
Expected: PASS

- [ ] **Step 5: 変換を実行できることを確認する**

Run: `npm run build:foods -- <ダウンロードした本表.xlsx のパス>`
Expected: `src/data/foods.json` が作られ、標準出力に件数（約2,500前後）が出る。

- [ ] **Step 6: コミット**

```bash
git add scripts package.json package-lock.json
git commit -m "feat: add food composition table conversion script"
```

（`src/data/foods.json` は Task 4 でコミットする）

### Task 4: 同梱する食品データ（foods.json）の検証

**Files:**
- Create: `src/data/foods.json`（Task 3 の変換結果）
- Create: `src/data/foods.test.ts`

**Interfaces:**
- Consumes: Task 3 の `FoodRecord`
- Produces: `src/data/foods.json`（配列）。`src/data/foods.ts` が `export const foods: FoodRecord[]` を返す（JSON の import のみ）。

- [ ] **Step 1: 失敗するテストを書く**

`src/data/foods.test.ts`:
```ts
import { foods } from './foods'

it('has roughly 2500 items and no NaN values', () => {
  expect(foods.length).toBeGreaterThan(2400)
  for (const f of foods) {
    expect(Number.isFinite(f.kcal)).toBe(true)
    expect(Number.isFinite(f.protein)).toBe(true)
    expect(Number.isFinite(f.fat)).toBe(true)
    expect(Number.isFinite(f.carbs)).toBe(true)
  }
})

it('contains the chicken breast used in the spec example', () => {
  const hit = foods.find((f) => f.name.includes('にわとり') && f.name.includes('むね') && f.name.includes('皮なし') && f.name.includes('生'))
  expect(hit).toBeDefined()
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
- Create: `src/domain/types.ts`（`Ingredient`, `Nutrition`, `RecipeTotals`）
- Create: `src/domain/nutrition.ts`
- Create: `src/domain/nutrition.test.ts`

**Interfaces:**
- Consumes: Task 4 の `FoodRecord`
- Produces（exact）:
  - `type Ingredient = { food: { id?: string; name: string; kcal: number; protein: number; fat: number; carbs: number; unit: 'g' | 'piece'; gramsPerPiece?: number }; amount: number }`
    （`amount` は g、または `unit: 'piece'` のとき個数。0.5 なども可）
  - `type Nutrition = { kcal: number; protein: number; fat: number; carbs: number }`
  - `computeIngredientNutrition(ing: Ingredient): Nutrition` — 食品100gあたりの値 × 量/100（piece は `gramsPerPiece` 必須で、無ければ kcal 等は「1個あたり値」× amount とする。下の注意）
  - `computeRecipe(ingredients: Ingredient[], servings: number): { total: Nutrition; perServing: Nutrition }`
  - `pfcRatio(n: Nutrition): { protein: number; fat: number; carbs: number }` — エネルギー比（P×4, F×9, C×4 の割合、%、合計100）
  - `roundForDisplay(n: Nutrition): { kcal: number; protein: number; fat: number; carbs: number }` — kcal 整数、PFC 小数1桁

- [ ] **Step 1: 失敗するテストを書く**

`src/domain/nutrition.test.ts` に最低限次を書く（具体値は設計書の例を基準にする）:
```ts
const chicken = { name: '鶏むね', kcal: 108, protein: 22.3, fat: 1.5, carbs: 0, unit: 'g' as const }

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

it('computes PFC energy ratio that sums to 100', () => {
  const ratio = pfcRatio({ kcal: 216, protein: 44.6, fat: 3, carbs: 0 })
  expect(ratio.protein + ratio.fat + ratio.carbs).toBeCloseTo(100)
})

it('rounds kcal to integer and PFC to one decimal only for display', () => {
  expect(roundForDisplay({ kcal: 216.4, protein: 44.56, fat: 3.04, carbs: 0.01 })).toEqual({ kcal: 216, protein: 44.6, fat: 3.0, carbs: 0.0 })
})
```

- [ ] **Step 2: テストが失敗することを確認する**

Run: `npx vitest run src/domain/nutrition.test.ts`
Expected: FAIL（モジュールが存在しない）

- [ ] **Step 3: 実装する**

各関数を Interfaces の型どおりに実装する。`amount` が NaN・負・非有限のときは例外を投げる（画面側で捕まえて表示する）。`servings <= 0` も例外。PFC比率の分母が 0（全部0）のときは全部 0 を返す。`piece` 単位の計算式は、`gramsPerPiece` があれば `amount × gramsPerPiece / 100` を g として扱い、無ければ例外（自作の「1個あたり」食材は Task 16 で必ず1個の値を持たせる）。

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

- [ ] **Step 2: PRを作成し、mainにマージする**（この段階で ② を開始できる）

---

## ② データ保存（IndexedDB / Dexie）

前提: ① が main にマージ済み。`Ingredient`・`Nutrition`・`FoodRecord` の型と `foods` を使う。

### Task 7: Dexie のスキーマとテスト環境

**Files:**
- Create: `src/db/db.ts`（`class PfcDb extends Dexie`）
- Create: `src/db/db.test.ts`
- Create: `src/db/types.ts`（`CustomFood`, `Recipe`, `DiaryEntry`）
- Modify: `src/test/setup.ts`（`fake-indexeddb/auto` を import）
- Modify: `package.json`（dexie を dependencies、fake-indexeddb を devDependencies）

**Interfaces:**
- Consumes: Task 5 の `Ingredient`, `Nutrition`
- Produces（exact）:
  - `type CustomFood = { id?: number; name: string; unit: 'g' | 'piece'; kcal: number; protein: number; fat: number; carbs: number; gramsPerPiece?: number; createdAt: number }`
  - `type Recipe = { id?: number; name: string; servings: number; ingredients: Ingredient[]; memo: string; favorite: boolean; createdAt: number; updatedAt: number }`
  - `type DiaryEntry = { id?: number; date: string /* YYYY-MM-DD */; label: string; kind: 'recipe' | 'food'; servings?: number; amount?: number; nutrition: Nutrition; createdAt: number }`
  - `class PfcDb extends Dexie` with tables `customFoods`, `recipes`, `diary`, `recentFoods`（`{ key: string; usedAt: number }`）
- DB 名: `pfc-app`、version 1。

- [ ] **Step 1: 失敗するテストを書く**

`db.test.ts` で、`new PfcDb()` を作り、各テーブルに1件 `add` して `count()` が1になることを確認する。テスト後に `db.delete()` する。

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

追加→一覧に出る、更新で kcal が変わる、削除で一覧から消える、の3件。`unit: 'piece'` で `gramsPerPiece` 無しは追加できる（任意項目）ことも確認する。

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
  - `listRecipes(db: PfcDb, opts: { favoriteOnly?: boolean; query?: string }): Promise<Recipe[]>` — `query` は料理名の部分一致（大文字小文字・全角半角は揃えない。検索の正規化は Task 14 で扱う）

- [ ] **Step 1: 失敗するテストを書く**

保存→取得、更新で `updatedAt` が変わり `createdAt` が変わらない、お気に入り絞り込み、複製で名前に「（コピー）」が付き favorite が false、の4件。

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
- Consumes: Task 7 の `PfcDb`, `DiaryEntry`。Task 5 の `computeRecipe`, `computeIngredientNutrition`
- Produces（exact）:
  - `addRecipeEntry(db: PfcDb, recipe: Recipe, date: string, servings: number): Promise<number>` — `servings` > 0。栄養値は `computeRecipe(recipe.ingredients, recipe.servings).perServing × servings` をコピーして保存する。`label` は料理名。
  - `addFoodEntry(db: PfcDb, food: Ingredient['food'], date: string, amount: number): Promise<number>` — `computeIngredientNutrition` で計算して保存
  - `listEntriesByDate(db: PfcDb, date: string): Promise<DiaryEntry[]>`
  - `dayTotal(entries: DiaryEntry[]): Nutrition`
  - `deleteEntry(db: PfcDb, id: number): Promise<void>`

- [ ] **Step 1: 失敗するテストを書く**

- 0.5人前で追加すると、栄養値が 1人前の半分になる（review focus 3）
- 追加後にレシピの材料を変えても、既存の記録の kcal は変わらない（設計書 §5.4）
- `dayTotal` が同日の合計を返す。別の日は含まない
- 日付文字列 `YYYY-MM-DD` で絞り込める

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
  - `type BackupFile = { app: 'pfc-app'; schemaVersion: 1; exportedAt: string; customFoods: CustomFood[]; recipes: Recipe[]; diary: DiaryEntry[] }`
  - `exportBackup(db: PfcDb): Promise<BackupFile>`
  - `parseBackup(text: string): BackupFile` — JSON 解析、`app` と `schemaVersion` の確認、必須配列の存在確認。不正なら `BackupError`（メッセージは日本語）を投げる
  - `importBackup(db: PfcDb, backup: BackupFile, mode: 'replace' | 'merge'): Promise<{ recipes: number; diary: number; customFoods: number }>` — `replace` は全テーブルを消してから入れる。`merge` は既存に追加する（id は振り直す）。**トランザクションで一括**（途中失敗で中途半端にならない）

- [ ] **Step 1: 失敗するテストを書く**

- export → parse → replace import で、件数と内容が一致する
- merge は既存データを残して追加する
- `parseBackup` は壊れたJSON・`app` 違い・`schemaVersion` 違い・配列欠落のすべてで `BackupError` を投げる（review focus 5）
- 読み込み中に例外が出たら、既存データは変わらない（replace でも）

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

② 完了: `npm run lint && npm test && npm run build` が通ること。PRを作りmainにマージする。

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
- Consumes: Task 7 の `PfcDb`（`src/db/db.ts` の既定インスタンス `export const db = new PfcDb()` を作る）
- Produces: ルート `#/foods`, `#/recipes`, `#/recipes/new`, `#/recipes/:id`, `#/recipes/:id/edit`, `#/diary`, `#/settings`。HashRouter を使う理由: GitHub Pages で直接URLを開いたときに404にならないため（Task 21 で必要）。

- [ ] **Step 1: 失敗するテストを書く**: 下部タブに「材料」「レシピ」「記録」「設定」の4つのリンクがある。「記録」を押すと `#/diary` になる。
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
- Consumes: Task 4 の `foods`、Task 8 の `listCustomFoods`、Task 12 の `listRecentFoodKeys`
- Produces（exact）:
  - `normalizeForSearch(text: string): string` — カタカナをひらがなに、全角英数を半角に、空白を除去、小文字化
  - `searchFoods(query: string, candidates: SearchCandidate[]): SearchCandidate[]` — `type SearchCandidate = { key: string; name: string; source: 'mext' | 'custom'; kcal: number; protein: number; fat: number; carbs: number; unit: 'g' | 'piece'; gramsPerPiece?: number }`。別名辞書の語も照合対象にする
  - `FoodSearch` コンポーネント: props `{ onSelect: (c: SearchCandidate) => void }`。空欄のときは最近使った食材を上に出す

- [ ] **Step 1: 失敗するテストを書く**（検索ロジック）

```ts
it.each(['とりむね', '鶏むね', '鶏 むね', 'トリムネ'])('finds 鶏むね (皮なし 生) by %s', (q) => {
  const hits = searchFoods(q, candidatesFromFoods)
  expect(hits.some((h) => h.name.includes('にわとり') && h.name.includes('むね'))).toBe(true)
})

it('returns nothing for empty query, but UI shows recent first (review focus 4: duplicate names keep separate keys)', () => {
  const hits = searchFoods('', candidatesFromFoods)
  expect(hits).toEqual([])
})

it('keeps a custom food and a MEXT food with the same name as separate candidates', () => {
  // custom と mext が同名でも key が違えば別候補として返る
})
```

- [ ] **Step 2: 失敗確認** → `npx vitest run src/domain/search.test.ts` FAIL
- [ ] **Step 3: 実装**: `normalizeForSearch` は `String.prototype.normalize('NFKC')` を使い、カタカナ→ひらがなは Unicode 範囲の変換で行う。`FoodSearch` のテストは、検索語を入力すると候補が出て、選ぶと `onSelect` が呼ばれることだけを確認する。
- [ ] **Step 4: 通す** → `npx vitest run src/domain src/ui/FoodSearch.test.tsx` PASS
- [ ] **Step 5: コミット**

```bash
git add src/domain/search.ts src/domain/search.test.ts src/domain/aliases.ts src/ui/FoodSearch.tsx src/ui/FoodSearch.test.tsx
git commit -m "feat: add food search with kana normalization and aliases"
```

### Task 15: 自作食材の登録画面

**Files:**
- Create: `src/ui/CustomFoodForm.tsx`
- Create: `src/ui/CustomFoodForm.test.tsx`

**Interfaces:**
- Consumes: Task 8 の `addCustomFood`
- Produces: `CustomFoodForm` props `{ onSaved: (id: number) => void }`。入力は名前、単位（「100gあたり」か「1個あたり」）、kcal・P・F・C、1個の重さ（g、任意）。

- [ ] **Step 1: 失敗するテストを書く**: 名前が空なら保存ボタンが無効。「1個あたり」で保存すると `onSaved` が呼ばれる。kcal に「abc」を入れるとエラーが出て保存されない（review focus 1）。
- [ ] **Step 2: 失敗確認** → `npx vitest run src/ui/CustomFoodForm.test.tsx` FAIL
- [ ] **Step 3: 実装**
- [ ] **Step 4: 通す** → PASS
- [ ] **Step 5: コミット**

```bash
git add src/ui/CustomFoodForm.tsx src/ui/CustomFoodForm.test.tsx
git commit -m "feat: add custom food registration form"
```

### Task 16: レシピ編集（材料の追加・量・結果の表示）

**Files:**
- Create: `src/ui/RecipeEditor.tsx`
- Create: `src/ui/RecipeEditor.test.tsx`
- Create: `src/ui/NutritionSummary.tsx`（合計・1人前・PFC比率の表示。Task 18 でも使う）

**Interfaces:**
- Consumes: Task 5 の `computeRecipe`, `pfcRatio`, `roundForDisplay`。Task 9 の `saveRecipe`。Task 14 の `FoodSearch`。Task 15 の `CustomFoodForm`
- Produces: ルート `#/recipes/new` と `#/recipes/:id/edit` の画面。`NutritionSummary` props `{ nutrition: Nutrition; ratio: { protein: number; fat: number; carbs: number } }`。

- [ ] **Step 1: 失敗するテストを書く**
  - 材料を追加し、量に「200」を入れると合計のkcalが表示される
  - 量が空欄・「abc」・負の数のとき、結果欄にエラーが出て画面が壊れない（review focus 1）
  - 何人前が 0 のとき、保存ボタンが押せず、1人前の値が出ない（review focus 2）
  - 同じ食材を2回追加すると、合計が2行分になる（review focus 4）
  - 「1個あたり」の自作食材は量の単位が「個」になり、0.5 を入れられる（review focus 3）
- [ ] **Step 2: 失敗確認** → `npx vitest run src/ui/RecipeEditor.test.tsx` FAIL
- [ ] **Step 3: 実装**: 計算は Task 5 の関数だけを呼ぶ。例外は画面で捕まえてエラー文を表示する。
- [ ] **Step 4: 通す** → PASS
- [ ] **Step 5: コミット**

```bash
git add src/ui/RecipeEditor.tsx src/ui/RecipeEditor.test.tsx src/ui/NutritionSummary.tsx
git commit -m "feat: add recipe editor with live nutrition summary"
```

### Task 17: レシピ一覧・詳細（お気に入り・複製・削除）

**Files:**
- Create: `src/ui/RecipeList.tsx`, `src/ui/RecipeList.test.tsx`
- Create: `src/ui/RecipeDetail.tsx`, `src/ui/RecipeDetail.test.tsx`

**Interfaces:**
- Consumes: Task 9 の `listRecipes`, `getRecipe`, `setFavorite`, `duplicateRecipe`, `deleteRecipe`。Task 5 の `computeRecipe`, `pfcRatio`
- Produces: ルート `#/recipes`（一覧、お気に入り絞り込み・料理名検索）、`#/recipes/:id`（詳細。料理全体・1人前・PFC比率、複製、お気に入り切替、削除、編集へのリンク）

- [ ] **Step 1: 失敗するテストを書く**
  - お気に入りフィルタで、お気に入り以外が消える
  - 複製ボタンで一覧に「（コピー）」が増える
  - 削除は確認ダイアログを経てから実行される（確認をキャンセルすると消えない）
- [ ] **Step 2: 失敗確認** → `npx vitest run src/ui/Recipe` FAIL
- [ ] **Step 3: 実装**
- [ ] **Step 4: 通す** → PASS
- [ ] **Step 5: コミット**

```bash
git add src/ui/RecipeList.tsx src/ui/RecipeList.test.tsx src/ui/RecipeDetail.tsx src/ui/RecipeDetail.test.tsx
git commit -m "feat: add recipe list and detail with favorites and duplicate"
```

### Task 18: 1日の記録画面

**Files:**
- Create: `src/ui/DiaryPage.tsx`, `src/ui/DiaryPage.test.tsx`
- Create: `src/domain/date.ts`, `src/domain/date.test.ts`（日付の前後移動、`YYYY-MM-DD` 変換）

**Interfaces:**
- Consumes: Task 10 の `addRecipeEntry`, `addFoodEntry`, `listEntriesByDate`, `dayTotal`, `deleteEntry`。Task 9 の `listRecipes`。Task 14 の `FoodSearch`。Task 16 の `NutritionSummary`
- Produces（exact）: `shiftDate(date: string, days: number): string`、`todayKey(now?: Date): string`。ルート `#/diary`（`?date=YYYY-MM-DD` で日付指定可）。

- [ ] **Step 1: 失敗するテストを書く**
  - `shiftDate('2026-12-31', 1)` が `'2027-01-01'`、`shiftDate('2026-03-01', -1)` が `'2026-02-28'`
  - 保存済みレシピから 0.5人前を追加すると、その日の合計に反映される（review focus 3）
  - 食材を直接選んで 150g 追加できる（間食）
  - 「前の日」「次の日」で日付が変わり、その日の記録だけが出る
  - 合計の kcal は整数、PFC は小数1桁で表示される
- [ ] **Step 2: 失敗確認** → `npx vitest run src/domain/date.test.ts src/ui/DiaryPage.test.tsx` FAIL
- [ ] **Step 3: 実装**: カレンダーは `<input type="date">` を使う（追加の部品を入れない）。
- [ ] **Step 4: 通す** → PASS
- [ ] **Step 5: コミット**

```bash
git add src/domain/date.ts src/domain/date.test.ts src/ui/DiaryPage.tsx src/ui/DiaryPage.test.tsx
git commit -m "feat: add daily diary page with date navigation"
```

### Task 19: 設定・出典表示・書き出し/読み込み画面

**Files:**
- Create: `src/ui/SettingsPage.tsx`, `src/ui/SettingsPage.test.tsx`

**Interfaces:**
- Consumes: Task 11 の `exportBackup`, `parseBackup`, `importBackup`, `BackupError`
- Produces: ルート `#/settings`。出典テキスト（固定文字列）: 「日本食品標準成分表（八訂）増補2023年 文部科学省」。書き出しは `backup-YYYY-MM-DD.json` をダウンロードさせる。読み込みはファイル選択→「置き換え」「追加」を選ばせる→実行。

- [ ] **Step 1: 失敗するテストを書く**
  - 画面に出典の文字列がそのまま出る（Global Constraints のとおり）
  - 壊れたJSONを選ぶと、エラーが出て何も変わらない（review focus 5）
  - 「置き換え」は確認を挟んでから実行される
- [ ] **Step 2: 失敗確認** → `npx vitest run src/ui/SettingsPage.test.tsx` FAIL
- [ ] **Step 3: 実装**
- [ ] **Step 4: 通す** → PASS
- [ ] **Step 5: コミット**

```bash
git add src/ui/SettingsPage.tsx src/ui/SettingsPage.test.tsx
git commit -m "feat: add settings page with source credit and backup import/export"
```

### Task 20: ③ の完了確認

- [ ] **Step 1: 全体を実行する**

Run: `npm run lint && npm test && npm run build`
Expected: すべて成功。

- [ ] **Step 2: 手動確認**（PCブラウザの幅を縦スマホ寸法に合わせる）

Run: `npm run dev` を起動し、材料検索→レシピ作成→記録追加→設定で書き出し、までを1回通す。結果を PR の説明に書く。

- [ ] **Step 3: PRを作成し、mainにマージする**

---

## ④ PWA化とGitHub Pagesへの自動デプロイ

前提: ③ が main にマージ済み。

### Task 21: PWA（vite-plugin-pwa）とオフライン動作

**Files:**
- Modify: `vite.config.ts`（VitePWA プラグインを追加）
- Create: `public/icons/icon-192.png`, `public/icons/icon-512.png`
- Create: `src/pwa/manifest.test.ts`

**Interfaces:**
- Consumes: Task 13 の HashRouter（オフラインでも `index.html` だけで動く）
- Produces: `manifest.webmanifest`（`name: 'PFC管理'`, `display: 'standalone'`, `start_url` と `scope` は `vite.config.ts` の `base` に合わせる）、Service Worker（全アセットを precache）

- [ ] **Step 1: 失敗するテストを書く**: 生成された manifest（`dist/manifest.webmanifest`）を読み、`name` が 'PFC管理'、`display` が 'standalone'、アイコンが 192 と 512 を含む。ビルド後に実行する。
- [ ] **Step 2: 失敗確認** → `npm run build && npx vitest run src/pwa` FAIL（まだ manifest がない）
- [ ] **Step 3: 実装**: vite-plugin-pwa の `registerType: 'autoUpdate'`、`workbox.globPatterns` に `**/*.{js,css,html,png,json}` を入れる（foods.json を含めるため）。
- [ ] **Step 4: 通す** → `npm run build && npx vitest run src/pwa` PASS
- [ ] **Step 5: オフラインの手動確認**: `npm run preview` でページを開き、ブラウザでオフライン（DevTools の Network → Offline）にして、材料検索・レシピ作成・記録が動くことを確認する。結果をPRに書く。
- [ ] **Step 6: コミット**

```bash
git add vite.config.ts public src/pwa package.json package-lock.json
git commit -m "feat: make app installable and offline with vite-plugin-pwa"
```

### Task 22: GitHub Pages へのデプロイワークフロー

**Files:**
- Create: `.github/workflows/deploy.yml`
- Modify: `vite.config.ts`（`base: '/<リポジトリ名>/'`）

**Interfaces:**
- Consumes: Task 2 の test ワークフローと同じ npm スクリプト
- Produces: main への push で、テスト → build → GitHub Pages デプロイ。`actions/configure-pages`、`actions/upload-pages-artifact`、`actions/deploy-pages` を使う。

- [ ] **Step 1: 検証方法を決める**: ワークフローの構文は `npx --yes @action-validator/cli` で確認する。実デプロイはマージ後にActionsで確認する。
- [ ] **Step 2: ワークフローを書く**: `permissions: pages: write, id-token: write`、`needs: test`、environment は `github-pages`。
- [ ] **Step 3: 検証**: 上記の構文チェック。
- [ ] **Step 4: 手動設定の確認**（リポジトリの Settings → Pages → Source を「GitHub Actions」にする）。オーナーが行う。PR説明に依頼事項として残す。
- [ ] **Step 5: コミット**

```bash
git add .github/workflows/deploy.yml vite.config.ts
git commit -m "ci: deploy to GitHub Pages after tests pass on main"
```

### Task 23: ④ の完了確認

- [ ] **Step 1: 全体を実行する**: `npm run lint && npm test && npm run build`
- [ ] **Step 2: マージ後、Pages の URL を開き、スマホの Safari（iOS）と Chrome（Android）でホーム画面に追加できることを確認する。** 結果を報告する（これはオーナーが実機で行う）。

---

## 判断に迷った点（計画時の決定）

- **PFC比率**: 設計書は「PFCの比率（%）」とだけ書いている。計画では「エネルギー比（P×4・F×9・C×4 の割合）」を採用した。重量比ではない。
- **炭水化物の列**: 八訂系の「炭水化物」列は複数あるため、Task 3 で実ファイルを見て確定する。確定できなければ作業を止めて質問する。
- **ルーター**: HashRouter を採用（GitHub Pages で直接URLを開いたときの404を避けるため）。
- **Excelの入手先**: 文部科学省のページに複数のExcelがあるため、Task 3 で本表を確定する。URLは文部科学省の公式ページから取得した（2026-12-17時点）。ページの表記は「第2章（データ）」で、本表かどうかは未確認。
- **ブランチ名**: 段階ごとに `feat/stage1-foundation` などを提案した。計画PRは `plan/initial`。
- **検索の別名辞書**: 中身（どの食材に別名を付けるか）は Task 14 の実装時に builder が決める（設計書 §8）。
- **公開リポジトリ名**: `base` のパスに使うため、リポジトリ名（例: `pfc-app`）をオーナーが決める必要がある。Task 22 で確認する。
