import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignStartVertical,
  Bold,
  ChevronsUpDown,
  IndentDecrease,
  IndentIncrease,
  Italic,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Type,
  Underline,
  Undo2,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../../utils/cn'
import { MenuItem, Popover } from '../ui/Popover'

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  invalid?: boolean
}

/** execCommand is deprecated but is still the simplest dependency-free way to format contentEditable. */
function exec(command: string, arg?: string) {
  document.execCommand(command, false, arg)
}

function ToolButton({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onMouseDown={(e) => e.preventDefault()} // keep the text selection
      onClick={onClick}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-[#6b7280] transition-colors hover:bg-surface hover:text-ink"
    >
      <Icon className="size-4" strokeWidth={1.75} />
    </button>
  )
}

function Divider() {
  return <span className="mx-1 h-4 w-px shrink-0 bg-[#e3e5e8]" aria-hidden="true" />
}

function ToolMenu({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon
  label: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <Popover
      open={open}
      onClose={close}
      align="left"
      className="w-36 p-1"
      trigger={
        <button
          type="button"
          title={label}
          aria-label={label}
          aria-expanded={open}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-7 shrink-0 items-center gap-0.5 rounded-md px-1 text-[#6b7280] transition-colors hover:bg-surface hover:text-ink"
        >
          <Icon className="size-4" strokeWidth={1.75} />
          <ChevronsUpDown className="size-3" strokeWidth={1.75} />
        </button>
      }
    >
      <div role="menu" onMouseDown={(e) => e.preventDefault()}>
        {children(close)}
      </div>
    </Popover>
  )
}

export function RichTextEditor({ value, onChange, placeholder = 'Type Your Reply...', invalid }: RichTextEditorProps) {
  const ref = useRef<HTMLDivElement>(null)
  const isEmpty = !value || value === '<br>' || value.replace(/<[^>]+>/g, '').trim() === ''

  // only push external value changes into the DOM (e.g. reset after sending)
  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = value
  }, [value])

  const run = (command: string, arg?: string) => {
    ref.current?.focus()
    exec(command, arg)
    onChange(ref.current?.innerHTML ?? '')
  }

  return (
    <div
      className={cn(
        'flex min-h-[320px] flex-col rounded-lg bg-editor p-3 sm:min-h-[476px] sm:p-4',
        invalid && 'ring-1 ring-red-300',
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        onClick={() => ref.current?.focus()}
        className={cn('mb-2.5 h-5 text-left text-sm text-[#9ca3af]', !isEmpty && 'invisible')}
      >
        {placeholder}
      </button>

      <div
        role="toolbar"
        aria-label="Formatting"
        className="flex items-center overflow-x-auto rounded-full bg-white px-2 py-0.5 [scrollbar-width:none]"
      >
        <ToolButton icon={Undo2} label="Undo" onClick={() => run('undo')} />
        <ToolButton icon={Redo2} label="Redo" onClick={() => run('redo')} />
        <Divider />
        <ToolMenu icon={Type} label="Text size">
          {(close) =>
            (
              [
                ['Small', '2'],
                ['Normal', '3'],
                ['Large', '5'],
                ['Huge', '6'],
              ] as const
            ).map(([name, size]) => (
              <MenuItem
                key={name}
                onClick={() => {
                  run('fontSize', size)
                  close()
                }}
              >
                {name}
              </MenuItem>
            ))
          }
        </ToolMenu>
        <Divider />
        <ToolButton icon={Bold} label="Bold" onClick={() => run('bold')} />
        <ToolButton icon={Italic} label="Italic" onClick={() => run('italic')} />
        <ToolButton icon={Underline} label="Underline" onClick={() => run('underline')} />
        <Divider />
        <ToolMenu icon={AlignCenter} label="Alignment">
          {(close) =>
            (
              [
                ['Left', 'justifyLeft', AlignLeft],
                ['Center', 'justifyCenter', AlignCenter],
                ['Right', 'justifyRight', AlignRight],
              ] as const
            ).map(([name, cmd, Icon]) => (
              <MenuItem
                key={name}
                icon={<Icon className="size-4 text-muted" />}
                onClick={() => {
                  run(cmd)
                  close()
                }}
              >
                {name}
              </MenuItem>
            ))
          }
        </ToolMenu>
        <Divider />
        <ToolButton icon={ListOrdered} label="Numbered list" onClick={() => run('insertOrderedList')} />
        <ToolButton icon={List} label="Bulleted list" onClick={() => run('insertUnorderedList')} />
        <ToolButton icon={IndentIncrease} label="Indent" onClick={() => run('indent')} />
        <ToolButton icon={IndentDecrease} label="Outdent" onClick={() => run('outdent')} />
        <ToolButton icon={Quote} label="Quote" onClick={() => run('formatBlock', 'blockquote')} />
        <ToolButton icon={AlignStartVertical} label="Clear formatting" onClick={() => run('removeFormat')} />
        <Divider />
        <ToolButton icon={Strikethrough} label="Strikethrough" onClick={() => run('strikeThrough')} />
      </div>

      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Email body"
        onInput={(e) => onChange(e.currentTarget.innerHTML)}
        className="rte-content mt-3 flex-1 overflow-y-auto px-1 text-sm leading-6 text-ink [&_p]:my-0"
      />
    </div>
  )
}
