import { apiClient } from '@/lib/api';

/** Saves a file that needs the login header, which a plain link can't send. Returns its bytes. */
export async function downloadFile(path: string, filename: string, type: string): Promise<ArrayBuffer> {
    const response = await apiClient.client.get(path, { responseType: 'arraybuffer' });
    const url = window.URL.createObjectURL(new Blob([response.data], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    return response.data;
}

export const downloadPdf = (path: string, filename: string) => downloadFile(path, filename, 'application/pdf');

/** The fingerprint a signer sends back, to show which file they opened. */
export async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
