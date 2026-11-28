import { loadLibrary } from '../services/libraries.js';
export async function createSamplePDF() {
  await loadLibrary('pdf');
  const { PDFDocument, StandardFonts, rgb } = globalThis.PDFLib;
  const doc = await PDFDocument.create();
  const normal = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const types = [
    'Holerite',
    'Holerite',
    'Banco de Horas',
    'Banco de Horas',
    'Justificativa',
    'Justificativa',
  ];
  for (let i = 0; i < types.length; i++) {
    const page = doc.addPage([595.28, 841.89]);
    page.drawRectangle({ x: 0, y: 760, width: 595.28, height: 82, color: rgb(0.09, 0.18, 0.2) });
    page.drawText('EMPRESA EXEMPLO', {
      x: 50,
      y: 795,
      size: 13,
      font: bold,
      color: rgb(0.8, 0.94, 0.8),
    });
    page.drawText('Documento fictício para demonstração', {
      x: 50,
      y: 777,
      size: 10,
      font: normal,
      color: rgb(0.8, 0.86, 0.85),
    });
    page.drawText(types[i], { x: 50, y: 710, size: 27, font: bold, color: rgb(0.13, 0.3, 0.23) });
    const lines = [
      'Colaboradora: Mariana Oliveira',
      'Matrícula: 0042',
      'Competência: novembro de 2026',
      `Página de origem: ${i + 1} de 6`,
      '',
      i < 2
        ? 'Demonstrativo fictício de pagamento.'
        : i < 4
          ? 'Demonstrativo fictício de banco de horas.'
          : 'Registro fictício de justificativa de ponto.',
      'Este arquivo não representa dados reais.',
    ];
    lines.forEach((line, n) =>
      page.drawText(line, {
        x: 50,
        y: 655 - n * 28,
        size: 12,
        font: normal,
        color: rgb(0.25, 0.32, 0.29),
      })
    );
    page.drawText(String(i + 1), { x: 540, y: 35, size: 11, font: normal });
  }
  return doc.save();
}
