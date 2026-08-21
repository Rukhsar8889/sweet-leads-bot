'use client'

import React, { useState, useRef, useEffect } from 'react'
import {
  Plus, Lightbulb, Paperclip, Image as ImageIcon,
  ChevronDown, Check, Sparkles, Zap, Brain, Bolt,
  SendHorizontal, Mic, MicOff, X, Loader2, Menu,
  PanelLeftClose, MessageSquare
} from 'lucide-react'
import { useChat, type ChatSession } from '@/hooks/useChat'
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition'
import { useTextToSpeech } from '@/hooks/useTextToSpeech'
import { useLocale } from '@/hooks/useLocale'
import { LocaleGreetingBanner } from '@/components/chat/LocaleGreetingBanner'
import { useAuth } from '@/hooks/useAuth'
import { AuthModal } from '@/components/auth/AuthModal'
import type { ChatMessage, ImageAttachment } from '@/lib/ai/types'

/** Thin, dark, on-hover-brighter scrollbar — replaces the default chunky
 * browser scrollbar on every scrollable pane in this layout (sidebar list,
 * message stream) instead of hiding scroll affordance entirely. */
const THIN_SCROLLBAR =
  '[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent ' +
  '[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/10 ' +
  '[&::-webkit-scrollbar-thumb]:hover:bg-white/20'
const THIN_SCROLLBAR_STYLE: React.CSSProperties = {
  scrollbarWidth: 'thin',
  scrollbarColor: 'rgba(255,255,255,0.15) transparent',
}

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_FILE_BYTES = 5 * 1024 * 1024
const MAX_IMAGES = 4

type PendingImage = {
  id: string
  name: string
  previewUrl: string
  attachment: ImageAttachment
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      resolve(result.split(',')[1] ?? '')
    }
    reader.onerror = () => reject(new Error('Could not read that file.'))
    reader.readAsDataURL(file)
  })
}

interface Model {
  id: string
  name: string
  description: string
  icon: React.ReactNode
  badge?: string
}

const models: Model[] = [
  { id: 'sonnet-4.5', name: 'Sonnet 4.5', description: 'Fast & intelligent', icon: <Zap className="size-4 text-[#fd4766]" />, badge: 'Default' },
  { id: 'opus-4.5', name: 'Opus 4.5', description: 'Most capable', icon: <Sparkles className="size-4 text-purple-400" />, badge: 'Pro' },
  { id: 'haiku-4.5', name: 'Haiku 4.5', description: 'Lightning fast', icon: <Brain className="size-4 text-emerald-400" /> },
  { id: 'gpt-4o', name: 'GPT-4o', description: 'OpenAI flagship', icon: <Sparkles className="size-4 text-green-400" /> },
  { id: 'gemini-2.0', name: 'Gemini 2.0', description: 'Google AI', icon: <Brain className="size-4 text-cyan-400" /> }
]

function ModelSelector({ selectedModel = 'sonnet-4.5', onModelChange }: { 
  selectedModel?: string
  onModelChange?: (model: Model) => void 
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [selected, setSelected] = useState(models.find(m => m.id === selectedModel) || models[0])

  const handleSelect = (model: Model) => {
    setSelected(model)
    setIsOpen(false)
    onModelChange?.(model)
  }

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-[#8a8a8f] hover:text-white hover:bg-white/5 active:scale-95"
      >
        {selected.icon}
        <span>{selected.name}</span>
        <ChevronDown className={`size-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute bottom-full left-0 mb-2 z-50 min-w-[220px] bg-[#1a1a1e]/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl shadow-black/50 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div className="p-1.5">
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#5a5a5f]">
                Select Model
              </div>
              {models.map((model) => (
                <button
                  key={model.id}
                  onClick={() => handleSelect(model)}
                  className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left transition-all duration-150 ${
                    selected.id === model.id ? 'bg-white/10 text-white' : 'text-[#a0a0a5] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex-shrink-0">{model.icon}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{model.name}</span>
                      {model.badge && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                          model.badge === 'Pro' ? 'bg-purple-500/20 text-purple-300' : 'bg-[#fd4766]/20 text-[#ff8fa3]'
                        }`}>
                          {model.badge}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#6a6a6f]">{model.description}</span>
                  </div>
                  {selected.id === model.id && <Check className="size-4 text-[#fd4766] flex-shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function ChatInput({
  placeholder = "What do you want to build?",
  isStreaming,
  errorMessage,
  isListening,
  interimTranscript,
  sttSupported,
  onSend,
  onMicToggle,
}: {
  placeholder?: string
  isStreaming: boolean
  errorMessage?: string | null
  isListening: boolean
  interimTranscript: string
  sttSupported: boolean
  onSend: (message: string, attachments?: ImageAttachment[]) => void
  onMicToggle: () => void
}) {
  const [message, setMessage] = useState('')
  const [showAttachMenu, setShowAttachMenu] = useState(false)
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([])
  const [isExtractingFile, setIsExtractingFile] = useState(false)
  const [attachError, setAttachError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const textarea = textareaRef.current
    if (textarea) {
      textarea.style.height = 'auto'
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`
    }
  }, [message])

  const handleSubmit = () => {
    if ((message.trim() || pendingImages.length > 0) && !isStreaming) {
      onSend(
        message,
        pendingImages.length
          ? pendingImages.map((img) => img.attachment)
          : undefined,
      )
      setMessage('')
      pendingImages.forEach((img) => URL.revokeObjectURL(img.previewUrl))
      setPendingImages([])
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    setAttachError(null)

    for (const file of files) {
      if (pendingImages.length >= MAX_IMAGES) {
        setAttachError(`You can attach up to ${MAX_IMAGES} images.`)
        break
      }
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setAttachError('Images must be PNG, JPEG, WEBP, or GIF.')
        continue
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setAttachError('Image exceeds the 5MB size limit.')
        continue
      }
      try {
        const base64 = await fileToBase64(file)
        setPendingImages((prev) => [
          ...prev,
          {
            id: `${file.name}-${Date.now()}-${Math.random()}`,
            name: file.name,
            previewUrl: URL.createObjectURL(file),
            attachment: { type: 'image', mimeType: file.type, data: base64 },
          },
        ])
      } catch {
        setAttachError('Could not read that image.')
      }
    }
  }

  const removePendingImage = (id: string) => {
    setPendingImages((prev) => {
      const target = prev.find((img) => img.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((img) => img.id !== id)
    })
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setAttachError(null)
    if (file.size > MAX_FILE_BYTES) {
      setAttachError('File exceeds the 5MB size limit.')
      return
    }

    setIsExtractingFile(true)
    try {
      const base64 = await fileToBase64(file)
      const res = await fetch('/api/extract-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, mimeType: file.type, data: base64 }),
      })

      let json: { error?: string; text?: string; truncated?: boolean }
      try {
        json = await res.json()
      } catch {
        // An empty/cut-off response body (a network blip, a dev-server
        // reload mid-request) shouldn't surface a raw "Unexpected end of
        // JSON input" parse exception to the visitor.
        throw new Error('Could not read that file — please try again.')
      }

      if (!res.ok) throw new Error(json.error || 'Could not read that file.')
      const suffix = json.truncated ? '\n[...truncated]' : ''
      setMessage((prev) => `${prev}${prev ? '\n\n' : ''}[Attached file: ${file.name}]\n${json.text}${suffix}`)
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Could not read that file.')
    } finally {
      setIsExtractingFile(false)
    }
  }

  return (
    <div className="relative w-full max-w-[680px] mx-auto">
      <div className="absolute -inset-[1px] rounded-2xl bg-gradient-to-b from-white/[0.08] to-transparent pointer-events-none" />
      <div className="relative rounded-2xl bg-[#1e1e22] ring-1 ring-white/[0.08] shadow-[0_0_0_1px_rgba(255,255,255,0.05),0_2px_20px_rgba(0,0,0,0.4)]">
        {pendingImages.length > 0 && (
          <div className="flex flex-wrap gap-2 border-b border-white/[0.06] px-5 pt-4 pb-3">
            {pendingImages.map((img) => (
              <div key={img.id} className="group relative size-14 overflow-hidden rounded-lg border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview, not a remote asset next/image can optimize */}
                <img src={img.previewUrl} alt={img.name} className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => removePendingImage(img.id)}
                  aria-label={`Remove ${img.name}`}
                  className="absolute right-0.5 top-0.5 flex size-4 items-center justify-center rounded-full bg-black/70 text-white opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="relative">
          <textarea
            id="sweet-leads-chat-input"
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isListening ? 'Listening…' : isExtractingFile ? 'Reading file…' : placeholder}
            disabled={isStreaming}
            className="w-full resize-none bg-transparent text-[15px] text-white placeholder-[#5a5a5f] px-5 pt-5 pb-3 focus:outline-none min-h-[80px] max-h-[200px] disabled:opacity-60"
            style={{ height: '80px' }}
          />
          {isListening && interimTranscript && (
            <p className="px-5 pb-2 font-body text-xs italic text-[#6a6a6f]">
              &ldquo;{interimTranscript}&rdquo;
            </p>
          )}
        </div>

        <input
          ref={imageInputRef}
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join(',')}
          multiple
          onChange={handleImageSelect}
          className="hidden"
        />
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileSelect}
          className="hidden"
        />

        <div className="flex items-center justify-between px-3 pb-3 pt-1">
          <div className="flex items-center gap-1">
            <div className="relative">
              <button
                onClick={() => setShowAttachMenu(!showAttachMenu)}
                className="flex items-center justify-center size-8 rounded-full bg-white/[0.08] hover:bg-white/[0.12] text-[#8a8a8f] hover:text-white transition-all duration-200 active:scale-95"
              >
                <Plus className={`size-4 transition-transform duration-200 ${showAttachMenu ? 'rotate-45' : ''}`} />
              </button>

              {showAttachMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowAttachMenu(false)} />
                  <div className="absolute bottom-full left-0 mb-2 z-50 bg-[#1a1a1e]/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl shadow-black/50 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200">
                    <div className="p-1.5 min-w-[180px]">
                      <button
                        type="button"
                        disabled={isExtractingFile}
                        onClick={() => {
                          fileInputRef.current?.click()
                          setShowAttachMenu(false)
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[#a0a0a5] hover:bg-white/5 hover:text-white transition-all duration-150 disabled:opacity-50"
                      >
                        {isExtractingFile ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
                        <span className="text-sm">{isExtractingFile ? 'Reading…' : 'Upload file'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          imageInputRef.current?.click()
                          setShowAttachMenu(false)
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[#a0a0a5] hover:bg-white/5 hover:text-white transition-all duration-150"
                      >
                        <ImageIcon className="size-4" />
                        <span className="text-sm">Add image</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
            <ModelSelector />
          </div>

          <div className="flex-1" />

          <div className="flex items-center gap-2">
            {sttSupported && (
              <button
                type="button"
                onClick={onMicToggle}
                disabled={isStreaming}
                aria-pressed={isListening}
                className={`flex items-center justify-center size-8 rounded-full transition-all duration-200 active:scale-95 disabled:opacity-40 ${
                  isListening
                    ? 'bg-[#fd4766]/20 text-[#fd4766]'
                    : 'bg-white/[0.08] hover:bg-white/[0.12] text-[#8a8a8f] hover:text-white'
                }`}
              >
                {isListening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
              </button>
            )}

            <button className="flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium text-[#6a6a6f] hover:text-white hover:bg-white/5 transition-all duration-200">
              <Lightbulb className="size-4" />
              <span className="hidden sm:inline">Plan</span>
            </button>

            <button
              onClick={handleSubmit}
              disabled={isStreaming || (!message.trim() && pendingImages.length === 0)}
              className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium bg-[#fd4766] hover:bg-black text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 shadow-[0_0_20px_rgba(253,71,102,0.35)]"
            >
              <span className="hidden sm:inline">Start generating leads</span>
              <SendHorizontal className="size-4" />
            </button>
          </div>
        </div>

        {(errorMessage || attachError) && (
          <p role="alert" className="px-5 pb-3 font-body text-xs text-red-400">
            {attachError || errorMessage}
          </p>
        )}
      </div>
    </div>
  )
}

function RayBackground() {
  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none">
      <div className="absolute inset-0 bg-[#0f0f0f]" />
      <div
        className="absolute left-1/2 -translate-x-1/2 w-[4000px] h-[1800px] sm:w-[6000px]"
        style={{
          background: `radial-gradient(circle at center 1050px, rgba(253, 71, 102, 0.55) 0%, rgba(253, 71, 102, 0.32) 10%, rgba(253, 71, 102, 0.2) 16%, rgba(253, 71, 102, 0.12) 22%, rgba(253, 71, 102, 0.05) 30%, rgba(17, 17, 20, 0.15) 38%)`
        }}
      />
      {/* Blurred so the arc reads as a soft, graduated glow band rather than
       * a hard curve — a crisp edge here would cut across message text
       * sitting on top of it (bug reported: the old solid-white ring showed
       * straight through the near-transparent assistant bubbles). Pushed
       * further down (top-[320px] / sm:top-[68%] vs. the old 175px/50%) so
       * it sits below the message column instead of through its middle. */}
      <div
        className="absolute top-[320px] left-1/2 w-[1600px] h-[1600px] sm:top-[68%] sm:w-[3043px] sm:h-[2865px]"
        style={{ transform: 'translate(-50%) rotate(180deg)', filter: 'blur(36px)' }}
      >
        <div className="absolute w-full h-full rounded-full -mt-[13px]" style={{ background: 'radial-gradient(43.89% 25.74% at 50.02% 97.24%, #111114 0%, #0f0f0f 100%)', border: '14px solid rgba(255,255,255,0.4)', transform: 'rotate(180deg)', zIndex: 5 }} />
        <div className="absolute w-full h-full rounded-full bg-[#0f0f0f] -mt-[11px]" style={{ border: '23px solid rgba(255,214,221,0.75)', transform: 'rotate(180deg)', zIndex: 4 }} />
        <div className="absolute w-full h-full rounded-full bg-[#0f0f0f] -mt-[8px]" style={{ border: '23px solid rgba(255,171,185,0.7)', transform: 'rotate(180deg)', zIndex: 3 }} />
        <div className="absolute w-full h-full rounded-full bg-[#0f0f0f] -mt-[4px]" style={{ border: '23px solid rgba(255,122,145,0.65)', transform: 'rotate(180deg)', zIndex: 2 }} />
        <div className="absolute w-full h-full rounded-full bg-[#0f0f0f]" style={{ border: '20px solid rgba(253,71,102,0.55)', boxShadow: '0 -15px 32px rgba(253, 71, 102, 0.45)', transform: 'rotate(180deg)', zIndex: 1 }} />
      </div>
    </div>
  )
}

function AnnouncementBadge({ text, href = "#" }: { text: string; href?: string }) {
  const content = (
    <>
      <span className="absolute top-0 left-0 right-0 h-1/2 pointer-events-none opacity-70 mix-blend-overlay" style={{ background: 'radial-gradient(ellipse at center top, rgba(255, 255, 255, 0.15) 0%, transparent 70%)' }} />
      <span className="absolute -top-px left-1/2 -translate-x-1/2 h-[2px] w-[100px] opacity-60" style={{ background: 'linear-gradient(90deg, transparent 0%, rgba(253, 71, 102, 0.8) 20%, rgba(255, 255, 255, 0.8) 50%, rgba(253, 71, 102, 0.8) 80%, transparent 100%)', filter: 'blur(0.5px)' }} />
      <Bolt className="size-4 relative z-10 text-white" />
      <span className="relative z-10 text-white font-medium">{text}</span>
    </>
  )

  const className = "relative inline-flex items-center gap-2 px-5 py-2 min-h-[40px] rounded-full text-sm overflow-hidden transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
  const style = {
    background: 'linear-gradient(135deg, rgba(255,255,255,0.1), rgba(255,255,255,0.05))',
    backdropFilter: 'blur(20px) saturate(140%)',
    boxShadow: 'inset 0 1px rgba(255,255,255,0.2), inset 0 -1px rgba(0,0,0,0.1), 0 8px 32px -8px rgba(0,0,0,0.1), 0 0 0 1px rgba(255,255,255,0.08)'
  }

  return href !== '#' ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} style={style}>{content}</a>
  ) : (
    <button className={className} style={style}>{content}</button>
  )
}

/** Full conversation, rendered as chat bubbles in the main scroll pane
 * (Gemini-style) — replaces the old small transcript that used to live
 * inside the floating input card. */
function MessageStream({
  messages,
  isStreaming,
}: {
  messages: ChatMessage[]
  isStreaming: boolean
}) {
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages])

  return (
    <div aria-live="polite" className="flex flex-col gap-5 py-6">
      {messages.map((m, i) => (
        <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          <div
            className={`max-w-[85%] rounded-2xl px-4 py-3 font-body text-[15px] leading-relaxed whitespace-pre-wrap ${
              m.role === 'user'
                ? 'bg-[#fd4766] text-white'
                : 'border border-white/[0.08] bg-[#151517]/90 backdrop-blur-md text-[#e5e5e7]'
            }`}
          >
            {m.content || (isStreaming && i === messages.length - 1 ? (
              <span className="inline-flex items-center gap-1 text-[#8a8a8f]">
                <span className="size-1.5 rounded-full bg-current animate-bounce [animation-delay:-0.3s]" />
                <span className="size-1.5 rounded-full bg-current animate-bounce [animation-delay:-0.15s]" />
                <span className="size-1.5 rounded-full bg-current animate-bounce" />
              </span>
            ) : '')}
          </div>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  )
}

/** Collapsible left rail listing past chat sessions, Gemini-style. On
 * desktop it's an in-flow column that collapses to zero width; on mobile
 * it becomes a fixed overlay with a backdrop. Both are driven by the same
 * `isOpen` flag — an effect below corrects the default for small screens
 * after mount so it doesn't cover content on first load. */
function Sidebar({
  sessions,
  activeSessionId,
  isOpen,
  onNewChat,
  onSelectSession,
  onClose,
}: {
  sessions: ChatSession[]
  activeSessionId: string
  isOpen: boolean
  onNewChat: () => void
  onSelectSession: (id: string) => void
  onClose: () => void
}) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-full w-72 flex-col overflow-hidden border-r border-white/10 bg-[#111113] transition-all duration-300 ease-in-out lg:static lg:z-auto ${
          isOpen
            ? 'translate-x-0'
            : '-translate-x-full lg:translate-x-0 lg:w-0 lg:border-r-0'
        }`}
      >
        <div className="flex w-72 shrink-0 items-center gap-2 p-3">
          <button
            onClick={onNewChat}
            className="flex flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/[0.08] active:scale-[0.98]"
          >
            <Plus className="size-4" />
            New chat
          </button>
          {/* The header's own toggle sits underneath this overlay on mobile
           * (z-index), so it's unreachable while open — this is the only
           * way to close besides tapping the backdrop. */}
          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-[#8a8a8f] transition-colors hover:bg-white/5 hover:text-white lg:hidden"
          >
            <X className="size-4" />
          </button>
        </div>
        <div
          className={`w-72 shrink-0 flex-1 overflow-y-auto px-2 pb-3 ${THIN_SCROLLBAR}`}
          style={THIN_SCROLLBAR_STYLE}
        >
          <div className="px-2 pb-1 pt-2 font-body text-[11px] font-semibold uppercase tracking-wider text-[#5a5a5f]">
            Recent
          </div>
          {sessions.length === 0 ? (
            <p className="px-2 py-4 font-body text-xs text-[#5a5a5f]">
              No conversations yet
            </p>
          ) : (
            sessions.map((s) => (
              <button
                key={s.id}
                onClick={() => onSelectSession(s.id)}
                className={`flex w-full items-center gap-2 truncate rounded-lg px-3 py-2 text-left font-body text-sm transition-colors ${
                  s.id === activeSessionId
                    ? 'bg-white/10 text-white'
                    : 'text-[#a0a0a5] hover:bg-white/5 hover:text-white'
                }`}
              >
                <MessageSquare className="size-3.5 shrink-0 opacity-60" />
                <span className="truncate">{s.title}</span>
              </button>
            ))
          )}
        </div>
      </aside>
    </>
  )
}

interface BoltChatProps {
  title?: string
  subtitle?: string
  announcementText?: string
  announcementHref?: string
  placeholder?: string
}

export function BoltStyleChat({
  title = "What can your AI sales agent",
  subtitle = "Create stunning apps & websites by chatting with AI.",
  announcementText = "Introducing Bolt V2",
  announcementHref = "#",
  placeholder = "What do you want to build?",
}: BoltChatProps) {
  const locale = useLocale()
  const {
    messages, send, isStreaming, error: chatError,
    sessionId, sessions, newChat, switchSession,
  } = useChat(locale.active)
  const {
    transcript,
    interimTranscript,
    isListening,
    error: sttError,
    isSupported: sttSupported,
    start,
    stop,
    reset,
  } = useSpeechRecognition()
  const { speak, error: ttsError } = useTextToSpeech()
  const { user, logout } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [authModalOpen, setAuthModalOpen] = useState(false)

  // Sidebar defaults open (matches SSR/first-paint state, avoiding a
  // hydration mismatch) then self-corrects to closed on small screens
  // right after mount, so it doesn't open as a covering overlay on load.
  useEffect(() => {
    if (window.matchMedia('(max-width: 1023px)').matches) {
      // One-time mount correction for the SSR-safe default above, not a render loop.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSidebarOpen(false)
    }
  }, [])

  const errorMessage = chatError || sttError || ttsError
  const hasConversation = messages.length > 0

  const handleSend = (text: string, attachments?: ImageAttachment[]) => {
    reset()
    void send(text, attachments, (fullReply) => {
      if (fullReply.trim()) speak(fullReply, locale.active.ttsVoice)
    })
  }

  const handleMicToggle = () => {
    if (isListening) {
      stop()
      if (transcript.trim()) handleSend(transcript)
    } else {
      start(locale.active.bcp47)
    }
  }

  const closeSidebarOnMobile = () => {
    if (window.matchMedia('(max-width: 1023px)').matches) setSidebarOpen(false)
  }

  return (
    <div className="relative flex h-screen w-full overflow-hidden bg-[#0f0f0f]">
      <RayBackground />

      <Sidebar
        sessions={sessions}
        activeSessionId={sessionId}
        isOpen={sidebarOpen}
        onNewChat={() => {
          newChat()
          closeSidebarOnMobile()
        }}
        onSelectSession={(id) => {
          switchSession(id)
          closeSidebarOnMobile()
        }}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="relative z-10 flex h-full flex-1 flex-col overflow-hidden">
        {/* Header — pinned to top */}
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/[0.06] bg-[#0f0f0f]/80 px-4 py-3 backdrop-blur-md">
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Open sidebar'}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-[#8a8a8f] transition-colors hover:bg-white/5 hover:text-white"
          >
            {sidebarOpen ? <PanelLeftClose className="size-5" /> : <Menu className="size-5" />}
          </button>
          <AnnouncementBadge text={announcementText} href={announcementHref} />
          <div className="flex-1" />
          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden font-body text-sm text-[#a0a0a5] sm:inline">
                {user.fullName}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-full border border-white/10 px-3 py-1.5 font-body text-sm text-[#a0a0a5] transition-colors hover:border-[#fd4766]/40 hover:text-white"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="rounded-full bg-[#fd4766] px-3.5 py-1.5 font-body text-sm font-medium text-white transition-colors hover:bg-black"
            >
              Sign In
            </button>
          )}
        </header>

        {/* Message stream — fills remaining height, own scroll region */}
        <div
          className={`flex-1 overflow-y-auto px-4 [&::-webkit-scrollbar]:hidden scrollbar-none ${THIN_SCROLLBAR}`}
          style={THIN_SCROLLBAR_STYLE}
        >
          <div className="mx-auto w-full max-w-3xl">
            {!hasConversation ? (
              <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
                {locale.showGreeting && locale.detected && (
                  <LocaleGreetingBanner locale={locale.detected} onChoose={locale.choose} />
                )}
                <h1 className="mb-1 text-4xl font-bold tracking-tight text-white sm:text-5xl">
                  {title}{' '}
                  <span className="bg-gradient-to-b from-[#fd4766] via-[#fd4766] to-white bg-clip-text text-transparent">
                    build
                  </span>
                  {' '}today?
                </h1>
                <p className="text-base font-semibold text-[#8a8a8f] sm:text-lg">{subtitle}</p>
              </div>
            ) : (
              <MessageStream messages={messages} isStreaming={isStreaming} />
            )}
          </div>
        </div>

        {/* Input panel — pinned to bottom */}
        <div className="sticky bottom-0 mx-auto w-full max-w-3xl px-4 pb-4 pt-2">
          <ChatInput
            placeholder={placeholder}
            isStreaming={isStreaming}
            errorMessage={errorMessage}
            isListening={isListening}
            interimTranscript={interimTranscript}
            sttSupported={sttSupported}
            onSend={handleSend}
            onMicToggle={handleMicToggle}
          />
        </div>
      </div>

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  )
}