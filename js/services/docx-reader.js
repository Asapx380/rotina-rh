import { validateFile } from '../utils/files.js';
import { loadLibrary } from './libraries.js';
export async function readDocx(file) {
  validateFile(file, ['.docx'], 20);
  const bytes = await file.arrayBuffer();
  const Zip = await loadLibrary('zip');
  const zip = await Zip.loadAsync(bytes);
  const entry = zip.file('word/document.xml');
  if (!entry) throw new Error('O arquivo não contém um documento Word válido.');
  if (entry._data?.uncompressedSize > 5 * 1024 * 1024)
    throw new Error('O conteúdo deste Word é grande demais para importação.');
  const xml = await entry.async('string');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('O conteúdo XML do Word está inválido.');
  const paragraphs = Array.from(doc.getElementsByTagNameNS('*', 'p')).map((p) =>
    Array.from(p.getElementsByTagNameNS('*', 't'))
      .map((t) => t.textContent)
      .join('')
  );
  return { bytes, text: paragraphs.join('\n') };
}
