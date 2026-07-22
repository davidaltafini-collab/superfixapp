import { authedFetch } from './dataService';
import { SubscriptionState } from '../config/billing';

// Starea abonamentului eroului curent.
export const getSubscriptionStatus = async (): Promise<SubscriptionState> => {
    try {
        const res = await authedFetch('/subscription/status');
        if (res.ok) {
            const data = await res.json();
            return { ...data, cancelAtPeriodEnd: data?.cancelAtPeriodEnd === true };
        }
    } catch {
        /* noop */
    }
    return { status: 'NONE', archived: true, hasCard: false, cancelAtPeriodEnd: false };
};

// Pornește checkout-ul hosted Netopia; aplicația nu primește și nu procesează date de card.
export const startCheckout = async (termsVersion: string): Promise<{ url?: string; message?: string }> => {
    const acceptedVersion = termsVersion.trim();
    if (!acceptedVersion) return { message: 'Versiunea termenilor nu este disponibilă.' };
    try {
        const res = await authedFetch('/subscription/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ termsAccepted: true, termsVersion: acceptedVersion }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { message: data.message || data.error || 'Nu am putut porni plata.' };
        return { url: data.paymentUrl || undefined };
    } catch {
        return { message: 'Eroare de conexiune.' };
    }
};

// Aplică un cod promo (an gratuit). Întoarce {success, message?}.
export const applyPromoCode = async (code: string): Promise<{ success: boolean; message?: string }> => {
    try {
        const res = await authedFetch('/subscription/apply-promo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code }),
        });
        const data = await res.json().catch(() => ({}));
        return { success: res.ok && !!data.success, message: data.message || data.error };
    } catch {
        return { success: false, message: 'Eroare de conexiune.' };
    }
};

// Oprește reînnoirea; profilul rămâne activ până la finalul perioadei curente.
export const cancelSubscription = async (): Promise<boolean> => {
    try {
        const res = await authedFetch('/subscription/cancel', { method: 'POST' });
        return res.ok;
    } catch {
        return false;
    }
};

// Reactivează abonamentul. Poate întoarce un URL de checkout dacă e nevoie de plată.
export const reactivateSubscription = async (): Promise<{ ok: boolean; paymentUrl?: string }> => {
    try {
        const res = await authedFetch('/subscription/reactivate', { method: 'POST' });
        if (!res.ok) return { ok: false };
        const data = await res.json().catch(() => ({}));
        return { ok: true, paymentUrl: data.paymentUrl };
    } catch {
        return { ok: false };
    }
};
