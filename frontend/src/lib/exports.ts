import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

export interface TablaExport { titulo: string; subtitulo?: string; columnas: string[]; filas: (string | number)[][]; resumen?: [string, string][]; }

const EMPRESA = "Tienda de Lubricantes LINO";
const CIUDAD = "Santa Cruz de la Sierra, Bolivia";

export function exportarPDF(tabla: TablaExport, nombreArchivo: string) {
  const doc = new jsPDF({ orientation: tabla.columnas.length > 7 ? "landscape" : "portrait" });
  const ancho = doc.internal.pageSize.getWidth();
  doc.setFillColor(13, 31, 58);
  doc.rect(0, 0, ancho, 26, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14); doc.setFont("helvetica", "bold");
  doc.text(EMPRESA, 14, 11);
  doc.setFontSize(8); doc.setFont("helvetica", "normal");
  doc.text(CIUDAD + " · Sistema Integral de Gestión Empresarial", 14, 17);
  doc.text(new Date().toLocaleString("es-BO"), ancho - 14, 11, { align: "right" });
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(13); doc.setFont("helvetica", "bold");
  doc.text(tabla.titulo, 14, 35);
  if (tabla.subtitulo) { doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.setTextColor(100, 116, 139); doc.text(tabla.subtitulo, 14, 41); }
  autoTable(doc, {
    startY: tabla.subtitulo ? 46 : 40,
    head: [tabla.columnas],
    body: tabla.filas.map((f) => f.map((c) => String(c ?? ""))),
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 94, 255], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [244, 247, 252] },
    margin: { left: 14, right: 14 },
  });
  let y = (doc as any).lastAutoTable.finalY + 8;
  if (tabla.resumen?.length) {
    if (y > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); y = 20; }
    doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.setTextColor(13, 31, 58);
    doc.text("Resumen", 14, y); y += 5;
    doc.setFontSize(9); doc.setFont("helvetica", "normal");
    for (const [k, v] of tabla.resumen) { doc.setTextColor(71, 85, 105); doc.text(`${k}:`, 14, y); doc.setTextColor(13, 31, 58); doc.setFont("helvetica", "bold"); doc.text(String(v), 90, y); doc.setFont("helvetica", "normal"); y += 5.5; }
  }
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5); doc.setTextColor(148, 163, 184);
    doc.text(`Generado por LINO · Página ${i} de ${paginas}`, 14, doc.internal.pageSize.getHeight() - 8);
  }
  doc.save(`${nombreArchivo}.pdf`);
}

export function exportarExcel(tabla: TablaExport, nombreArchivo: string) {
  const filas: any[][] = [[EMPRESA], [CIUDAD], [tabla.titulo], [tabla.subtitulo ?? ""], [`Generado: ${new Date().toLocaleString("es-BO")}`], [], tabla.columnas, ...tabla.filas];
  if (tabla.resumen?.length) { filas.push([], ["RESUMEN"]); for (const [k, v] of tabla.resumen) filas.push([k, v]); }
  const hoja = XLSX.utils.aoa_to_sheet(filas);
  hoja["!cols"] = tabla.columnas.map(() => ({ wch: 22 }));
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, "Reporte");
  XLSX.writeFile(libro, `${nombreArchivo}.xlsx`);
}

/** Boleto de venta en formato PDF (comprobante). */
export function boletoPDF(boleto: any) {
  const v = boleto.venta;
  const config = boleto.config ?? {};
  const doc = new jsPDF({ unit: "mm", format: [80, 200] });
  const w = 80;
  let y = 8;
  doc.setFont("courier", "bold"); doc.setFontSize(10);
  doc.text(config.nombreEmpresa ?? EMPRESA, w / 2, y, { align: "center" }); y += 4.5;
  doc.setFont("courier", "normal"); doc.setFontSize(7);
  doc.text(config.direccion ?? CIUDAD, w / 2, y, { align: "center" }); y += 3.5;
  doc.text(`Tel: ${config.telefono ?? "—"} · NIT: ${config.nit ?? "—"}`, w / 2, y, { align: "center" }); y += 5;
  doc.setFont("courier", "bold"); doc.setFontSize(9);
  doc.text("BOLETO DE VENTA", w / 2, y, { align: "center" }); y += 4.5;
  doc.text(`N° ${boleto.numeroComprobante}`, w / 2, y, { align: "center" }); y += 5;
  doc.setFont("courier", "normal"); doc.setFontSize(7);
  const linea = () => { doc.text("-".repeat(46), 4, y); y += 3.5; };
  linea();
  doc.text(`Fecha: ${new Date(v.fecha).toLocaleString("es-BO")}`, 4, y); y += 3.5;
  doc.text(`Cliente: ${(v.cliente?.nombre ?? "Consumidor Final").slice(0, 36)}`, 4, y); y += 3.5;
  if (v.cliente?.nit) { doc.text(`NIT/CI: ${v.cliente.nit}`, 4, y); y += 3.5; }
  doc.text(`Vendedor: ${(v.usuario?.nombre ?? "").slice(0, 34)}`, 4, y); y += 3.5;
  doc.text(`Pago: ${v.metodoPago}`, 4, y); y += 3.5;
  linea();
  doc.setFont("courier", "bold");
  doc.text("Cant  Producto", 4, y); doc.text("Importe", w - 4, y, { align: "right" }); y += 3.5;
  doc.setFont("courier", "normal");
  for (const d of v.detalles ?? []) {
    const nombre = `${d.producto.nombre}`.slice(0, 30);
    doc.text(`${String(d.cantidad).padStart(3)}   ${nombre}`, 4, y); y += 3;
    doc.text(`${Number(d.precioUnitario).toFixed(2)} c/u`, 8, y);
    doc.text(Number(d.subtotal).toFixed(2), w - 4, y, { align: "right" }); y += 3.5;
  }
  linea();
  doc.setFont("courier", "bold"); doc.setFontSize(9);
  doc.text("TOTAL", 4, y); doc.text(`Bs ${Number(v.total).toFixed(2)}`, w - 4, y, { align: "right" }); y += 5;
  doc.setFont("courier", "normal"); doc.setFontSize(7);
  const msg = config.mensajeComprobante ?? "¡Gracias por su compra!";
  doc.text(msg.slice(0, 44), w / 2, y, { align: "center" }); y += 3.5;
  doc.text("Conserve este comprobante", w / 2, y, { align: "center" });
  if (boleto.estado === "ANULADO") {
    doc.setTextColor(220, 38, 38); doc.setFontSize(14); doc.setFont("courier", "bold");
    doc.text("*** ANULADO ***", w / 2, y + 8, { align: "center" });
  }
  doc.save(`boleto-${boleto.numeroComprobante}.pdf`);
}