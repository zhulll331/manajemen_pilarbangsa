'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { getLogoutCookieNames } from '@/lib/auth/cookies'
import { PERIOD_COOKIE_NAME } from '@/lib/periods/types'
import { createClient } from '@/utils/supabase/server'

export async function login(formData: FormData) {
  const supabase = await createClient()

  const data = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { error, data: authData } = await supabase.auth.signInWithPassword(data)

  if (error || !authData.user) {
    redirect('/login?error=' + encodeURIComponent('Login Gagal: Periksa email dan password Anda.'))
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, division_name')
    .eq('id', authData.user.id)
    .single()

  let userRole = profile?.role
  const email = authData.user.email?.toLowerCase() || ''

  if (email.includes('humas') || userRole === 'humas') {
    userRole = 'humas'
  } else if (!userRole) {
    userRole = 'ketua'
  }

  revalidatePath('/', 'layout')
  redirect(`/dashboard/${userRole}`)
}

export async function logout() {
  const cookieStore = await cookies()
  let accessToken: string | null = null

  try {
    const supabase = await createClient()
    const { data } = await supabase.auth.getSession()
    accessToken = data.session?.access_token ?? null
  } catch {
    accessToken = null
  }

  for (const cookieName of getLogoutCookieNames(
    cookieStore.getAll(),
    PERIOD_COOKIE_NAME
  )) {
    cookieStore.set(cookieName, '', {
      path: '/',
      sameSite: 'lax',
      httpOnly: cookieName === PERIOD_COOKIE_NAME,
      maxAge: 0,
      expires: new Date(0),
    })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (accessToken && supabaseUrl && supabaseAnonKey) {
    after(async () => {
      try {
        await fetch(`${supabaseUrl}/auth/v1/logout?scope=local`, {
          method: 'POST',
          headers: {
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${accessToken}`,
          },
          signal: AbortSignal.timeout(4000),
        })
      } catch {
        // Abaikan error jaringan saat mencabut sesi di background
      }
    })
  }

  revalidatePath('/dashboard', 'layout')
  redirect('/')
}
