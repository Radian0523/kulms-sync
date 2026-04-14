import jwt from "jsonwebtoken";
import { JwtPayload } from "../models/index.js";

const TOKEN_EXPIRY = "24h";

export class TokenService {
  constructor(private secret: string) {}

  /**
   * ユーザーIDからJWTトークンを生成。
   */
  generateToken(userId: string): { token: string; expiresAt: number } {
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
    const token = jwt.sign({ sub: userId }, this.secret, {
      expiresIn: TOKEN_EXPIRY,
    });
    return { token, expiresAt };
  }

  /**
   * JWTトークンを検証し、ペイロードを返す。
   * 無効な場合はnullを返す。
   */
  verifyToken(token: string): JwtPayload | null {
    try {
      const payload = jwt.verify(token, this.secret) as JwtPayload;
      return payload;
    } catch {
      return null;
    }
  }
}
