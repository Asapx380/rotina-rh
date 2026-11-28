export function isApplicationRequest(request, scope, files) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);
  const base = new URL(scope);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return false;
  const path = url.pathname.slice(base.pathname.length) || 'index.html';
  return files.includes(path);
}
