import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import type { UserProfile } from '$lib/types';

declare global {
	namespace App {
		interface Locals {
			supabase: SupabaseClient;
			safeGetSession: () => Promise<{ session: Session | null; user: User | null }>;
		}
		interface PageData {
			session: Session | null;
			user: User | null;
			profile?: UserProfile | null;
		}
	}
}

export {};
