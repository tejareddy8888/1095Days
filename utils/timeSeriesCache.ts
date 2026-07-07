import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncStore } from '../stores/syncStore';
import { generateId } from './ids';
import { getSupabase } from './sync';

export const getCacheKey = (parentId: string, kind: 'hr' | 'gps') => `@dokodo:samples:${kind}:${parentId}`;

export async function saveTimeSeriesChunks(parentId: string, parentKind: 'workout' | 'hike', kind: 'hr' | 'gps', data: any[]) {
  if (!data || data.length === 0) return;
  
  // 1. Save locally to AsyncStorage immediately
  const cacheKey = getCacheKey(parentId, kind);
  await AsyncStorage.setItem(cacheKey, JSON.stringify(data));
  
  // 2. Chunk and enqueue to outbox
  const chunkSize = 500;
  for (let i = 0; i < data.length; i += chunkSize) {
    const chunk = data.slice(i, i + chunkSize);
    const chunkId = generateId('smp');
    useSyncStore.getState().enqueue('workout_samples', 'upsert', chunkId, {
      id: chunkId,
      parent_id: parentId,
      parent_kind: parentKind,
      kind: kind,
      chunk_index: Math.floor(i / chunkSize),
      data: chunk,
      updated_at: Date.now()
    });
  }
}

export async function loadTimeSeriesCache(parentId: string, kind: 'hr' | 'gps'): Promise<any[]> {
  const cacheKey = getCacheKey(parentId, kind);
  const localData = await AsyncStorage.getItem(cacheKey);
  if (localData) {
    return JSON.parse(localData);
  }
  
  // Cache miss -> fetch from Supabase
  const db = getSupabase();
  if (!db) return [];
  
  const { data: chunks, error } = await db
    .from('workout_samples')
    .select('data')
    .eq('parent_id', parentId)
    .eq('kind', kind)
    .order('chunk_index', { ascending: true });
    
  if (error || !chunks || chunks.length === 0) return [];
  
  // Reassemble
  const reassembled = chunks.flatMap(chunk => chunk.data);
  await AsyncStorage.setItem(cacheKey, JSON.stringify(reassembled));
  return reassembled;
}
