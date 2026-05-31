import client from './client'
import type { LoginResponse, TokenResponse, User, UserRole } from '@/types'

export const login = async (email: string, password: string): Promise<LoginResponse> => {
  const params = new URLSearchParams()
  params.append('username', email) //send email as username
  params.append('password', password)
  const { data } = await client.post<LoginResponse>('/api/auth/login', params, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
  return data
}

export const selectRole = async (
  userId: number,
  password: string,
  role: UserRole,
): Promise<TokenResponse> => {
  const { data } = await client.post<TokenResponse>('/api/auth/select-role', {
    user_id: userId,
    password,
    role,
  })
  return data
}

export const switchRole = async (role: UserRole): Promise<TokenResponse> => {
  const { data } = await client.post<TokenResponse>('/api/auth/switch-role', {
    role,
  })
  return data
}

export const getMe = async (): Promise<User> => {
  const { data } = await client.get<User>('/api/auth/me')
  return data
}

