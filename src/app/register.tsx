import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../components/ui/Screen';
import { Header } from '../components/ui/Header';
import { Icon } from '../components/ui/Icon';
import { Card, Chip } from '../components/ui/Base';
import { FieldLabel, Input } from '../components/ui/Form';
import { ComicButton } from '../components/ui/Comic';
import { categoryIcon } from '../components/ui/Icon';
import { API_URL } from '../services/dataService';
import { JobCategory } from '../types';
import { isValidEmail, isValidPhoneRo } from '../utils/validation';
import { notifySuccess, notifyError } from '../utils/haptics';
import { colors, radius } from '../theme/tokens';

const CATEGORIES = Object.values(JobCategory);

type Errors = Partial<Record<'name' | 'phone' | 'email' | 'category', string>>;

export default function Register() {
    const [form, setForm] = useState({ name: '', phone: '', email: '', message: '', category: CATEGORIES[0] as string });
    const [isCustom, setIsCustom] = useState(false);
    const [errors, setErrors] = useState<Errors>({});
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);

    const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

    const validate = (): boolean => {
        const e: Errors = {};
        if (!form.name.trim()) e.name = 'Completează numele.';
        if (!isValidPhoneRo(form.phone)) e.phone = 'Număr invalid (ex: 07xxxxxxxx).';
        if (!isValidEmail(form.email)) e.email = 'Adresă de email invalidă.';
        if (!form.category.trim()) e.category = 'Alege sau scrie o specializare.';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    // Validare pe blur (UX: eroarea apare când părăsești câmpul, nu la fiecare tastă).
    const validateField = (field: 'name' | 'phone' | 'email') => {
        setErrors((prev) => {
            const e = { ...prev };
            if (field === 'name') {
                if (form.name.trim()) delete e.name;
                else e.name = 'Completează numele.';
            } else if (field === 'phone') {
                if (isValidPhoneRo(form.phone)) delete e.phone;
                else e.phone = 'Număr invalid (ex: 07xxxxxxxx).';
            } else if (field === 'email') {
                if (isValidEmail(form.email)) delete e.email;
                else e.email = 'Adresă de email invalidă.';
            }
            return e;
        });
    };

    const submit = async () => {
        if (!validate()) {
            notifyError();
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/apply-hero`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                notifySuccess();
                setSuccess(true);
            } else {
                notifyError();
                setErrors({ email: data.error || 'Ceva nu a mers bine. Încearcă din nou.' });
            }
        } catch {
            notifyError();
            setErrors({ email: 'Eroare de conexiune. Verifică internetul și încearcă din nou.' });
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <Screen>
                <Header title="Devino erou" back onBack={() => router.replace('/')} />
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 }}>
                    <View style={{ width: 96, height: 96, borderRadius: radius.pill, backgroundColor: 'rgba(31,164,99,0.12)', alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="check" size={56} color={colors.green} />
                    </View>
                    <Text className="font-heading uppercase" style={{ fontSize: 26, color: colors.ink, textAlign: 'center', marginTop: 20 }}>
                        Dosar înregistrat!
                    </Text>
                    <Text className="font-sans" style={{ fontSize: 15, color: colors.inkSoft, textAlign: 'center', marginTop: 10, lineHeight: 22, maxWidth: 320 }}>
                        Ți-am primit aplicația, <Text className="font-sans-bold" style={{ color: colors.ink }}>{form.name.split(' ')[0] || 'erou'}</Text>. Verifică-ți emailul. Îți trimitem pașii pentru activarea profilului public.
                    </Text>
                    <View style={{ marginTop: 28, alignSelf: 'stretch', maxWidth: 320, width: '100%' }}>
                        <ComicButton label="Înapoi la aplicație" icon="tab-home-on" onPress={() => router.replace('/')} />
                    </View>
                </View>
            </Screen>
        );
    }

    return (
        <Screen>
            <Header title="Devino erou" back onBack={() => router.back()} />
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 44 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                    {/* Intro */}
                    <Text className="font-heading uppercase" style={{ fontSize: 28, color: colors.ink, lineHeight: 32 }}>
                        Intră în <Text style={{ color: colors.red }}>echipă</Text>
                    </Text>
                    <Text className="font-sans" style={{ fontSize: 15, color: colors.inkSoft, marginTop: 8, lineHeight: 22 }}>
                        Completează dosarul. Te contactăm, îți activăm profilul public și primești misiuni din zona ta.
                    </Text>

                    {/* Pași — workflow clar */}
                    <View style={{ marginTop: 18, marginBottom: 24, gap: 10 }}>
                        <Step n={1} title="Trimiți dosarul" desc="Date de contact + specializare." />
                        <Step n={2} title="Te contactăm" desc="Verificăm și îți activăm contul de erou." />
                        <Step n={3} title="Profil + abonament" desc="Îți completezi profilul; abonament 25 RON/lună." />
                        <Step n={4} title="Primești misiuni" desc="Clienții din zona ta te cheamă direct." last />
                    </View>

                    {/* Date candidat */}
                    <Card padded style={{ marginBottom: 16 }}>
                        <SectionTitle text="Date candidat" />
                        <FieldLabel text="Nume și prenume" required />
                        <Input placeholder="Ex: Popescu Ion" textContentType="name" autoComplete="name" value={form.name} onChangeText={(t) => set({ name: t })} onBlur={() => validateField('name')} error={errors.name} />
                        <FieldLabel text="Telefon" required />
                        <Input placeholder="07xxxxxxxx" keyboardType="phone-pad" textContentType="telephoneNumber" autoComplete="tel" value={form.phone} onChangeText={(t) => set({ phone: t })} onBlur={() => validateField('phone')} error={errors.phone} />
                        <FieldLabel text="Email" required />
                        <Input placeholder="email@exemplu.ro" keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" autoComplete="email" value={form.email} onChangeText={(t) => set({ email: t })} onBlur={() => validateField('email')} error={errors.email} containerStyle={{ marginBottom: 0 }} />
                    </Card>

                    {/* Specializare */}
                    <Card padded style={{ marginBottom: 16 }}>
                        <SectionTitle text="Specializare" />
                        <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                            {CATEGORIES.map((cat) => (
                                <Chip
                                    key={cat}
                                    label={cat}
                                    icon={categoryIcon(cat)}
                                    active={!isCustom && form.category === cat}
                                    activeBg={colors.red}
                                    onPress={() => {
                                        setIsCustom(false);
                                        set({ category: cat });
                                        setErrors((e) => ({ ...e, category: undefined }));
                                    }}
                                />
                            ))}
                            <Chip
                                label="Alta"
                                icon="add"
                                active={isCustom}
                                activeBg={colors.navy}
                                onPress={() => {
                                    setIsCustom(true);
                                    set({ category: '' });
                                }}
                            />
                        </View>
                        {isCustom && (
                            <View style={{ marginTop: 12 }}>
                                <FieldLabel text="Scrie specializarea ta" />
                                <Input autoFocus placeholder="Ex: Expert panouri solare" value={form.category} onChangeText={(t) => set({ category: t })} error={errors.category} containerStyle={{ marginBottom: 0 }} />
                            </View>
                        )}
                        {!isCustom && errors.category ? (
                            <Text className="font-sans" style={{ fontSize: 12, color: colors.red, marginTop: 8 }}>{errors.category}</Text>
                        ) : null}
                    </Card>

                    {/* Motivație */}
                    <Card padded style={{ marginBottom: 22 }}>
                        <SectionTitle text="Mesaj (opțional)" />
                        <Input
                            multiline
                            placeholder="De ce vrei să fii erou Superfix? Spune-ne pe scurt despre experiența ta..."
                            value={form.message}
                            onChangeText={(t) => set({ message: t })}
                            containerStyle={{ marginBottom: 0 }}
                        />
                    </Card>

                    {loading ? (
                        <ActivityIndicator size="large" color={colors.red} style={{ marginVertical: 8 }} />
                    ) : (
                        <ComicButton label="Trimite dosarul" icon="send" onPress={submit} />
                    )}

                    <Text className="font-sans" style={{ fontSize: 12, color: colors.inkSoft, textAlign: 'center', marginTop: 14, lineHeight: 18 }}>
                        Prin trimitere ești de acord cu Termenii și prelucrarea datelor pentru a fi contactat.
                    </Text>
                </ScrollView>
            </KeyboardAvoidingView>
        </Screen>
    );
}

function SectionTitle({ text }: { text: string }) {
    return (
        <Text className="font-heading uppercase" style={{ fontSize: 16, color: colors.ink, letterSpacing: 0.3, marginBottom: 14 }}>{text}</Text>
    );
}

function Step({ n, title, desc, last }: { n: number; title: string; desc: string; last?: boolean }) {
    return (
        <View className="flex-row" style={{ gap: 12 }}>
            <View style={{ alignItems: 'center' }}>
                <View style={{ width: 28, height: 28, borderRadius: radius.pill, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' }}>
                    <Text className="font-heading" style={{ fontSize: 14, color: '#fff' }}>{n}</Text>
                </View>
                {!last && <View style={{ width: 2, flex: 1, backgroundColor: colors.hairline, marginTop: 2 }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 4 }}>
                <Text className="font-sans-bold" style={{ fontSize: 14.5, color: colors.ink }}>{title}</Text>
                <Text className="font-sans" style={{ fontSize: 13, color: colors.inkSoft, marginTop: 1 }}>{desc}</Text>
            </View>
        </View>
    );
}
