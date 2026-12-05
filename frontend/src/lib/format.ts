export const bs = (n: any) =>
  "Bs " + Number(n ?? 0).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const num = (n: any) => Number(n ?? 0).toLocaleString("es-BO", { maximumFractionDigits: 2 });

export const fecha = (d: any) => (d ? new Date(d).toLocaleDateString("es-BO", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—");
export const fechaHora = (d: any) => (d ? new Date(d).toLocaleString("es-BO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
export const hora = (d: any) => (d ? new Date(d).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" }) : "—");
export const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export const ETIQUETAS: Record<string, string> = {
  ADMINISTRADOR: "Administrador", VENDEDOR: "Vendedor",
  CONFIRMADA: "Confirmada", CONFIRMADO: "Confirmado", ANULADA: "Anulada", ANULADO: "Anulado",
  BORRADOR: "Borrador", ABIERTO: "Abierto", CERRADO: "Cerrado", EMITIDO: "Emitido",
  ACTIVA: "Activa", RESUELTA: "Resuelta",
  EFECTIVO: "Efectivo", QR: "QR", TRANSFERENCIA: "Transferencia", CREDITO: "Crédito",
  ENTRADA_COMPRA: "Entrada por compra", SALIDA_VENTA: "Salida por venta", AJUSTE: "Ajuste",
  DEVOLUCION: "Devolución", BAJA: "Baja",
  STOCK_BAJO: "Stock bajo", AGOTADO: "Agotado", POR_VENCER: "Próximo a vencer",
  AUTOMATICO_VENTA: "Automático · Venta", AUTOMATICO_COMPRA: "Automático · Compra",
  REVERSION_VENTA: "Reversión · Venta", REVERSION_COMPRA: "Reversión · Compra",
  REVERSION_MANUAL: "Reversión · Manual", MANUAL: "Manual",
  ACTIVO: "Activo", PASIVO: "Pasivo", PATRIMONIO: "Patrimonio", INGRESO: "Ingreso", GASTO: "Gasto", COSTO: "Costo",
  DEUDORA: "Deudora", ACREEDORA: "Acreedora",
};
export const et = (k: string) => ETIQUETAS[k] ?? k;

export const TONO: Record<string, string> = {
  CONFIRMADA: "green", CONFIRMADO: "green", EMITIDO: "green", ABIERTO: "green", ACTIVA: "red", RESUELTA: "slate",
  ANULADA: "red", ANULADO: "red", BORRADOR: "amber", CERRADO: "slate",
  STOCK_BAJO: "amber", AGOTADO: "red", POR_VENCER: "purple",
  ADMINISTRADOR: "brand", VENDEDOR: "cyan",
};
