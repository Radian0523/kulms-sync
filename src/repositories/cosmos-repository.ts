import { Container, CosmosClient } from "@azure/cosmos";
import { DocType, SyncDocument } from "../models/index.js";
import { SyncRepository } from "./types.js";

/**
 * Cosmos DB リポジトリ実装。
 * パーティションキー: /userId
 */
export class CosmosRepository implements SyncRepository {
  private container: Container;

  constructor(connectionString: string, databaseId: string, containerId: string) {
    const client = new CosmosClient(connectionString);
    this.container = client.database(databaseId).container(containerId);
  }

  private emptyDocument(userId: string, docType: DocType): SyncDocument {
    return { id: docType, userId, items: {} };
  }

  async getDocument(userId: string, docType: DocType): Promise<SyncDocument> {
    try {
      const { resource } = await this.container.item(docType, userId).read<SyncDocument>();
      return resource ?? this.emptyDocument(userId, docType);
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "code" in err && (err as { code: number }).code === 404) {
        return this.emptyDocument(userId, docType);
      }
      throw err;
    }
  }

  async upsertDocument(doc: SyncDocument): Promise<void> {
    await this.container.items.upsert(doc);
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
}
