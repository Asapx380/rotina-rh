import { sanitizeFilename } from '../utils/files.js';
import { loadLibrary } from './libraries.js';
export function parsePageRange(expression, count) {
  if (!expression.trim()) throw new Error('Informe as páginas.');
  const result = [];
  for (const part of expression.split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (!match) throw new Error(`Páginas inválidas: “${part.trim()}”. Use 1, 3-5.`);
    const start = Number(match[1]),
      end = Number(match[2] || match[1]);
    if (start < 1 || end < start || end > count)
      throw new Error(`Intervalo ${part.trim()} fora das páginas 1 a ${count}.`);
    for (let n = start; n <= end; n++) {
      if (result.includes(n - 1)) throw new Error(`A página ${n} está repetida na mesma seleção.`);
      result.push(n - 1);
    }
  }
  return result;
}
export function parsePageSelection(expression, sources) {
  if (!sources.length) throw new Error('Adicione pelo menos um PDF.');
  const fragments = expression
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean);
  if (!fragments.length) throw new Error('Informe uma seleção de páginas.');
  const selectedPages = new Set();
  return fragments.map((fragment) => {
    const m = fragment.match(/^([A-J])\s*:\s*(.+)$/i);
    if (!m && sources.length !== 1) throw new Error('Identifique o arquivo: A:1-2; B:3.');
    const index = m ? m[1].toUpperCase().charCodeAt(0) - 65 : 0;
    if (!sources[index]) throw new Error(`O arquivo ${m[1].toUpperCase()} não existe.`);
    const pages = parsePageRange(m ? m[2] : fragment, sources[index].count);
    for (const page of pages) {
      const key = `${sources[index].id}:${page}`;
      if (selectedPages.has(key))
        throw new Error(
          `A página ${page + 1} do arquivo ${String.fromCharCode(65 + index)} está repetida nesta saída.`
        );
      selectedPages.add(key);
    }
    return {
      sourceId: sources[index].id,
      pages,
    };
  });
}
export function parseOutputCommands(text, sources) {
  const lines = text
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (!lines.length) throw new Error('Escreva uma saída por linha: Holerite: 1-2.');
  if (lines.length > 50) throw new Error('Use no máximo 50 arquivos de saída por lote.');
  const names = new Set();
  return lines.map((line) => {
    const colon = line.indexOf(':');
    if (colon < 1) throw new Error(`Use “Nome: páginas” na linha “${line}”.`);
    const name = sanitizeFilename(line.slice(0, colon).replace(/\.pdf$/i, ''));
    const key = name.toLocaleLowerCase('pt-BR');
    if (names.has(key)) throw new Error(`Nome de saída repetido: ${name}.`);
    names.add(key);
    const expression = line.slice(colon + 1).trim();
    return { name, expression, selections: parsePageSelection(expression, sources) };
  });
}
export function resolveOutputPages(output, sources, edits = {}) {
  const selections = parsePageSelection(output.expression, sources);
  let pages = selections.flatMap((selection) =>
    selection.pages.map((index) => {
      const edit = edits.pages?.find(
        (page) => page.sourceId === selection.sourceId && page.index === index
      );
      if (edit?.removed)
        throw new Error(
          `A página ${index + 1} foi removida no editor. Ajuste a seleção ou restaure a página.`
        );
      return { sourceId: selection.sourceId, index, rotation: edit?.rotation || 0 };
    })
  );
  if (edits.useEditedOrder && edits.pages) {
    const positions = new Map(
      edits.pages.map((page, index) => [`${page.sourceId}:${page.index}`, index])
    );
    pages = pages.sort(
      (a, b) =>
        positions.get(`${a.sourceId}:${a.index}`) - positions.get(`${b.sourceId}:${b.index}`)
    );
  }
  return pages;
}

export async function generatePDFs(outputs, sources, edits = {}) {
  const library = await loadLibrary('pdf');
  const names = new Set(),
    results = [];
  for (const output of outputs) {
    const name = sanitizeFilename(output.name.replace(/\.pdf$/i, ''));
    const key = name.toLocaleLowerCase('pt-BR');
    if (names.has(key)) throw new Error(`Nome de saída repetido: ${name}.`);
    names.add(key);
    const selectedPages = resolveOutputPages(output, sources, edits);
    const target = await library.PDFDocument.create();
    for (const selected of selectedPages) {
      const source = sources.find((item) => item.id === selected.sourceId);
      const [page] = await target.copyPages(source.document, [selected.index]);
      page.setRotation(library.degrees((page.getRotation().angle + selected.rotation) % 360));
      target.addPage(page);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    target.setTitle(name);
    target.setProducer('Rotina RH');
    results.push({ name: name + '.pdf', bytes: await target.save(), count: target.getPageCount() });
  }
  return results;
}
