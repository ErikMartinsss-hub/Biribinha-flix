import { useEffect, useState } from 'react'
import { ArrowLeft, Star, Play, ChevronRight, Tv, MonitorPlay, Calendar } from 'lucide-react'
import tmdbApi from '../api/tmdb'

interface DetailsProps {
  itemId: number
  categoryType: 'tv' | 'movie'
  onBack: () => void
  onPlay: (c: { id: number; type: 'filme' | 'serie'; title: string; season?: number; episode?: number }) => void
}

interface Episode {
  id: number
  episode_number: number
  name: string
  still_path: string | null
  overview: string
  vote_average: number
}

const tmdbImg = (path: string | null, size = 'w500') => path ? `https://image.tmdb.org/t/p/${size}${path}` : ''

export default function Details({ itemId, categoryType, onBack, onPlay }: DetailsProps) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [selectedSeason, setSelectedSeason] = useState(1)
  const [episodes, setEpisodes] = useState<Episode[]>([])
  const [loadingEpisodes, setLoadingEpisodes] = useState(false)

  const isSeries = categoryType === 'tv'
  const title = data?.title || data?.name || ''
  const year = (data?.release_date || data?.first_air_date || '').split('-')[0]
  const genres = (data?.genres || []).map((g: any) => g.name)
  const rating = data?.vote_average?.toFixed(1)
  const seasons = data?.number_of_seasons || 1

  useEffect(() => {
    setLoading(true)
    const endpoint = `/${categoryType}/${itemId}`
    tmdbApi.get(endpoint).then(res => {
      setData(res.data)
      setLoading(false)
      if (res.data.number_of_seasons) {
        loadEpisodes(1)
      }
    }).catch(err => {
      console.error(err)
      setLoading(false)
    })
  }, [itemId, categoryType])

  const loadEpisodes = (season: number) => {
    setLoadingEpisodes(true)
    setSelectedSeason(season)
    const endpoint = `/${categoryType}/${itemId}/season/${season}`
    tmdbApi.get(endpoint).then(res => {
      setEpisodes(res.data.episodes || [])
    }).catch(() => {
      setEpisodes([])
    }).finally(() => setLoadingEpisodes(false))
  }

  if (loading) {
    return (
      <div className="cine-grain flex min-h-screen items-center justify-center bg-cine-bg">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-cine-gold border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="cine-grain min-h-screen bg-cine-bg text-cine-cream">
      {/* TOP BAR */}
      <div className="sticky top-0 z-40 border-b border-cine-line/80 bg-cine-bg/85 backdrop-blur-xl">
        <div className="h-px w-full bg-gradient-to-r from-transparent via-cine-gold/50 to-transparent" />
        <div className="mx-auto flex max-w-[1600px] items-center gap-4 px-4 py-4 md:px-8">
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar"
            className="border border-cine-line p-2 text-cine-muted transition-colors hover:border-cine-gold/50 hover:text-cine-cream"
          >
            <ArrowLeft size={18} />
          </button>
          <p className="truncate text-[10px] font-semibold uppercase tracking-[0.3em] text-cine-muted">{title}</p>
        </div>
      </div>

      {/* HERO */}
      <div className="relative h-[52svh] w-full overflow-hidden bg-black md:h-[64vh]">
        {data?.backdrop_path && (
          <img src={tmdbImg(data.backdrop_path, 'original')} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-cine-bg via-cine-bg/60 to-transparent" />
        <div className="cine-vignette absolute inset-0" />
        <div className="absolute inset-x-0 bottom-0">
          <div className="mx-auto flex max-w-[1600px] items-end gap-6 px-4 pb-8 md:px-10 md:pb-12">
            {data?.poster_path && (
              <img
                src={tmdbImg(data.poster_path)}
                alt=""
                className="hidden w-28 border border-cine-gold/30 shadow-2xl shadow-black sm:block md:w-40"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="mb-3 flex items-center gap-3">
                <span className="h-px w-8 bg-cine-gold" />
                <span className="text-[9px] font-semibold uppercase tracking-[0.45em] text-cine-gold">
                  {isSeries ? 'Série' : 'Filme'}
                </span>
              </div>
              <h2 className="mb-4 font-display text-3xl leading-[1.02] text-cine-cream drop-shadow-[0_8px_30px_rgba(0,0,0,0.8)] md:text-6xl">
                {title}
              </h2>
              <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-medium uppercase tracking-[0.2em] text-cine-muted md:text-xs">
                {year && <span className="flex items-center gap-1.5"><Calendar size={12} />{year}</span>}
                {rating && <span className="flex items-center gap-1.5 text-cine-gold-soft"><Star size={12} fill="currentColor" />{rating}</span>}
                {isSeries && <span className="flex items-center gap-1.5"><Tv size={12} />{seasons} temporada{seasons > 1 ? 's' : ''}</span>}
                {genres.length > 0 && <span className="flex items-center gap-1.5"><MonitorPlay size={12} />{genres.join(' · ')}</span>}
              </div>
              <button
                type="button"
                onClick={() => onPlay({ id: itemId, type: isSeries ? 'serie' : 'filme', title, season: selectedSeason, episode: episodes[0]?.episode_number || 1 })}
                className="flex items-center gap-2 bg-cine-gold px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-cine-gold-soft md:px-8 md:text-xs"
              >
                <Play fill="currentColor" size={16} /> {isSeries ? 'Assistir agora' : 'Assistir filme'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1600px] px-4 py-10 md:px-10 md:py-14">
        {/* SYNOPSIS */}
        {data?.overview && (
          <section className="mb-12 max-w-4xl">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-px w-6 bg-cine-gold/70" />
              <h3 className="text-[9px] font-semibold uppercase tracking-[0.4em] text-cine-gold">Sinopse</h3>
            </div>
            <p className="text-sm leading-relaxed text-cine-muted md:text-base">{data.overview}</p>
          </section>
        )}

        {/* SEASONS & EPISODES (for series) */}
        {isSeries && (
          <section>
            <div className="mb-5 flex items-center gap-3">
              <span className="h-px w-6 bg-cine-gold/70" />
              <h3 className="text-[9px] font-semibold uppercase tracking-[0.4em] text-cine-gold">Temporadas</h3>
            </div>

            <div className="mb-8 flex flex-wrap gap-2">
              {Array.from({ length: seasons }, (_, i) => i + 1).map(num => (
                <button
                  type="button"
                  key={num}
                  onClick={() => loadEpisodes(num)}
                  className={`border px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors ${
                    selectedSeason === num
                      ? 'border-cine-gold bg-cine-gold text-black'
                      : 'border-cine-line text-cine-muted hover:border-cine-gold/40 hover:text-cine-cream'
                  }`}
                >
                  T{num}
                </button>
              ))}
            </div>

            <div className="mb-5 flex items-center gap-3">
              <span className="h-px w-6 bg-cine-gold/70" />
              <h3 className="text-[9px] font-semibold uppercase tracking-[0.4em] text-cine-gold">
                Episódios · Temporada {selectedSeason}
              </h3>
            </div>

            {loadingEpisodes ? (
              <div className="flex items-center justify-center py-10">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-cine-gold border-t-transparent" />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {episodes.length === 0 && (
                  <p className="col-span-full text-sm text-cine-dim">Nenhum episódio encontrado.</p>
                )}
                {episodes.map(ep => (
                  <button
                    type="button"
                    key={ep.id}
                    onClick={() => onPlay({ id: itemId, type: 'serie', title, season: selectedSeason, episode: ep.episode_number })}
                    className="group flex items-start gap-4 border border-white/[0.06] bg-cine-surface p-3 text-left transition-colors hover:border-cine-gold/50 hover:bg-cine-elevated"
                  >
                    <div className="relative aspect-video w-28 flex-shrink-0 overflow-hidden bg-cine-elevated">
                      {(ep.still_path || data?.backdrop_path) && (
                        <img
                          src={tmdbImg(ep.still_path || data?.backdrop_path, 'w300')}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-cine-gold text-black">
                          <Play fill="currentColor" size={15} />
                        </div>
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.25em] text-cine-gold">Ep {ep.episode_number}</p>
                      <p className="truncate text-sm font-medium text-cine-cream">
                        {ep.name || `Episódio ${ep.episode_number}`}
                      </p>
                      {ep.overview && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-cine-dim">{ep.overview}</p>
                      )}
                    </div>
                    <ChevronRight size={16} className="mt-2 flex-shrink-0 text-cine-dim transition-colors group-hover:text-cine-gold" />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* For movies */}
        {!isSeries && (
          <section className="flex justify-center py-10">
            <button
              type="button"
              onClick={() => onPlay({ id: itemId, type: 'filme', title })}
              className="flex items-center gap-3 bg-cine-gold px-10 py-4 text-xs font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-cine-gold-soft md:text-sm"
            >
              <Play fill="currentColor" size={20} /> Assistir filme
            </button>
          </section>
        )}
      </div>
    </div>
  )
}
