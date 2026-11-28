export function sanitizeFilename(value, fallback = 'documento') {
  return (
    (value || '')
      .normalize('NFC')
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/[. ]+$/g, '')
      .trim()
      .slice(0, 140) || fallback
  );
}

export function validateFile(file, extensions, limit) {
  if (!extensions.some((ext) => file.name.toLowerCase().endsWith(ext)))
    throw new Error(`Formato não aceito: ${file.name}.`);
  if (file.size > limit * 1024 * 1024) throw new Error(`${file.name} excede ${limit} MB.`);
  if (!file.size) throw new Error(`${file.name} está vazio.`);
}

export function downloadFile(bytes, name, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
