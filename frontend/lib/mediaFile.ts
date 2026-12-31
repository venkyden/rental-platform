/** A photo small enough to send; the original when the browser can't read it (the server may). */
export async function compressImage(f: File): Promise<File> {
    if (f.type.startsWith('video')) return f;
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(f);
        reader.onload = ev => {
            const img = new Image();
            img.src = ev.target?.result as string;
            img.onload = () => {
                const MAX = 1800;
                let w = img.width, h = img.height;
                if (w > MAX || h > MAX) {
                    if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
                    else       { w = Math.round(w * MAX / h); h = MAX; }
                }
                const canvas = document.createElement('canvas');
                canvas.width = w; canvas.height = h;
                canvas.getContext('2d', { willReadFrequently: true })?.drawImage(img, 0, 0, w, h);
                canvas.toBlob(b => {
                    if (b) {
                        resolve(new File([b], f.name.replace(/\.[^/.]+$/, ".jpg"), { type: 'image/jpeg' }));
                    } else {
                        resolve(f);
                    }
                }, 'image/jpeg', 0.88);
            };
            img.onerror = () => resolve(f);
        };
        reader.onerror = () => resolve(f);
    });
}

export function isVideoFile(f: File) {
    if (f.type && f.type.toLowerCase().startsWith('video')) return true;
    const name = (f.name || '').toLowerCase();
    return name.endsWith('.mp4') || name.endsWith('.mov') || name.endsWith('.webm') || name.endsWith('.m4v') || name.endsWith('.avi') || name.endsWith('.3gp');
}
