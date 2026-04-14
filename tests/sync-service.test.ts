import { describe, it, expect, beforeEach } from "vitest";
import { SyncService } from "../src/services/sync-service.js";
import { MemoryRepository } from "../src/repositories/memory-repository.js";
import { SyncItem, PushRequest, FullSyncRequest } from "../src/models/index.js";

describe("SyncService", () => {
  let repo: MemoryRepository;
  let service: SyncService;

  beforeEach(() => {
    repo = new MemoryRepository();
    service = new SyncService(repo);
  });

  describe("mergeItems (LWW)", () => {
    it("クライアント側が新しい場合、クライアントの値を採用", () => {
      const server: Record<string, SyncItem> = {
        key1: { value: true, updatedAt: 1000 },
      };
      const client: Record<string, SyncItem> = {
        key1: { value: false, updatedAt: 2000 },
      };

      const result = service.mergeItems(server, client);
      expect(result.key1.value).toBe(false);
      expect(result.key1.updatedAt).toBe(2000);
    });

    it("サーバー側が新しい場合、サーバーの値を保持", () => {
      const server: Record<string, SyncItem> = {
        key1: { value: true, updatedAt: 3000 },
      };
      const client: Record<string, SyncItem> = {
        key1: { value: false, updatedAt: 2000 },
      };

      const result = service.mergeItems(server, client);
      expect(result.key1.value).toBe(true);
      expect(result.key1.updatedAt).toBe(3000);
    });

    it("異なるキーはすべてマージ", () => {
      const server: Record<string, SyncItem> = {
        key1: { value: true, updatedAt: 1000 },
      };
      const client: Record<string, SyncItem> = {
        key2: { value: "memo text", updatedAt: 2000 },
      };

      const result = service.mergeItems(server, client);
      expect(result.key1.value).toBe(true);
      expect(result.key2.value).toBe("memo text");
    });

    it("サーバーにないキーはクライアントから追加", () => {
      const server: Record<string, SyncItem> = {};
      const client: Record<string, SyncItem> = {
        key1: { value: true, updatedAt: 1000 },
      };

      const result = service.mergeItems(server, client);
      expect(result.key1.value).toBe(true);
    });

    it("同じタイムスタンプの場合、サーバーが勝つ（>でないと上書きしない）", () => {
      const server: Record<string, SyncItem> = {
        key1: { value: "server", updatedAt: 1000 },
      };
      const client: Record<string, SyncItem> = {
        key1: { value: "client", updatedAt: 1000 },
      };

      const result = service.mergeItems(server, client);
      expect(result.key1.value).toBe("server");
    });
  });

  describe("push", () => {
    it("空のリポジトリに変更をpush", async () => {
      const request: PushRequest = {
        changes: [
          {
            docType: "checked",
            items: {
              entity1: { value: true, updatedAt: 1000 },
            },
          },
        ],
      };

      await service.push("user1", request);

      const doc = await repo.getDocument("user1", "checked");
      expect(doc.items.entity1.value).toBe(true);
    });

    it("既存データとマージ", async () => {
      // 先にデータをセット
      await repo.upsertDocument({
        id: "checked",
        userId: "user1",
        items: {
          entity1: { value: true, updatedAt: 1000 },
        },
      });

      const request: PushRequest = {
        changes: [
          {
            docType: "checked",
            items: {
              entity2: { value: true, updatedAt: 2000 },
            },
          },
        ],
      };

      await service.push("user1", request);

      const doc = await repo.getDocument("user1", "checked");
      expect(doc.items.entity1.value).toBe(true);
      expect(doc.items.entity2.value).toBe(true);
    });
  });

  describe("pull", () => {
    it("sinceより新しいデータのみ返す", async () => {
      await repo.upsertDocument({
        id: "checked",
        userId: "user1",
        items: {
          old: { value: true, updatedAt: 500 },
          new: { value: false, updatedAt: 2000 },
        },
      });

      const result = await service.pull("user1", 1000);
      expect(result.changes).toHaveLength(1);
      expect(result.changes[0].items.new).toBeDefined();
      expect(result.changes[0].items.old).toBeUndefined();
    });

    it("変更がない場合は空配列", async () => {
      const result = await service.pull("user1", 0);
      expect(result.changes).toHaveLength(0);
    });
  });

  describe("fullSync", () => {
    it("初回同期: クライアントデータをサーバーに保存し返す", async () => {
      const request: FullSyncRequest = {
        data: [
          {
            docType: "checked",
            items: {
              entity1: { value: true, updatedAt: 1000 },
            },
          },
        ],
      };

      const result = await service.fullSync("user1", request);
      expect(result.merged).toHaveLength(3); // checked, memos, dismissed
      const checked = result.merged.find((m) => m.docType === "checked");
      expect(checked?.items.entity1.value).toBe(true);

      // リポジトリにも保存されている
      const doc = await repo.getDocument("user1", "checked");
      expect(doc.items.entity1.value).toBe(true);
    });

    it("サーバーとクライアントの双方向マージ", async () => {
      // サーバーにデータをセット
      await repo.upsertDocument({
        id: "checked",
        userId: "user1",
        items: {
          entity1: { value: true, updatedAt: 3000 },
          entity2: { value: true, updatedAt: 1000 },
        },
      });

      const request: FullSyncRequest = {
        data: [
          {
            docType: "checked",
            items: {
              entity1: { value: false, updatedAt: 2000 }, // サーバーが新しい→サーバー勝ち
              entity2: { value: false, updatedAt: 2000 }, // クライアントが新しい→クライアント勝ち
              entity3: { value: true, updatedAt: 1000 },  // 新規
            },
          },
        ],
      };

      const result = await service.fullSync("user1", request);
      const checked = result.merged.find((m) => m.docType === "checked");

      expect(checked?.items.entity1.value).toBe(true);   // サーバー勝ち
      expect(checked?.items.entity2.value).toBe(false);   // クライアント勝ち
      expect(checked?.items.entity3.value).toBe(true);    // 新規追加
    });
  });
});
