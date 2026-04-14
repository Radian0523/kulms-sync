import { DocType, SyncDocument } from "../models/index.js";
import { SyncRepository } from "./types.js";

/**
 * テスト用のインメモリリポジトリ実装。
 */
export class MemoryRepository implements SyncRepository {
  private store = new Map<string, SyncDocument>();

  private key(userId: string, docType: DocType): string {
    return `${userId}:${docType}`;
  }

  private emptyDocument(userId: string, docType: DocType): SyncDocument {
    return { id: docType, userId, items: {} };
  }

  async getDocument(userId: string, docType: DocType): Promise<SyncDocument> {
    return this.store.get(this.key(userId, docType)) ?? this.emptyDocument(userId, docType);
  }

  async upsertDocument(doc: SyncDocument): Promise<void> {
    this.store.set(this.key(doc.userId, doc.id), structuredClone(doc));
  }

  async getAllDocuments(userId: string): Promise<SyncDocument[]> {
    const docTypes: DocType[] = ["checked", "memos", "dismissed"];
    return Promise.all(docTypes.map((dt) => this.getDocument(userId, dt)));
  }

  async getDocumentsSince(userId: string, since: number): Promise<SyncDocument[]> {
    const all = await this.getAllDocuments(userId);
    return all.map((doc) => {
      const filtered: Record<string, (typeof doc.items)[string]> = {};
      for (const [key, item] of Object.entries(doc.items)) {
        if (item.updatedAt > since) {
          filtered[key] = item;
        }
      }
      return { ...doc, items: filtered };
    }).filter((doc) => Object.keys(doc.items).length > 0);
  }

  /** テスト用: ストアをクリア */
  clear(): void {
    this.store.clear();
  }
}
