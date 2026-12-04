import type { PageServerLoad } from './$types';
import { getGoogleOAuthCredentials } from '$lib/server/googleOAuth';

export const load: PageServerLoad = async ({ url, platform }) => {
  return {
    authError: url.searchParams.get('error'),
    directGoogleEnabled: Boolean(getGoogleOAuthCredentials(platform))
  };
};
