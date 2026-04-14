import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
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

async function syncPull(req: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const userId = authenticateRequest(req, tokenService, context);
  if (!userId) {
    return { status: 401, jsonBody: { error: "Unauthorized" } };
  }

  const sinceParam = req.query.get("since");
  const since = sinceParam ? Number(sinceParam) : 0;

  if (isNaN(since)) {
    return { status: 400, jsonBody: { error: "Invalid since parameter" } };
  }

  const result = await syncService.pull(userId, since);
  return { jsonBody: result };
}

app.http("sync-pull", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "sync/pull",
  handler: syncPull,
});
