# kulms-sync

KULMS+ クロスデバイス同期バックエンド。Azure Functions + Cosmos DB で構築。

## アーキテクチャ

詳細は [DESIGN.md](./DESIGN.md) を参照。

- **認証**: Sakai Session Cookie → JWT トークン交換
- **同期**: Push/Pull + Full Sync（初回用）
- **競合解決**: Last-Write-Wins (LWW)
- **データストア**: Cosmos DB (Serverless)

## 開発

```bash
npm install
npm run build
npm test
```

### ローカル実行

```bash
cp local.settings.example.json local.settings.json
# local.settings.json の値を設定
npm start
```

### テスト

```bash
npm test          # 一回実行
npm run test:watch  # ウォッチモード
```

## インフラ

```bash
cd infra
terraform init
terraform plan
terraform apply
```

## プロジェクト構成

```
src/
├── functions/     # Azure Functions ハンドラ
├── middleware/     # JWT検証
├── services/      # ビジネスロジック
├── repositories/  # データアクセス層（DB抽象化）
└── models/        # 型定義
```
