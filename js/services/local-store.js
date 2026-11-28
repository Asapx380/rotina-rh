const DATABASE = 'rotina-rh';
export const COLLECTIONS = ['cases', 'templates', 'settings', 'presets'];
let databasePromise;

function openDatabase() {
  if (!databasePromise)
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore('records', { keyPath: 'key' });
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          databasePromise = null;
        };
        resolve(database);
      };
      request.onerror = () => {
        databasePromise = null;
        reject(
          new Error(
            'O armazenamento local não está disponível. Verifique se o navegador permite salvar dados neste endereço.'
          )
        );
      };
    });
  return databasePromise;
}

function validateCollection(collection) {
  if (!COLLECTIONS.includes(collection)) throw new Error('Coleção local inválida.');
}

async function transaction(mode, operation) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = database.transaction('records', mode);
    let result;
    const request = operation(tx.objectStore('records'));
    if (request)
      request.onsuccess = () => {
        result = request.result;
      };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () =>
      reject(
        new Error(
          'Não foi possível salvar os dados. Confira o espaço disponível e exporte um backup.'
        )
      );
    tx.onabort = () => reject(new Error('A gravação local foi interrompida. Tente novamente.'));
  });
}

export const localStore = {
  async get(collection, id) {
    validateCollection(collection);
    return (
      (await transaction('readonly', (store) => store.get(`${collection}:${id}`)))?.value ?? null
    );
  },
  async list(collection) {
    validateCollection(collection);
    const records = await transaction('readonly', (store) => store.getAll());
    return records
      .filter((record) => record.collection === collection)
      .map((record) => record.value);
  },
  async put(collection, value) {
    validateCollection(collection);
    if (!value?.id || typeof value.id !== 'string')
      throw new Error('O registro precisa de um identificador.');
    await transaction('readwrite', (store) =>
      store.put({ key: `${collection}:${value.id}`, collection, value })
    );
    return value;
  },
  async remove(collection, id) {
    validateCollection(collection);
    await transaction('readwrite', (store) => store.delete(`${collection}:${id}`));
  },
  async importRecords(records) {
    for (const record of records) validateCollection(record.collection);
    await transaction('readwrite', (store) => {
      records.forEach(({ collection, value }) =>
        store.put({ key: `${collection}:${value.id}`, collection, value })
      );
    });
  },
  async clear() {
    await transaction('readwrite', (store) => store.clear());
  },
};
