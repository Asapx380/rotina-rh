import { COLLECTIONS } from './local-store.js';

function encodeBinary(value) {
  if (value instanceof Uint8Array || value instanceof ArrayBuffer) {
    const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 8192)
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
    return { $binary: btoa(binary) };
  }
  if (Array.isArray(value)) return value.map(encodeBinary);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== 'url')
        .map(([key, entry]) => [key, encodeBinary(entry)])
    );
  return value;
}

function decodeBinary(value) {
  if (
    value &&
    typeof value === 'object' &&
    Object.keys(value).length === 1 &&
    typeof value.$binary === 'string'
  ) {
    try {
      return Uint8Array.from(atob(value.$binary), (character) => character.charCodeAt(0));
    } catch {
      throw new Error('Um anexo do backup está inválido. O arquivo não foi importado.');
    }
  }
  if (Array.isArray(value)) return value.map(decodeBinary);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !['__proto__', 'prototype', 'constructor', 'url'].includes(key))
        .map(([key, entry]) => [key, decodeBinary(entry)])
    );
  }
  return value;
}

export async function exportBackup(store) {
  const records = [];
  for (const collection of COLLECTIONS) {
    const values = await store.list(collection);
    values.forEach((value) => records.push({ collection, value: encodeBinary(value) }));
  }
  return JSON.stringify(
    { application: 'rotina-rh', version: 1, exportedAt: new Date().toISOString(), records },
    null,
    2
  );
}

export function parseBackup(text) {
  if (text.length > 150 * 1024 * 1024) throw new Error('O backup excede o limite de 150 MB.');
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('Não foi possível ler o JSON. Selecione um backup do Rotina RH.');
  }
  if (
    backup.application !== 'rotina-rh' ||
    backup.version !== 1 ||
    !Array.isArray(backup.records) ||
    backup.records.length > 10000
  )
    throw new Error('Este arquivo não é um backup compatível do Rotina RH.');
  return backup.records.map((record) => {
    if (
      !COLLECTIONS.includes(record.collection) ||
      !record.value ||
      typeof record.value.id !== 'string' ||
      !record.value.id.trim()
    )
      throw new Error('O backup contém registros inválidos. Nenhum dado foi importado.');
    const value = decodeBinary(record.value);
    if (
      record.collection === 'cases' &&
      (!Array.isArray(value.rows) ||
        typeof value.narrative !== 'string' ||
        !Array.isArray(value.evidence))
    )
      throw new Error('O backup contém um caso incompleto. Nenhum dado foi importado.');
    if (record.collection === 'cases') {
      const strings = ['title', 'kind', 'company', 'responsible', 'narrative', 'notes'];
      if (
        strings.some((field) => value[field] !== undefined && typeof value[field] !== 'string') ||
        value.rows.length > 50 ||
        value.evidence.length > 12 ||
        value.rows.some(
          (row) =>
            !row ||
            typeof row.employee !== 'string' ||
            typeof row.date !== 'string' ||
            (row.registration !== undefined && typeof row.registration !== 'string')
        ) ||
        value.evidence.some(
          (file) =>
            !file ||
            typeof file.name !== 'string' ||
            !(file.bytes instanceof Uint8Array) ||
            typeof file.image !== 'boolean' ||
            (file.image &&
              (!['png', 'jpg'].includes(file.type) || !(file.width > 0) || !(file.height > 0)))
        )
      )
        throw new Error('O caso contém campos ou anexos inválidos. Nenhum dado foi importado.');
    }
    if (
      record.collection === 'templates' &&
      (typeof value.name !== 'string' || !(value.bytes instanceof Uint8Array))
    )
      throw new Error('O backup contém um modelo inválido.');
    if (
      record.collection === 'presets' &&
      (typeof value.name !== 'string' ||
        typeof value.command !== 'string' ||
        (value.pattern !== undefined && typeof value.pattern !== 'string'))
    )
      throw new Error('O backup contém uma predefinição inválida.');
    return { collection: record.collection, value };
  });
}

export function filterCases(cases, query) {
  const normalize = (text) =>
    String(text ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const term = normalize(query).trim();
  return cases
    .filter((record) =>
      normalize(
        [
          record.title,
          record.updatedAt?.slice(0, 10),
          ...record.rows.flatMap((row) => [
            row.employee,
            row.registration,
            row.date,
            row.date?.split('-').reverse().join('/'),
          ]),
        ].join(' ')
      ).includes(term)
    )
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}
