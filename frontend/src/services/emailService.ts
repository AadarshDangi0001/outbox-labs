import type {
  Email,
  EmailListQuery,
  MailboxCounts,
  Paginated,
  ScheduleEmailPayload,
  ScheduleEmailResponse,
  Sender,
} from '../types'
import { api } from './http'

export function getEmails(query: EmailListQuery): Promise<Paginated<Email>> {
  const { folder, search = '', filter = 'all', page = 1, pageSize = 30 } = query
  const params = new URLSearchParams({ filter, page: String(page), pageSize: String(pageSize) })
  if (search.trim()) params.set('search', search.trim())
  return api.get(`/emails/folder/${folder}?${params}`)
}

export const getEmail = (id: string) => api.get<Email>(`/emails/${id}`)

export const getCounts = () => api.get<MailboxCounts>('/emails/counts')

export async function toggleStar(id: string): Promise<boolean> {
  const res = await api.post<{ starred: boolean }>(`/emails/${id}/star`)
  return res.starred
}

export const deleteEmail = (id: string) => api.delete<void>(`/emails/${id}`)

export const getSenders = () => api.get<Sender[]>('/senders')

/** Creates a new Ethereal (fake SMTP) sender account on the backend. */
export const createSender = (name: string) => api.post<Sender>('/senders', { name })

export function scheduleEmails(payload: ScheduleEmailPayload): Promise<ScheduleEmailResponse> {
  const form = new FormData()
  form.append('senderId', payload.senderId)
  form.append('recipients', JSON.stringify(payload.recipients))
  form.append('subject', payload.subject)
  form.append('body', payload.body)
  form.append('startTime', payload.startTime)
  form.append('delayBetweenEmails', String(payload.delayBetweenEmails))
  form.append('hourlyLimit', String(payload.hourlyLimit))
  payload.attachments.forEach((file) => form.append('attachments', file))
  return api.post('/emails/schedule', form)
}
