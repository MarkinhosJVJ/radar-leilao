import { expect, it } from "vitest";
import { urlDoPooler } from "./url";

it("usa o modo transação no pooler do Supabase e não mexe em outros bancos", () => {
  expect(urlDoPooler("postgresql://u.x:s@aws-0-sa-east-1.pooler.supabase.com:5432/postgres?sslmode=require").toString()).toBe(
    "postgresql://u.x:s@aws-0-sa-east-1.pooler.supabase.com:6543/postgres",
  );
  expect(urlDoPooler("postgresql://u:s@localhost:5432/db").port).toBe("5432");
});
