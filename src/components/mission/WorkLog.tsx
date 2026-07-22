import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Platform, Alert, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/Press';
import { ImageViewer } from '../ui/ImageViewer';
import {
  getDossier,
  addNote,
  removeNote,
  addMedia,
  removeMedia,
  MissionDossier,
} from '../../services/missionDossier';
import { sendMessage } from '../../services/chat';
import { upsertConversation, recordOutgoing } from '../../services/conversations';
import { showActionSheet } from '../../utils/actionSheet';
import { timeLabel } from '../../utils/time';
import { notifyError, tapLight } from '../../utils/haptics';
import { colors, radius } from '../../theme/tokens';

/**
 * WorkLog — „jurnalul lucrării" (dosarul misiunii), reproiectat (S5).
 * Notițe = timeline cronologic cu timestamp (stil jurnal/WhatsApp). Statusurile rapide (chips,
 * în ordinea firească a lucrării) intră în jurnal ȘI se trimit ca mesaj în conversația misiunii —
 * clientul vede pașii („am ajuns", „diagnostic făcut"...) când chatul trece pe backend (S7 Faza B).
 * Poze = grilă de thumbnails cu viewer full-screen (swipe). Dosar LOCAL pe device deocamdată.
 */

// Ordinea firească a unei lucrări — rând orizontal scrollabil, nu wrap dezordonat.
const QUICK_STATUSES = [
  'Am ajuns la client',
  'Diagnostic făcut',
  'Aștept piese',
  'Aștept aprobarea clientului',
  'Reiau lucrarea',
  'Lucrare terminată',
];

export function WorkLog({
  missionId,
  clientName,
  clientPhone,
}: {
  missionId: string;
  clientName?: string;
  clientPhone?: string;
}) {
  const [dossier, setDossier] = useState<MissionDossier>({ notes: [], media: [] });
  const [note, setNote] = useState('');
  const [viewer, setViewer] = useState<{ open: boolean; index: number }>({ open: false, index: 0 });

  useEffect(() => {
    getDossier(missionId).then(setDossier);
  }, [missionId]);

  // Timeline cronologic (vechi → nou), robust la ordinea din storage.
  const notes = useMemo(
    () => [...dossier.notes].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)),
    [dossier.notes]
  );
  const photos = useMemo(() => dossier.media.filter((m) => m.kind === 'photo'), [dossier.media]);
  const photoUris = useMemo(() => photos.map((p) => p.uri), [photos]);

  // Notiță privată — doar în jurnalul eroului.
  const pushNote = async (text: string) => {
    const t = text.trim();
    if (!t) return;
    tapLight();
    setDossier(await addNote(missionId, t));
  };

  const submitNote = async () => {
    const t = note.trim();
    if (!t) return;
    setNote('');
    await pushNote(t);
  };

  // Status rapid — intră în jurnal ȘI pleacă în conversația misiunii (îl vede clientul).
  const pushStatus = async (text: string) => {
    await pushNote(text);
    const convId = `mission:${missionId}`;
    try {
      await upsertConversation({ id: convId, name: clientName || 'Client', phone: clientPhone, requestId: missionId });
      await sendMessage(convId, text);
      await recordOutgoing(convId, text);
    } catch {
      notifyError();
      Alert.alert(
        'Status nesincronizat',
        'L-am păstrat în jurnal, dar mesajul nu a ajuns la client. Verifică internetul și încearcă din nou.'
      );
    }
  };

  const confirmRemoveNote = (id: string) =>
    showActionSheet({
      title: 'Șterge notița?',
      message: 'Notița dispare din jurnal.',
      actions: [{ label: 'Șterge notița', destructive: true, onPress: async () => setDossier(await removeNote(missionId, id)) }],
    });

  const pickPhoto = async (source: 'camera' | 'gallery') => {
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Cameră', 'Permite accesul la cameră din Setări ca să faci poze la lucrare.');
          return;
        }
      }
      const res =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
          : await ImagePicker.launchImageLibraryAsync({ quality: 0.7, mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 6 });
      if (res.canceled) return;
      let next = dossier;
      for (const asset of res.assets ?? []) {
        next = await addMedia(missionId, { kind: 'photo', uri: asset.uri });
      }
      setDossier(next);
    } catch {
      notifyError();
      Alert.alert('Eroare', 'Nu am putut adăuga poza. Încearcă din nou.');
    }
  };

  const addPhoto = () =>
    showActionSheet({
      title: 'Adaugă poză la lucrare',
      actions: [
        { label: 'Fă o poză', onPress: () => pickPhoto('camera') },
        { label: 'Alege din galerie', onPress: () => pickPhoto('gallery') },
      ],
    });

  const deleteCurrentPhoto = async (idx: number) => {
    const target = photos[idx];
    if (!target) return;
    const next = await removeMedia(missionId, target.id);
    setDossier(next);
    const remaining = next.media.filter((m) => m.kind === 'photo').length;
    if (remaining === 0) setViewer({ open: false, index: 0 });
    else setViewer((v) => ({ open: true, index: Math.min(v.index, remaining - 1) }));
  };

  return (
    <View>
      {/* Compozitor notiță */}
      <View className="flex-row items-end" style={{ gap: 8 }}>
        <View style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: Platform.OS === 'ios' ? 10 : 4 }}>
          <TextInput
            placeholder="Scrie ce ai făcut, ce ai constatat…"
            placeholderTextColor={colors.muted}
            className="font-sans"
            style={{ fontSize: 14, color: colors.ink, maxHeight: 110, minHeight: 22 }}
            value={note}
            onChangeText={setNote}
            multiline
          />
        </View>
        <PressableScale onPress={submitNote} disabled={!note.trim()} haptic accessibilityLabel="Adaugă în jurnal">
          <View style={{ width: 46, height: 46, borderRadius: radius.md, backgroundColor: note.trim() ? colors.navy : colors.line, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="send" size={19} color="#fff" />
          </View>
        </PressableScale>
      </View>

      {/* Statusuri rapide — un singur rând orizontal, în ordinea firească a lucrării */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginTop: 12, marginHorizontal: -16 }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
      >
        {QUICK_STATUSES.map((q) => (
          <PressableScale key={q} onPress={() => pushStatus(q)} haptic={false} accessibilityLabel={`Trimite status: ${q}`}>
            <View className="flex-row items-center" style={{ gap: 6, height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}>
              <Icon name="send" size={12} color={colors.navy} />
              <Text className="font-sans-bold" style={{ fontSize: 12.5, color: colors.navy }}>{q}</Text>
            </View>
          </PressableScale>
        ))}
      </ScrollView>
      <Text className="font-sans" style={{ fontSize: 11.5, color: colors.muted, marginTop: 7 }}>
        Statusurile rapide ajung și la client, în conversație. Notițele scrise rămân doar la tine.
      </Text>

      {/* Timeline notițe */}
      {notes.length > 0 && (
        <View style={{ marginTop: 16 }}>
          {notes.map((n, i) => (
            <View key={n.id} className="flex-row" style={{ gap: 12 }}>
              {/* Rail timeline: punct + linie de legătură */}
              <View style={{ width: 12, alignItems: 'center' }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.navy, marginTop: 4 }} />
                {i < notes.length - 1 && <View style={{ flex: 1, width: 2, backgroundColor: colors.hairline, marginTop: 2 }} />}
              </View>
              <View style={{ flex: 1, paddingBottom: i < notes.length - 1 ? 14 : 0 }}>
                <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                  <Text className="font-sans" style={{ fontSize: 14.5, color: colors.ink, lineHeight: 21, flex: 1 }}>{n.text}</Text>
                  <PressableScale onPress={() => confirmRemoveNote(n.id)} hitSlop={8} haptic={false} accessibilityLabel="Șterge notița">
                    <Icon name="trash" size={15} color={colors.muted} />
                  </PressableScale>
                </View>
                <View className="flex-row items-center" style={{ gap: 4, marginTop: 3 }}>
                  <Icon name="time" size={11} color={colors.muted} />
                  <Text className="font-sans" style={{ fontSize: 11, color: colors.muted }}>{timeLabel(n.createdAt)}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Poze */}
      <View className="flex-row items-center justify-between" style={{ marginTop: notes.length > 0 ? 20 : 16, marginBottom: 10 }}>
        <View className="flex-row items-center" style={{ gap: 6 }}>
          <Icon name="images" size={16} color={colors.inkSoft} />
          <Text className="font-sans-bold uppercase" style={{ fontSize: 11.5, color: colors.inkSoft, letterSpacing: 0.5 }}>Poze ({photos.length})</Text>
        </View>
        <PressableScale onPress={addPhoto} haptic accessibilityLabel="Adaugă poză">
          <View className="flex-row items-center" style={{ gap: 5, height: 34, paddingHorizontal: 13, borderRadius: radius.pill, backgroundColor: colors.navy }}>
            <Icon name="camera" size={15} color="#fff" />
            <Text className="font-sans-bold" style={{ fontSize: 12.5, color: '#fff' }}>Adaugă</Text>
          </View>
        </PressableScale>
      </View>

      {photos.length === 0 ? (
        <PressableScale onPress={addPhoto} haptic={false} accessibilityLabel="Adaugă prima poză">
          <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed', backgroundColor: colors.surfaceAlt, paddingVertical: 22, alignItems: 'center', gap: 6 }}>
            <Icon name="camera" size={24} color={colors.muted} />
            <Text className="font-sans" style={{ fontSize: 13, color: colors.inkSoft }}>Atinge ca să adaugi poze de la lucrare</Text>
          </View>
        </PressableScale>
      ) : (
        <View className="flex-row flex-wrap" style={{ gap: 8 }}>
          {photos.map((m, idx) => (
            <PressableScale key={m.id} onPress={() => setViewer({ open: true, index: idx })} haptic={false} scaleTo={0.96} accessibilityLabel={`Vezi poza ${idx + 1}`}>
              <View style={{ width: 96, height: 96, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line }}>
                <Image source={{ uri: m.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} />
                <View pointerEvents="none" style={{ position: 'absolute', bottom: 5, right: 5, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(11,15,22,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="expand" size={12} color="#fff" />
                </View>
              </View>
            </PressableScale>
          ))}
        </View>
      )}

      <ImageViewer
        visible={viewer.open}
        uris={photoUris}
        index={viewer.index}
        onClose={() => setViewer({ open: false, index: 0 })}
        onDelete={deleteCurrentPhoto}
      />
    </View>
  );
}
