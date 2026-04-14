import {
  DocType,
  SyncDocument,
  SyncItem,
  PushRequest,
  PullResponse,
  FullSyncRequest,
  FullSyncResponse,
} from "../models/index.js";
import { SyncRepository } from "../repositories/types.js";

/**
 * 同期サービス: マージ・競合解決（LWW）ロジック。
 */
export class SyncService {
  constructor(private repo: SyncRepository) {}

  /**
   * LWWマージ: serverItems に clientItems をマージ。
   * 同じキーはupdatedAtが新しい方を採用。
   */
  mergeItems(
    serverItems: Record<string, SyncItem>,
    clientItems: Record<string, SyncItem>,
  ): Record<string, SyncItem> {
    const merged = { ...serverItems };
    for (const [key, clientItem] of Object.entries(clientItems)) {
      const serverItem = merged[key];
      if (!serverItem || clientItem.updatedAt > serverItem.updatedAt) {
        merged[key] = clientItem;
      }
    }
    return merged;
  }

  /**
   * Push: クライアントの変更をサーバーにマージ。
   */
  async push(userId: string, request: PushRequest): Promise<void> {
    for (const change of request.changes) {
      const doc = await this.repo.getDocument(userId, change.docType);
      doc.items = this.mergeItems(doc.items, change.items);
      await this.repo.upsertDocument(doc);
    }
  }

  /**
   * Pull: 指定タイムスタンプ以降の変更を返す。
   */
  async pull(userId: string, since: number): Promise<PullResponse> {
    const docs = await this.repo.getDocumentsSince(userId, since);
    return {
      changes: docs.map((doc) => ({
        docType: doc.id,
        items: doc.items,
      })),
      serverTimestamp: Date.now(),
    };
  }

  /**
   * Full Sync: 初回同期。クライアントデータとサーバーデータを双方向マージ。
   * マージ結果をサーバーに保存し、クライアントにも返す。
   */
  async fullSync(userId: string, request: FullSyncRequest): Promise<FullSyncResponse> {
    const docTypes: DocType[] = ["checked", "memos", "dismissed"];
    const merged: FullSyncResponse["merged"] = [];

    for (const docType of docTypes) {
      const serverDoc = await this.repo.getDocument(userId, docType);
      const clientData = request.data.find((d) => d.docType === docType);
      const clientItems = clientData?.items ?? {};

      const mergedItems = this.mergeItems(serverDoc.items, clientItems);
      const updatedDoc: SyncDocument = {
        id: docType,
        userId,
        items: mergedItems,
      };
      await this.repo.upsertDocument(updatedDoc);

      merged.push({ docType, items: mergedItems });
    }

    return {
      merged,
      serverTimestamp: Date.now(),
    };
  }
}
