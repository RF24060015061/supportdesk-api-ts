import { app } from "./app";
import { prisma } from "./config/db";
import { connectRedis } from "./config/redis";

const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 5000;

async function start() {
  await prisma.$connect();
  console.log("PostgreSQL connected (Prisma)");

  await connectRedis();
  console.log("Redis connected");

  app.listen(port, () => console.log(`Server running on port ${port}`));
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
