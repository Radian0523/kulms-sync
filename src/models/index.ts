/** ドキュメントタイプ */
export type DocType = "checked" | "memos" | "dismissed";

/** 個別アイテムの値（LWW用タイムスタンプ付き） */
export interface SyncItem<T = unknown> {
  value: T;
  updatedAt: number;
}

/** Cosmos DB / Repository に保存するドキュメント */
export interface SyncDocument {
  id: DocType;
  userId: string;
  items: Record<string, SyncItem>;
}

/** クライアントからの push リクエスト */
export interface PushRequest {
  changes: {
    docType: DocType;
    items: Record<string, SyncItem>;
  }[];
}

/** pull レスポンス */
export interface PullResponse {
  changes: {
    docType: DocType;
    items: Record<string, SyncItem>;
  }[];
  serverTimestamp: number;
}

/** full sync リクエスト（初回同期） */
export interface FullSyncRequest {
  data: {
    docType: DocType;
    items: Record<string, SyncItem>;
  }[];
}

/** full sync レスポンス */
export interface FullSyncResponse {
  merged: {
    docType: DocType;
    items: Record<string, SyncItem>;
  }[];
  serverTimestamp: number;
}

/** 認証トークンリクエスト */
export interface AuthTokenRequest {
  sakaiSession: string;
}

/** 認証トークンレスポンス */
export interface AuthTokenResponse {
  token: string;
  expiresAt: number;
}

/** JWT ペイロード */
export interface JwtPayload {
  sub: string; // userId (eid)
  iat: number;
  exp: number;
}
