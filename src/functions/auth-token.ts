import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { AuthTokenRequest } from "../models/index.js";
import { SakaiClient } from "../services/sakai-client.js";
import { TokenService } from "../services/token-service.js";

const sakaiClient = new SakaiClient();
const tokenService = new TokenService(process.env.JWT_SECRET!);

async function authToken(req: HttpRequest, _context: InvocationContext): Promise<HttpResponseInit> {
  const body = (await req.json()) as AuthTokenRequest;

  if (!body.sakaiSession) {
    return { status: 400, jsonBody: { error: "sakaiSession is required" } };
  }

  const userId = await sakaiClient.getUserId(body.sakaiSession);
  if (!userId) {
    return { status: 401, jsonBody: { error: "Invalid Sakai session" } };
  }

  const { token, expiresAt } = tokenService.generateToken(userId);
  return { jsonBody: { token, expiresAt } };
}

app.http("auth-token", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "auth/token",
  handler: authToken,
});
