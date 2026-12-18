import { supabase } from './supabase';

export async function uploadRecipeImage(uri: string, folder: 'recipes' | 'steps') {
  const response = await fetch(uri);
  const blob = await response.blob();
  const fileExt = uri.split('.').pop() || 'jpg';
  const fileName = `${folder}/${Date.now()}.${fileExt}`;

  const { error } = await supabase.storage
    .from('sajiankita-images')
    .upload(fileName, blob, { contentType: `image/${fileExt}` });

  if (error) throw error;

  const { data } = supabase.storage.from('sajiankita-images').getPublicUrl(fileName);
  return data.publicUrl;
}