// Fotoğraf işlemleri — galeriden seçilen fotoğrafı Storage'a yükleme ve
// bir grubun fotoğraflarını (gösterilebilir imzalı URL'lerle) listeleme.
import { supabase } from '../lib/supabase';
import { getCurrentUser } from './auth';

export type Photo = {
  id: string;
  storage_path: string;
  url: string | null; // private bucket için imzalı (signed) URL
};

// Galeriden seçilen bir fotoğrafı yükler:
//   1) dosyayı 'photos' bucket'ına koyar
//   2) photos tablosuna kaydını ekler (grup + yükleyen + yol)
// Başarılıysa { error: null }, değilse { error: '<mesaj>' } döner.
export async function uploadPhoto(
  groupId: string,
  image: { uri: string; mimeType?: string | null }
): Promise<{ error: string | null }> {
  const user = await getCurrentUser();
  if (!user) return { error: 'Oturum bulunamadı.' };

  // Yerel dosya URI'sini yüklenebilir bir ArrayBuffer'a çevir
  // (Supabase'in Expo için önerdiği yol — ek paket gerektirmez).
  const arraybuffer = await fetch(image.uri).then((res) => res.arrayBuffer());

  const fileExt = image.uri.split('.').pop()?.toLowerCase() ?? 'jpeg';
  // Her grubun dosyaları kendi klasöründe, çakışmasın diye zaman + rastgele ek.
  const path = `${groupId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from('photos')
    .upload(path, arraybuffer, { contentType: image.mimeType ?? 'image/jpeg' });
  if (uploadError) return { error: uploadError.message };

  const { error: insertError } = await supabase
    .from('photos')
    .insert({ group_id: groupId, uploader_id: user.id, storage_path: path });
  if (insertError) return { error: insertError.message };

  return { error: null };
}

// Bir grubun fotoğraflarını getirir. Bucket private olduğu için her dosyaya
// kısa ömürlü imzalı URL üretir (gösterim için).
export async function listGroupPhotos(groupId: string): Promise<Photo[]> {
  const { data, error } = await supabase
    .from('photos')
    .select('id, storage_path')
    .eq('group_id', groupId)
    .order('created_at', { ascending: false });
  if (error || !data || data.length === 0) return [];

  const paths = data.map((p) => p.storage_path);
  const { data: signed } = await supabase.storage
    .from('photos')
    .createSignedUrls(paths, 60 * 60); // 1 saat geçerli

  const urlByPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return data.map((p) => ({
    id: p.id,
    storage_path: p.storage_path,
    url: urlByPath.get(p.storage_path) ?? null,
  }));
}
