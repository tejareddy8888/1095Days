import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncStore } from '../stores/syncStore';
import { generateId } from './ids';
import { getSupabase } from './sync';
import { HeartRateReading, GpsCoordinate } from '../types';

export const getCacheKey = (parentId: string, kind: 'hr' | 'gps') => `@dokodo:samples:${kind}:${parentId}`;

export type TimeSeriesData = HeartRateReading | GpsCoordinate;

export async function saveTimeSeriesChunks<T extends TimeSeriesData>(parentId: string, parentKind: 'workout' | 'hike', kind: 'hr' | 'gps', data: T[]) {
  if (!data || data.length === 0) return;
  
  // 1. Chunk and enqueue to outbox synchronously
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

  // 2. Save locally to AsyncStorage
  const cacheKey = getCacheKey(parentId, kind);
  await AsyncStorage.setItem(cacheKey, JSON.stringify(data));
}

export async function loadTimeSeriesCache<T extends TimeSeriesData>(parentId: string, kind: 'hr' | 'gps'): Promise<T[]> {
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
