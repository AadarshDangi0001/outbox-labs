import { CheckCircle2, ChevronRight, Unplug } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useToast } from '../../context/ToastContext'
import { connectSlack, disconnectSlack, getSlackStatus, sendSlackTest } from '../../services/slackService'
import type { SlackStatus } from '../../types'
import { cn } from '../../utils/cn'
import { Button } from '../ui/Button'
import { Popover } from '../ui/Popover'

function SlackLogo({ className = 'size-[18px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="#E01E5A" d="M5.04 15.17a2.53 2.53 0 1 1-2.52-2.52h2.52v2.52Zm1.27 0a2.53 2.53 0 0 1 5.05 0v6.31a2.53 2.53 0 1 1-5.05 0v-6.31Z" />
      <path fill="#36C5F0" d="M8.83 5.04a2.53 2.53 0 1 1 2.53-2.52v2.52H8.83Zm0 1.27a2.53 2.53 0 0 1 0 5.05H2.52a2.53 2.53 0 0 1 0-5.05h6.31Z" />
      <path fill="#2EB67D" d="M18.96 8.83a2.53 2.53 0 1 1 2.52 2.53h-2.52V8.83Zm-1.27 0a2.53 2.53 0 0 1-5.05 0V2.52a2.53 2.53 0 0 1 5.05 0v6.31Z" />
      <path fill="#ECB22E" d="M15.17 18.96a2.53 2.53 0 1 1-2.53 2.52v-2.52h2.53Zm0-1.27a2.53 2.53 0 0 1 0-5.05h6.31a2.53 2.53 0 0 1 0 5.05h-6.31Z" />
    </svg>
  )
}

/** Sidebar row: connect Slack (OAuth) to get alerts when a sender hits its hourly limit. */
export function SlackConnect() {
  const { notify } = useToast()
  const [status, setStatus] = useState<SlackStatus | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<'connect' | 'test' | 'disconnect' | null>(null)

  useEffect(() => {
    getSlackStatus()
      .then(setStatus)
      .catch(() => setStatus(null))
  }, [])

  const run = async (action: 'connect' | 'test' | 'disconnect') => {
    setBusy(action)
    try {
      if (action === 'connect') {
        await connectSlack() // navigates away to Slack
        return
      }
      if (action === 'test') {
        await sendSlackTest()
        notify('Test message sent to Slack')
      } else {
        await disconnectSlack()
        setStatus((s) => (s ? { ...s, connected: false, teamName: undefined, channelName: undefined } : s))
        notify('Slack disconnected', 'info')
        setOpen(false)
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Slack request failed', 'error')
    }
    setBusy(null)
  }

  const connected = Boolean(status?.connected)

  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      align="left"
      position="absolute bottom-full left-0 mb-2"
      className="w-full p-4"
      trigger={
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-sm text-ink transition-colors hover:bg-surface"
        >
          <SlackLogo />
          <span className="flex-1 text-left">Slack</span>
          <span
            className={cn(
              'inline-flex items-center gap-1 text-xs',
              connected ? 'text-brand-line' : 'text-[#6b7280]',
            )}
          >
            {connected ? (
              <>
                <CheckCircle2 className="size-3.5" /> Connected
              </>
            ) : (
              <>
                Connect <ChevronRight className="size-3.5" />
              </>
            )}
          </span>
        </button>
      }
    >
      <div className="flex items-start gap-2.5">
        <SlackLogo className="mt-0.5 size-5" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">Slack alerts</p>
          <p className="mt-0.5 text-xs text-muted">
            {connected
              ? `Posting to ${status?.channelName ?? 'your channel'} in ${status?.teamName ?? 'Slack'}.`
              : 'Get a message the moment a sender reaches its hourly limit.'}
          </p>
        </div>
      </div>

      {status && !status.configured ? (
        <p className="mt-3 rounded-md bg-note-bg px-2.5 py-2 text-xs text-ink-soft">
          Slack is not configured on the server. Add SLACK_CLIENT_ID and SLACK_CLIENT_SECRET to the backend .env.
        </p>
      ) : connected ? (
        <div className="mt-4 flex gap-2">
          <Button size="sm" variant="outline" loading={busy === 'test'} onClick={() => void run('test')}>
            Send test
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-red-600 hover:bg-red-50"
            loading={busy === 'disconnect'}
            leftIcon={<Unplug className="size-3.5" />}
            onClick={() => void run('disconnect')}
          >
            Disconnect
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="primary" className="mt-4" fullWidth loading={busy === 'connect'} onClick={() => void run('connect')}>
          Connect Slack
        </Button>
      )}
    </Popover>
  )
}
