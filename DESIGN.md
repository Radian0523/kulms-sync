# KULMS+ クロスデバイス同期 設計ドキュメント

## 概要

KULMS+は3プラットフォーム（ブラウザ拡張/Android/iOS）で動作するが、データが全てローカル完結のため、デバイス間で課題チェック状態やメモが共有されない。Azure Functions + Cosmos DBで同期バックエンドを構築し、クロスデバイス同期を実現する。

## 同期対象データ

| データ | 拡張機能 | Android | iOS |
|---|---|---|---|
| チェック状態 | `kulms-checked-assignments` | `isChecked` (Room) | `isChecked` (SwiftData) |
| メモ | `kulms-memos` | 未実装 | 未実装 |
| 削除済み課題 | `kulms-dismissed-assignments` | 未実装 | 未実装 |

設定(settings)は今回の同期対象外。

## アーキテクチャ

### 認証: Sakai Session → JWT トークン交換

```
Client → POST /api/auth/token { sakaiSession } → Backend
Backend → GET /direct/user/current.json (cookie: sakaiSession) → Sakai LMS
Backend ← { eid: "a0XXXXXX" } ← Sakai LMS
Client ← { token: JWT, expiresAt } ← Backend
```

- Sakai APIで学生番号(eid)を取得し、ユーザー識別子として使用
- JWT（24時間有効）を発行、以降の同期リクエストに使用
- 新規登録不要 — 大学SSOをそのまま活用

### API設計

Base: `https://func-kulms-sync.azurewebsites.net/api`

| Method | Path | 用途 |
|---|---|---|
| POST | `/api/auth/token` | Sakaiセッション→JWT交換 |
| POST | `/api/sync/push` | ローカル変更をサーバーに送信 |
| GET | `/api/sync/pull?since=<timestamp>` | サーバーの変更を取得 |
| POST | `/api/sync/full` | 初回同期: 全データの双方向マージ |

### 競合解決: Last-Write-Wins (LWW)

各データに`updatedAt`タイムスタンプを付与。同じキーに対する変更は、より新しい`updatedAt`が勝つ。

### Cosmos DB データモデル

コンテナ: `sync-data`, パーティションキー: `/userId`

ユーザーごとに3ドキュメント（checked / memos / dismissed）:

```json
{
  "id": "checked",
  "userId": "a0XXXXXX",
  "items": {
    "entityId1": { "value": true, "updatedAt": 1713000000000 }
  }
}
```

### キーの正規化

拡張機能は`entityId`、モバイルは`courseId:itemType:title`のcompositeKeyを使用。正規化ルール:
- entityIdがあればentityIdを使用（全プラットフォームがentityIdを保持している）
- なければcompositeKeyにフォールバック

## リポジトリ構成

```
kulms-sync/
├── infra/                      # Terraform
│   ├── main.tf
│   ├── variables.tf
│   ├── outputs.tf
│   └── providers.tf
├── src/
│   ├── functions/              # Azure Functions（薄いハンドラ）
│   │   ├── auth-token.ts
│   │   ├── sync-push.ts
│   │   ├── sync-pull.ts
│   │   ├── sync-full.ts
│   │   └── cleanup-timer.ts   # 日次: 期限切れデータ削除
│   ├── middleware/
│   │   └── auth.ts             # JWT検証
│   ├── services/
│   │   ├── sakai-client.ts     # Sakai API呼び出し
│   │   ├── token-service.ts    # JWT生成/検証
│   │   └── sync-service.ts     # マージ・競合解決ロジック
│   ├── repositories/
│   │   ├── types.ts            # インターフェース定義（AWS移行の鍵）
│   │   ├── cosmos-repository.ts
│   │   └── memory-repository.ts # テスト用
│   └── models/                 # 型定義
├── tests/
├── package.json
├── tsconfig.json
├── host.json
└── README.md
```

**AWS移行への備え**: `repositories/types.ts`にインターフェースを定義し、Cosmos DB固有コードを`cosmos-repository.ts`に閉じ込める。AWS移行時は`dynamo-repository.ts`を追加するだけ。

## Terraformリソース

| リソース | 名前 | 無料枠 |
|---|---|---|
| Resource Group | rg-kulms-sync | - |
| Cosmos DB Account | cosmos-kulms-sync | 1000 RU/s + 25GB (永久無料) |
| Cosmos DB Database | kulms-sync | 上記に含む |
| Cosmos DB Container | sync-data | 上記に含む |
| Storage Account | stkulmsync | ~$0.01/月 |
| App Service Plan | plan-kulms-sync | Consumption (Y1) 無料 |
| Linux Function App | func-kulms-sync | 100万回/月無料 |
| Application Insights | ai-kulms-sync | 5GB/月無料 |

## クライアント統合方針

### 拡張機能
- `src/sync.js`を新規追加
- `assignments.js`の既存save/load関数にフックを追加
- `document.cookie`からJSESSIONIDを取得
- 変更時: デバウンス500ms → push / ページ読み込み時: pull

### Android
- `SyncApiClient.kt`, `AuthTokenManager.kt`, `SyncManager.kt`を追加
- `AssignmentViewModel.kt`の`updateChecked()`後にpushをトリガー
- `CookieManager.getCookie()`からセッション取得

### iOS
- `SyncAPIClient.swift`, `AuthTokenManager.swift`, `SyncManager.swift`を追加
- `AssignmentStore.swift`のisCheckedトグル後にpushをトリガー
- WKWebViewのJS評価で`document.cookie`取得

## 実装フェーズ

### Phase 1: バックエンド基盤
- kulms-sync/ リポジトリ初期化、TypeScript + Azure Functions セットアップ
- models/ 型定義、repositories/ インターフェース + メモリ実装
- services/sync-service.ts（マージ・LWWロジック）+ ユニットテスト
- services/token-service.ts, sakai-client.ts

### Phase 2: Azure Functions + デプロイ
- 各Functionハンドラ実装
- cosmos-repository.ts 実装
- Terraform でインフラ構築
- Azure にデプロイ、手動テスト

### Phase 3: 拡張機能統合
- src/sync.js 追加、既存コードにフック
- 設定タブに「同期を有効にする」トグル追加
- 同期ステータス表示

### Phase 4: モバイル統合
- Android/iOS に同期クライアント追加
- 設定画面に同期トグル追加
- クロスデバイステスト

## 検証方法

1. ユニットテスト: sync-service.ts の競合解決ロジック
2. 統合テスト: Azure Functions Core Tools でローカル起動 → curlでAPI呼び出し
3. E2Eテスト: 拡張機能で課題チェック → モバイルアプリで反映確認
