import type { Request, Response } from 'express'
import { userIdOf } from '../middlewares/auth'
import type { AuthService } from '../services/auth.service'
import { toSenderDto, type SenderService } from '../services/sender.service'
import { createSenderSchema, parse } from '../validators'

export class SenderController {
  constructor(
    private readonly senders: SenderService,
    private readonly auth: AuthService,
  ) {}

  list = async (req: Request, res: Response) => {
    const userId = userIdOf(req)
    const user = await this.auth.getUser(userId)
    const senders = await this.senders.list(userId, user.name)
    res.json(senders.map(toSenderDto))
  }

  create = async (req: Request, res: Response) => {
    const { name } = parse(createSenderSchema, req.body)
    const sender = await this.senders.createEthereal(userIdOf(req), name)
    res.status(201).json(toSenderDto(sender))
  }
}
