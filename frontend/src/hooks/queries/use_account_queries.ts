import { useMutation } from '@tanstack/react-query'
import * as accountApi from '@/api/account'
import type { ChangePasswordPayload } from '../../types'

export function useChangePassword() {
  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) => accountApi.changePassword(payload),
  })
}
