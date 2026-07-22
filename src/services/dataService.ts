import { Hero, ServiceRequest } from '../types';
import { getToken, setToken, setRole, clearToken, clearRole, setHeroId, clearHeroId } from './storage';
import { emitSessionExpired } from './session';

// === API LIVE (host real folosit de site) ===
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://api.super-fix.ro/api').replace(/\/$/, '');

const logApiIssue = (message: string, details?: unknown) => {
    if (__DEV__) {
        console.warn(`[Superfix API] ${message}`, details);
    }
};

const toErrorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

const getAuthHeader = async (): Promise<Record<string, string>> => {
    const token = await getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
};

/**
 * Fetch pentru endpointuri autentificate. Doar 401 înseamnă sesiune
 * expirată/invalidă; 403 poate fi un refuz legitim de rol sau business.
 * curăță sesiunea și anunță ecranele să revină la login.
 */
export const authedFetch = async (path: string, options: RequestInit = {}): Promise<Response> => {
    const headers = { ...(options.headers || {}), ...(await getAuthHeader()) };
    const res = await fetch(`${API_URL}${path}`, { ...options, headers });
    if (res.status === 401) {
        await logoutUser();
        emitSessionExpired();
    }
    return res;
};

// === AUTH ===
export const loginUser = async (username: string, password: string): Promise<boolean> => {
    try {
        const res = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
        });
        if (res.ok) {
            const data = await res.json();
            await setToken(data.token);
            await setRole('ADMIN');
            return true;
        }
        return false;
    } catch {
        return false;
    }
};

export const loginHero = async (username: string, password: string): Promise<boolean> => {
    try {
        const res = await fetch(`${API_URL}/auth/hero-login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
        });
        if (res.ok) {
            const data = await res.json();
            await setToken(data.token);
            await setRole('HERO');
            if (data.heroId) await setHeroId(data.heroId);
            return true;
        }
        return false;
    } catch {
        return false;
    }
};

export const logoutUser = async () => {
    try {
        const token = await getToken();
        if (token) {
            await fetch(`${API_URL}/auth/logout`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
            });
        }
    } catch {
        // Logout-ul local trebuie să funcționeze și offline; sesiunea expiră/revocă ulterior pe server.
    }
    await clearToken();
    await clearRole();
    await clearHeroId();
};
export const logout = logoutUser;

// Ștergere definitivă a contului de erou (GDPR + cerință Apple). La succes
// curăță și sesiunea locală. Recenziile și misiunile asociate dispar pe server.
export const deleteMyAccount = async (): Promise<boolean> => {
    try {
        const res = await authedFetch('/hero/me', { method: 'DELETE' });
        if (res.ok) await logoutUser();
        return res.ok;
    } catch {
        return false;
    }
};

// === ADMIN: APPLICATIONS ===
export const getApplications = async (): Promise<any[]> => {
    try {
        const res = await authedFetch('/admin/applications');
        return res.ok ? await res.json() : [];
    } catch {
        return [];
    }
};

export const deleteApplication = async (id: string): Promise<boolean> => {
    try {
        const res = await authedFetch(`/admin/applications/${id}`, { method: 'DELETE' });
        return res.ok;
    } catch {
        return false;
    }
};

// === ADMIN: HERO MANAGEMENT ===
export const updateHero = async (id: string, data: Partial<Hero>): Promise<boolean> => {
    try {
        const res = await authedFetch(`/heroes/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        return res.ok;
    } catch {
        return false;
    }
};

export const deleteHero = async (id: string): Promise<boolean> => {
    try {
        const res = await authedFetch(`/heroes/${id}`, { method: 'DELETE' });
        return res.ok;
    } catch {
        return false;
    }
};

// === DATA ===
export const getAllRequests = async (): Promise<ServiceRequest[]> => {
    try {
        const res = await authedFetch('/request');
        return res.ok ? await res.json() : [];
    } catch {
        return [];
    }
};

export const getHeroes = async (): Promise<Hero[]> => {
    try {
        const res = await fetch(`${API_URL}/heroes`);
        return res.ok ? await res.json() : [];
    } catch {
        return [];
    }
};

// Tip pentru fetch-uri unde ecranul trebuie să distingă „eroare de rețea" de „listă goală".
export type FetchResult<T> = { data: T; error: boolean };

// Variantă a getHeroes care semnalează eroarea (pentru stare „Reîncearcă" pe ecran).
export const getHeroesResult = async (): Promise<FetchResult<Hero[]>> => {
    try {
        const res = await fetch(`${API_URL}/heroes`);
        if (!res.ok) return { data: [], error: true };
        return { data: await res.json(), error: false };
    } catch {
        return { data: [], error: true };
    }
};

export interface HeroesPage {
    heroes: Hero[];
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
}

export interface HeroSearchParams {
    page?: number;
    limit?: number;
    category?: string;
    search?: string;
    counties?: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value);

const normalizeHeroesPage = (payload: unknown, page: number, limit: number): HeroesPage | null => {
    if (Array.isArray(payload)) {
        return {
            heroes: payload as Hero[],
            total: payload.length,
            page,
            limit,
            hasMore: payload.length >= limit,
        };
    }

    if (!isRecord(payload) || !Array.isArray(payload.heroes)) return null;

    const total = typeof payload.total === 'number' ? payload.total : payload.heroes.length;
    const normalizedPage = typeof payload.page === 'number' ? payload.page : page;
    const normalizedLimit = typeof payload.limit === 'number' ? payload.limit : limit;
    const hasMore =
        typeof payload.hasMore === 'boolean'
            ? payload.hasMore
            : normalizedPage * normalizedLimit < total;

    return {
        heroes: payload.heroes as Hero[],
        total,
        page: normalizedPage,
        limit: normalizedLimit,
        hasMore,
    };
};

// Filtrare client-side (folosită doar în fallback, când backendul paginat nu e încă deployat).
const filterHeroesClient = (all: Hero[], params: HeroSearchParams): Hero[] => {
    const cat = params.category && params.category.toUpperCase() !== 'ALL' ? params.category.toLowerCase() : '';
    const search = (params.search || '').toLowerCase();
    const counties = params.counties || [];
    return all
        .filter((h) => !(h as any).archived)
        .filter((h) => (cat ? String(h.category).toLowerCase() === cat : true))
        .filter((h) =>
            search
                ? (h.alias || '').toLowerCase().includes(search) ||
                  (h.realName ? h.realName.toLowerCase().includes(search) : false)
                : true
        )
        .filter((h) => {
            if (!counties.length) return true;
            const areas = Array.isArray(h.actionAreas) ? h.actionAreas : [];
            return areas.some((a) => counties.includes(a));
        })
        .sort((a, b) => Number(b.trustFactor || 0) - Number(a.trustFactor || 0));
};

// Listă eroi paginată + filtrare PE SERVER (scalare). Endpoint `/api/heroes/search`.
// Fallback automat la `/api/heroes` (filtrare+paginare client-side) cât timp endpointul
// paginat nu e încă deployat pe backend → lista merge indiferent de ordinea deploy-ului.
export const searchHeroes = async (params: HeroSearchParams): Promise<FetchResult<HeroesPage>> => {
    const page = params.page || 1;
    const limit = params.limit || 15;
    const empty: HeroesPage = { heroes: [], total: 0, page, limit, hasMore: false };

    // 1) Calea eficientă: endpoint paginat pe server.
    try {
        const q = new URLSearchParams();
        q.set('page', String(page));
        q.set('limit', String(limit));
        if (params.category && params.category.toUpperCase() !== 'ALL') q.set('category', params.category);
        if (params.search) q.set('search', params.search);
        if (params.counties && params.counties.length) q.set('counties', params.counties.join(','));
        const res = await fetch(`${API_URL}/heroes/search?${q.toString()}`);
        if (res.ok) {
            const payload = await res.json();
            const normalized = normalizeHeroesPage(payload, page, limit);
            if (normalized) return { data: normalized, error: false };

            logApiIssue('/heroes/search returned an unexpected shape; falling back to /heroes', payload);
        } else {
            logApiIssue('/heroes/search returned a non-OK status; falling back to /heroes', res.status);
        }
        // Non-ok (ex. 404 = neimplementat încă) → cădem pe fallback.
    } catch (error) {
        logApiIssue('/heroes/search failed; falling back to /heroes', toErrorMessage(error));
        // rețea picată → încercăm fallback-ul, apoi raportăm eroarea
    }

    // 2) Fallback compatibil cu backendul actual: aducem toți eroii, filtrăm+paginăm local.
    try {
        const res = await fetch(`${API_URL}/heroes`);
        if (!res.ok) {
            logApiIssue('/heroes fallback returned a non-OK status', res.status);
            return { data: empty, error: true };
        }
        const payload = await res.json();
        if (!Array.isArray(payload)) {
            logApiIssue('/heroes fallback returned an unexpected shape', payload);
            return { data: empty, error: true };
        }
        const all: Hero[] = payload;
        const filtered = filterHeroesClient(all, params);
        const total = filtered.length;
        const start = (page - 1) * limit;
        const heroes = filtered.slice(start, start + limit);
        return { data: { heroes, total, page, limit, hasMore: start + limit < total }, error: false };
    } catch (error) {
        logApiIssue('/heroes fallback failed', toErrorMessage(error));
        return { data: empty, error: true };
    }
};

export const getHeroById = async (id: string): Promise<Hero | undefined> => {
    try {
        const res = await fetch(`${API_URL}/heroes/${id}`);
        return res.ok ? await res.json() : undefined;
    } catch {
        return undefined;
    }
};

export const getHeroBySlug = async (slug: string): Promise<Hero | undefined> => {
    try {
        const res = await fetch(`${API_URL}/heroes/slug/${slug}`);
        if (!res.ok) return undefined;
        const data = await res.json();
        return data && !data.error ? data : undefined;
    } catch {
        return undefined;
    }
};

export type CreateRequestResult = { ok: true; id: string; conversationId?: string | null } | { ok: false; message: string };

export const createServiceRequest = async (request: Partial<ServiceRequest>): Promise<CreateRequestResult> => {
    try {
        const token = await getToken();
        const res = await fetch(`${API_URL}/request`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            body: JSON.stringify(request),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok || !payload?.id) return { ok: false, message: payload?.message || payload?.error || 'Cererea nu a putut fi trimisă.' };
        return { ok: true, id: String(payload.id), conversationId: payload.conversationId ? String(payload.conversationId) : null };
    } catch {
        return { ok: false, message: 'Eroare de conexiune.' };
    }
};

export const createHero = async (hero: Partial<Hero>): Promise<boolean> => {
    try {
        const res = await authedFetch('/heroes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(hero),
        });
        return res.ok;
    } catch {
        return false;
    }
};

// === DASHBOARD EROU ===
export const getMyMissions = async (): Promise<ServiceRequest[]> => {
    try {
        const res = await authedFetch('/hero/my-missions');
        return res.ok ? await res.json() : [];
    } catch {
        return [];
    }
};

// Variantă cu semnalizarea erorii. La 401 `authedFetch` declanșează deja
// revenirea la login, deci `error` rămâne relevant pentru erori de rețea / server.
export const getMyMissionsResult = async (): Promise<FetchResult<ServiceRequest[]>> => {
    try {
        const res = await authedFetch('/hero/my-missions');
        if (!res.ok) return { data: [], error: true };
        return { data: await res.json(), error: false };
    } catch {
        return { data: [], error: true };
    }
};

export const updateMissionStatus = async (
    id: string,
    status: string,
    photo: string | null
): Promise<boolean> => {
    try {
        const res = await authedFetch(`/missions/${id}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status, photo }),
        });
        return res.ok;
    } catch {
        return false;
    }
};

export const addReview = async (heroId: string, review: any): Promise<boolean> => {
    try {
        const res = await authedFetch('/reviews', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ heroId, ...review }),
        });
        return res.ok;
    } catch {
        return false;
    }
};

// === ADMIN: UPDATES (onboarding approval) ===
export const getUpdates = async (): Promise<any[]> => {
    return [];
};

export const approveUpdate = async (updateId: string): Promise<boolean> => {
    void updateId;
    return false;
};

export const rejectUpdate = async (updateId: string): Promise<boolean> => {
    void updateId;
    return false;
};

// === ADMIN: PROMO CODES ===
export const getPromoCodes = async (): Promise<any[]> => {
    try {
        const res = await authedFetch('/admin/promo-codes');
        return res.ok ? await res.json() : [];
    } catch {
        return [];
    }
};

export const createPromoCode = async (data: {
    code: string;
    description?: string;
    freeMonths?: number;
    maxUses?: number | null;
    expiresAt?: string | null;
}): Promise<{ ok: boolean; error?: string }> => {
    try {
        const res = await authedFetch('/admin/promo-codes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        const json = await res.json().catch(() => ({}));
        return { ok: res.ok, error: json.error };
    } catch {
        return { ok: false, error: 'Eroare de conexiune' };
    }
};

export const deletePromoCode = async (id: string): Promise<boolean> => {
    try {
        const res = await authedFetch(`/admin/promo-codes/${id}`, { method: 'DELETE' });
        return res.ok;
    } catch {
        return false;
    }
};
