import type { AttachmentDto, EmailDto } from '../interfaces/dto'
import type { Attachment, EmailRecord } from '../interfaces/models'
import type { EmailSearchDoc } from '../interfaces/services'
import { htmlToText, preview } from '../utils/text'

/** Converts DB records to API / search shapes. Kept separate so services stay small. */
export class EmailMapper {
  constructor(private readonly apiUrl: string) {}

  attachment(a: Attachment): AttachmentDto {
    return {
      id: a.id,
      name: a.fileName,
      size: a.sizeBytes,
      mimeType: a.mimeType,
      url: `${this.apiUrl}/api/attachments/${a.id}`,
    }
  }

  toDto(e: EmailRecord, attachments: Attachment[] = []): EmailDto {
    return {
      id: e.id,
      sender: { id: e.senderId, name: e.senderName, email: e.senderEmail },
      recipient: { name: e.recipientName, email: e.recipientEmail },
      subject: e.subject,
      preview: preview(e.body),
      body: e.body,
      status: e.status,
      scheduledAt: e.scheduledAt.toISOString(),
      sentAt: e.sentAt?.toISOString(),
      starred: e.starred,
      attachments: attachments.map((a) => this.attachment(a)),
      previewUrl: e.previewUrl ?? undefined,
      failureReason: e.failureReason ?? undefined,
    }
  }

  toSearchDoc(
    e: Pick<EmailRecord, 'id' | 'userId' | 'status' | 'starred' | 'recipientEmail' | 'recipientName' | 'subject' | 'body' | 'scheduledAt' | 'sentAt'>,
  ): EmailSearchDoc {
    return {
      id: e.id,
      userId: e.userId,
      status: e.status,
      starred: e.starred,
      recipientEmail: e.recipientEmail,
      recipientName: e.recipientName,
      subject: e.subject,
      bodyText: htmlToText(e.body).slice(0, 10_000),
      scheduledAt: e.scheduledAt.toISOString(),
      sentAt: e.sentAt?.toISOString() ?? null,
    }
  }
}
