import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { errorHandler } from "./lib/utils.js";
import { authRouter } from "./routes/auth.js";
import { usuariosRouter } from "./routes/usuarios.js";
import { inventarioRouter } from "./routes/inventario.js";
import { comercialRouter } from "./routes/comercial.js";
import { vehiculosRouter } from "./routes/vehiculos.js";
import { informesRouter } from "./routes/informes.js";
import { contabilidadRouter } from "./routes/contabilidad.js";
import { generalRouter } from "./routes/general.js";

export const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/api/salud", (_req, res) => res.json({ ok: true, sistema: "LINO", version: "1.0.0" }));
app.use("/api/auth", authRouter);
app.use("/api/usuarios", usuariosRouter);
app.use("/api", inventarioRouter);
app.use("/api", comercialRouter);
app.use("/api", vehiculosRouter);
app.use("/api", informesRouter);
app.use("/api", contabilidadRouter);
app.use("/api", generalRouter);

// Las rutas API no encontradas responden 404 en JSON (nunca HTML del SPA)
app.use("/api", (_req, res) => res.status(404).json({ error: "Ruta no encontrada." }));

// El propio servidor sirve el frontend compilado: un solo proceso para todo.
// Ruta calculada desde backend/src (o backend/dist) → lino/frontend/dist
const frontendDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../frontend/dist");
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  // Fallback SPA: /ventas, /contabilidad/... etc. devuelven index.html
  app.get("*", (_req, res) => res.sendFile(path.join(frontendDist, "index.html")));
  console.log(`  Frontend servido desde ${frontendDist}`);
} else {
  app.use((_req, res) => res.status(404).json({ error: "Frontend no compilado. Ejecuta npm run build en frontend/." }));
}

app.use(errorHandler);
