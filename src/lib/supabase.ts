/* Supabase has been replaced by on-device storage.
   Local mode: no login, no network, data persists on this device. */

import { localClient } from './localDb';

export const supabase = localClient;

export const isOnline = () => true;
