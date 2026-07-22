import { authedFetch } from './dataService';

export interface GrowthSettings {
    id: string;
    referralThreshold: number;
    inviteeFreeMonths: number;
    inviterRewardMonths: number;
    recruiterCommissionBps: number;
    recruiterPaidInvoiceLimit: number;
    updatedAt?: string;
}

export interface AdminRecruiter {
    id: string;
    name: string;
    email: string;
    phone: string;
    code: string;
    status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | string;
    ibanMask: string;
    commissionBps: number;
    commissionInvoiceLimit: number;
    createdAt: string;
    approvedAt?: string | null;
    counts: { attributions: number; commissions: number };
}

export interface AdminReferral {
    id: string;
    status: string;
    createdAt: string;
    qualifiedAt?: string | null;
    inviter: { id: string; alias: string; email?: string | null };
    invitee: { id: string; alias: string; email?: string | null };
}

export interface AdminCommission {
    id: string;
    grossBani: number;
    commissionBani: number;
    rateBps: number;
    status: string;
    availableAt: string;
    createdAt: string;
    recruiter: {
        id: string;
        name: string;
        email: string;
        code: string;
        ibanLast4: string;
    };
}

export interface BillingGroup {
    status: string;
    _count: number | { _all?: number };
}

export interface BillingOverview {
    accounts: BillingGroup[];
    attempts: BillingGroup[];
    revenue: {
        _sum: { amountBani?: number | null };
        _count: number | { _all?: number };
    };
}

export interface AdminPaymentAttempt {
    id: string;
    providerOrderId: string;
    type: string;
    amountBani: number;
    currency: string;
    status: string;
    failureCode?: string | null;
    retryCount: number;
    createdAt: string;
    settledAt?: string | null;
    billingAccount: {
        hero: { id: string; alias: string; email?: string | null };
    };
}

export interface BillingAttemptsPage {
    attempts: AdminPaymentAttempt[];
    total: number;
    page: number;
    limit: number;
}

export interface BillingJobResult {
    cancellations: number;
    due: number;
    reconciled: number;
}

export interface AdminEmailOutboxItem {
    id: string;
    dedupeKey: string;
    status: 'PENDING' | 'SENDING' | 'RETRY' | 'SENT' | 'DEAD' | string;
    attempts: number;
    nextAttemptAt: string;
    lastError?: string | null;
    sentAt?: string | null;
    createdAt: string;
}

export interface EmailOutboxRunResult {
    scanned: number;
    sent: number;
    failed: number;
}

export type AdminActionResult<T = undefined> = {
    ok: boolean;
    data?: T;
    error?: string;
    errorCode?: string;
};

async function readError(response: Response): Promise<{ error: string; errorCode?: string }> {
    const payload = await response.json().catch(() => ({}));
    return {
        error: payload?.message || payload?.error || `Eroare HTTP ${response.status}`,
        errorCode: typeof payload?.error === 'string' ? payload.error : undefined,
    };
}

async function getJson<T>(path: string): Promise<T | null> {
    try {
        const response = await authedFetch(path);
        return response.ok ? await response.json() as T : null;
    } catch {
        return null;
    }
}

async function mutate<T>(path: string, method: 'POST' | 'PUT', body?: unknown): Promise<AdminActionResult<T>> {
    try {
        const response = await authedFetch(path, {
            method,
            headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        if (!response.ok) return { ok: false, ...(await readError(response)) };
        return { ok: true, data: await response.json() as T };
    } catch {
        return { ok: false, error: 'Eroare de conexiune.' };
    }
}

export const getAdminGrowthSettings = () => getJson<GrowthSettings>('/admin/growth/settings');

export const updateAdminGrowthSettings = (settings: Omit<GrowthSettings, 'id' | 'updatedAt'>) =>
    mutate<GrowthSettings>('/admin/growth/settings', 'PUT', settings);

export const getAdminRecruiters = async () =>
    (await getJson<AdminRecruiter[]>('/admin/recruiters')) || [];

export const approveAdminRecruiter = (id: string) =>
    mutate<{ success: boolean; code: string }>(`/admin/recruiters/${id}/approve`, 'POST');

export const suspendAdminRecruiter = (id: string) =>
    mutate<{ success: boolean }>(`/admin/recruiters/${id}/suspend`, 'POST');

export const reactivateAdminRecruiter = (id: string) =>
    mutate<{ success: boolean }>(`/admin/recruiters/${id}/reactivate`, 'POST');

export const rejectAdminRecruiter = (id: string, reason: string) =>
    mutate<{ success: boolean }>(`/admin/recruiters/${id}/reject`, 'POST', { reason });

export const getAdminReferrals = async () =>
    (await getJson<AdminReferral[]>('/admin/referrals')) || [];

export const getAdminCommissions = async () =>
    (await getJson<AdminCommission[]>('/admin/commissions')) || [];

export const getAdminBillingOverview = () =>
    getJson<BillingOverview>('/admin/billing/overview');

export const getAdminBillingAttempts = (page = 1, limit = 50, status?: string) => {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status) query.set('status', status);
    return getJson<BillingAttemptsPage>(`/admin/billing/attempts?${query.toString()}`);
};

export const runAdminBillingJobs = () =>
    mutate<BillingJobResult>('/admin/billing/run-jobs', 'POST');

export const reconcileAdminPaymentAttempt = (id: string) =>
    mutate<{ success: boolean; providerStatus?: number; manualReviewRequired?: boolean }>(
        `/admin/billing/attempts/${id}/reconcile`,
        'POST',
    );

export const resolveAdminPaymentAttemptNotCharged = (id: string, confirmOrderId: string) =>
    mutate<{ success: boolean; message: string }>(
        `/admin/billing/attempts/${id}/resolve-not-charged`,
        'POST',
        { confirmOrderId },
    );

export const resolveAdminPaymentAttemptCharged = (id: string, confirmOrderId: string, ntpId: string) =>
    mutate<{ success: boolean; providerStatus: number; outcome?: unknown }>(
        `/admin/billing/attempts/${id}/resolve-charged`,
        'POST',
        { confirmOrderId, ntpId },
    );

export const getAdminEmailOutbox = async () =>
    (await getJson<AdminEmailOutboxItem[]>('/admin/email-outbox')) || [];

export const runAdminEmailOutbox = () =>
    mutate<EmailOutboxRunResult>('/admin/email-outbox/run', 'POST');

export const retryAdminEmailOutboxItem = (id: string) =>
    mutate<{ success: boolean }>(`/admin/email-outbox/${id}/retry`, 'POST');
