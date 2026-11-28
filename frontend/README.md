# ONB · Email Scheduler — Frontend

React 19 + TypeScript + Tailwind CSS v4 (Vite). The UI is built from the Outbox Labs Figma file and talks to the Express API in `../backend`.

```bash
cp .env.example .env      # VITE_API_BASE_URL=http://localhost:4000/api
npm install
npm run dev               # http://localhost:5173
npm run lint && npm run typecheck && npm run build
```

Setup and testing are in [../GUIDE.md](../GUIDE.md) and [../TESTING.md](../TESTING.md).

## Screens

| Route | Screen |
| --- | --- |
| `/login` | Google login + email/password |
| `/signup` | Email sign-up |
| `/verify-email` | 6-digit OTP sent by email (resend cooldown, paste/autofill support) |
| `/scheduled` | Scheduled tab: time badges, search (Elasticsearch), filter, live refresh |
| `/sent` | Sent tab: Sent / Failed badges |
| `/email/:id` | Detail page: sender, body, attachments, Ethereal preview link, star/archive/delete |
| `/compose` | Compose: senders, CSV/TXT leads (count of emails found), delay, hourly limit, rich text, attachments, Send Later |

## Folder structure

```
src/
  components/
    ui/        Button, IconButton, TextField, OtpInput, Avatar, Logo, Popover, Spinner, EmptyState
    layout/    AppLayout (sidebar / mobile drawer), Sidebar, ProfileCard, SlackConnect, AuthCard, PageHeader, ProtectedRoute
    email/     EmailRow, StatusBadge, MailboxToolbar, AttachmentCard
    compose/   RecipientField, SenderSelect, NumberBox, SendLaterPopover, RichTextEditor
  context/     AuthContext, MailboxContext (sidebar counts), ToastContext
  hooks/       useEmailList (pagination, search, live refresh), useDebouncedValue, useClickOutside
  services/    http.ts (fetch + ApiError), authService, emailService, slackService
  pages/       Login, Signup, VerifyEmail, Mailbox, EmailDetail, Compose, NotFound
  types/       API response types
  utils/       date formatting, email extraction from CSV/TXT, cn()
```
