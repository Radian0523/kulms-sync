import { DocType, SyncDocument } from "../models/index.js";

/**
 * 同期データリポジトリのインターフェース。
 * Cosmos DB固有コードを分離し、AWS移行時にDynamoDB実装を差し替え可能にする。
 */
export interface SyncRepository {
  /**
   * ユーザーの指定ドキュメントを取得。存在しなければ空ドキュメントを返す。
   */
  getDocument(userId: string, docType: DocType): Promise<SyncDocument>;

  /**
   * ドキュメントを保存（upsert）。
   */
  upsertDocument(doc: SyncDocument): Promise<void>;

  /**
   * ユーザーの全ドキュメント（checked, memos, dismissed）を取得。
   */
  getAllDocuments(userId: string): Promise<SyncDocument[]>;

  /**
   * 指定タイムスタンプ以降に更新されたアイテムを持つドキュメントを取得。
   */
  getDocumentsSince(userId: string, since: number): Promise<SyncDocument[]>;
}
