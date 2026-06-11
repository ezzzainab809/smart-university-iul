import client from './client'
import type { ChangePasswordPayload } from '@/types'

export const changePassword = async (payload: ChangePasswordPayload): Promise<void> => {
  await client.post('/api/auth/change-password', payload)
}
