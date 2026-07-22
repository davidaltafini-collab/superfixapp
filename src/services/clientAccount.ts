import { refreshRole } from './authState';
import { ClientProfile, saveClientProfile } from './clientProfile';
import { API_URL, authedFetch } from './dataService';
import { setRole, setToken } from './storage';

export interface ClientRegisterInput {
    name: string;
    email: string;
    phone: string;
    password: string;
}

export interface ClientLoginInput {
    email: string;
    password: string;
}

export type RemoteClientProfile = ClientProfile;

export type ClientApiResult<T> =
    | { ok: true; data: T }
    | { ok: false; message: string; status?: number };

interface AuthPayload extends Record<string, unknown> {
    token?: unknown;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value);

const readJson = async (response: Response): Promise<unknown> => {
    try {
        return await response.json();
    } catch {
        return null;
    }
};

const apiMessage = (payload: unknown, fallback: string): string => {
    if (!isRecord(payload)) return fallback;
    const message = payload.message ?? payload.error;
    return typeof message === 'string' && message.trim() ? message.trim() : fallback;
};

/** Acceptă atât profilul direct, cât și răspunsuri de forma { client/user/profile: ... }. */
const normalizeProfile = (payload: unknown): RemoteClientProfile | null => {
    if (!isRecord(payload)) return null;

    const nested = [payload.client, payload.user, payload.profile].find(isRecord);
    const source = nested ?? payload;
    const name = typeof source.name === 'string' ? source.name : '';
    const email = typeof source.email === 'string' ? source.email : '';
    const phone = typeof source.phone === 'string' ? source.phone : '';
    const address = typeof source.address === 'string' && source.address.trim() ? source.address : undefined;
    const lat = typeof source.lat === 'number' && Number.isFinite(source.lat) ? source.lat : undefined;
    const lng = typeof source.lng === 'number' && Number.isFinite(source.lng) ? source.lng : undefined;

    if (!name && !email && !phone) return null;
    return { name, email, phone, address, lat, lng };
};

const cacheRemoteProfile = async (profile: RemoteClientProfile) => {
    await saveClientProfile(profile);
};

const authenticateClient = async (
    path: '/auth/client-register' | '/auth/client-login',
    input: ClientRegisterInput | ClientLoginInput
): Promise<ClientApiResult<RemoteClientProfile | null>> => {
    try {
        const response = await fetch(`${API_URL}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(input),
        });
        const payload = await readJson(response);

        if (!response.ok) {
            return {
                ok: false,
                status: response.status,
                message: apiMessage(payload, 'Nu am putut autentifica acest cont.'),
            };
        }

        const token = isRecord(payload) ? (payload as AuthPayload).token : null;
        if (typeof token !== 'string' || !token) {
            return { ok: false, message: 'Serverul nu a trimis o sesiune validă.' };
        }

        await setToken(token);
        await setRole('CLIENT');
        await refreshRole();

        const profile = normalizeProfile(payload);
        if (profile) await cacheRemoteProfile(profile);
        return { ok: true, data: profile };
    } catch {
        return {
            ok: false,
            message: 'Nu ne-am putut conecta la Superfix. Verifică internetul și încearcă din nou.',
        };
    }
};

export const registerClient = (input: ClientRegisterInput) =>
    authenticateClient('/auth/client-register', input);

export const loginClient = (input: ClientLoginInput) =>
    authenticateClient('/auth/client-login', input);

export const getMyClientProfile = async (): Promise<ClientApiResult<RemoteClientProfile>> => {
    try {
        const response = await authedFetch('/client/me');
        const payload = await readJson(response);

        if (!response.ok) {
            if (response.status === 401 || response.status === 403) await refreshRole();
            return {
                ok: false,
                status: response.status,
                message: apiMessage(payload, 'Nu am putut încărca profilul.'),
            };
        }

        const profile = normalizeProfile(payload);
        if (!profile) return { ok: false, message: 'Profilul primit de la server este incomplet.' };

        await cacheRemoteProfile(profile);
        return { ok: true, data: profile };
    } catch {
        return {
            ok: false,
            message: 'Nu am putut încărca profilul. Verifică internetul și încearcă din nou.',
        };
    }
};

export const updateMyClientProfile = async (
    profile: RemoteClientProfile
): Promise<ClientApiResult<RemoteClientProfile>> => {
    try {
        const response = await authedFetch('/client/me', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(profile),
        });
        const payload = await readJson(response);

        if (!response.ok) {
            if (response.status === 401 || response.status === 403) await refreshRole();
            return {
                ok: false,
                status: response.status,
                message: apiMessage(payload, 'Nu am putut salva profilul.'),
            };
        }

        // Unele versiuni de backend răspund cu profilul, altele doar cu { success: true }.
        const updated = normalizeProfile(payload) ?? profile;
        await cacheRemoteProfile(updated);
        return { ok: true, data: updated };
    } catch {
        return {
            ok: false,
            message: 'Nu am putut salva profilul. Verifică internetul și încearcă din nou.',
        };
    }
};
