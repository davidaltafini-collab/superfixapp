// Optimizează URL-urile de imagine Cloudinary inserând transformări
// (`w_<width>,q_auto,f_auto`, opțional crop) după `/upload/`. Astfel cardurile NU mai
// încarcă poze full-res → mai puțină bandă + încărcare mai rapidă la trafic mare.
//
// Pe URL-uri non-Cloudinary (default, R2, etc.) sau dacă au deja transformări,
// întoarce URL-ul neschimbat — sigur de apelat oriunde.
export function optimizeImage(
    url: string | null | undefined,
    opts: { width: number; crop?: boolean }
): string | undefined {
    if (!url) return undefined;
    const marker = '/upload/';
    const i = url.indexOf(marker);
    if (i === -1) return url; // nu e URL Cloudinary

    const after = url.slice(i + marker.length);
    // Dacă pare să aibă deja o transformare (ex. `w_500/...`), nu o dublăm.
    if (/^[a-z]{1,3}_/.test(after)) return url;

    const parts = [`w_${opts.width}`, 'q_auto', 'f_auto'];
    if (opts.crop) parts.push('c_fill', 'g_auto');
    return `${url.slice(0, i + marker.length)}${parts.join(',')}/${after}`;
}
