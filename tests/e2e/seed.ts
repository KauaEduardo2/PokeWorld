import { createFirstAdministrator } from "@/modules/identity/server/first-administrator";
import { db } from "@/shared/db";
import { resetTestDatabase } from "../support/database";
import { testAdmin } from "./fixtures";

await resetTestDatabase();
await createFirstAdministrator(testAdmin);
await db.$disconnect();
