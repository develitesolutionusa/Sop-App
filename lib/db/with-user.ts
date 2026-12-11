import type { PoolClient } from "pg";
import { getPool } from "@/lib/db/pool";

// Runs fn inside a transaction as the app role, with the signed-in user set so
// that RLS policies apply. Use this for every read or write on behalf of a user.
export async function withUserContext<T>(
  userId: string,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    await client.query("set local role app_user");
    await client.query("select set_config('app.user_id', $1, true)", [userId]);
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
