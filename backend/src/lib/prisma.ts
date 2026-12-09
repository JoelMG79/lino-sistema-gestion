import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient({
  // SQL Server remoto puede ser mas lento que local: damos margen a las transacciones.
  transactionOptions: { maxWait: 20000, timeout: 60000 },
});
export type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;
