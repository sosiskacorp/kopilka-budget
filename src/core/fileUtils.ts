export function downloadBlob(data: Uint8Array | string, filename: string, mime: string): void {
  const blobPart: BlobPart = typeof data === 'string' ? data : new Uint8Array(data).buffer;
  const blob = new Blob([blobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Uses the native OS Share Sheet on iPhone/iOS (and compatible browsers) when available,
 * otherwise falls back to standard file download.
 */
export async function shareOrDownloadBlob(
  data: Uint8Array | string,
  filename: string,
  mime: string,
  title?: string,
): Promise<'shared' | 'downloaded'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const blobPart: BlobPart = typeof data === 'string' ? data : new Uint8Array(data).buffer;
      const file = new File([blobPart], filename, { type: mime });
      if (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: title ?? filename,
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
      // Fall through to standard download on unsupported Share targets
    }
  }
  downloadBlob(data, filename, mime);
  return 'downloaded';
}

interface SaveFilePickerWindow extends Window {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<{
    createWritable: () => Promise<{
      write: (data: BlobPart) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}

/**
 * Saves directly to disk on Windows Edge/Chrome via File System Access API when supported,
 * otherwise delegates to native Share Sheet or download.
 */
export async function saveBlobToDisk(
  data: Uint8Array | string,
  filename: string,
  mime: string,
  ext: string,
  description: string,
): Promise<'saved' | 'shared' | 'downloaded'> {
  const win = typeof window !== 'undefined' ? (window as SaveFilePickerWindow) : null;
  if (win && typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description, accept: { [mime]: [ext] } }],
      });
      const writable = await handle.createWritable();
      const blobPart: BlobPart = typeof data === 'string' ? data : new Uint8Array(data).buffer;
      await writable.write(blobPart);
      await writable.close();
      return 'saved';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'saved';
      }
      // Fall back to Share / download
    }
  }
  return shareOrDownloadBlob(data, filename, mime, description);
}
