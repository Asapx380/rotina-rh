import { formatDate } from '../utils/dates.js';
import { DOCUMENT_TYPES } from '../data/document-types.js';
import { loadLibrary } from './libraries.js';

export const DOCUMENT_TITLES = Object.fromEntries(
  Object.entries(DOCUMENT_TYPES).map(([id, type]) => [id, type.title])
);
export const TEMPLATE_FIELDS = [
  'titulo',
  'nome',
  'matricula',
  'empresa',
  'data',
  'responsavel',
  'relato',
  'observacoes',
  'evidencias',
  'ocorrencias',
  'local',
  'emissao',
  'assinatura',
];

export function getTemplateValues(data, profile = {}) {
  const rows = data.rows || [
    { employee: data.employee, registration: data.registration, date: data.date },
  ];
  return {
    titulo: DOCUMENT_TITLES[data.kind] || DOCUMENT_TITLES.registro,
    nome: [...new Set(rows.map((row) => row.employee).filter(Boolean))].join(', '),
    matricula:
      [...new Set(rows.map((row) => row.registration).filter(Boolean))].join(', ') ||
      'Não informada',
    empresa: data.company || profile.name || '',
    data: [...new Set(rows.map((row) => formatDate(row.date)).filter(Boolean))].join(', '),
    responsavel: data.responsible || profile.signature || '',
    relato: data.narrative || '',
    observacoes: data.notes || 'Sem observações adicionais.',
    local: profile.location || '',
    emissao: formatDate(profile.date || new Date().toLocaleDateString('en-CA')),
    assinatura: profile.signature || data.responsible || '',
    rows,
  };
}

function paragraph(word, text, options = {}) {
  return new word.Paragraph({
    children: [new word.TextRun({ text, ...options })],
    spacing: { after: 160, line: 290 },
  });
}

function occurrenceTable(word, rows, kind) {
  const columns = [
    ['Colaborador', (row) => row.employee],
    ['Matrícula', (row) => row.registration || '—'],
    [
      'Data / período',
      (row) => [formatDate(row.date), formatDate(row.endDate)].filter(Boolean).join(' a '),
    ],
    [
      kind === 'ajuste' ? 'Registrado / solicitado' : 'Informado / verificado',
      (row) => [row.expectedTime, row.actualTime].filter(Boolean).join(' / ') || '—',
    ],
    ['Motivo / referência', (row) => row.reason || '—'],
  ];
  const border = { style: word.BorderStyle.SINGLE, size: 4, color: 'D9D9D9' };
  const cell = (text, header = false) =>
    new word.TableCell({
      children: [paragraph(word, text, { bold: header, size: 19 })],
      shading: header ? { fill: 'F0F0F0' } : undefined,
      margins: { top: 100, bottom: 100, left: 100, right: 100 },
      borders: { top: border, bottom: border, left: border, right: border },
      verticalAlign: word.VerticalAlign.CENTER,
    });
  return new word.Table({
    width: { size: 100, type: word.WidthType.PERCENTAGE },
    rows: [
      new word.TableRow({
        tableHeader: true,
        children: columns.map(([title]) => cell(title, true)),
      }),
      ...rows.map(
        (row) =>
          new word.TableRow({
            cantSplit: true,
            children: columns.map(([, value]) => cell(String(value(row) || ''))),
          })
      ),
    ],
  });
}

function evidenceParagraphs(word, evidence) {
  if (!evidence.length) return [paragraph(word, 'Nenhuma evidência anexada.')];
  return evidence.flatMap((item, index) => {
    const content = [
      paragraph(
        word,
        `${index + 1}. ${item.name}${item.image ? '' : ' (PDF relacionado; original incluído no pacote do caso)'}`
      ),
    ];
    if (item.caption) content.push(paragraph(word, item.caption));
    if (item.image) {
      const scale = Math.min(470 / item.width, 500 / item.height, 1);
      content.push(
        new word.Paragraph({
          children: [
            new word.ImageRun({
              data: item.bytes,
              type: item.type,
              transformation: {
                width: Math.round(item.width * scale),
                height: Math.round(item.height * scale),
              },
            }),
          ],
          spacing: { after: 220 },
        })
      );
    }
    return content;
  });
}

export async function generateWord(data, evidence = [], template = null, profile = {}) {
  const word = await loadLibrary('word');
  const values = getTemplateValues(data, profile);
  const attachments = evidenceParagraphs(word, evidence);
  const table = occurrenceTable(word, values.rows, data.kind);
  if (template) {
    if (values.rows.length > 1) {
      const Zip = await loadLibrary('zip'),
        archive = await Zip.loadAsync(template);
      const xml = await archive.file('word/document.xml').async('string');
      if (!xml.replace(/<[^>]+>/g, '').includes('{{ocorrencias}}'))
        throw new Error(
          'Este caso tem várias ocorrências. Inclua {{ocorrencias}} no modelo ou use o modelo do tipo de documento.'
        );
    }
    const patches = {};
    for (const [key, value] of Object.entries(values)) {
      if (key === 'rows') continue;
      patches[key] = {
        type: word.PatchType.PARAGRAPH,
        children: String(value)
          .split('\n')
          .map((line, index) => new word.TextRun({ text: line, break: index ? 1 : 0 })),
      };
    }
    patches.evidencias = { type: word.PatchType.DOCUMENT, children: attachments };
    patches.ocorrencias = { type: word.PatchType.DOCUMENT, children: [table] };
    return word.patchDocument({
      outputType: 'uint8array',
      data: template,
      patches,
      keepOriginalStyles: true,
      recursive: false,
    });
  }
  const heading = (text) =>
    new word.Paragraph({
      text,
      heading: word.HeadingLevel.HEADING_2,
      spacing: { before: 260, after: 140 },
    });
  const headerContent = [];
  if (profile.logo) {
    const scale = Math.min(130 / profile.logo.width, 55 / profile.logo.height, 1);
    headerContent.push(
      new word.Paragraph({
        children: [
          new word.ImageRun({
            data: profile.logo.bytes,
            type: profile.logo.type,
            transformation: {
              width: Math.round(profile.logo.width * scale),
              height: Math.round(profile.logo.height * scale),
            },
          }),
        ],
      })
    );
  }
  headerContent.push(paragraph(word, values.empresa, { bold: true, size: 20 }));
  if (profile.header) headerContent.push(paragraph(word, profile.header, { size: 18 }));
  const issuance = [values.local, values.emissao].filter(Boolean).join(', ');
  const document = new word.Document({
    creator: 'Rotina RH',
    title: values.titulo,
    styles: {
      default: {
        document: {
          run: { font: 'Arial', size: 22, color: '000000' },
          paragraph: { spacing: { after: 160, line: 290 } },
        },
        title: { run: { font: 'Arial', size: 32, bold: true, color: '000000' } },
        heading2: { run: { font: 'Arial', size: 24, bold: true, color: '000000' } },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 12240, height: 15840 },
            margin: { top: 1450, right: 1000, bottom: 1200, left: 1000, header: 400, footer: 450 },
          },
        },
        headers: { default: new word.Header({ children: headerContent }) },
        footers: {
          default: new word.Footer({
            children: [
              paragraph(word, profile.footer || '', { size: 18 }),
              new word.Paragraph({
                children: [
                  new word.TextRun({ text: 'Página ', size: 18 }),
                  new word.TextRun({ children: [word.PageNumber.CURRENT], size: 18 }),
                ],
              }),
            ],
          }),
        },
        children: [
          new word.Paragraph({
            text: values.titulo,
            heading: word.HeadingLevel.TITLE,
            spacing: { after: 300 },
          }),
          paragraph(word, `Empresa: ${values.empresa}`),
          paragraph(word, `Responsável pelo registro: ${values.responsavel}`),
          heading('Colaboradores e ocorrências'),
          table,
          heading(DOCUMENT_TYPES[data.kind]?.section || 'Relato dos fatos'),
          ...values.relato.split('\n').map((text) => paragraph(word, text)),
          heading('Observações e orientações'),
          ...values.observacoes.split('\n').map((text) => paragraph(word, text)),
          heading('Evidências'),
          ...attachments,
          paragraph(word, issuance),
          paragraph(word, ''),
          paragraph(word, '_____________________________________'),
          paragraph(word, values.assinatura || 'Responsável pelo registro'),
          paragraph(word, '_____________________________________'),
          paragraph(word, 'Colaborador ou registro de ciência'),
        ],
      },
    ],
  });
  return new Uint8Array(await word.Packer.toArrayBuffer(document));
}

export async function generateTemplate() {
  const word = await loadLibrary('word');
  const fields = [
    'Empresa: {{empresa}}',
    'Colaborador: {{nome}}',
    'Matrícula: {{matricula}}',
    'Data: {{data}}',
    'Responsável: {{responsavel}}',
    'Colaboradores e ocorrências',
    '{{ocorrencias}}',
    'Relato dos fatos',
    '{{relato}}',
    'Observações e orientações',
    '{{observacoes}}',
    'Evidências',
    '{{evidencias}}',
    '{{local}}, {{emissao}}',
    '_____________________________________',
    '{{assinatura}}',
  ];
  const document = new word.Document({
    styles: {
      default: {
        document: { run: { font: 'Arial', size: 22, color: '000000' } },
        title: { run: { font: 'Arial', size: 32, bold: true, color: '000000' } },
      },
    },
    sections: [
      {
        children: [
          new word.Paragraph({ text: '{{titulo}}', heading: word.HeadingLevel.TITLE }),
          ...fields.map((text) => paragraph(word, text)),
        ],
      },
    ],
  });
  return new Uint8Array(await word.Packer.toArrayBuffer(document));
}
