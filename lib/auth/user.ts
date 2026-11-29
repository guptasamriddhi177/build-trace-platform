import { auth } from '@/lib/auth/server'

export async function getAuthenticatedUser() {
  const { data } = await auth.getSession()
  return data?.user ?? null
}
