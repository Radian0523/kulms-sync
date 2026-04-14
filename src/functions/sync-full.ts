import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { FullSyncRequest } from "../models/index.js";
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

async function syncFull(req: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const userId = authenticateRequest(req, tokenService, context);
  if (!userId) {
    return { status: 401, jsonBody: { error: "Unauthorized" } };
  }

  const body = (await req.json()) as FullSyncRequest;
  if (!body.data) {
    return { status: 400, jsonBody: { error: "data is required" } };
  }

  const result = await syncService.fullSync(userId, body);
  return { jsonBody: result };
}

app.http("sync-full", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "sync/full",
  handler: syncFull,
});
