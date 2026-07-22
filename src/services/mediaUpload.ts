import * as FileSystem from 'expo-file-system/legacy';
import { uploadToCloudinary } from './cloudinary';
import { MEDIA_BACKEND } from './mediaConfig';
import { API_URL } from './dataService';
import { getToken } from './storage';

export type MediaKind = 'image' | 'video';

/**
 * Punct unic de upload media. Întoarce URL-ul public al fișierului sau null la eșec.
 * Comută backend-ul din `mediaConfig.ts`.
 */
export async function uploadMedia(
    uri: string,
    mime: string,
    kind: MediaKind,
    options: { onboardingToken?: string } = {},
): Promise<string | null> {
    const info = await FileSystem.getInfoAsync(uri);
    const maxBytes = kind === 'video' ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if (!info.exists || (typeof info.size === 'number' && info.size > maxBytes)) return null;
    if (MEDIA_BACKEND === 'r2') return uploadViaR2(uri, mime, kind);
    return uploadToCloudinary(uri, mime, kind, options);
}

// === Cloudflare R2 (presigned upload prin backend) ===
async function uploadViaR2(uri: string, mime: string, kind: MediaKind): Promise<string | null> {
    try {
        const ext = kind === 'video' ? 'mp4' : 'jpg';
        const token = await getToken();
        // 1) Cerem un URL semnat de la backend (trimitem și contentType ca să se potrivească semnătura)
        const qs = `kind=${kind}&ext=${ext}&contentType=${encodeURIComponent(mime)}`;
        const res = await fetch(`${API_URL}/media/upload-url?${qs}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) return null;
        const { uploadUrl, publicUrl } = await res.json();
        if (!uploadUrl || !publicUrl) return null;

        // 2) Urcăm fișierul DIRECT în R2 (binar, prin PUT) — nu trece prin serverul nostru
        const put = await FileSystem.uploadAsync(uploadUrl, uri, {
            httpMethod: 'PUT',
            uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
            headers: { 'Content-Type': mime },
        });
        if (put.status >= 200 && put.status < 300) return publicUrl;
        return null;
    } catch {
        return null;
    }
}
