const SAKAI_BASE_URL = "https://lms.gakusei.kyoto-u.ac.jp";

interface SakaiUserResponse {
  eid: string;
  displayName?: string;
}

/**
 * Sakai LMS のセッションCookieを使ってユーザー情報を取得。
 */
export class SakaiClient {
  /**
   * セッションCookieでユーザーのeid（学生番号）を取得。
   * 無効なセッションの場合はnullを返す。
   */
  async getUserId(sakaiSession: string): Promise<string | null> {
    try {
      const res = await fetch(`${SAKAI_BASE_URL}/direct/user/current.json`, {
        headers: {
          Cookie: `JSESSIONID=${sakaiSession}`,
        },
      });

      if (!res.ok) {
        return null;
      }

      const data = (await res.json()) as SakaiUserResponse;
      return data.eid ?? null;
    } catch {
      return null;
    }
  }
}
