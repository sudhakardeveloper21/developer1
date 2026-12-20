import { PrismaClient } from "@prisma/client";
import { assertRuntimeSecrets } from "./config/env.js";

assertRuntimeSecrets();

export const prisma = new PrismaClient();
