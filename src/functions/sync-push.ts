import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { PushRequest } from "../models/index.js";
import { authenticateRequest } from "../middleware/auth.js";
import { TokenService } from "../services/token-service.js";
import { SyncService } from "../services/sync-service.js";
import { CosmosRepository } from "../repositories/cosmos-repository.js";

const tokenService = new TokenService(process.env.JWT_SECRET!);
const repo = new CosmosRepository(
  process.env.COSMOS_CONNECTION_STRING!,
  process.env.COSMOS_DATABASE_ID ?? "kulms-sync",
  process.env.COSMOS_CONTAINER_ID ?? "sync-data",
);
const syncService = new SyncService(repo);

async function syncPush(req: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const userId = authenticateRequest(req, tokenService, context);
  if (!userId) {
    return { status: 401, jsonBody: { error: "Unauthorized" } };
  }

  const body = (await req.json()) as PushRequest;
  if (!body.changes?.length) {
    return { status: 400, jsonBody: { error: "changes is required" } };
  }

  await syncService.push(userId, body);
  return { jsonBody: { ok: true } };
}

app.http("sync-push", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "sync/push",
  handler: syncPush,
});
