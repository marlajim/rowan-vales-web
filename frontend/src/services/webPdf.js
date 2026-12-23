import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const C = {
  ink: rgb(36 / 255, 36 / 255, 36 / 255),
  muted: rgb(102 / 255, 102 / 255, 102 / 255),
  line: rgb(180 / 255, 180 / 255, 180 / 255),
  label: rgb(230 / 255, 230 / 255, 230 / 255),
  heading: rgb(85 / 255, 85 / 255, 85 / 255),
  white: rgb(1, 1, 1),
  stripe: rgb(247 / 255, 247 / 255, 247 / 255),
  accent: rgb(189 / 255, 41 / 255, 65 / 255),
};
const PAGE_W = 612;
const PAGE_H = 792;
const LEFT = 46;
const WIDTH = 520;
const RIGHT = LEFT + WIDTH;
const SIGN_Y = 690;
const LIMIT = 610;
const val = value => value === undefined || value === null || value === '' ? '—' : String(value);

function dataUrlBytes(dataUrl) {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function createValePdf(v, firmas) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Vale de bastidores Rowan - ${v.folio}`);
  pdf.setSubject('Vale de bastidores');
  pdf.setCreator('Vale para bastidores | Rowan');
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let logo;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}rowan-logo.png`);
    if (response.ok) {
      const bytes = await response.arrayBuffer();
      logo = await pdf.embedPng(bytes);
    }
  } catch { /* El documento puede generarse sin logotipo. */ }

  const [year, month, day] = String(v.fecha).split('-');
  const time = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });
  let page;
  let y;

  const drawText = (text, x, top, width, opts = {}) => {
    const size = opts.size || 8;
    const font = opts.bold ? bold : regular;
    const content = val(text);
    const textWidth = font.widthOfTextAtSize(content, size);
    let drawX = x;
    if (opts.align === 'right') drawX = x + width - textWidth;
    if (opts.align === 'center') drawX = x + (width - textWidth) / 2;
    page.drawText(content, { x: drawX, y: PAGE_H - top - size, size, font, color: opts.color || C.ink, maxWidth: width });
  };

  const drawCell = (x, top, w, h, text, opts = {}) => {
    page.drawRectangle({ x, y: PAGE_H - top - h, width: w, height: h, color: opts.fill || C.white, borderColor: C.line, borderWidth: 0.6 });
    const size = opts.size || 8;
    const font = opts.bold ? bold : regular;
    const content = val(text);
    const textWidth = font.widthOfTextAtSize(content, size);
    let tx = x + 6;
    if (opts.align === 'center') tx = x + (w - textWidth) / 2;
    if (opts.align === 'right') tx = x + w - textWidth - 6;
    page.drawText(content, { x: tx, y: PAGE_H - top - h / 2 - size / 2 + 2, size, font, color: opts.color || C.ink, maxWidth: w - 12 });
  };

  const header = () => {
    if (logo) page.drawImage(logo, { x: LEFT, y: PAGE_H - 68, width: 120, height: 36 });
    else drawText('ROWAN NETWORKS', LEFT, 44, 120, { bold: true, size: 11 });
    const movementLabels = {
      ENTRADA: 'ENTRADA',
      SALIDA: 'SALIDA',
      ASIGNACION: 'ASIGNACIÓN',
      PRESTAMO: 'PRÉSTAMO',
    };

    console.log('DATOS DEL VALE:', v);
    console.log('TIPO DE MOVIMIENTO:', v.tipo_movimiento);

    const movement = movementLabels[v.tipo_movimiento] || v.tipo_movimiento || '—';

    drawText(
      `VALE DE BASTIDORES | ROWAN · ${movement}`,
      LEFT + 130,
      32,
      WIDTH - 130,
      { bold: true, size: 10, align: 'right' }
    );
    drawText(`VALE DE MAQUILA · ${v.codigo_formato}`, LEFT + 130, 50, WIDTH - 130, { size: 7, color: C.muted, align: 'right' });
    drawText(`FOLIO: ${v.folio}`, LEFT + 130, 62, WIDTH - 130, { bold: true, size: 10, color: C.accent, align: 'right' });
    page.drawLine({ start: { x: LEFT, y: PAGE_H - 80 }, end: { x: RIGHT, y: PAGE_H - 80 }, thickness: 1.5, color: C.heading });
    return 92;
  };

  const newPage = () => {
    page = pdf.addPage([PAGE_W, PAGE_H]);
    y = header();
  };
  newPage();

  [['PROYECTO ORIGEN:', v.proyecto_origen, 'FECHA Y HORA:', `${day}/${month}/${year} ${time}`],
    ['PROYECTO DESTINO:', v.proyecto_destino, 'SOLICITA:', v.solicita]].forEach(([a, b, c, d]) => {
    drawCell(LEFT, y, 105, 25, a, { fill: C.label, bold: true, size: 7 });
    drawCell(LEFT + 105, y, 155, 25, b);
    drawCell(LEFT + 260, y, 105, 25, c, { fill: C.label, bold: true, size: 7 });
    drawCell(LEFT + 365, y, 155, 25, d);
    y += 25;
  });

  const obs = val(v.observaciones);
  drawCell(LEFT, y, 105, 30, 'OBSERVACIONES:', { fill: C.label, bold: true, size: 7 });
  drawCell(LEFT + 105, y, WIDTH - 105, 30, obs);
  y += 42;

  const block = (x, title, pairs) => {
    drawCell(x, y, 254, 18, title, { fill: C.label, bold: true, size: 7, align: 'center' });
    pairs.forEach(([name, amount], i) => {
      drawCell(x + i * 127, y + 18, 82, 28, name, { fill: C.label, bold: true, size: 7 });
      drawCell(x + i * 127 + 82, y + 18, 45, 28, amount, { bold: true, size: 11, align: 'center' });
    });
  };
  block(LEFT, 'TIPO DE HABITACIÓN', [['K01', v.cantidad_k01], ['K02', v.cantidad_k02]]);
  block(LEFT + 266, 'BASTIDORES', [['NO. ENVÍO', v.numero_envio || '—'], ['TOTAL', v.total_bastidores]]);
  y += 62;

  drawText('EQUIPOS / ARTÍCULOS ASIGNADOS', LEFT, y, WIDTH, { bold: true, size: 9.5, color: C.heading });
  y += 16;
  const widths = [25, 55, 48, 178, 100, 114];
  const drawRow = (values, h, opts = {}) => {
    let x = LEFT;
    values.forEach((item, i) => {
      drawCell(x, y, widths[i], h, item, { size: 7.5, ...opts, align: i > 2 && !opts.bold ? 'left' : 'center' });
      x += widths[i];
    });
    y += h;
  };
  const tableHeader = () => drawRow(['#', 'CANTIDAD', 'UNIDAD', 'DESCRIPCIÓN', 'MARCA', 'MODELO'], 22, { fill: C.label, bold: true, size: 7 });
  tableHeader();

  (v.detalles || []).forEach((d, i) => {
    const values = [i + 1, d.cantidad, d.unidad || 'PZA', d.descripcion, d.marca, d.modelo];
    const h = 24;
    if (y + h > LIMIT) {
      newPage();
      tableHeader();
    }
    drawRow(values, h, { fill: i % 2 ? C.stripe : C.white });
  });
  drawCell(LEFT, y + 6, WIDTH, 24, `TOTAL DE PIEZAS: ${(v.detalles || []).reduce((sum, d) => sum + Number(d.cantidad || 0), 0)}`, { fill: C.label, bold: true, size: 8.5, align: 'right' });

  for (const [type, name, x, caption] of [['ENTREGA', v.entregado_por, LEFT, 'ENTREGADO POR'], ['RECIBE', v.recibido_por, LEFT + 275, 'RECIBIDO POR']]) {
    const signature = firmas.find(f => f.tipo_firmante === type);
    if (signature?.firma_png?.startsWith('data:image/png;base64,')) {
      try {
        const image = await pdf.embedPng(dataUrlBytes(signature.firma_png));
        page.drawImage(image, { x, y: PAGE_H - (SIGN_Y - 54) - 50, width: 245, height: 50 });
      } catch { /* Firma inválida: se conserva la línea y el nombre. */ }
    }
    page.drawLine({ start: { x, y: PAGE_H - SIGN_Y }, end: { x: x + 245, y: PAGE_H - SIGN_Y }, thickness: 0.7, color: C.heading });
    drawText(name, x, SIGN_Y + 5, 245, { bold: true, align: 'center' });
    drawText(caption, x, SIGN_Y + 18, 245, { size: 7, color: C.muted, align: 'center' });
  }

  const pages = pdf.getPages();
  pages.forEach((p, index) => {
    p.drawText(`Página ${index + 1} de ${pages.length}`, { x: RIGHT - 100, y: 30, size: 6, font: regular, color: rgb(0.53, 0.53, 0.53) });
  });
  const bytes = await pdf.save();
  return new Blob([bytes], { type: 'application/pdf' });
}
