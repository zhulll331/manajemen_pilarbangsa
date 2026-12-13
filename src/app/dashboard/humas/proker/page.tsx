import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';

export default async function HumasProkerRedirectPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const role = user?.user_metadata?.role;
  if (role === 'ketua') {
    redirect('/dashboard/ketua/program');
  }

  redirect('/dashboard/humas/berita');
}
