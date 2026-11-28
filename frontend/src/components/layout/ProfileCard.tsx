import { ChevronDown, LogOut, Settings } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { cn } from '../../utils/cn'
import { Avatar } from '../ui/Avatar'
import { MenuItem, Popover } from '../ui/Popover'

/** User card at the top of the sidebar – name, email, avatar + logout menu. */
export function ProfileCard() {
  const { user, logout } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  if (!user) return null

  const handleLogout = async () => {
    setOpen(false)
    await logout()
    notify('You have been logged out', 'info')
    navigate('/login', { replace: true })
  }

  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      align="left"
      className="w-full p-1.5"
      trigger={
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="menu"
          className="flex h-14 w-full items-center gap-2.5 rounded-[14px] bg-surface px-3 text-left transition-colors hover:bg-[#eef1ed]"
        >
          <Avatar name={user.name} src={user.avatarUrl} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm leading-5 font-medium text-ink">{user.name}</span>
            <span className="block truncate text-[11px] leading-4 text-[#6b7280]">{user.email}</span>
          </span>
          <ChevronDown
            className={cn('size-4 shrink-0 text-[#aaabb0] transition-transform', open && 'rotate-180')}
          />
        </button>
      }
    >
      <div role="menu">
        <MenuItem icon={<Settings className="size-4 text-muted" />} onClick={() => setOpen(false)}>
          Account settings
        </MenuItem>
        <MenuItem icon={<LogOut className="size-4" />} onClick={handleLogout} danger>
          Logout
        </MenuItem>
      </div>
    </Popover>
  )
}
