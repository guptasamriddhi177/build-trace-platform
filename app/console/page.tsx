import { redirect } from 'next/navigation'
import { TraceConsole } from '@/components/trace/trace-console'
import { getAuthenticatedUser } from '@/lib/auth/user'

export const dynamic = 'force-dynamic'

export default async function ConsolePage() {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/auth/sign-in')

  return <TraceConsole user={{ name: user.name ?? '', email: user.email }} />
}
