import React, { useRef, useState } from 'react';
import { View, Text, Pressable, Modal } from 'react-native';
import { Image } from 'expo-image';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './ui/Icon';

interface CameraCaptureProps {
    visible: boolean;
    // Întoarce URI-ul local al pozei (fișier), nu base64 — se urcă apoi în storage.
    onCapture: (localUri: string) => void;
    onClose: () => void;
    label?: string;
}

export function CameraCapture({ visible, onCapture, onClose, label = 'Fă o poză' }: CameraCaptureProps) {
    const insets = useSafeAreaInsets();
    const cameraRef = useRef<CameraView>(null);
    const [permission, requestPermission] = useCameraPermissions();
    const [captured, setCaptured] = useState<string | null>(null);
    const [ready, setReady] = useState(false);

    const takePhoto = async () => {
        if (!cameraRef.current || !ready) return;
        const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
        if (photo?.uri) {
            setCaptured(photo.uri);
        }
    };

    const confirm = () => {
        if (captured) {
            onCapture(captured);
            setCaptured(null);
            onClose();
        }
    };

    const retake = () => setCaptured(null);

    return (
        <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
            <View className="flex-1 bg-black">
                {/* Header */}
                <View
                    className="bg-super-red border-b-4 border-white flex-row items-center justify-between px-4 py-3"
                    style={{ paddingTop: insets.top + 8 }}
                >
                    <Text className="text-white font-heading uppercase tracking-widest text-sm flex-1">{label}</Text>
                    <Pressable onPress={onClose} hitSlop={10}>
                        <Icon name="close" size={24} color="#fff" />
                    </Pressable>
                </View>

                {/* Permisiune */}
                {!permission ? (
                    <View className="flex-1 items-center justify-center">
                        <Text className="text-white font-comic">Se verifică permisiunile...</Text>
                    </View>
                ) : !permission.granted ? (
                    <View className="flex-1 items-center justify-center p-6">
                        <Text className="text-white font-comic text-center mb-4">
                            Avem nevoie de acces la cameră pentru a face poze la lucrări.
                        </Text>
                        <Pressable onPress={requestPermission} className="bg-comic-yellow border-2 border-black px-6 py-3">
                            <Text className="font-heading text-black">PERMITE CAMERA</Text>
                        </Pressable>
                    </View>
                ) : captured ? (
                    /* Preview */
                    <View className="flex-1">
                        <View className="flex-1">
                            <Image source={{ uri: captured }} style={{ flex: 1 }} contentFit="contain" />
                        </View>
                        <View className="bg-white border-t-4 border-black p-4" style={{ paddingBottom: insets.bottom + 12 }}>
                            <Text className="text-center font-comic text-sm mb-3 font-bold text-gray-700">Este clară?</Text>
                            <View className="flex-row gap-4">
                                <Pressable onPress={retake} className="flex-1 bg-comic-yellow border-2 border-black py-3 flex-row items-center justify-center gap-2">
                                    <Icon name="refresh" size={18} color="#000" />
                                    <Text className="font-heading uppercase">Refă</Text>
                                </Pressable>
                                <Pressable onPress={confirm} className="flex-1 bg-green-500 border-2 border-black py-3 flex-row items-center justify-center gap-2">
                                    <Icon name="check" size={18} color="#fff" />
                                    <Text className="font-heading text-white uppercase">Trimite</Text>
                                </Pressable>
                            </View>
                        </View>
                    </View>
                ) : (
                    /* Live camera */
                    <View className="flex-1">
                        <CameraView
                            ref={cameraRef}
                            facing="back"
                            style={{ flex: 1 }}
                            onCameraReady={() => setReady(true)}
                        />
                        <View
                            className="absolute left-0 right-0 items-center"
                            style={{ bottom: insets.bottom + 24 }}
                        >
                            <Pressable
                                onPress={takePhoto}
                                className="w-20 h-20 rounded-full bg-white border-4 border-gray-300 items-center justify-center"
                            >
                                <View className="w-16 h-16 bg-super-red rounded-full border-2 border-black" />
                            </Pressable>
                        </View>
                    </View>
                )}
            </View>
        </Modal>
    );
}
