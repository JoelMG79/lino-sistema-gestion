import { app } from "./app.js";
import { prisma } from "./lib/prisma.js";

// En IISNode, PORT puede ser un named pipe (no numerico); en local es un puerto.
const PORT = process.env.PORT && !/^\d+$/.test(process.env.PORT)
  ? process.env.PORT
  : Number(process.env.PORT ?? 4000);

async function main() {
  // Asegura la fila de configuración inicial
  await prisma.configuracion.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  app.listen(PORT, () => {
    console.log(`\n  LINO - Sistema Integral de Gestión Empresarial`);
    console.log(`  Interfaz web: http://localhost:${PORT}`);
    console.log(`  API REST:     http://localhost:${PORT}/api`);
    console.log(`  Base de datos: SQL Server 2025 (lino)\n`);
  });
}

main().catch((e) => { console.error(e); process.exit(1); });
