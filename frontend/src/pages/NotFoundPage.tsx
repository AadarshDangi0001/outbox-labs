import { Compass } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'

export function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="flex min-h-full items-center justify-center">
      <EmptyState
        icon={<Compass className="size-6" />}
        title="Page not found"
        description="The page you are looking for doesn’t exist."
        action={<Button onClick={() => navigate('/scheduled')}>Go to dashboard</Button>}
      />
    </div>
  )
}
