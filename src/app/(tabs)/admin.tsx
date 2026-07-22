import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, TextInput, Pressable, Alert, ActivityIndicator, Modal, Linking } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import { TopBar } from '../../components/TopBar';
import { ComicCard, ComicButton } from '../../components/ui/Comic';
import { RomaniaMap } from '../../components/RomaniaMap';
import {
    loginUser, logoutUser, getHeroes, getAllRequests, getApplications,
    deleteApplication, createHero, updateHero, deleteHero,
    getUpdates, approveUpdate, rejectUpdate,
    getPromoCodes, createPromoCode, deletePromoCode,
} from '../../services/dataService';
import { getToken, getRole, getItem, setItem } from '../../services/storage';
import { uploadMedia } from '../../services/mediaUpload';
import {
    AdminCommission,
    AdminEmailOutboxItem,
    AdminPaymentAttempt,
    AdminRecruiter,
    AdminReferral,
    BillingOverview,
    GrowthSettings,
    approveAdminRecruiter,
    getAdminBillingAttempts,
    getAdminBillingOverview,
    getAdminCommissions,
    getAdminEmailOutbox,
    getAdminGrowthSettings,
    getAdminRecruiters,
    getAdminReferrals,
    reconcileAdminPaymentAttempt,
    reactivateAdminRecruiter,
    rejectAdminRecruiter,
    resolveAdminPaymentAttemptCharged,
    resolveAdminPaymentAttemptNotCharged,
    retryAdminEmailOutboxItem,
    runAdminEmailOutbox,
    runAdminBillingJobs,
    suspendAdminRecruiter,
    updateAdminGrowthSettings,
} from '../../services/adminEcosystem';
import { onSessionExpired } from '../../services/session';
import { notifyError } from '../../utils/haptics';
import { Hero, ServiceRequest, JobCategory } from '../../types';

const DEFAULT_AVATAR = 'https://super-fix.ro/revizie.png';
type Tab = 'HEROES' | 'REQUESTS' | 'APPLICATIONS' | 'UPDATES' | 'PROMO' | 'GROWTH' | 'BILLING' | 'SETTINGS';
const TABS: Tab[] = ['HEROES', 'REQUESTS', 'APPLICATIONS', 'PROMO', 'GROWTH', 'BILLING', 'SETTINGS'];
const TAB_LABEL: Record<Tab, string> = {
    HEROES: 'Eroi', REQUESTS: 'Cereri', APPLICATIONS: 'Aplicații', UPDATES: 'Update-uri', PROMO: 'Promo',
    GROWTH: 'Creștere', BILLING: 'Plăți', SETTINGS: 'Setări',
};

const DEFAULT_GROWTH_SETTINGS: GrowthSettings = {
    id: 'default',
    referralThreshold: 5,
    inviteeFreeMonths: 12,
    inviterRewardMonths: 1,
    recruiterCommissionBps: 5000,
    recruiterPaidInvoiceLimit: 6,
};

const emptyForm = {
    id: '', alias: '', realName: '', username: '', password: '', category: 'Electrician',
    description: '', hourlyRate: '100', avatarUrl: '', videoUrl: '', email: '', phone: '',
    location: 'București', powers: '', trustFactor: '50', actionAreas: [] as string[],
};

export default function Admin() {
    const [authed, setAuthed] = useState<boolean | null>(null);
    const [username, setUsername] = useState('admin');
    const [password, setPassword] = useState('');

    const [tab, setTab] = useState<Tab>('HEROES');
    const [heroes, setHeroes] = useState<Hero[]>([]);
    const [requests, setRequests] = useState<ServiceRequest[]>([]);
    const [applications, setApplications] = useState<any[]>([]);
    const [updates, setUpdates] = useState<any[]>([]);
    const [categories, setCategories] = useState<string[]>(Object.values(JobCategory));
    const [newCat, setNewCat] = useState('');
    const [promoCodes, setPromoCodes] = useState<any[]>([]);
    const [recruiterRejectReasons, setRecruiterRejectReasons] = useState<Record<string, string>>({});
    const [newPromo, setNewPromo] = useState({ code: '', freeMonths: '12', maxUses: '', expiresAt: '' });
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');

    // ecosistem: recomandări, recrutori și plăți
    const [growthSettings, setGrowthSettings] = useState<GrowthSettings | null>(null);
    const [growthForm, setGrowthForm] = useState({
        referralThreshold: String(DEFAULT_GROWTH_SETTINGS.referralThreshold),
        inviteeFreeMonths: String(DEFAULT_GROWTH_SETTINGS.inviteeFreeMonths),
        inviterRewardMonths: String(DEFAULT_GROWTH_SETTINGS.inviterRewardMonths),
        recruiterCommissionPercent: String(DEFAULT_GROWTH_SETTINGS.recruiterCommissionBps / 100),
        recruiterPaidInvoiceLimit: String(DEFAULT_GROWTH_SETTINGS.recruiterPaidInvoiceLimit),
    });
    const [recruiters, setRecruiters] = useState<AdminRecruiter[]>([]);
    const [referrals, setReferrals] = useState<AdminReferral[]>([]);
    const [commissions, setCommissions] = useState<AdminCommission[]>([]);
    const [billingOverview, setBillingOverview] = useState<BillingOverview | null>(null);
    const [paymentAttempts, setPaymentAttempts] = useState<AdminPaymentAttempt[]>([]);
    const [billingTotal, setBillingTotal] = useState(0);
    const [emailOutbox, setEmailOutbox] = useState<AdminEmailOutboxItem[]>([]);
    const [ecosystemLoading, setEcosystemLoading] = useState(false);
    const [ecosystemError, setEcosystemError] = useState(false);
    const [busyAction, setBusyAction] = useState<string | null>(null);
    const [manualPaymentLookups, setManualPaymentLookups] = useState<Record<string, string>>({});
    const [notChargedModal, setNotChargedModal] = useState<{ attemptId: string; orderId: string; heroAlias: string } | null>(null);
    const [typedOrderId, setTypedOrderId] = useState('');
    const [chargedModal, setChargedModal] = useState<{ attemptId: string; orderId: string; heroAlias: string } | null>(null);
    const [typedChargedOrderId, setTypedChargedOrderId] = useState('');
    const [typedNtpId, setTypedNtpId] = useState('');

    // hero modal
    const [showModal, setShowModal] = useState(false);
    const [modalMode, setModalMode] = useState<'ADD' | 'EDIT'>('ADD');
    const [form, setForm] = useState({ ...emptyForm });
    const [recruitId, setRecruitId] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);

    // evidence modal
    const [evidence, setEvidence] = useState<ServiceRequest | null>(null);

    const refreshEcosystem = useCallback(async () => {
        setEcosystemLoading(true);
        try {
            const [settings, recruiterRows, referralRows, commissionRows, overview, attemptsPage, outboxRows] = await Promise.all([
                getAdminGrowthSettings(),
                getAdminRecruiters(),
                getAdminReferrals(),
                getAdminCommissions(),
                getAdminBillingOverview(),
                getAdminBillingAttempts(1, 50),
                getAdminEmailOutbox(),
            ]);
            setGrowthSettings(settings);
            if (settings) {
                setGrowthForm({
                    referralThreshold: String(settings.referralThreshold),
                    inviteeFreeMonths: String(settings.inviteeFreeMonths),
                    inviterRewardMonths: String(settings.inviterRewardMonths),
                    recruiterCommissionPercent: String(settings.recruiterCommissionBps / 100),
                    recruiterPaidInvoiceLimit: String(settings.recruiterPaidInvoiceLimit),
                });
            }
            setRecruiters(recruiterRows);
            setReferrals(referralRows);
            setCommissions(commissionRows);
            setBillingOverview(overview);
            setPaymentAttempts(attemptsPage?.attempts || []);
            setBillingTotal(attemptsPage?.total || 0);
            setEmailOutbox(outboxRows);
            setEcosystemError(!settings || !overview || !attemptsPage);
        } finally {
            setEcosystemLoading(false);
        }
    }, []);

    const refresh = useCallback(async () => {
        setLoading(true);
        const ecosystemPromise = refreshEcosystem();
        const [h, r, a, pc] = await Promise.all([
            getHeroes(), getAllRequests(), getApplications(), getPromoCodes(),
        ]);
        await ecosystemPromise;
        setHeroes(h); setRequests(r); setApplications(a); setUpdates([]); setPromoCodes(pc);
        const saved = await getItem('superfix_full_categories');
        if (saved) setCategories(JSON.parse(saved));
        setLoading(false);
    }, [refreshEcosystem]);

    const checkAuth = useCallback(async () => {
        const token = await getToken();
        const role = await getRole();
        if (token && role === 'ADMIN') {
            setAuthed(true);
            refresh();
        } else {
            setAuthed(false);
        }
    }, [refresh]);

    useFocusEffect(useCallback(() => { checkAuth(); }, [checkAuth]));

    useEffect(() => onSessionExpired(() => setAuthed(false)), []);

    const handleLogin = async () => {
        const ok = await loginUser(username, password);
        if (ok && (await getRole()) === 'ADMIN') {
            setPassword('');
            checkAuth();
        } else {
            notifyError();
            Alert.alert('Eroare', 'Date incorecte sau cont fără drepturi de Admin.');
            await logoutUser();
        }
    };

    const handleLogout = async () => {
        await logoutUser();
        setAuthed(false);
    };

    // categorii
    const addCategory = async () => {
        if (!newCat.trim() || categories.includes(newCat)) return;
        const updated = [...categories, newCat.trim()];
        setCategories(updated);
        await setItem('superfix_full_categories', JSON.stringify(updated));
        setNewCat('');
    };
    const removeCategory = async (cat: string) => {
        const updated = categories.filter((c) => c !== cat);
        setCategories(updated);
        await setItem('superfix_full_categories', JSON.stringify(updated));
    };

    // promo codes
    const addPromo = async () => {
        if (!newPromo.code.trim()) return;
        const r = await createPromoCode({
            code: newPromo.code,
            freeMonths: Number(newPromo.freeMonths) || 12,
            maxUses: newPromo.maxUses ? Number(newPromo.maxUses) : null,
            expiresAt: newPromo.expiresAt || null,
        });
        if (r.ok) {
            setNewPromo({ code: '', freeMonths: '12', maxUses: '', expiresAt: '' });
            refresh();
        } else {
            Alert.alert('Eroare', r.error || 'Nu am putut crea codul.');
        }
    };
    const removePromo = (id: string) => {
        Alert.alert('Confirmare', 'Ștergi acest cod promo?', [
            { text: 'Anulează', style: 'cancel' },
            { text: 'Șterge', style: 'destructive', onPress: async () => { await deletePromoCode(id); refresh(); } },
        ]);
    };

    const saveGrowthSettings = async () => {
        const next = {
            referralThreshold: Number(growthForm.referralThreshold),
            inviteeFreeMonths: Number(growthForm.inviteeFreeMonths),
            inviterRewardMonths: Number(growthForm.inviterRewardMonths),
            recruiterCommissionBps: Math.round(Number(growthForm.recruiterCommissionPercent) * 100),
            recruiterPaidInvoiceLimit: Number(growthForm.recruiterPaidInvoiceLimit),
        };
        const valid =
            Number.isInteger(next.referralThreshold) && next.referralThreshold >= 1 && next.referralThreshold <= 100 &&
            Number.isInteger(next.inviteeFreeMonths) && next.inviteeFreeMonths >= 0 && next.inviteeFreeMonths <= 36 &&
            Number.isInteger(next.inviterRewardMonths) && next.inviterRewardMonths >= 0 && next.inviterRewardMonths <= 12 &&
            Number.isInteger(next.recruiterCommissionBps) && next.recruiterCommissionBps >= 0 && next.recruiterCommissionBps <= 10000 &&
            Number.isInteger(next.recruiterPaidInvoiceLimit) && next.recruiterPaidInvoiceLimit >= 0 && next.recruiterPaidInvoiceLimit <= 60;
        if (!valid) {
            Alert.alert('Valori invalide', 'Verifică limitele afișate pentru fiecare regulă.');
            return;
        }
        setBusyAction('growth-settings');
        const result = await updateAdminGrowthSettings(next);
        setBusyAction(null);
        if (!result.ok) {
            Alert.alert('Eroare', result.error || 'Regulile nu au putut fi salvate.');
            return;
        }
        if (result.data) setGrowthSettings(result.data);
        Alert.alert('Reguli salvate', 'Noile reguli se aplică înscrierilor și plăților viitoare.');
        await refreshEcosystem();
    };

    const changeRecruiterStatus = (recruiter: AdminRecruiter, action: 'approve' | 'suspend' | 'reactivate') => {
        const approving = action === 'approve';
        const reactivating = action === 'reactivate';
        Alert.alert(
            approving ? 'Aprobă recruiterul?' : reactivating ? 'Reactivează recruiterul?' : 'Suspendă recruiterul?',
            approving
                ? `${recruiter.name} va primi codul personal și va putea acumula comisioane.`
                : reactivating
                  ? `${recruiter.name} va putea folosi din nou codul și contul, cu termenii contractuali existenți.`
                  : `${recruiter.name} nu va mai putea folosi contul de recruiter. Comisioanele existente rămân în audit.`,
            [
                { text: 'Anulează', style: 'cancel' },
                {
                    text: approving ? 'Aprobă' : reactivating ? 'Reactivează' : 'Suspendă',
                    style: action === 'suspend' ? 'destructive' : 'default',
                    onPress: async () => {
                        setBusyAction(`recruiter:${recruiter.id}`);
                        const result = approving
                            ? await approveAdminRecruiter(recruiter.id)
                            : reactivating
                              ? await reactivateAdminRecruiter(recruiter.id)
                              : await suspendAdminRecruiter(recruiter.id);
                        setBusyAction(null);
                        if (!result.ok) {
                            Alert.alert('Eroare', result.error || 'Acțiunea nu a putut fi finalizată.');
                            return;
                        }
                        Alert.alert('Gata', approving ? 'Recruiter aprobat și cod activat.' : 'Recruiter suspendat.');
                        await refreshEcosystem();
                    },
                },
            ],
        );
    };

    const rejectRecruiter = (recruiter: AdminRecruiter) => {
        const reason = (recruiterRejectReasons[recruiter.id] || '').trim();
        if (reason.length < 5) {
            Alert.alert('Motiv obligatoriu', 'Scrie un motiv de minimum 5 caractere.');
            return;
        }
        Alert.alert('Respinge cererea?', 'Datele de plată ale candidatului vor fi anonimizate.', [
            { text: 'Anulează', style: 'cancel' },
            {
                text: 'Respinge', style: 'destructive', onPress: async () => {
                    setBusyAction(`recruiter:${recruiter.id}`);
                    const result = await rejectAdminRecruiter(recruiter.id, reason);
                    setBusyAction(null);
                    if (!result.ok) return Alert.alert('Eroare', result.error || 'Cererea nu a putut fi respinsă.');
                    setRecruiterRejectReasons((current) => ({ ...current, [recruiter.id]: '' }));
                    await refreshEcosystem();
                },
            },
        ]);
    };

    const confirmRunBillingJobs = () => {
        Alert.alert(
            'Rulezi procesarea plăților?',
            'Acțiunea procesează anulările ajunse la termen, plățile scadente și reconcilierea tranzacțiilor în așteptare.',
            [
                { text: 'Anulează', style: 'cancel' },
                {
                    text: 'Rulează acum',
                    onPress: async () => {
                        setBusyAction('billing-jobs');
                        const result = await runAdminBillingJobs();
                        setBusyAction(null);
                        if (!result.ok || !result.data) {
                            Alert.alert('Eroare', result.error || 'Joburile de plată nu au putut fi rulate.');
                            return;
                        }
                        Alert.alert(
                            'Procesare finalizată',
                            `Anulări: ${result.data.cancellations}\nScadente: ${result.data.due}\nReconciliate: ${result.data.reconciled}`,
                        );
                        await refreshEcosystem();
                    },
                },
            ],
        );
    };

    const reconcilePaymentAttempt = async (attempt: AdminPaymentAttempt) => {
        setBusyAction(`reconcile:${attempt.id}`);
        const result = await reconcileAdminPaymentAttempt(attempt.id);
        setBusyAction(null);
        if (!result.ok && result.errorCode === 'MANUAL_NETOPIA_LOOKUP_REQUIRED') {
            setManualPaymentLookups((current) => ({ ...current, [attempt.id]: attempt.providerOrderId }));
            Alert.alert(
                'Verificare manuală necesară',
                `Caută order ID ${attempt.providerOrderId} în dashboardul NETOPIA. Confirmarea poate continua numai după ce verifici că ordinul nu a fost taxat.`,
            );
            return;
        }
        if (!result.ok) {
            Alert.alert('Reconciliere eșuată', result.error || 'NETOPIA nu a putut fi interogată.');
            return;
        }
        setManualPaymentLookups((current) => {
            const next = { ...current };
            delete next[attempt.id];
            return next;
        });
        Alert.alert(
            'Reconciliere finalizată',
            result.data?.providerStatus != null
                ? `NETOPIA a răspuns cu statusul ${result.data.providerStatus}. Starea locală a fost actualizată conform răspunsului furnizorului.`
                : 'Starea locală a fost verificată cu NETOPIA.',
        );
        await refreshEcosystem();
    };

    const openNotChargedConfirmation = (attempt: AdminPaymentAttempt) => {
        const orderId = manualPaymentLookups[attempt.id];
        if (!orderId) return;
        setTypedOrderId('');
        setNotChargedModal({
            attemptId: attempt.id,
            orderId,
            heroAlias: attempt.billingAccount?.hero?.alias || 'Meseriaș',
        });
    };

    const resolvePaymentNotCharged = async () => {
        if (!notChargedModal || typedOrderId.trim() !== notChargedModal.orderId) return;
        setBusyAction(`not-charged:${notChargedModal.attemptId}`);
        const result = await resolveAdminPaymentAttemptNotCharged(
            notChargedModal.attemptId,
            typedOrderId.trim(),
        );
        setBusyAction(null);
        if (!result.ok) {
            Alert.alert('Confirmare respinsă', result.error || 'Tentativa nu a putut fi închisă.');
            return;
        }
        const resolvedId = notChargedModal.attemptId;
        setNotChargedModal(null);
        setTypedOrderId('');
        setManualPaymentLookups((current) => {
            const next = { ...current };
            delete next[resolvedId];
            return next;
        });
        Alert.alert(
            'Tentativă închisă ca netaxată',
            result.data?.message || 'Nu a fost inițiată automat nicio taxare nouă.',
        );
        await refreshEcosystem();
    };

    const openChargedConfirmation = (attempt: AdminPaymentAttempt) => {
        const orderId = manualPaymentLookups[attempt.id];
        if (!orderId) return;
        setTypedChargedOrderId('');
        setTypedNtpId('');
        setChargedModal({
            attemptId: attempt.id,
            orderId,
            heroAlias: attempt.billingAccount?.hero?.alias || 'Meseriaș',
        });
    };

    const submitPaymentCharged = async () => {
        if (
            !chargedModal ||
            typedChargedOrderId.trim() !== chargedModal.orderId ||
            typedNtpId.trim().length < 3
        ) return;

        setBusyAction(`charged:${chargedModal.attemptId}`);
        const result = await resolveAdminPaymentAttemptCharged(
            chargedModal.attemptId,
            typedChargedOrderId.trim(),
            typedNtpId.trim(),
        );
        setBusyAction(null);
        if (!result.ok) {
            Alert.alert(
                'Confirmare respinsă',
                result.error || 'NETOPIA nu a confirmat o stare finală pentru această plată.',
            );
            return;
        }

        const resolvedId = chargedModal.attemptId;
        setChargedModal(null);
        setTypedChargedOrderId('');
        setTypedNtpId('');
        setManualPaymentLookups((current) => {
            const next = { ...current };
            delete next[resolvedId];
            return next;
        });
        Alert.alert(
            'Tranzacție verificată',
            `NETOPIA a confirmat statusul final ${result.data?.providerStatus ?? 'necunoscut'}. Evidența locală a fost actualizată conform furnizorului.`,
        );
        await refreshEcosystem();
    };

    const confirmPaymentCharged = () => {
        if (
            !chargedModal ||
            typedChargedOrderId.trim() !== chargedModal.orderId ||
            typedNtpId.trim().length < 3
        ) return;
        Alert.alert(
            'Confirmi asocierea tranzacției?',
            `Order ID: ${chargedModal.orderId}\nntpId: ${typedNtpId.trim()}\n\nServerul va verifica încă o dată aceste date la NETOPIA și va accepta numai o stare finală.`,
            [
                { text: 'Anulează', style: 'cancel' },
                { text: 'Verifică și confirmă', onPress: submitPaymentCharged },
            ],
        );
    };

    const confirmRunEmailOutbox = () => {
        Alert.alert(
            'Procesezi coada de e-mailuri?',
            'Vor fi trimise acum mesajele ajunse la termen. Fiecare mesaj păstrează protecția anti-duplicare de pe server.',
            [
                { text: 'Anulează', style: 'cancel' },
                {
                    text: 'Procesează acum',
                    onPress: async () => {
                        setBusyAction('email-outbox-run');
                        const result = await runAdminEmailOutbox();
                        setBusyAction(null);
                        if (!result.ok || !result.data) {
                            Alert.alert('Eroare', result.error || 'Coada de e-mailuri nu a putut fi procesată.');
                            return;
                        }
                        Alert.alert(
                            'Procesare finalizată',
                            `Verificate: ${result.data.scanned}\nTrimise: ${result.data.sent}\nEșuate: ${result.data.failed}`,
                        );
                        await refreshEcosystem();
                    },
                },
            ],
        );
    };

    const confirmRetryEmail = (item: AdminEmailOutboxItem) => {
        Alert.alert(
            'Reprogramezi acest e-mail?',
            'Mesajul va deveni eligibil pentru următoarea procesare. Acțiunea nu îl trimite de două ori dacă a fost deja finalizat.',
            [
                { text: 'Anulează', style: 'cancel' },
                {
                    text: 'Reprogramează',
                    onPress: async () => {
                        setBusyAction(`email-retry:${item.id}`);
                        const result = await retryAdminEmailOutboxItem(item.id);
                        setBusyAction(null);
                        if (!result.ok) {
                            Alert.alert('Eroare', result.error || 'Mesajul nu poate fi reluat în starea actuală.');
                            return;
                        }
                        await refreshEcosystem();
                    },
                },
            ],
        );
    };

    // hero modal
    const openAdd = () => {
        setForm({ ...emptyForm, category: categories[0] || 'Electrician' });
        setModalMode('ADD');
        setRecruitId(null);
        setShowModal(true);
    };
    const openEdit = (hero: Hero) => {
        setForm({
            ...emptyForm,
            ...hero,
            hourlyRate: String(hero.hourlyRate ?? 100),
            trustFactor: String(hero.trustFactor ?? 50),
            password: '',
            actionAreas: Array.isArray(hero.actionAreas) ? hero.actionAreas : [],
        } as any);
        setModalMode('EDIT');
        setRecruitId(null);
        setShowModal(true);
    };
    const recruit = (app: any) => {
        setForm({
            ...emptyForm,
            alias: app.name || 'Recrut Nou',
            realName: app.name || '',
            username: (app.email ? app.email.split('@')[0] : 'user') + Math.floor(Math.random() * 1000),
            password: 'Hero' + Math.floor(Math.random() * 1000) + '!',
            category: app.category || 'Electrician',
            description: 'Agent nou recrutat. Profil în curs de actualizare.',
            email: app.email || '',
            phone: app.phone || '',
        });
        setModalMode('ADD');
        setRecruitId(app.id);
        setTab('HEROES');
        setShowModal(true);
    };

    const pickMedia = async (field: 'avatarUrl' | 'videoUrl') => {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) { Alert.alert('Permisiune necesară', 'Avem nevoie de acces la galerie.'); return; }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: field === 'videoUrl' ? ['videos'] : ['images'],
            quality: 0.8,
        });
        if (result.canceled || !result.assets?.length) return;
        const asset = result.assets[0];
        setUploading(true);
        const url = await uploadMedia(asset.uri, asset.mimeType || 'image/jpeg', field === 'videoUrl' ? 'video' : 'image');
        setUploading(false);
        if (url) setForm((f) => ({ ...f, [field]: url }));
        else Alert.alert('Eroare', 'Încărcarea a eșuat.');
    };

    const toggleArea = (code: string) =>
        setForm((f) => ({
            ...f,
            actionAreas: f.actionAreas.includes(code) ? f.actionAreas.filter((a) => a !== code) : [...f.actionAreas, code],
        }));

    const saveHero = async () => {
        if (!form.alias || !form.username) {
            Alert.alert('Atenție', 'Alias și username sunt obligatorii.');
            return;
        }
        setSaving(true);
        const payload: any = {
            ...form,
            hourlyRate: Number(form.hourlyRate) || 100,
            trustFactor: Number(form.trustFactor) || 50,
        };
        if (!payload.password) delete payload.password;
        delete payload.id;
        let ok = false;
        if (modalMode === 'EDIT') ok = await updateHero(form.id, payload);
        else {
            if (recruitId) payload.applicationId = recruitId;
            ok = await createHero(payload);
            if (ok && recruitId) setRecruitId(null);
        }
        setSaving(false);
        if (ok) {
            setShowModal(false);
            refresh();
            Alert.alert('✅ Succes', 'Eroul a fost salvat.');
        } else {
            Alert.alert('❌ Eroare', 'Salvarea a eșuat (username luat?).');
        }
    };

    const removeHero = () => {
        Alert.alert('Confirmare', 'Sigur ștergi acest erou?', [
            { text: 'Anulează', style: 'cancel' },
            {
                text: 'Șterge',
                style: 'destructive',
                onPress: async () => {
                    await deleteHero(form.id);
                    setShowModal(false);
                    refresh();
                },
            },
        ]);
    };

    const removeApplication = (id: string) => {
        Alert.alert('Confirmare', 'Ștergi (respingi) această aplicație?', [
            { text: 'Anulează', style: 'cancel' },
            { text: 'Șterge', style: 'destructive', onPress: async () => { await deleteApplication(id); refresh(); } },
        ]);
    };

    const doApprove = async (id: string) => {
        const ok = await approveUpdate(id);
        if (ok) { Alert.alert('✅', 'Profil actualizat.'); refresh(); }
        else Alert.alert('Eroare', 'Aprobarea a eșuat.');
    };
    const doReject = async (id: string) => {
        await rejectUpdate(id);
        refresh();
    };

    // === AUTH LOADING ===
    if (authed === null)
        return (
            <View className="flex-1 bg-[#f8fafc]">
                <TopBar />
                <ActivityIndicator size="large" color="#E03A4E" style={{ marginTop: 60 }} />
            </View>
        );

    // === LOGIN ===
    if (!authed)
        return (
            <View className="flex-1 bg-super-dark">
                <TopBar />
                <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }} keyboardShouldPersistTaps="handled">
                    <ComicCard offset={8} className="overflow-hidden">
                        <View className="bg-black border-b-4 border-black py-3">
                            <Text className="font-heading text-white text-center text-2xl uppercase">🔐 ADMIN HQ</Text>
                        </View>
                        <View className="p-6">
                            <Text className="font-bold text-xs uppercase mb-1">Utilizator</Text>
                            <TextInput
                                className="border-4 border-black p-3 font-comic text-lg mb-4"
                                autoCapitalize="none"
                                value={username}
                                onChangeText={setUsername}
                            />
                            <Text className="font-bold text-xs uppercase mb-1">Parolă</Text>
                            <TextInput
                                className="border-4 border-black p-3 font-comic text-lg mb-5"
                                secureTextEntry
                                value={password}
                                onChangeText={setPassword}
                            />
                            <ComicButton label="AUTENTIFICARE" color="bg-super-red" onPress={handleLogin} className="py-4" textClassName="text-xl" />
                        </View>
                    </ComicCard>
                </ScrollView>
            </View>
        );

    // === DASHBOARD ===
    const filteredHeroes = heroes.filter((h) => h.alias.toLowerCase().includes(search.toLowerCase()));

    return (
        <View className="flex-1 bg-gray-100">
            <TopBar />
            {/* Tabs */}
            <View className="bg-white border-b-4 border-black">
                <View className="flex-row justify-between items-center px-3 py-2">
                    <Text className="font-heading text-lg">ADMIN HQ</Text>
                    <Pressable onPress={handleLogout} className="bg-red-100 px-3 py-1 border border-red-200">
                        <Text className="text-xs font-bold text-red-600">IEȘIRE</Text>
                    </Pressable>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="px-2 pb-2">
                    <View className="flex-row gap-2">
                        {TABS.map((t) => (
                            <Pressable
                                key={t}
                                onPress={() => setTab(t)}
                                className={`px-4 py-2 border-2 border-black ${tab === t ? 'bg-super-red' : 'bg-white'}`}
                            >
                                <Text className={`font-heading text-xs ${tab === t ? 'text-white' : 'text-gray-600'}`}>
                                    {TAB_LABEL[t].toUpperCase()}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                </ScrollView>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
                {loading && <ActivityIndicator size="large" color="#E03A4E" />}
                {(tab === 'GROWTH' || tab === 'BILLING') && ecosystemLoading && (
                    <ActivityIndicator size="large" color="#E03A4E" style={{ marginBottom: 12 }} />
                )}
                {(tab === 'GROWTH' || tab === 'BILLING') && ecosystemError && !ecosystemLoading && (
                    <View className="bg-amber-100 border-2 border-amber-500 p-3 mb-4">
                        <Text className="font-bold text-amber-900 mb-2">Datele ecosistemului nu au putut fi încărcate complet.</Text>
                        <Pressable onPress={refreshEcosystem} className="self-start bg-black px-3 py-2">
                            <Text className="font-bold text-white text-xs">REÎNCEARCĂ</Text>
                        </Pressable>
                    </View>
                )}

                {/* HEROES */}
                {tab === 'HEROES' && (
                    <View>
                        <ComicButton label="+ ADAUGĂ EROU" color="bg-super-blue" onPress={openAdd} className="py-3 mb-4" />
                        <TextInput
                            className="border-2 border-black p-2 font-comic bg-white mb-4"
                            placeholder="Caută erou..."
                            placeholderTextColor="#9ca3af"
                            value={search}
                            onChangeText={setSearch}
                        />
                        <View className="gap-3">
                            {filteredHeroes.map((h) => (
                                <Pressable key={h.id} onPress={() => openEdit(h)}>
                                    <ComicCard offset={4} className="p-3 flex-row items-center gap-3">
                                        <View className="w-14 h-14 border-2 border-black overflow-hidden bg-gray-200">
                                            <Image source={{ uri: h.avatarUrl || DEFAULT_AVATAR }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                                        </View>
                                        <View className="flex-1">
                                            <Text className="font-heading text-lg" numberOfLines={1}>{h.alias}</Text>
                                            <Text className="font-comic text-xs text-gray-500">{String(h.category)} • Trust {h.trustFactor}</Text>
                                        </View>
                                        <Text className="text-gray-400">✎</Text>
                                    </ComicCard>
                                </Pressable>
                            ))}
                        </View>
                    </View>
                )}

                {/* REQUESTS */}
                {tab === 'REQUESTS' && (
                    <View className="gap-3">
                        {requests.length === 0 && !loading && <Text className="font-comic text-gray-500 text-center mt-6">Nicio cerere.</Text>}
                        {requests.map((r) => (
                            <ComicCard key={r.id} offset={4} className="p-4">
                                <View className="flex-row justify-between mb-1">
                                    <Text className="font-heading text-base">{r.clientName}</Text>
                                    <Text className="text-[10px] font-bold bg-gray-200 px-2 py-1">{r.status}</Text>
                                </View>
                                <Text className="font-comic text-xs text-gray-500 mb-1">
                                    Erou: {r.hero?.alias || '?'} • {new Date(r.date).toLocaleDateString()}
                                </Text>
                                <Pressable onPress={() => Linking.openURL(`tel:${r.clientPhone}`)}>
                                    <Text className="font-bold text-green-700 text-sm mb-1">📞 {r.clientPhone}</Text>
                                </Pressable>
                                <Text className="font-comic text-sm italic text-gray-700" numberOfLines={3}>"{r.description}"</Text>
                                {(r.photoBefore || r.photoAfter) && (
                                    <Pressable onPress={() => setEvidence(r)} className="bg-black self-start px-3 py-1 mt-2">
                                        <Text className="text-white text-xs font-bold">📸 VEZI PROBE</Text>
                                    </Pressable>
                                )}
                            </ComicCard>
                        ))}
                    </View>
                )}

                {/* APPLICATIONS */}
                {tab === 'APPLICATIONS' && (
                    <View className="gap-3">
                        {applications.length === 0 && !loading && <Text className="font-comic text-gray-500 text-center mt-6">Nicio aplicație.</Text>}
                        {applications.map((a) => (
                            <ComicCard key={a.id} offset={4} className="p-4">
                                <Text className="font-heading text-base">{a.name}</Text>
                                <Text className="font-comic text-xs text-gray-500">{a.category} • {new Date(a.date).toLocaleDateString()}</Text>
                                <Text className="font-comic text-sm mt-1">📞 {a.phone}  ✉️ {a.email}</Text>
                                {a.message ? <Text className="font-comic text-sm italic text-gray-700 mt-1">"{a.message}"</Text> : null}
                                <View className="flex-row gap-3 mt-3">
                                    <Pressable onPress={() => recruit(a)} className="flex-1 bg-green-500 border-2 border-black py-2">
                                        <Text className="font-heading text-white text-center text-sm">RECRUTEAZĂ</Text>
                                    </Pressable>
                                    <Pressable onPress={() => removeApplication(a.id)} className="flex-1 bg-red-500 border-2 border-black py-2">
                                        <Text className="font-heading text-white text-center text-sm">RESPINGE</Text>
                                    </Pressable>
                                </View>
                            </ComicCard>
                        ))}
                    </View>
                )}

                {/* UPDATES */}
                {tab === 'UPDATES' && (
                    <View className="gap-3">
                        {updates.length === 0 && !loading && <Text className="font-comic text-gray-500 text-center mt-6">Niciun update în așteptare.</Text>}
                        {updates.map((u) => (
                            <ComicCard key={u.id} offset={4} className="p-4">
                                <View className="flex-row items-center gap-3 mb-2">
                                    {u.avatarUrl ? (
                                        <View className="w-16 h-16 border-2 border-black overflow-hidden">
                                            <Image source={{ uri: u.avatarUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                                        </View>
                                    ) : null}
                                    <View className="flex-1">
                                        <Text className="font-heading text-lg italic">{u.hero?.alias || u.alias || 'Erou'}</Text>
                                        <Text className="font-mono text-xs text-gray-500">{u.hero?.email || ''}</Text>
                                    </View>
                                </View>
                                {u.description ? <Text className="font-comic text-sm italic mb-1">"{u.description}"</Text> : null}
                                {u.hourlyRate ? <Text className="font-bold text-sm">Tarif: {u.hourlyRate} RON/oră</Text> : null}
                                {u.actionAreas ? <Text className="font-mono text-xs text-gray-500">Zone: {JSON.stringify(u.actionAreas)}</Text> : null}
                                {u.videoUrl ? (
                                    <Pressable onPress={() => Linking.openURL(u.videoUrl)}>
                                        <Text className="text-blue-600 underline font-bold text-sm">Vezi Link Video</Text>
                                    </Pressable>
                                ) : null}
                                <View className="flex-row gap-3 mt-3">
                                    <Pressable onPress={() => doApprove(u.id)} className="flex-1 bg-green-500 border-2 border-black py-2">
                                        <Text className="font-heading text-white text-center text-sm">APROBĂ</Text>
                                    </Pressable>
                                    <Pressable onPress={() => doReject(u.id)} className="flex-1 bg-red-500 border-2 border-black py-2">
                                        <Text className="font-heading text-white text-center text-sm">RESPINGE</Text>
                                    </Pressable>
                                </View>
                            </ComicCard>
                        ))}
                    </View>
                )}

                {/* PROMO */}
                {tab === 'PROMO' && (
                    <View>
                        <ComicCard offset={6} className="p-5 mb-5">
                            <Text className="font-heading text-lg mb-1">COD PROMO NOU (an gratuit)</Text>
                            <Text className="font-comic text-xs text-gray-500 mb-3">
                                Cine îl folosește primește luni gratuite. Lasă „Utilizări” gol = nelimitat.
                            </Text>
                            <Text className="font-bold text-xs uppercase mb-1">Cod</Text>
                            <TextInput
                                className="border-2 border-black p-2 font-comic bg-white mb-3"
                                placeholder="Ex: SUPERFIX2026"
                                placeholderTextColor="#9ca3af"
                                autoCapitalize="characters"
                                value={newPromo.code}
                                onChangeText={(t) => setNewPromo({ ...newPromo, code: t })}
                            />
                            <View className="flex-row gap-3">
                                <View className="flex-1">
                                    <Text className="font-bold text-xs uppercase mb-1">Luni gratis</Text>
                                    <TextInput
                                        className="border-2 border-black p-2 font-comic bg-white"
                                        keyboardType="number-pad"
                                        value={newPromo.freeMonths}
                                        onChangeText={(t) => setNewPromo({ ...newPromo, freeMonths: t })}
                                    />
                                </View>
                                <View className="flex-1">
                                    <Text className="font-bold text-xs uppercase mb-1">Utilizări (opț.)</Text>
                                    <TextInput
                                        className="border-2 border-black p-2 font-comic bg-white"
                                        keyboardType="number-pad"
                                        placeholder="∞"
                                        placeholderTextColor="#9ca3af"
                                        value={newPromo.maxUses}
                                        onChangeText={(t) => setNewPromo({ ...newPromo, maxUses: t })}
                                    />
                                </View>
                            </View>
                            <Text className="font-bold text-xs uppercase mb-1 mt-3">Expiră la (opț., AAAA-LL-ZZ)</Text>
                            <TextInput
                                className="border-2 border-black p-2 font-comic bg-white mb-4"
                                placeholder="2026-12-31"
                                placeholderTextColor="#9ca3af"
                                value={newPromo.expiresAt}
                                onChangeText={(t) => setNewPromo({ ...newPromo, expiresAt: t })}
                            />
                            <ComicButton label="CREEAZĂ COD" color="bg-super-blue" onPress={addPromo} className="py-3" />
                        </ComicCard>

                        {promoCodes.length === 0 ? (
                            <Text className="font-comic text-gray-500 text-center">Niciun cod creat.</Text>
                        ) : (
                            <View className="gap-3">
                                {promoCodes.map((c) => (
                                    <ComicCard key={c.id} offset={4} className="p-4 flex-row items-center">
                                        <View className="flex-1">
                                            <Text className="font-heading text-lg">{c.code}</Text>
                                            <Text className="font-comic text-xs text-gray-500">
                                                {c.freeMonths} luni gratis • folosit {c.uses}
                                                {c.maxUses != null ? `/${c.maxUses}` : ''}
                                                {c.expiresAt ? ` • exp ${new Date(c.expiresAt).toLocaleDateString('ro-RO')}` : ''}
                                            </Text>
                                        </View>
                                        <Pressable onPress={() => removePromo(c.id)} className="bg-red-500 border-2 border-black px-3 py-2">
                                            <Text className="text-white font-bold text-xs">ȘTERGE</Text>
                                        </Pressable>
                                    </ComicCard>
                                ))}
                            </View>
                        )}
                    </View>
                )}

                {/* GROWTH: recomandări + recruiteri + comisioane */}
                {tab === 'GROWTH' && (
                    <View className="gap-5">
                        <ComicCard offset={6} className="p-5">
                            <Text className="font-heading text-xl mb-1">REGULI ECOSISTEM</Text>
                            <Text className="font-comic text-xs text-gray-500 mb-4">
                                Modificările se aplică atribuirilor și plăților viitoare. Istoricul acordat rămâne neschimbat.
                            </Text>
                            <View className="flex-row gap-3">
                                <View className="flex-1">
                                    <AdminNumberField
                                        label="Prieteni / premiu"
                                        hint="1–100"
                                        value={growthForm.referralThreshold}
                                        onChangeText={(value) => setGrowthForm((old) => ({ ...old, referralThreshold: value }))}
                                    />
                                </View>
                                <View className="flex-1">
                                    <AdminNumberField
                                        label="Luni invitat"
                                        hint="0–36"
                                        value={growthForm.inviteeFreeMonths}
                                        onChangeText={(value) => setGrowthForm((old) => ({ ...old, inviteeFreeMonths: value }))}
                                    />
                                </View>
                            </View>
                            <View className="flex-row gap-3">
                                <View className="flex-1">
                                    <AdminNumberField
                                        label="Luni invitator"
                                        hint="0–12 / prag"
                                        value={growthForm.inviterRewardMonths}
                                        onChangeText={(value) => setGrowthForm((old) => ({ ...old, inviterRewardMonths: value }))}
                                    />
                                </View>
                                <View className="flex-1">
                                    <AdminNumberField
                                        label="Comision recruiter"
                                        hint="0–100%"
                                        value={growthForm.recruiterCommissionPercent}
                                        onChangeText={(value) => setGrowthForm((old) => ({ ...old, recruiterCommissionPercent: value }))}
                                        suffix="%"
                                    />
                                </View>
                            </View>
                            <AdminNumberField
                                label="Facturi plătite cu comision"
                                hint="0–60 per meseriaș recrutat"
                                value={growthForm.recruiterPaidInvoiceLimit}
                                onChangeText={(value) => setGrowthForm((old) => ({ ...old, recruiterPaidInvoiceLimit: value }))}
                            />
                            <Pressable
                                disabled={busyAction === 'growth-settings'}
                                onPress={saveGrowthSettings}
                                className="bg-super-blue border-2 border-black py-3 items-center mt-2"
                            >
                                {busyAction === 'growth-settings'
                                    ? <ActivityIndicator color="white" />
                                    : <Text className="font-heading text-white">SALVEAZĂ REGULILE</Text>}
                            </Pressable>
                            {growthSettings?.updatedAt ? (
                                <Text className="font-comic text-[10px] text-gray-400 mt-2 text-center">
                                    Ultima actualizare: {formatAdminDate(growthSettings.updatedAt)}
                                </Text>
                            ) : null}
                        </ComicCard>

                        <View>
                            <Text className="font-heading text-xl mb-3">RECRUITERi ({recruiters.length})</Text>
                            {recruiters.length === 0 && !ecosystemLoading ? (
                                <EmptyAdminState text="Niciun recruiter înregistrat." />
                            ) : (
                                <View className="gap-3">
                                    {recruiters.map((recruiter) => (
                                        <ComicCard key={recruiter.id} offset={4} className="p-4">
                                            <View className="flex-row justify-between items-start gap-2">
                                                <View className="flex-1">
                                                    <Text className="font-heading text-lg">{recruiter.name}</Text>
                                                    <Text className="font-comic text-xs text-gray-500">{recruiter.email}</Text>
                                                </View>
                                                <AdminStatusBadge status={recruiter.status} />
                                            </View>
                                            <Text className="font-mono text-xs mt-2">Cod: {recruiter.status === 'PENDING' ? 'rezervat până la aprobare' : recruiter.code}</Text>
                                            <Text className="font-mono text-xs text-gray-500">IBAN: ••••{lastFour(recruiter.ibanMask)} (mascat)</Text>
                                            <Text className="font-comic text-xs text-gray-600 mt-1">
                                                {recruiter.counts.attributions} meseriași · {recruiter.counts.commissions} comisioane · {recruiter.commissionBps / 100}% / {recruiter.commissionInvoiceLimit} facturi
                                            </Text>
                                            <View className="flex-row gap-2 mt-3">
                                                {recruiter.status === 'PENDING' && (
                                                    <Pressable
                                                        disabled={busyAction === `recruiter:${recruiter.id}`}
                                                        onPress={() => changeRecruiterStatus(recruiter, 'approve')}
                                                        className="flex-1 bg-green-600 border-2 border-black py-2 items-center"
                                                    >
                                                        <Text className="font-heading text-white text-xs">APROBĂ</Text>
                                                    </Pressable>
                                                )}
                                                {recruiter.status === 'SUSPENDED' && (
                                                    <Pressable
                                                        disabled={busyAction === `recruiter:${recruiter.id}`}
                                                        onPress={() => changeRecruiterStatus(recruiter, 'reactivate')}
                                                        className="flex-1 bg-green-600 border-2 border-black py-2 items-center"
                                                    >
                                                        <Text className="font-heading text-white text-xs">REACTIVEAZĂ</Text>
                                                    </Pressable>
                                                )}
                                                {recruiter.status === 'ACTIVE' && (
                                                    <Pressable
                                                        disabled={busyAction === `recruiter:${recruiter.id}`}
                                                        onPress={() => changeRecruiterStatus(recruiter, 'suspend')}
                                                        className="flex-1 bg-red-600 border-2 border-black py-2 items-center"
                                                    >
                                                        <Text className="font-heading text-white text-xs">SUSPENDĂ</Text>
                                                    </Pressable>
                                                )}
                                                {busyAction === `recruiter:${recruiter.id}` && <ActivityIndicator color="#E03A4E" />}
                                            </View>
                                            {recruiter.status === 'PENDING' && (
                                                <View className="mt-3 gap-2">
                                                    <TextInput
                                                        value={recruiterRejectReasons[recruiter.id] || ''}
                                                        onChangeText={(value) => setRecruiterRejectReasons((current) => ({ ...current, [recruiter.id]: value }))}
                                                        placeholder="Motivul respingerii"
                                                        className="border-2 border-black bg-white px-3 py-2 font-comic"
                                                    />
                                                    <Pressable
                                                        disabled={busyAction === `recruiter:${recruiter.id}`}
                                                        onPress={() => rejectRecruiter(recruiter)}
                                                        className="border-2 border-red-600 py-2 items-center"
                                                    >
                                                        <Text className="font-heading text-red-600 text-xs">RESPINGE CEREREA</Text>
                                                    </Pressable>
                                                </View>
                                            )}
                                        </ComicCard>
                                    ))}
                                </View>
                            )}
                        </View>

                        <View>
                            <Text className="font-heading text-xl mb-3">RECOMANDĂRI</Text>
                            <View className="flex-row gap-2 mb-3">
                                <AdminStat label="Total" value={referrals.length} />
                                <AdminStat label="Calificate" value={referrals.filter((item) => item.status === 'QUALIFIED').length} />
                                <AdminStat label="În așteptare" value={referrals.filter((item) => item.status !== 'QUALIFIED').length} />
                            </View>
                            {referrals.length === 0 && !ecosystemLoading ? (
                                <EmptyAdminState text="Nicio recomandare înregistrată." />
                            ) : (
                                <View className="gap-2">
                                    {referrals.slice(0, 30).map((referral) => (
                                        <View key={referral.id} className="bg-white border-2 border-black p-3">
                                            <View className="flex-row items-center justify-between gap-2">
                                                <Text className="font-bold flex-1" numberOfLines={1}>{referral.inviter.alias} → {referral.invitee.alias}</Text>
                                                <AdminStatusBadge status={referral.status} />
                                            </View>
                                            <Text className="font-comic text-[10px] text-gray-500 mt-1">
                                                Atribuită {formatAdminDate(referral.createdAt)}
                                                {referral.qualifiedAt ? ` · calificată ${formatAdminDate(referral.qualifiedAt)}` : ''}
                                            </Text>
                                        </View>
                                    ))}
                                    {referrals.length > 30 && <Text className="font-comic text-xs text-center text-gray-500">Sunt afișate cele mai noi 30 din {referrals.length}.</Text>}
                                </View>
                            )}
                        </View>

                        <View>
                            <Text className="font-heading text-xl mb-3">COMISIOANE</Text>
                            <View className="flex-row gap-2 mb-3">
                                <AdminStat label="Total" value={formatBani(commissions.reduce((sum, item) => sum + item.commissionBani, 0))} />
                                <AdminStat label="Acumulate" value={formatBani(commissions.filter((item) => item.status === 'ACCRUED').reduce((sum, item) => sum + item.commissionBani, 0))} />
                            </View>
                            {commissions.length === 0 && !ecosystemLoading ? (
                                <EmptyAdminState text="Niciun comision acumulat." />
                            ) : (
                                <View className="gap-2">
                                    {commissions.slice(0, 30).map((commission) => (
                                        <View key={commission.id} className="bg-white border-2 border-black p-3">
                                            <View className="flex-row justify-between items-start gap-2">
                                                <View className="flex-1">
                                                    <Text className="font-bold">{commission.recruiter.name}</Text>
                                                    <Text className="font-mono text-[10px] text-gray-500">
                                                        {commission.recruiter.code} · IBAN ••••{commission.recruiter.ibanLast4}
                                                    </Text>
                                                </View>
                                                <Text className="font-heading text-base">{formatBani(commission.commissionBani)}</Text>
                                            </View>
                                            <View className="flex-row justify-between items-center mt-2">
                                                <Text className="font-comic text-[10px] text-gray-500">
                                                    {commission.rateBps / 100}% din {formatBani(commission.grossBani)} · {formatAdminDate(commission.createdAt)}
                                                </Text>
                                                <AdminStatusBadge status={commission.status} />
                                            </View>
                                        </View>
                                    ))}
                                    {commissions.length > 30 && <Text className="font-comic text-xs text-center text-gray-500">Sunt afișate cele mai noi 30 din {commissions.length}.</Text>}
                                </View>
                            )}
                        </View>
                    </View>
                )}

                {/* BILLING */}
                {tab === 'BILLING' && (
                    <View className="gap-5">
                        <ComicCard offset={6} className="p-5">
                            <Text className="font-heading text-xl mb-3">SUMAR PLĂȚI</Text>
                            <View className="flex-row flex-wrap gap-2 mb-4">
                                {(billingOverview?.accounts || []).map((group) => (
                                    <AdminStat key={`account:${group.status}`} label={`Conturi ${group.status}`} value={billingGroupCount(group)} wide />
                                ))}
                                <AdminStat
                                    label="Venit abonamente"
                                    value={formatBani(billingOverview?.revenue?._sum?.amountBani || 0)}
                                    wide
                                />
                            </View>
                            <Text className="font-bold text-xs uppercase mb-2">Încercări de plată</Text>
                            <View className="flex-row flex-wrap gap-2">
                                {(billingOverview?.attempts || []).map((group) => (
                                    <AdminStat key={`attempt:${group.status}`} label={group.status} value={billingGroupCount(group)} />
                                ))}
                            </View>
                        </ComicCard>

                        <ComicCard offset={6} className="p-5 border-red-600">
                            <Text className="font-heading text-lg text-red-700 mb-1">PROCESARE MANUALĂ</Text>
                            <Text className="font-comic text-xs text-gray-600 mb-4">
                                Folosește doar pentru reluare controlată sau verificare operațională. Endpointul este idempotent pentru comenzile deja create.
                            </Text>
                            <Pressable
                                disabled={busyAction === 'billing-jobs'}
                                onPress={confirmRunBillingJobs}
                                className="bg-red-600 border-2 border-black py-3 items-center"
                            >
                                {busyAction === 'billing-jobs'
                                    ? <ActivityIndicator color="white" />
                                    : <Text className="font-heading text-white">RULEAZĂ JOBURILE DE PLATĂ</Text>}
                            </Pressable>
                        </ComicCard>

                        <View>
                            <View className="flex-row justify-between items-center mb-3">
                                <Text className="font-heading text-xl">TRANZACȚII ({billingTotal})</Text>
                                <Pressable onPress={refreshEcosystem} className="bg-black px-3 py-2">
                                    <Text className="font-bold text-white text-xs">ACTUALIZEAZĂ</Text>
                                </Pressable>
                            </View>
                            {paymentAttempts.length === 0 && !ecosystemLoading ? (
                                <EmptyAdminState text="Nicio încercare de plată." />
                            ) : (
                                <View className="gap-3">
                                    {paymentAttempts.map((attempt) => (
                                        <ComicCard key={attempt.id} offset={4} className="p-4">
                                            <View className="flex-row justify-between items-start gap-2">
                                                <View className="flex-1">
                                                    <Text className="font-heading text-base">{attempt.billingAccount?.hero?.alias || 'Meseriaș'}</Text>
                                                    <Text className="font-comic text-xs text-gray-500">{attempt.type} · {formatAdminDate(attempt.createdAt)}</Text>
                                                </View>
                                                <Text className="font-heading text-lg">{formatBani(attempt.amountBani, attempt.currency)}</Text>
                                            </View>
                                            <View className="flex-row items-center justify-between mt-2">
                                                <AdminStatusBadge status={attempt.status} />
                                                <Text className="font-mono text-[10px] text-gray-500">
                                                    {attempt.failureCode ? `Eroare: ${attempt.failureCode}` : attempt.retryCount ? `Reîncercări: ${attempt.retryCount}` : 'Fără erori'}
                                                </Text>
                                            </View>
                                            {attempt.status === 'PAYMENT_REVIEW' && (
                                                <View className="border-t-2 border-gray-200 mt-3 pt-3">
                                                    <Text className="font-comic text-xs text-gray-600 mb-2">
                                                        Verifică mai întâi statusul direct la furnizor. Acest flux nu permite marcarea manuală ca SETTLED.
                                                    </Text>
                                                    <Pressable
                                                        disabled={busyAction === `reconcile:${attempt.id}`}
                                                        onPress={() => reconcilePaymentAttempt(attempt)}
                                                        className="bg-super-blue border-2 border-black py-2 items-center"
                                                    >
                                                        {busyAction === `reconcile:${attempt.id}`
                                                            ? <ActivityIndicator color="white" />
                                                            : <Text className="font-heading text-white text-xs">RECONCILIERE NETOPIA</Text>}
                                                    </Pressable>
                                                    {manualPaymentLookups[attempt.id] && (
                                                        <View className="bg-amber-100 border-2 border-amber-500 p-3 mt-3">
                                                            <Text className="font-bold text-xs text-amber-950">CĂUTARE MANUALĂ OBLIGATORIE</Text>
                                                            <Text className="font-comic text-xs text-amber-900 mt-1">
                                                                Verifică ordinul în dashboardul NETOPIA înainte de orice confirmare:
                                                            </Text>
                                                            <Text selectable className="font-mono font-bold text-xs bg-white border border-amber-600 p-2 my-2">
                                                                {manualPaymentLookups[attempt.id]}
                                                            </Text>
                                                            <Pressable
                                                                onPress={() => openNotChargedConfirmation(attempt)}
                                                                className="bg-red-700 border-2 border-black py-2 px-2 items-center"
                                                            >
                                                                <Text className="font-heading text-white text-[10px] text-center">
                                                                    CONFIRM VERIFICAT: NU A FOST TAXAT
                                                                </Text>
                                                            </Pressable>
                                                            <Pressable
                                                                onPress={() => openChargedConfirmation(attempt)}
                                                                className="bg-green-700 border-2 border-black py-2 px-2 items-center mt-2"
                                                            >
                                                                <Text className="font-heading text-white text-[10px] text-center">
                                                                    INTRODU TRANZACȚIA TAXATĂ / REVERSATĂ
                                                                </Text>
                                                            </Pressable>
                                                        </View>
                                                    )}
                                                </View>
                                            )}
                                        </ComicCard>
                                    ))}
                                    {billingTotal > paymentAttempts.length && (
                                        <Text className="font-comic text-xs text-center text-gray-500">
                                            Sunt afișate cele mai noi {paymentAttempts.length} din {billingTotal}.
                                        </Text>
                                    )}
                                </View>
                            )}
                        </View>

                        <ComicCard offset={6} className="p-5">
                            <View className="flex-row justify-between items-start gap-3 mb-3">
                                <View className="flex-1">
                                    <Text className="font-heading text-xl">COADA DE E-MAILURI</Text>
                                    <Text className="font-comic text-xs text-gray-600 mt-1">
                                        Mesaje tranzacționale persistente. Reluarea este permisă numai pentru RETRY și DEAD.
                                    </Text>
                                </View>
                                <Pressable
                                    disabled={busyAction === 'email-outbox-run'}
                                    onPress={confirmRunEmailOutbox}
                                    className="bg-super-blue border-2 border-black px-3 py-2 items-center"
                                >
                                    {busyAction === 'email-outbox-run'
                                        ? <ActivityIndicator color="white" />
                                        : <Text className="font-heading text-white text-[10px]">PROCESEAZĂ</Text>}
                                </Pressable>
                            </View>
                            <View className="flex-row flex-wrap gap-2 mb-3">
                                {['PENDING', 'RETRY', 'DEAD', 'SENT'].map((status) => (
                                    <AdminStat
                                        key={`email:${status}`}
                                        label={status}
                                        value={emailOutbox.filter((item) => item.status === status).length}
                                    />
                                ))}
                            </View>
                            {emailOutbox.length === 0 ? (
                                <EmptyAdminState text="Coada de e-mailuri este goală." />
                            ) : (
                                <View className="gap-2">
                                    {emailOutbox.slice(0, 20).map((item) => (
                                        <View key={item.id} className="bg-white border-2 border-black p-3">
                                            <View className="flex-row justify-between items-start gap-2">
                                                <View className="flex-1">
                                                    <Text className="font-mono text-[10px]" numberOfLines={1}>{item.dedupeKey}</Text>
                                                    <Text className="font-comic text-[10px] text-gray-500 mt-1">
                                                        Creat {formatAdminDate(item.createdAt)} · încercări {item.attempts}
                                                    </Text>
                                                </View>
                                                <AdminStatusBadge status={item.status} />
                                            </View>
                                            {item.lastError ? (
                                                <Text className="font-comic text-[10px] text-red-700 mt-2" numberOfLines={3}>
                                                    {item.lastError}
                                                </Text>
                                            ) : null}
                                            {(item.status === 'RETRY' || item.status === 'DEAD') && (
                                                <Pressable
                                                    disabled={busyAction === `email-retry:${item.id}`}
                                                    onPress={() => confirmRetryEmail(item)}
                                                    className="self-start bg-amber-600 border-2 border-black px-3 py-2 mt-2"
                                                >
                                                    {busyAction === `email-retry:${item.id}`
                                                        ? <ActivityIndicator color="white" />
                                                        : <Text className="font-heading text-white text-[10px]">REPROGRAMEAZĂ</Text>}
                                                </Pressable>
                                            )}
                                        </View>
                                    ))}
                                    {emailOutbox.length > 20 && (
                                        <Text className="font-comic text-xs text-center text-gray-500">
                                            Sunt afișate cele mai noi 20 din {emailOutbox.length}.
                                        </Text>
                                    )}
                                </View>
                            )}
                        </ComicCard>
                    </View>
                )}

                {/* SETTINGS */}
                {tab === 'SETTINGS' && (
                    <ComicCard offset={6} className="p-5">
                        <Text className="font-heading text-lg mb-3">CATEGORII SERVICII</Text>
                        <View className="flex-row gap-2 mb-4">
                            <TextInput
                                className="flex-1 border-2 border-black p-2 font-comic bg-white"
                                placeholder="Categorie nouă..."
                                placeholderTextColor="#9ca3af"
                                value={newCat}
                                onChangeText={setNewCat}
                            />
                            <Pressable onPress={addCategory} className="bg-super-blue px-4 justify-center border-2 border-black">
                                <Text className="text-white font-heading">+</Text>
                            </Pressable>
                        </View>
                        <View className="flex-row flex-wrap gap-2">
                            {categories.map((c) => (
                                <Pressable key={c} onPress={() => removeCategory(c)} className="bg-gray-100 border-2 border-black px-3 py-1 flex-row items-center gap-2">
                                    <Text className="font-comic text-sm">{c}</Text>
                                    <Text className="text-red-600 font-bold">✕</Text>
                                </Pressable>
                            ))}
                        </View>
                        <Text className="font-comic text-xs text-gray-400 mt-3">Apasă pe o categorie pentru a o șterge.</Text>
                    </ComicCard>
                )}
            </ScrollView>

            {/* HERO MODAL */}
            <Modal visible={showModal} animationType="slide" onRequestClose={() => setShowModal(false)}>
                <View className="flex-1 bg-gray-100">
                    <TopBar />
                    <View className="bg-super-red border-b-4 border-black flex-row justify-between items-center px-4 py-3">
                        <Text className="font-heading text-white text-lg">{modalMode === 'ADD' ? 'ADAUGĂ EROU' : 'EDITEAZĂ EROU'}</Text>
                        <Pressable onPress={() => setShowModal(false)}><Text className="text-white font-bold text-xl">✕</Text></Pressable>
                    </View>
                    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
                        <ModalField label="Alias *" value={form.alias} onChangeText={(t: string) => setForm({ ...form, alias: t })} />
                        <ModalField label="Nume Real" value={form.realName} onChangeText={(t: string) => setForm({ ...form, realName: t })} />
                        <ModalField label="Username *" value={form.username} autoCapitalize="none" onChangeText={(t: string) => setForm({ ...form, username: t })} />
                        <ModalField label={modalMode === 'EDIT' ? 'Parolă (lasă gol = neschimbat)' : 'Parolă'} value={form.password} onChangeText={(t: string) => setForm({ ...form, password: t })} />
                        <ModalField label="Categorie" value={form.category} onChangeText={(t: string) => setForm({ ...form, category: t })} />
                        <ModalField label="Descriere" value={form.description} multiline onChangeText={(t: string) => setForm({ ...form, description: t })} />
                        <View className="flex-row gap-3">
                            <View className="flex-1"><ModalField label="Tarif/h" value={form.hourlyRate} keyboardType="number-pad" onChangeText={(t: string) => setForm({ ...form, hourlyRate: t })} /></View>
                            <View className="flex-1"><ModalField label="Trust Factor" value={form.trustFactor} keyboardType="number-pad" onChangeText={(t: string) => setForm({ ...form, trustFactor: t })} /></View>
                        </View>
                        <ModalField label="Email" value={form.email} autoCapitalize="none" keyboardType="email-address" onChangeText={(t: string) => setForm({ ...form, email: t })} />
                        <ModalField label="Telefon" value={form.phone} keyboardType="phone-pad" onChangeText={(t: string) => setForm({ ...form, phone: t })} />
                        <ModalField label="Locație" value={form.location} onChangeText={(t: string) => setForm({ ...form, location: t })} />

                        {/* Media */}
                        <Text className="font-bold text-xs uppercase mb-1 mt-2">Avatar</Text>
                        <View className="flex-row items-center gap-3 mb-3">
                            <Pressable onPress={() => pickMedia('avatarUrl')} className="w-20 h-20 border-2 border-dashed border-black bg-white items-center justify-center overflow-hidden">
                                {form.avatarUrl ? <Image source={{ uri: form.avatarUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Text className="text-xs text-gray-500">+ Poză</Text>}
                            </Pressable>
                            <Pressable onPress={() => pickMedia('videoUrl')} className="px-4 py-3 border-2 border-black bg-white">
                                <Text className="font-comic text-sm">{form.videoUrl ? '✅ Video' : '+ Video'}</Text>
                            </Pressable>
                            {uploading && <ActivityIndicator color="#E03A4E" />}
                        </View>

                        {/* Arie */}
                        <Text className="font-bold text-xs uppercase mb-1">Arie de acoperire</Text>
                        <View className="border-2 border-black bg-white p-1 mb-4">
                            <RomaniaMap value={form.actionAreas} onToggle={toggleArea} />
                        </View>

                        {saving ? (
                            <ActivityIndicator size="large" color="#E03A4E" />
                        ) : (
                            <ComicButton label="SALVEAZĂ EROUL" color="bg-green-600" onPress={saveHero} className="py-4" textClassName="text-xl" />
                        )}
                        {modalMode === 'EDIT' && (
                            <Pressable onPress={removeHero} className="mt-4 items-center">
                                <Text className="text-red-600 font-bold underline">🗑️ Șterge eroul</Text>
                            </Pressable>
                        )}
                    </ScrollView>
                </View>
            </Modal>

            {/* EVIDENCE MODAL */}
            <Modal visible={!!evidence} animationType="fade" transparent onRequestClose={() => setEvidence(null)}>
                <View className="flex-1 bg-black/90 justify-center p-4">
                    <ComicCard offset={6} className="overflow-hidden">
                        <View className="bg-black p-3 flex-row justify-between items-center">
                            <Text className="font-heading text-white">PROBE: {evidence?.clientName}</Text>
                            <Pressable onPress={() => setEvidence(null)}><Text className="text-white font-bold text-xl">✕</Text></Pressable>
                        </View>
                        <ScrollView contentContainerStyle={{ padding: 12 }} style={{ maxHeight: 460 }}>
                            <Text className="font-bold text-xs uppercase mb-1">Înainte</Text>
                            {evidence?.photoBefore ? (
                                <Image source={{ uri: evidence.photoBefore }} style={{ width: '100%', height: 200 }} contentFit="contain" />
                            ) : <Text className="font-comic text-gray-400 mb-2">— fără poză —</Text>}
                            <Text className="font-bold text-xs uppercase mb-1 mt-3">După</Text>
                            {evidence?.photoAfter ? (
                                <Image source={{ uri: evidence.photoAfter }} style={{ width: '100%', height: 200 }} contentFit="contain" />
                            ) : <Text className="font-comic text-gray-400">— fără poză —</Text>}
                        </ScrollView>
                    </ComicCard>
                </View>
            </Modal>

            {/* Confirmare manuală doar după răspunsul MANUAL_NETOPIA_LOOKUP_REQUIRED */}
            <Modal
                visible={!!notChargedModal}
                animationType="fade"
                transparent
                onRequestClose={() => {
                    if (!busyAction?.startsWith('not-charged:')) setNotChargedModal(null);
                }}
            >
                <View className="flex-1 bg-black/90 justify-center p-4">
                    <ComicCard offset={6} className="overflow-hidden">
                        <View className="bg-red-700 p-3">
                            <Text className="font-heading text-white text-center">CONFIRMARE OPERAȚIONALĂ</Text>
                        </View>
                        <View className="p-5">
                            <Text className="font-bold text-red-700 text-base mb-2">
                                Confirmă numai după verificarea directă în dashboardul NETOPIA.
                            </Text>
                            <Text className="font-comic text-sm text-gray-700 mb-3">
                                Declar că am căutat ordinul pentru {notChargedModal?.heroAlias} și am verificat că nu există nicio taxare. Acțiunea îl va închide ca FAILED/PAST_DUE, nu ca SETTLED, și nu va porni automat o taxare nouă.
                            </Text>
                            <Text className="font-bold text-xs uppercase mb-1">Order ID de verificat</Text>
                            <Text selectable className="font-mono font-bold text-xs bg-amber-100 border-2 border-amber-500 p-3 mb-3">
                                {notChargedModal?.orderId}
                            </Text>
                            <Text className="font-bold text-xs uppercase mb-1">Scrie exact order ID-ul</Text>
                            <TextInput
                                className="border-2 border-black bg-white p-3 font-mono mb-2"
                                autoCapitalize="none"
                                autoCorrect={false}
                                value={typedOrderId}
                                onChangeText={setTypedOrderId}
                                placeholder="Order ID"
                                placeholderTextColor="#9ca3af"
                            />
                            <Text className={`font-comic text-xs mb-4 ${typedOrderId.trim() === notChargedModal?.orderId ? 'text-green-700' : 'text-red-600'}`}>
                                {typedOrderId.trim() === notChargedModal?.orderId ? '✓ Order ID confirmat exact' : 'Order ID-ul trebuie să coincidă exact.'}
                            </Text>
                            <Pressable
                                disabled={
                                    typedOrderId.trim() !== notChargedModal?.orderId ||
                                    busyAction === `not-charged:${notChargedModal?.attemptId}`
                                }
                                onPress={resolvePaymentNotCharged}
                                className={`border-2 border-black py-3 items-center ${
                                    typedOrderId.trim() === notChargedModal?.orderId ? 'bg-red-700' : 'bg-gray-300'
                                }`}
                            >
                                {busyAction === `not-charged:${notChargedModal?.attemptId}`
                                    ? <ActivityIndicator color="white" />
                                    : <Text className="font-heading text-white text-xs text-center px-2">CONFIRM VERIFICAT: NU A FOST TAXAT</Text>}
                            </Pressable>
                            <Pressable
                                disabled={busyAction === `not-charged:${notChargedModal?.attemptId}`}
                                onPress={() => { setNotChargedModal(null); setTypedOrderId(''); }}
                                className="items-center py-3 mt-1"
                            >
                                <Text className="font-bold text-gray-600">ANULEAZĂ, NU AM VERIFICAT</Text>
                            </Pressable>
                        </View>
                    </ComicCard>
                </View>
            </Modal>

            {/* Asocierea unei tranzacții taxate cere doi identificatori și o confirmare suplimentară. */}
            <Modal
                visible={!!chargedModal}
                animationType="fade"
                transparent
                onRequestClose={() => {
                    if (!busyAction?.startsWith('charged:')) setChargedModal(null);
                }}
            >
                <View className="flex-1 bg-black/90 justify-center p-4">
                    <ComicCard offset={6} className="overflow-hidden">
                        <View className="bg-green-700 p-3">
                            <Text className="font-heading text-white text-center">ASOCIAZĂ TRANZACȚIA NETOPIA</Text>
                        </View>
                        <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled" style={{ maxHeight: 640 }}>
                            <Text className="font-bold text-green-800 text-base mb-2">
                                Folosește numai datele copiate direct din dashboardul NETOPIA.
                            </Text>
                            <Text className="font-comic text-sm text-gray-700 mb-3">
                                Pentru {chargedModal?.heroAlias}, serverul va interoga din nou NETOPIA. Plata va fi soluționată doar dacă furnizorul confirmă o stare finală taxată sau reversată.
                            </Text>
                            <Text className="font-bold text-xs uppercase mb-1">Order ID de verificat</Text>
                            <Text selectable className="font-mono font-bold text-xs bg-amber-100 border-2 border-amber-500 p-3 mb-3">
                                {chargedModal?.orderId}
                            </Text>
                            <Text className="font-bold text-xs uppercase mb-1">Scrie exact order ID-ul</Text>
                            <TextInput
                                className="border-2 border-black bg-white p-3 font-mono mb-2"
                                autoCapitalize="none"
                                autoCorrect={false}
                                value={typedChargedOrderId}
                                onChangeText={setTypedChargedOrderId}
                                placeholder="Order ID"
                                placeholderTextColor="#9ca3af"
                            />
                            <Text className={`font-comic text-xs mb-3 ${typedChargedOrderId.trim() === chargedModal?.orderId ? 'text-green-700' : 'text-red-600'}`}>
                                {typedChargedOrderId.trim() === chargedModal?.orderId ? '✓ Order ID confirmat exact' : 'Order ID-ul trebuie să coincidă exact.'}
                            </Text>
                            <Text className="font-bold text-xs uppercase mb-1">ntpId din NETOPIA</Text>
                            <TextInput
                                className="border-2 border-black bg-white p-3 font-mono mb-2"
                                autoCapitalize="none"
                                autoCorrect={false}
                                value={typedNtpId}
                                onChangeText={setTypedNtpId}
                                placeholder="ntpId obligatoriu"
                                placeholderTextColor="#9ca3af"
                            />
                            <Text className={`font-comic text-xs mb-4 ${typedNtpId.trim().length >= 3 ? 'text-green-700' : 'text-red-600'}`}>
                                {typedNtpId.trim().length >= 3 ? '✓ ntpId introdus' : 'Copiază ntpId-ul tranzacției din NETOPIA.'}
                            </Text>
                            <Pressable
                                disabled={
                                    typedChargedOrderId.trim() !== chargedModal?.orderId ||
                                    typedNtpId.trim().length < 3 ||
                                    busyAction === `charged:${chargedModal?.attemptId}`
                                }
                                onPress={confirmPaymentCharged}
                                className={`border-2 border-black py-3 items-center ${
                                    typedChargedOrderId.trim() === chargedModal?.orderId && typedNtpId.trim().length >= 3
                                        ? 'bg-green-700'
                                        : 'bg-gray-300'
                                }`}
                            >
                                {busyAction === `charged:${chargedModal?.attemptId}`
                                    ? <ActivityIndicator color="white" />
                                    : <Text className="font-heading text-white text-xs text-center px-2">CONTINUĂ LA CONFIRMAREA FINALĂ</Text>}
                            </Pressable>
                            <Pressable
                                disabled={busyAction === `charged:${chargedModal?.attemptId}`}
                                onPress={() => {
                                    setChargedModal(null);
                                    setTypedChargedOrderId('');
                                    setTypedNtpId('');
                                }}
                                className="items-center py-3 mt-1"
                            >
                                <Text className="font-bold text-gray-600">ANULEAZĂ, NU AM VERIFICAT</Text>
                            </Pressable>
                        </ScrollView>
                    </ComicCard>
                </View>
            </Modal>
        </View>
    );
}

function ModalField({ label, ...rest }: any) {
    return (
        <View className="mb-3">
            <Text className="font-bold text-xs uppercase mb-1">{label}</Text>
            <TextInput
                className="border-2 border-black p-2 font-comic bg-white"
                placeholderTextColor="#9ca3af"
                style={rest.multiline ? { minHeight: 70, textAlignVertical: 'top' } : undefined}
                {...rest}
            />
        </View>
    );
}

function AdminNumberField({
    label,
    hint,
    suffix,
    value,
    onChangeText,
}: {
    label: string;
    hint: string;
    suffix?: string;
    value: string;
    onChangeText: (value: string) => void;
}) {
    return (
        <View className="mb-3">
            <Text className="font-bold text-[10px] uppercase mb-1">{label}</Text>
            <View className="flex-row items-center border-2 border-black bg-white">
                <TextInput
                    className="flex-1 p-2 font-comic"
                    keyboardType="decimal-pad"
                    value={value}
                    onChangeText={onChangeText}
                    placeholderTextColor="#9ca3af"
                />
                {suffix ? <Text className="font-bold pr-3">{suffix}</Text> : null}
            </View>
            <Text className="font-comic text-[9px] text-gray-400 mt-1">{hint}</Text>
        </View>
    );
}

function AdminStat({ label, value, wide = false }: { label: string; value: string | number; wide?: boolean }) {
    return (
        <View className={`bg-white border-2 border-black p-3 ${wide ? 'min-w-[46%] flex-grow' : 'flex-1'}`}>
            <Text className="font-heading text-lg" numberOfLines={1}>{value}</Text>
            <Text className="font-comic text-[9px] uppercase text-gray-500" numberOfLines={2}>{label}</Text>
        </View>
    );
}

function EmptyAdminState({ text }: { text: string }) {
    return (
        <View className="bg-white border-2 border-dashed border-gray-400 p-5">
            <Text className="font-comic text-gray-500 text-center">{text}</Text>
        </View>
    );
}

function AdminStatusBadge({ status }: { status: string }) {
    const normalized = String(status || 'UNKNOWN').toUpperCase();
    const backgroundColor =
        ['ACTIVE', 'SETTLED', 'QUALIFIED', 'PAID', 'APPROVED', 'SENT'].includes(normalized) ? '#16a34a' :
        ['FAILED', 'SUSPENDED', 'REVERSED', 'CANCELLED', 'DEAD'].includes(normalized) ? '#dc2626' :
        ['PENDING', 'ACCRUED', 'PAST_DUE', 'RETRY'].includes(normalized) ? '#d97706' : '#334155';
    return (
        <View className="border border-black px-2 py-1" style={{ backgroundColor }}>
            <Text className="font-bold text-white text-[9px]">{normalized}</Text>
        </View>
    );
}

function billingGroupCount(group: { _count: number | { _all?: number } }) {
    return typeof group._count === 'number' ? group._count : group._count?._all || 0;
}

function formatBani(value: number, currency = 'RON') {
    const amount = Number.isFinite(value) ? value / 100 : 0;
    return `${amount.toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function formatAdminDate(value: string) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('ro-RO');
}

function lastFour(value?: string | null) {
    const normalized = String(value || '').replace(/\s/g, '');
    return normalized.slice(-4) || '••••';
}
