import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // `prisma generate` does not connect, so a missing value only fails commands that do.
    url: process.env.DATABASE_URL ?? "",
  },
});
