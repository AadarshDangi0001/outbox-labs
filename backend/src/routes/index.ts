import { Router } from 'express'
import type { Container } from '../container'
import { AuthController } from '../controllers/auth.controller'
import { EmailController } from '../controllers/email.controller'
import { HealthController } from '../controllers/health.controller'
import { SenderController } from '../controllers/sender.controller'
import { SlackController } from '../controllers/slack.controller'
import { requireAuth } from '../middlewares/auth'
import { authRateLimit } from '../middlewares/security'
import { attachmentsUpload } from '../middlewares/upload'

/** All HTTP routes, mounted under /api. */
export function buildApiRouter(c: Container): Router {
  const router = Router()
  const auth = requireAuth(c.tokens)

  const authCtrl = new AuthController(c.auth, c.google, c.tokens)
  const emailCtrl = new EmailController(c.emails, c.scheduler)
  const senderCtrl = new SenderController(c.senders, c.auth)
  const slackCtrl = new SlackController(c.slack)
  const healthCtrl = new HealthController(c.redis, c.search)

  router.get('/health', healthCtrl.check)

  // auth
  router.post('/auth/signup', authRateLimit, authCtrl.signup)
  router.post('/auth/verify-email', authRateLimit, authCtrl.verifyEmail)
  router.post('/auth/resend-otp', authRateLimit, authCtrl.resendOtp)
  router.post('/auth/login', authRateLimit, authCtrl.login)
  router.post('/auth/logout', authCtrl.logout)
  router.get('/auth/me', auth, authCtrl.me)
  router.get('/auth/google', authCtrl.googleStart)
  router.get('/auth/google/callback', authCtrl.googleCallback)

  // emails (static paths before /:id)
  router.post('/emails/schedule', auth, attachmentsUpload, emailCtrl.schedule)
  router.get('/emails/counts', auth, emailCtrl.counts)
  router.get('/emails/folder/:folder', auth, emailCtrl.list)
  router.get('/emails/:id', auth, emailCtrl.get)
  router.post('/emails/:id/star', auth, emailCtrl.toggleStar)
  router.delete('/emails/:id', auth, emailCtrl.remove)
  router.get('/attachments/:id', auth, emailCtrl.downloadAttachment)

  // senders
  router.get('/senders', auth, senderCtrl.list)
  router.post('/senders', auth, senderCtrl.create)

  // slack
  router.get('/integrations/slack', auth, slackCtrl.status)
  router.get('/integrations/slack/connect', auth, slackCtrl.connect)
  router.get('/integrations/slack/callback', slackCtrl.callback)
  router.post('/integrations/slack/test', auth, slackCtrl.test)
  router.delete('/integrations/slack', auth, slackCtrl.disconnect)

  return router
}
