import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import type { UserProfile } from '$lib/types';

export const load: PageServerLoad = async ({ locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) {
    return {
      user: null,
      profile: null
    };
  }

  let { data: profile } = await locals.supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile) {
    const fallbackName =
      (user.user_metadata?.full_name as string | undefined) ||
      (user.user_metadata?.name as string | undefined) ||
      user.email?.split('@')[0] ||
      'Bos';
    const fallbackAvatar =
      (user.user_metadata?.avatar_url as string | undefined) ||
      (user.user_metadata?.picture as string | undefined) ||
      null;

    const { data: inserted } = await locals.supabase
      .from('profiles')
      .upsert(
        {
          id: user.id,
          email: user.email ?? null,
          display_name: fallbackName,
          avatar_url: fallbackAvatar
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    profile = inserted;
  }

  return {
    user,
    profile: (profile ?? null) as UserProfile | null
  };
};
