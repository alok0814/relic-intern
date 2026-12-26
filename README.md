# ClubSense

手持ちのAirPods Proをゴルフクラブのグリップエンドに付け、スイングのテンポや速さを確かめるアプリです。

今はUIのデモ版です。AirPodsにもSupabaseにも接続せず、作られたデータを使います。記録はブラウザのlocalStorageに保存します。

## 動かす

```bash
npm install
npm run dev
```

| コマンド | 内容 |
|---|---|
| `npm test` | ロジックのテスト |
| `npm run build` | 型チェックと本番ビルド |

## 公開する

`main` に入ると、GitHub Actions（`.github/workflows/deploy.yml`）がテストとビルドをしてGitHub Pagesに公開します。最初の1回だけ、リポジトリの Settings → Pages → Source を「GitHub Actions」にしてください。

- 紹介ページ：https://alok0814.github.io/relic-intern/lp/
- アプリのデモ：https://alok0814.github.io/relic-intern/

## 技術スタック

| 技術 | 採用理由 |
|---|---|
| React 19 + TypeScript + Vite | 画面を部品に分けやすく、ビルド結果をCapacitorでiOSアプリにできる |
| Tailwind CSS 4 + shadcn/ui | 部品のソースを持てるので、44pxのタップ領域などを直接調整できる |
| React Router | 画面遷移、画面ごとの遅延読み込み、未保存のまま離れるときの確認 |
| Recharts | 時系列と推移のグラフ |
| Three.js + @react-three/fiber + drei | 3D表示。React 19に対応するfiber 9を使用 |
| Vitest | 解析、保存、センサーのテスト |

## サイトマップ

```text
/welcome            はじめの説明（3ステップ。初回だけ自動で表示）
/lp                 紹介ページ（LP）
/login  /signup     ログイン、新規登録（見た目だけ）
/                   ホーム
├─ /measure         計測（クラブ選択、接続、構え、計測、結果）
├─ /history         履歴と推移
│   └─ /swings/:id  スイング詳細
├─ /compare         比較（?a=<id>&b=<id>）
├─ /goals           目標
└─ /settings        設定
    └─ /plans       プラン
```

## ディレクトリ

```text
src/
├─ types/       DBの行とセンサーサンプルの型
├─ lib/         画面に依存しない計算（swing-analysis が指標の計算）
├─ sensors/     MotionSource インターフェースとモック実装
├─ services/    データ操作の窓口。画面はここだけを呼ぶ
├─ hooks/       計測の流れ、再生位置、非同期の読み込み
├─ components/  共通部品（ui/ は shadcn/ui、lp/ は紹介ページの3D）
├─ pages/       画面
└─ router.tsx
```

## Supabaseにつなぐとき

- `src/services/index.ts`：関数名と戻り値を変えず、中身をsupabase-jsの呼び出しに置き換える
- `src/services/storage.ts`、`src/services/seed.ts`：不要になる
- `src/pages/auth.tsx`、`src/router.tsx`：認証と、未ログイン時の案内を加える

テーブルは `src/types/models.ts` の型と同じ列にします。全テーブルでRLSを有効にし、`user_id = auth.uid()`（profilesは `id = auth.uid()`）の行だけを読み書きできるようにします。`saveSession` は3つのテーブルに書くため、途中で失敗しても半端に残らないようDB関数（RPC）にまとめてください。

## AirPodsにつなぐとき

1. CapacitorでiOSアプリにし、`CMHeadphoneMotionManager` を呼ぶSwiftのプラグインを作る
2. `src/sensors/` に `MotionSource` の実装を追加する（`demo` は持たせない。デモ用のボタンは自動で消える）
3. `src/sensors/index.ts` で返す実装を差し替える
4. `src/lib/swing-analysis.ts` の `CLUB_AXIS` を、ホルダー内のAirPodsの向きに合わせる
5. `src/pages/measure.tsx` の「デモで試す状態」と、`DemoBadge` の表示を外す

## 計算方法と限界

- **テンポ**：（始動からトップ）÷（トップからインパクト推定）
- **推定スイング速度**：最大回転速度 × クラブの長さ。手元の移動は含まない
- **インパクト推定**：クラブが構えたときの向きに戻った時刻。打球の衝撃は検出していない
- **3D**：手元を固定し、クラブの向きの変化だけを描く

モックの波形では、25Hzのときテンポは設定値より3〜9%ほど低く出ます。実際のスイングでの精度は未検証です。

### 実機で最初に確かめること

- 耳に着けていない状態でデータが届くか
- 実際の取得頻度と、その安定性
- 速いスイングで角速度や加速度が測定範囲を超えないか
- ホルダーが、スイング中に外れたりずれたりしないか

## 未実装とモック

- 未実装：Supabase、認証、決済、AirPodsとの接続、iOSアプリ化、AI診断、リズム診断
- モック：センサー、最初に入っている練習8回分、AI診断とリズム診断の内容（固定）
- 料金：予定価格。`src/lib/plans.ts` を直すと、LPとプラン画面の両方に反映される
