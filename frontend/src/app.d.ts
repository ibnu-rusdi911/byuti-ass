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
		interface Platform {
			env?: {
				BACKEND?: {
					fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
				};
				HONO_API_URL?: string;
				GOOGLE_CLIENT_ID?: string;
				GOOGLE_CLIENT_SECRET?: string;
				PUBLIC_VAPID_PUBLIC_KEY?: string;
			};
		}
	}
}

export {};
