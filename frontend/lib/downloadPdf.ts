import { apiClient } from '@/lib/api';

/** Saves a PDF that needs the login header, which a plain link can't send. */
export async function downloadPdf(path: string, filename: string): Promise<void> {
    const response = await apiClient.client.get(path, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
}
