// === CONFIG STOCARE MEDIA ===
// Comutatorul unic pentru backend-ul de stocare a pozelor/videoclipurilor.
//
// 'cloudinary' = upload direct semnat de backend (secretul nu ajunge în aplicație).
// 'r2'         = Cloudflare R2 (presigned upload prin backend). Activează-l DUPĂ ce:
//                1) creezi bucket-ul R2 + un domeniu public (CDN Cloudflare),
//                2) adaugi variabilele de mediu pe server (vezi MEDIA_STORAGE.md),
//                3) adaugi endpointul GET /api/media/upload-url pe backend.
//
// Comută valoarea numai după implementarea endpointului, adapterului client și
// allowlist-ului server pentru domeniul R2; nu este doar o schimbare de config.
export type MediaBackend = 'cloudinary' | 'r2';
export const MEDIA_BACKEND: MediaBackend = 'cloudinary';
