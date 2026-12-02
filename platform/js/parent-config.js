/* Kellen Games parent accounts: connection settings (update 1.1).
   Leave url/anonKey empty and the app runs fully offline: kids can play, and the parent card says
   accounts open soon. To switch accounts on, create a FREE Supabase project and paste, from
   Project Settings > API: the Project URL and the anon / publishable key (this key is meant to ship
   inside apps; Row Level Security protects data). NEVER put the service_role / secret key here.
   resetRedirect: the page the "reset password" email opens (it must also be listed in
   Supabase > Authentication > URL Configuration > Redirect URLs). */
window.PG_PARENT_CONFIG = {
  provider: 'supabase',
  url: '',
  anonKey: '',
  resetRedirect: ''
};
