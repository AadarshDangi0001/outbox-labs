import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ProtectedRoute, PublicOnlyRoute } from './components/layout/ProtectedRoute'
import { ComposePage } from './pages/ComposePage'
import { EmailDetailPage } from './pages/EmailDetailPage'
import { LoginPage } from './pages/LoginPage'
import { MailboxPage } from './pages/MailboxPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { SignupPage } from './pages/SignupPage'
import { VerifyEmailPage } from './pages/VerifyEmailPage'

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        {/* Screens with the sidebar */}
        <Route element={<AppLayout />}>
          <Route path="/scheduled" element={<MailboxPage key="scheduled" folder="scheduled" />} />
          <Route path="/sent" element={<MailboxPage key="sent" folder="sent" />} />
        </Route>

        {/* Full-width screens (no sidebar in the Figma) */}
        <Route path="/compose" element={<ComposePage />} />
        <Route path="/email/:id" element={<EmailDetailPage />} />
      </Route>

      <Route path="/" element={<Navigate to="/scheduled" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
