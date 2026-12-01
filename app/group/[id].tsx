import { BricolageGrotesque_700Bold, useFonts } from '@expo-google-fonts/bricolage-grotesque';
import { Onest_400Regular, Onest_500Medium } from '@expo-google-fonts/onest';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Dimensions, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { listGroupPhotos, uploadPhoto, type Photo } from '../../services/photos';

const GAP = 6;
const COLS = 3;
const SIZE = (Dimensions.get('window').width - 28 * 2 - GAP * (COLS - 1)) / COLS;

export default function GroupScreen() {
  const router = useRouter();
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [uploading, setUploading] = useState(false);

  const [fontsLoaded] = useFonts({ BricolageGrotesque_700Bold, Onest_400Regular, Onest_500Medium });

  const loadPhotos = useCallback(async () => {
    if (!id) return;
    setPhotos(await listGroupPhotos(id));
  }, [id]);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  async function handlePick() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.[0]) return;

    setUploading(true);
    const asset = result.assets[0];
    const { error } = await uploadPhoto(id!, { uri: asset.uri, mimeType: asset.mimeType });
    setUploading(false);

    if (error) {
      Alert.alert('Yüklenemedi', error);
      return;
    }
    loadPhotos();
  }

  if (!fontsLoaded) return <View style={styles.container} />;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <LinearGradient colors={['#0f0a1a', '#1a0f2a', '#3d1f0a']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.back} hitSlop={12}>
          <Text style={styles.backText}>←</Text>
        </Pressable>

        <Text style={styles.title}>{name ?? 'Grup'}</Text>

        <Pressable style={styles.uploadBtn} onPress={handlePick} disabled={uploading}>
          {uploading ? (
            <ActivityIndicator color="#1a0f2a" />
          ) : (
            <Text style={styles.uploadBtnText}>+ Fotoğraf yükle</Text>
          )}
        </Pressable>

        <FlatList
          data={photos}
          keyExtractor={(item) => item.id}
          numColumns={COLS}
          columnWrapperStyle={{ gap: GAP }}
          contentContainerStyle={{ gap: GAP, paddingBottom: 40 }}
          style={{ marginTop: 20 }}
          ListEmptyComponent={
            <Text style={styles.empty}>Henüz fotoğraf yok. İlk fotoğrafı yükle.</Text>
          }
          renderItem={({ item }) =>
            item.url ? (
              <Image source={{ uri: item.url }} style={styles.photo} />
            ) : (
              <View style={[styles.photo, styles.photoMissing]} />
            )
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f0a1a' },
  content: { flex: 1, paddingHorizontal: 28, paddingTop: 72 },
  back: { position: 'absolute', top: 60, left: 24, zIndex: 2 },
  backText: { color: '#fff5ee', fontSize: 28 },
  title: { fontFamily: 'BricolageGrotesque_700Bold', fontSize: 30, color: '#fff5ee', marginTop: 8 },
  uploadBtn: {
    backgroundColor: '#ff9a3c', borderRadius: 14, paddingVertical: 14,
    alignItems: 'center', justifyContent: 'center', marginTop: 20, minHeight: 50,
  },
  uploadBtnText: { fontFamily: 'Onest_500Medium', color: '#1a0f2a', fontSize: 16 },
  empty: { fontFamily: 'Onest_400Regular', fontSize: 14, color: '#8a7080', marginTop: 24 },
  photo: { width: SIZE, height: SIZE, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)' },
  photoMissing: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
});
