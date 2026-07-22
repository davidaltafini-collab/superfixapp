import { API_URL } from './dataService';
import { getToken } from './storage';

type MediaKind = 'image' | 'video';
type UploadOptions = { onboardingToken?: string };

/** Upload direct semnat; secretul Cloudinary rămâne exclusiv pe backend. */
export async function uploadToCloudinary(
    uri: string,
    mimeType: string,
    kind: MediaKind,
    options: UploadOptions = {},
): Promise<string | null> {
    try {
        const token = await getToken();
        const signed = await fetch(`${API_URL}/media/sign`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            body: JSON.stringify({ kind, onboardingToken: options.onboardingToken }),
        });
        if (!signed.ok) return null;
        const config = await signed.json();
        const data = new FormData();
        data.append('file', { uri, name: `upload.${kind === 'video' ? 'mp4' : 'jpg'}`, type: mimeType } as any);
        for (const [key, value] of Object.entries(config.params || {})) data.append(key, String(value));
        data.append('api_key', String(config.apiKey));
        data.append('signature', String(config.signature));
        const uploaded = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/${config.resourceType}/upload`, {
            method: 'POST',
            body: data,
        });
        const payload = await uploaded.json().catch(() => ({}));
        const secureUrl = typeof payload.secure_url === 'string' ? payload.secure_url : '';
        return uploaded.ok && secureUrl.startsWith(`https://res.cloudinary.com/${config.cloudName}/`) ? secureUrl : null;
    } catch {
        return null;
    }
}
