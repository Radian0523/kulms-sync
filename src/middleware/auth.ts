import { HttpRequest, InvocationContext } from "@azure/functions";
import { TokenService } from "../services/token-service.js";

/**
 * Authorization ヘッダーからJWTを検証し、userIdを返す。
 * 無効な場合はnullを返す。
 */
export function authenticateRequest(
  req: HttpRequest,
  tokenService: TokenService,
  _context: InvocationContext,
): string | null {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7);
  const payload = tokenService.verifyToken(token);
  return payload?.sub ?? null;
}
