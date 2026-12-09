import { useState, useEffect } from 'react'
import { ArrowLeft, MonitorPlay, ChevronDown, ChevronUp, Play, Signal, Radio } from 'lucide-react'
import tmdbApi from '../api/tmdb'
import { getStreamUrl } from '../api/myembed'
import { getChannelUrl } from '../data/channels'
import type { EventData, EmbedData } from '../api/reidosembeds'

interface PlayerProps {
  id: number | string
  type: 'filme' | 'serie' | 'canal' | 'evento'
  title: string
  season?: number
  episode?: number
  slug?: string
  eventData?: EventData
  onBack: () => void
}

export default function PlayerPage({ id, type, title, season, episode, slug, eventData, onBack }: PlayerProps) {
  const [activeSeason, setActiveSeason] = useState(season ?? 1)
  const [activeEpisode, setActiveEpisode] = useState(episode ?? 1)
  const [totalSeasons, setTotalSeasons] = useState(1)
  const [episodesInSeason, setEpisodesInSeason] = useState<number[]>([])
  const [showMenu, setShowMenu] = useState(false)
  const [loading, setLoading] = useState(true)
  const [selectedEmbed, setSelectedEmbed] = useState<EmbedData | null>(null)

  const isSeries = type === 'serie'
  const isChannel = type === 'canal'
  const isEvent = type === 'evento'
  const embedUrl = isEvent
    ? (selectedEmbed?.embed_url || '')
    : isChannel
      ? getChannelUrl(slug || '')
      : getStreamUrl(type === 'serie' ? 'serie' : 'filme', id, activeSeason, activeEpisode)

  useEffect(() => {
    if (!isSeries) return
    tmdbApi.get(`/tv/${id}`).then(res => {
      setTotalSeasons(res.data.number_of_seasons || 1)
    }).catch(() => {})
  }, [id, isSeries])

  useEffect(() => {
    if (!isSeries) return
    tmdbApi.get(`/tv/${id}/season/${activeSeason}`).then(res => {
      const eps = res.data.episodes || []
      setEpisodesInSeason(eps.map((e: any) => e.episode_number))
    }).catch(() => {
      setEpisodesInSeason(Array.from({ length: 24 }, (_, i) => i + 1))
    })
  }, [id, activeSeason, isSeries])

  // Retorna janela fake no window.open + aplica sandbox apos o video carregar
  useEffect(() => {
    if (!embedUrl) return
    const origOpen = window.open.bind(window)
    window.open = () => {
      const win: any = {
        closed: false,
        document: { write: () => {}, close: () => {} },
        close: () => { win.closed = true },
        focus: () => {},
        blur: () => {},
        location: { href: '', replace: () => {}, assign: () => {} },
        addEventListener: () => {},
        removeEventListener: () => {},
        postMessage: () => {},
      }
      return win
    }

    // Aplica sandbox no iframe apos o video ja ter carregado
    // Isso bloqueia popups sem impedir o video de iniciar
    const timer = setTimeout(() => {
      const iframe = document.querySelector('iframe')
      if (iframe && !iframe.hasAttribute('sandbox')) {
        iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation')
      }
    }, 3000)

    return () => {
      window.open = origOpen
      clearTimeout(timer)
    }
  }, [embedUrl])

  return (
    <div className="flex min-h-screen flex-col bg-black text-cine-cream">
      {/* TOP BAR */}
      <div className="z-10 flex items-center justify-between border-b border-cine-line/70 bg-black/85 px-4 py-3 backdrop-blur-md">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-cine-muted transition-colors hover:text-cine-cream"
        >
          <ArrowLeft size={19} />
          <span className="max-w-[200px] truncate text-[11px] font-semibold uppercase tracking-[0.2em]">{title}</span>
        </button>

        {!isChannel && isSeries && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowMenu(!showMenu)}
              className="flex items-center gap-2 border border-cine-gold/40 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-cine-gold transition-colors hover:bg-cine-gold/10"
            >
              <MonitorPlay size={15} />
              T{activeSeason} · Ep{activeEpisode}
              {showMenu ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showMenu && (
              <div className="absolute right-0 top-full z-20 mt-2 max-h-96 w-72 overflow-y-auto border border-cine-line bg-cine-elevated p-4 shadow-2xl shadow-black">
                <h4 className="mb-3 text-[9px] font-semibold uppercase tracking-[0.35em] text-cine-gold">Temporadas</h4>
                <div className="mb-4 flex flex-wrap gap-1.5">
                  {Array.from({ length: totalSeasons }, (_, i) => i + 1).map(num => (
                    <button
                      type="button"
                      key={num}
                      onClick={() => { setActiveSeason(num); setActiveEpisode(1) }}
                      className={`border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors ${
                        activeSeason === num
                          ? 'border-cine-gold bg-cine-gold text-black'
                          : 'border-cine-line text-cine-muted hover:border-cine-gold/40 hover:text-cine-cream'
                      }`}
                    >
                      T{num}
                    </button>
                  ))}
                </div>
                <h4 className="mb-3 text-[9px] font-semibold uppercase tracking-[0.35em] text-cine-gold">Episódios</h4>
                <div className="space-y-1">
                  {episodesInSeason.map(ep => (
                    <button
                      type="button"
                      key={ep}
                      onClick={() => { setActiveEpisode(ep); setShowMenu(false) }}
                      className={`flex w-full items-center justify-between px-3 py-2 text-[10px] transition-colors ${
                        activeEpisode === ep
                          ? 'bg-cine-gold/15 text-cine-cream'
                          : 'text-cine-muted hover:bg-cine-surface hover:text-cine-cream'
                      }`}
                    >
                      <span className="font-semibold uppercase tracking-[0.12em]">Ep {ep}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* PLAYER AREA */}
      <div className="relative flex flex-1 items-center justify-center bg-black">
        {isEvent && !selectedEmbed ? (
          /* EMBED PROVIDER SELECTION */
          <div className="mx-auto w-full max-w-4xl px-4 py-10">
            <div className="mb-10 text-center">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-cine-gold/40 bg-cine-gold/10">
                <Signal size={26} className="text-cine-gold" />
              </div>
              <p className="mb-2 text-[9px] font-semibold uppercase tracking-[0.45em] text-cine-gold">Transmissão ao vivo</p>
              <h2 className="mb-2 font-display text-2xl text-cine-cream md:text-3xl">{title}</h2>
              <p className="text-sm text-cine-muted">Selecione um provedor para assistir ao vivo</p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {eventData?.embeds.map((embed, i) => (
                <button
                  key={i}
                  onClick={() => { setSelectedEmbed(embed); setLoading(true) }}
                  className="group border border-cine-line bg-cine-surface p-5 text-left transition-colors hover:border-cine-gold/50 hover:bg-cine-elevated"
                >
                  <div className="mb-3 flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center border border-cine-gold/30 bg-cine-gold/10 transition-colors group-hover:bg-cine-gold/20">
                      <Radio size={17} className="text-cine-gold" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-cine-cream">{embed.provider}</p>
                      <p className="text-xs text-cine-dim">{embed.quality}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.25em] text-cine-gold">
                    <Play size={11} fill="currentColor" />
                    Assistir
                  </div>
                </button>
              ))}
            </div>

            {(!eventData?.embeds || eventData.embeds.length === 0) && (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-cine-dim">Nenhum provedor disponível para este evento.</p>
              </div>
            )}
          </div>
        ) : (
          <>
            <iframe
              key={isEvent ? (selectedEmbed?.slug || '') : `${activeSeason}-${activeEpisode}`}
              src={embedUrl}
              className="absolute inset-0 h-full w-full border-0"
              allowFullScreen
              allow="autoplay *; encrypted-media *; picture-in-picture *; fullscreen *; clipboard-write *; accelerometer *; gyroscope *"
              onLoad={() => setLoading(false)}
            />

            {loading && (
              <div className="z-10 flex flex-col items-center gap-4">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-cine-gold border-t-transparent" />
                <p className="text-[9px] font-semibold uppercase tracking-[0.4em] text-cine-dim">Projetando</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
