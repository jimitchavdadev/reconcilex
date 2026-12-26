export function resolveApiBaseUrl(): string {
  const win = window as unknown as { __RECONCILEX_API_URL__?: string };
  if (win.__RECONCILEX_API_URL__) return win.__RECONCILEX_API_URL__;

  const meta = document.querySelector('meta[name="reconcilex-api-url"]')?.getAttribute('content');
  if (meta) return meta;

  const stored = localStorage.getItem('reconcilex_api_url');
  if (stored) return stored;

  if (window.location.port === '29106') {
    return 'http://127.0.0.1:28106/api';
  }
  return 'http://127.0.0.1:14206/api';
}
