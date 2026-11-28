const pending = new Map();
const bundles = {
  word: ['docx', 'docx.js'],
  pdf: ['PDFLib', 'pdf-lib.js'],
  zip: ['JSZip', 'jszip.js'],
};

export function loadLibrary(name) {
  const bundle = bundles[name];
  if (!bundle) return Promise.reject(new Error('Biblioteca de documentos desconhecida.'));
  const [globalName, file] = bundle;
  if (globalThis[globalName]) return Promise.resolve(globalThis[globalName]);
  if (!pending.has(name)) {
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL(`../../vendor/${file}`, import.meta.url).href;
      script.onload = () => resolve(globalThis[globalName]);
      script.onerror = () => {
        pending.delete(name);
        script.remove();
        reject(
          new Error(
            'Não foi possível carregar os recursos. Reabra a página com conexão local ou conclua a preparação offline.'
          )
        );
      };
      document.head.append(script);
    });
    pending.set(name, promise);
  }
  return pending.get(name);
}

let pdfRenderer;
export async function loadPDFRenderer() {
  pdfRenderer ??= import('../../vendor/pdf.min.mjs')
    .then((renderer) => {
      renderer.GlobalWorkerOptions.workerSrc = new URL(
        '../../vendor/pdf.worker.min.mjs',
        import.meta.url
      ).href;
      return renderer;
    })
    .catch((error) => {
      pdfRenderer = null;
      throw error;
    });
  return pdfRenderer;
}
