import type { SlackStatus } from '../types'
import { api } from './http'

export const getSlackStatus = () => api.get<SlackStatus>('/integrations/slack')

/** Asks the backend for the Slack authorize URL and navigates there. */
export async function connectSlack(): Promise<void> {
  const { url } = await api.get<{ url: string }>('/integrations/slack/connect')
  window.location.href = url
}

export const disconnectSlack = () => api.delete<void>('/integrations/slack')

export const sendSlackTest = () => api.post<{ ok: boolean }>('/integrations/slack/test')
