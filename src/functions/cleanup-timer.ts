import { app, InvocationContext, Timer } from "@azure/functions";

/**
 * 日次タイマー: 期限切れデータの削除。
 * TODO: 実装は Phase 2 で行う。
 */
async function cleanupTimer(_timer: Timer, context: InvocationContext): Promise<void> {
  context.log("Cleanup timer triggered");
  // TODO: 一定期間アクセスのないユーザーデータを削除
}

app.timer("cleanup-timer", {
  schedule: "0 0 3 * * *", // 毎日 03:00 UTC
  handler: cleanupTimer,
});
