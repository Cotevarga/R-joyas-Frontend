const API = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export async function downloadAdminReport({ from, to, section = 'all', status } = {}) {
  const query = new URLSearchParams({ section });
  if (from) query.set('from', from);
  if (to) query.set('to', to);
  if (status) query.set('status', status);
  const token = localStorage.getItem('rjoyas_token');
  const response = await fetch(`${API}/admin/reports/export.xlsx?${query}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: 'include'
  });
  if (!response.ok) throw new Error('No se pudo exportar el reporte seleccionado.');
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = `reporte-r-joyas-${section}.xlsx`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
