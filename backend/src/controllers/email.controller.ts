import path from 'node:path'
import type { Request, Response } from 'express'
import { userIdOf } from '../middlewares/auth'
import type { EmailService } from '../services/email.service'
import type { ScheduleService, UploadedFile } from '../services/schedule.service'
import { folderSchema, idParamSchema, listEmailsSchema, parse, scheduleSchema } from '../validators'

export class EmailController {
  constructor(
    private readonly emails: EmailService,
    private readonly scheduler: ScheduleService,
  ) {}

  list = async (req: Request, res: Response) => {
    const folder = parse(folderSchema, req.params.folder)
    const query = parse(listEmailsSchema, req.query)
    res.json(await this.emails.list(userIdOf(req), { folder, ...query }))
  }

  counts = async (req: Request, res: Response) => {
    res.json(await this.emails.counts(userIdOf(req)))
  }

  get = async (req: Request, res: Response) => {
    const { id } = parse(idParamSchema, req.params)
    res.json(await this.emails.get(userIdOf(req), id))
  }

  toggleStar = async (req: Request, res: Response) => {
    const { id } = parse(idParamSchema, req.params)
    res.json(await this.emails.toggleStar(userIdOf(req), id))
  }

  remove = async (req: Request, res: Response) => {
    const { id } = parse(idParamSchema, req.params)
    await this.emails.delete(userIdOf(req), id)
    res.status(204).end()
  }

  schedule = async (req: Request, res: Response) => {
    const input = parse(scheduleSchema, req.body)
    const files = (req.files as UploadedFile[] | undefined) ?? []
    const result = await this.scheduler.schedule(userIdOf(req), input, files)
    res.status(201).json(result)
  }

  downloadAttachment = async (req: Request, res: Response) => {
    const { id } = parse(idParamSchema, req.params)
    const file = await this.emails.getAttachment(userIdOf(req), id)
    res.setHeader('Content-Type', file.mimeType)
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.fileName)}"`)
    res.sendFile(path.resolve(file.storagePath))
  }
}
