import { useState, useEffect, useRef, useCallback } from 'react'
import { Play, Search, Star, MonitorPlay, Film, Tv, X, ChevronRight, Sparkles, ChevronLeft, Info, TrendingUp, Award, Flame, Radio, Zap, Drama } from 'lucide-react'
import tmdbApi from './api/tmdb'
import Details from './pages/Details'
import PlayerPage from './pages/Player'
import { CHANNELS, toSlug } from './data/channels'
import * as reidos from './api/reidosembeds'

interface TMDBItem {
  id: number
  title?: string
  name?: string
  poster_path?: string
  backdrop_path?: string
  overview?: string
  vote_average?: number
  release_date?: string
  first_air_date?: string
  media_type?: string
}

interface HistoryItem {
  id: number
  title: string
  poster: string
  type: string
  timestamp: number
}

interface RowData {
  title: string
  categoryId: string
  data: TMDBItem[]
}

const CATEGORIES = [
  { id: 'doramas', label: 'Doramas', icon: Drama, type: 'tv', prefix: 'DORAMAS' },
  { id: 'animes', label: 'Animes', icon: MonitorPlay, type: 'tv', prefix: 'ANIMES' },
  { id: 'filmes', label: 'Filmes', icon: Film, type: 'movie', prefix: 'FILMES' },
  { id: 'series', label: 'Séries', icon: Tv, type: 'tv', prefix: 'SÉRIES' },
  { id: 'canais', label: 'Canais', icon: Radio, type: 'tv', prefix: 'CANAIS' },
  { id: 'eventos', label: 'Eventos', icon: Zap, type: 'tv', prefix: 'EVENTOS' },
] as const

const ROWS_CONFIG = [
  { title: 'EM ALTA', icon: TrendingUp },
  { title: 'MELHORES AVALIADOS', icon: Award },
  { title: 'AÇÃO', icon: Flame },
  { title: 'LANÇAMENTOS', icon: Sparkles },
]

const DORAMA_BASE: Record<string, string> = {
  with_origin_country: 'KR',
  without_genres: '10764',
}

const CATEGORY_ROWS: Record<string, { params: Record<string, string>; title?: string }[]> = {
  doramas: [
    { title: 'EM ALTA', params: { ...DORAMA_BASE, with_genres: '18', sort_by: 'popularity.desc' } },
    { title: 'MELHORES AVALIADOS', params: { ...DORAMA_BASE, with_genres: '18', sort_by: 'vote_average.desc', 'vote_count.gte': '100' } },
    { title: 'SUSPENSE', params: { ...DORAMA_BASE, with_genres: '9648,80', sort_by: 'popularity.desc', 'vote_count.gte': '30' } },
    { title: 'LANÇAMENTOS', params: { ...DORAMA_BASE, with_genres: '18', sort_by: 'first_air_date.desc', 'first_air_date.gte': '2025-01-01', 'vote_count.gte': '10' } },
  ],
  animes: [
    { params: { with_genres: '16', sort_by: 'popularity.desc' } },
    { params: { with_genres: '16', sort_by: 'vote_average.desc', 'vote_count.gte': '200' } },
    { params: { with_genres: '16,10759', with_original_language: 'ja' } },
    { params: { with_genres: '16', sort_by: 'first_air_date.desc', 'first_air_date_date.gte': '2025-01-01' } },
  ],
  filmes: [
    { params: { sort_by: 'popularity.desc' } },
    { params: { sort_by: 'vote_average.desc', 'vote_count.gte': '500' } },
    { params: { with_genres: '28', sort_by: 'popularity.desc' } },
    { params: { sort_by: 'primary_release_date.desc', 'primary_release_date.gte': '2025-01-01' } },
  ],
  series: [
    { params: { sort_by: 'popularity.desc' } },
    { params: { sort_by: 'vote_average.desc', 'vote_count.gte': '500' } },
    { params: { with_genres: '10759', sort_by: 'popularity.desc' } },
    { params: { sort_by: 'first_air_date.desc', 'first_air_date_date.gte': '2025-01-01' } },
  ],
}

const tmdbImg = (path: string | null, size = 'w500') => path ? `https://image.tmdb.org/t/p/${size}${path}` : ''

const CHANNEL_COLORS = [
  '#8A6C34', '#9B3B33', '#3F6B52', '#8C5A2B', '#5A4A7A',
  '#8C4A5E', '#A0742F', '#2F6B63', '#3D5478', '#7A3B3B',
  '#4F3F6E', '#2F6260', '#8C5E2E', '#33605E', '#5C6B33',
]
const getChannelColor = (name: string) => {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return CHANNEL_COLORS[Math.abs(hash) % CHANNEL_COLORS.length]
}
const getChannelInitials = (name: string) => {
  const words = name.split(/[\s&]+/)
  return words.slice(0, 2).map(w => w[0]).join('').toUpperCase()
}

export default function App() {
  const [rows, setRows] = useState<RowData[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [activeCategory, setActiveCategory] = useState<string>('all')
  const [playerContent, setPlayerContent] = useState<any>(null)
  const [detailContent, setDetailContent] = useState<{ id: number; type: 'tv' | 'movie'; label: string } | null>(null)
  const [heroIndex, setHeroIndex] = useState(0)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [showCarouselModal, setShowCarouselModal] = useState(false)
  const [trendingAll, setTrendingAll] = useState<TMDBItem[]>([])
  const [searchResults, setSearchResults] = useState<TMDBItem[]>([])
  const [searching, setSearching] = useState(false)
  const [searchFilter, setSearchFilter] = useState<'all' | 'canais' | 'filmes-series'>('all')
  const [featuredIndex, setFeaturedIndex] = useState(0)
  const heroTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const heroData = rows.filter(r => r.categoryId === 'filmes').slice(0, 3).flatMap(r => r.data).filter((_, i) => i < 5)
  const displayedRows = activeCategory === 'all' ? rows : rows.filter(r => r.categoryId === activeCategory)

  // Load history
  useEffect(() => {
    try {
      const saved = localStorage.getItem('biribinha_history')
      if (saved) setHistory(JSON.parse(saved))
    } catch {}
  }, [])

  // Fetch ALL data on mount
  useEffect(() => {
    let cancelled = false
    setLoading(true)

    const fetchAll = async () => {
      const allRows: RowData[] = []

      for (const cat of CATEGORIES) {
        const catRows = (CATEGORY_ROWS as any)[cat.id]

        if (!catRows) continue // Pula categorias sem config de busca (ex: canais)

        const discoverEndpoint = `/discover/${cat.type}`
        try {
          const results = await Promise.all(
            catRows.map((row: any) => tmdbApi.get(discoverEndpoint, { params: row.params }))
          )
          if (cancelled) return
          results.forEach((res: any, i: number) => {
            allRows.push({
              categoryId: cat.id,
              title: `${cat.prefix} • ${(catRows[i] as any)?.title ?? ROWS_CONFIG[i].title}`,
              data: res.data.results.slice(0, 20),
            })
          })
        } catch (e) {
          console.error(`Erro ao carregar ${cat.label}`, e)
        }
      }

      // Adiciona canais de TV agrupados por categoria
      for (const chCat of ['Filmes e Séries', 'Esportes', 'Notícias', 'Infantil', 'Documentários', 'Música', 'Abertos']) {
        const filtered = CHANNELS.filter(c => c.category === chCat)
        if (filtered.length === 0) continue
        allRows.push({
          categoryId: 'canais',
          title: `CANAIS • ${chCat.toUpperCase()}`,
          data: filtered.map(ch => ({
            id: ch.id as any,
            name: ch.name,
            title: ch.name,
            poster_path: null,
            backdrop_path: null,
            vote_average: 0,
            overview: ch.category,
            media_type: 'canal',
            // Campo customizado para identificar o slug
            ...({ slug: toSlug(ch.name) } as any),
          })),
        })
      }

      // Adiciona eventos esportivos
      try {
        const liveEvents = await reidos.getEvents({ status: 'live' })
        if (!cancelled && liveEvents.length > 0) {
          allRows.push({
            categoryId: 'eventos',
            title: 'EVENTOS • AO VIVO',
            data: liveEvents.slice(0, 20).map(ev => ({
              id: ev.id as any,
              name: ev.title,
              title: ev.title,
              poster_path: ev.poster || null,
              backdrop_path: ev.poster || null,
              vote_average: 0,
              overview: `${ev.competition} • ${ev.category}`,
              media_type: 'event',
              ...({ eventData: ev } as any),
            })),
          })
        }
        const upcomingEvents = await reidos.getEvents({ status: 'upcoming' })
        if (!cancelled && upcomingEvents.length > 0) {
          allRows.push({
            categoryId: 'eventos',
            title: 'EVENTOS • PRÓXIMOS',
            data: upcomingEvents.slice(0, 20).map(ev => ({
              id: ev.id as any,
              name: ev.title,
              title: ev.title,
              poster_path: ev.poster || null,
              backdrop_path: ev.poster || null,
              vote_average: 0,
              overview: `${ev.competition} • ${ev.category}`,
              media_type: 'event',
              ...({ eventData: ev } as any),
            })),
          })
        }
      } catch (e) {
        console.error('Erro ao carregar eventos', e)
      }

      if (!cancelled) {
        setRows(allRows)
        setLoading(false)
      }
    }

    fetchAll()
    return () => { cancelled = true }
  }, [])

  // Fetch trending movies for carousel modal
  useEffect(() => {
    tmdbApi.get('/trending/movie/week').then(res => {
      setTrendingAll(res.data.results.slice(0, 15))
    }).catch(() => {})
  }, [])

  // Hero auto-play
  useEffect(() => {
    if (heroData.length < 2) return
    heroTimerRef.current = setInterval(() => {
      setHeroIndex(prev => (prev + 1) % heroData.length)
    }, 8000)
    return () => {
      if (heroTimerRef.current) clearInterval(heroTimerRef.current)
    }
  }, [heroData.length])

  // Search via TMDB API
  useEffect(() => {
    setSearchFilter('all')
    if (!searchTerm.trim()) {
      setSearchResults([])
      return
    }
    const timer = setTimeout(() => {
      setSearching(true)
      tmdbApi.get('/search/multi', { params: { query: searchTerm } })
        .then(res => setSearchResults(res.data.results.slice(0, 20)))
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false))
    }, 400)
    return () => clearTimeout(timer)
  }, [searchTerm])

  const handleItemClick = useCallback((item: TMDBItem & { slug?: string; eventData?: reidos.EventData }) => {
    if (item.media_type === 'canal') {
      setPlayerContent({ id: 0, type: 'canal', title: item.name || item.title || '', slug: item.slug || toSlug(item.name || item.title || '') })
      return
    }
    if (item.media_type === 'event' && item.eventData) {
      setPlayerContent({ id: 0, type: 'evento', title: item.title || '', eventData: item.eventData })
      return
    }
    const isMovie = !!item.title || item.media_type === 'movie'
    setDetailContent({ id: item.id, type: isMovie ? 'movie' : 'tv', label: isMovie ? 'filmes' : 'series' })
  }, [])

  const handleHeroPlay = useCallback((item: TMDBItem) => {
    const title = item.title || item.name || 'Título'
    if (item.title || item.media_type === 'movie') {
      setPlayerContent({ id: item.id, type: 'filme', title })
      saveToHistory(item, 'filme')
    } else {
      setDetailContent({ id: item.id, type: 'tv', label: 'series' })
    }
  }, [])

  const saveToHistory = (item: TMDBItem, type: string) => {
    const title = item.title || item.name || 'Título'
    const entry: HistoryItem = {
      id: item.id,
      title,
      poster: item.poster_path || '',
      type,
      timestamp: Date.now(),
    }
    setHistory(prev => {
      const filtered = prev.filter(h => h.id !== item.id)
      const updated = [entry, ...filtered].slice(0, 10)
      try { localStorage.setItem('biribinha_history', JSON.stringify(updated)) } catch {}
      return updated
    })
  }

  const filteredHistory = history.filter(h =>
    h.title.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // --- Carousel Modal ---
  const CarouselModal = () => {
    const featured = trendingAll
    if (!featured.length) return null

    const item = featured[featuredIndex]
    const title = item.title || item.name || ''

    return (
      <div className="fixed inset-0 z-[60] flex flex-col bg-black/95 backdrop-blur-sm">
        <div className="absolute left-0 right-0 top-0 z-10 bg-gradient-to-b from-black/95 to-transparent px-6 py-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.4em] text-cine-gold">
              <Sparkles size={15} /> Em cartaz
            </h2>
            <button onClick={() => setShowCarouselModal(false)} aria-label="Fechar" className="p-2 text-cine-muted transition-colors hover:text-cine-cream">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="relative flex flex-1 items-center justify-center">
          <button
            onClick={() => setFeaturedIndex(prev => (prev - 1 + featured.length) % featured.length)}
            aria-label="Anterior"
            className="absolute left-2 z-10 p-2 text-white/50 transition-colors hover:text-cine-gold md:left-4"
          >
            <ChevronLeft size={28} />
          </button>

          <div className="mx-auto w-full max-w-5xl px-10 md:px-12">
            <div className="relative aspect-video overflow-hidden border border-white/10 shadow-2xl shadow-black">
              {item.backdrop_path && (
                <img src={tmdbImg(item.backdrop_path, 'original')} alt="" className="h-full w-full object-cover" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5 md:p-8">
                <p className="mb-2 text-[8px] font-semibold uppercase tracking-[0.4em] text-cine-gold md:text-[9px]">Sessão da noite</p>
                <h3 className="mb-3 font-display text-2xl text-cine-cream md:text-4xl">{title}</h3>
                <div className="mb-4 flex items-center gap-4 text-[10px] uppercase tracking-[0.2em] text-cine-muted md:text-xs">
                  <span className="flex items-center gap-1.5 text-cine-gold-soft">
                    <Star size={13} fill="currentColor" /> {item.vote_average?.toFixed(1)}
                  </span>
                  <span className="h-3 w-px bg-cine-line" />
                  <span>Filme</span>
                </div>
                <p className="mb-5 line-clamp-2 max-w-xl text-xs leading-relaxed text-cine-muted md:text-sm">{item.overview}</p>
                <button
                  onClick={() => {
                    setShowCarouselModal(false)
                    setPlayerContent({ id: item.id, type: 'filme', title })
                    saveToHistory(item, 'filme')
                  }}
                  className="flex items-center gap-2 bg-cine-gold px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-cine-gold-soft md:text-xs"
                >
                  <Play fill="currentColor" size={15} /> Assistir
                </button>
              </div>
            </div>

            {/* Thumbnail strip */}
            <div className="no-scrollbar mt-4 flex justify-center gap-2 overflow-x-auto px-4">
              {featured.map((f, i) => (
                <button
                  key={f.id}
                  onClick={() => setFeaturedIndex(i)}
                  aria-label={f.title || f.name || `Destaque ${i + 1}`}
                  className={`aspect-video w-16 flex-shrink-0 overflow-hidden border transition-all md:w-20 ${
                    i === featuredIndex ? 'scale-105 border-cine-gold opacity-100' : 'border-transparent opacity-40 hover:opacity-75'
                  }`}
                >
                  {f.backdrop_path && (
                    <img src={tmdbImg(f.backdrop_path, 'w200')} alt="" className="h-full w-full object-cover" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => setFeaturedIndex(prev => (prev + 1) % featured.length)}
            aria-label="Próximo"
            className="absolute right-2 z-10 p-2 text-white/50 transition-colors hover:text-cine-gold md:right-4"
          >
            <ChevronRight size={28} />
          </button>
        </div>

        {/* Progress dots */}
        <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2">
          {featured.slice(0, 7).map((_, i) => (
            <button
              key={i}
              onClick={() => setFeaturedIndex(i)}
              aria-label={`Destaque ${i + 1}`}
              className={`h-px transition-all duration-400 ${
                i === featuredIndex ? 'w-8 bg-cine-gold' : 'w-4 bg-white/25'
              }`}
            />
          ))}
        </div>
      </div>
    )
  }

  // --- Row Component ---
  const Row = ({ title, data, categoryId }: RowData) => {
    const scrollRef = useRef<HTMLDivElement>(null)
    const isDorama = categoryId === 'doramas'
    const [label, ...rest] = title.split('•').map(part => part.trim())
    const name = rest.join(' • ')
    const accentText = isDorama ? 'text-cine-rose' : 'text-cine-gold'
    const accentLine = isDorama ? 'bg-cine-rose/70' : 'bg-cine-gold/70'
    const cardHover = isDorama
      ? 'group-hover/card:border-cine-rose/50 group-hover/card:shadow-[0_24px_60px_-18px_rgba(224,176,163,0.32)]'
      : 'group-hover/card:border-cine-gold/50 group-hover/card:shadow-[0_24px_60px_-18px_rgba(200,163,92,0.32)]'

    const scroll = (dir: 'left' | 'right') => {
      if (!scrollRef.current) return
      const amount = scrollRef.current.clientWidth * 0.6
      scrollRef.current.scrollBy({ left: dir === 'left' ? -amount : amount, behavior: 'smooth' })
    }

    if (!data.length) return null

    return (
      <section className="cine-rise mb-10 md:mb-14">
        <div className="mb-4 flex items-end justify-between gap-4 px-4 md:mb-6 md:px-10">
          <div className="min-w-0">
            <div className="mb-1.5 flex items-center gap-2.5">
              <span className={`h-px w-6 flex-shrink-0 ${accentLine}`} />
              <span className={`text-[9px] font-semibold uppercase tracking-[0.4em] md:text-[10px] ${accentText}`}>{label}</span>
            </div>
            <h2 className="truncate font-display text-xl tracking-[0.06em] text-cine-cream md:text-3xl">{name || label}</h2>
          </div>
          {isDorama && (
            <span className="hidden flex-shrink-0 border border-cine-rose/30 px-2 py-1 text-[8px] font-semibold uppercase tracking-[0.3em] text-cine-rose sm:inline-block md:text-[9px]">
              Destaque
            </span>
          )}
        </div>

        <div className="group/row relative">
          <button
            onClick={() => scroll('left')}
            aria-label="Rolar para a esquerda"
            className="absolute bottom-0 left-0 top-0 z-10 flex w-10 items-center justify-start bg-gradient-to-r from-cine-bg to-transparent pl-1 opacity-0 transition-opacity group-hover/row:opacity-100 md:w-14"
          >
            <ChevronLeft size={22} className="text-cine-cream" />
          </button>
          <button
            onClick={() => scroll('right')}
            aria-label="Rolar para a direita"
            className="absolute bottom-0 right-0 top-0 z-10 flex w-10 items-center justify-end bg-gradient-to-l from-cine-bg to-transparent pr-1 opacity-0 transition-opacity group-hover/row:opacity-100 md:w-14"
          >
            <ChevronRight size={22} className="text-cine-cream" />
          </button>

          <div ref={scrollRef} className="flex gap-2.5 overflow-x-auto px-4 py-1 no-scrollbar md:gap-4 md:px-10 scroll-smooth">
            {data.map(item => (
              <div key={item.id} className="group/card w-[124px] flex-shrink-0 cursor-pointer md:w-[160px]">
                <div
                  className={`relative aspect-[2/3] overflow-hidden border border-white/[0.06] bg-cine-surface transition-all duration-500 group-hover/card:-translate-y-1 group-hover/card:scale-[1.03] ${cardHover}`}
                  onClick={() => handleItemClick(item)}
                >
                  {(item as any).media_type === 'canal' ? (
                    <img
                      src={`https://reidosembeds.com/img/${(item as any).id}.png`}
                      alt={(item as any).name || ''}
                      className="h-full w-full bg-cine-surface object-contain p-2"
                      loading="lazy"
                      onError={e => {
                        const name = (item as any).name || ''
                        const t = e.currentTarget
                        t.style.display = 'none'
                        t.insertAdjacentHTML('afterend', `
                          <div class="w-full h-full flex flex-col items-center justify-center gap-1 bg-[#111113]" style="height: 100%">
                            <div class="w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center shadow-lg" style="background-color: ${getChannelColor(name)}">
                              <span class="text-white font-black text-sm md:text-base">${getChannelInitials(name)}</span>
                            </div>
                            <span class="text-[#f3eee3] font-bold text-[10px] text-center px-1 leading-tight mt-1">${name}</span>
                            <span class="text-[#c8a35c] text-[8px] font-bold tracking-widest">AO VIVO</span>
                          </div>
                        `)
                      }}
                    />
                  ) : (item as any).media_type === 'event' ? (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-cine-surface p-1">
                      {(item as any).eventData?.visual_model === 'versus' ? (
                        <>
                          <div className="flex min-h-0 w-full flex-1 items-center justify-center gap-1">
                            <div className="flex h-full flex-1 items-center justify-center">
                              {(item as any).eventData?.time1?.startsWith('http') ? (
                                <img src={(item as any).eventData.time1} alt="" className="max-h-[70%] max-w-[70%] object-contain" loading="lazy" />
                              ) : (
                                <span className="truncate px-1 text-center text-[9px] font-black leading-tight text-cine-cream">{(item as any).eventData?.time1 || ''}</span>
                              )}
                            </div>
                            <div className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-cine-gold/15">
                              <span className="text-[8px] font-black text-cine-gold">VS</span>
                            </div>
                            <div className="flex h-full flex-1 items-center justify-center">
                              {(item as any).eventData?.time2?.startsWith('http') ? (
                                <img src={(item as any).eventData.time2} alt="" className="max-h-[70%] max-w-[70%] object-contain" loading="lazy" />
                              ) : (
                                <span className="truncate px-1 text-center text-[9px] font-black leading-tight text-cine-cream">{(item as any).eventData?.time2 || ''}</span>
                              )}
                            </div>
                          </div>
                          <div className="mt-0.5 text-center">
                            <span className="line-clamp-1 text-[8px] font-bold leading-tight text-cine-cream">{item.title || item.name}</span>
                            <span className="block truncate text-[6px] text-cine-dim">{(item as any).eventData?.competition || ''}</span>
                          </div>
                        </>
                      ) : (
                        <>
                          {(item as any).eventData?.poster ? (
                            <img src={(item as any).eventData.poster} alt="" className="min-h-0 w-full flex-1 object-cover" loading="lazy" />
                          ) : (
                            <div className="flex min-h-0 w-full flex-1 items-center justify-center px-2 text-center text-xs font-bold text-cine-dim">
                              {item.title || item.name}
                            </div>
                          )}
                          <div className="mt-0.5 text-center">
                            <span className="line-clamp-1 text-[8px] font-bold leading-tight text-cine-cream">{item.title || item.name}</span>
                            <span className="block truncate text-[6px] text-cine-dim">{(item as any).eventData?.competition || ''}</span>
                          </div>
                        </>
                      )}
                    </div>
                  ) : item.poster_path ? (
                    <img src={tmdbImg(item.poster_path)} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center px-2 text-center text-xs font-bold text-cine-dim">
                      {item.title || item.name}
                    </div>
                  )}
                  {(item as any).media_type !== 'canal' && (item as any).media_type !== 'event' && (
                    <div className="absolute right-1.5 top-1.5 flex items-center gap-1 border border-cine-gold/20 bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-cine-gold-soft backdrop-blur-sm">
                      <Star size={7} fill="currentColor" /> {item.vote_average?.toFixed(1)}
                    </div>
                  )}
                  {((item as any).media_type === 'canal' || (item as any).media_type === 'event') && (
                    <div className="absolute left-1.5 top-1.5 flex items-center gap-1 bg-cine-live px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.15em] text-white">
                      <Radio size={8} /> Ao vivo
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/85 via-cine-gold/10 to-transparent opacity-0 transition-opacity duration-300 group-hover/card:opacity-100">
                    <div className="flex h-10 w-10 scale-90 items-center justify-center rounded-full bg-cine-gold text-black shadow-lg shadow-black/50 transition-transform group-hover/card:scale-100 md:h-11 md:w-11">
                      <Play size={16} fill="currentColor" />
                    </div>
                  </div>
                </div>
                <p className="mt-2 truncate px-0.5 text-[10px] font-medium text-cine-muted transition-colors group-hover/card:text-cine-cream md:text-[11px]">
                  {item.title || item.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    )
  }

  const handlePlay = useCallback((c: { id: number; type: 'filme' | 'serie' | 'canal'; title: string; season?: number; episode?: number; slug?: string }) => {
    setPlayerContent(c)
  }, [])

  // PLAYER PAGE
  if (playerContent) {
    return (
      <PlayerPage
        id={playerContent.id}
        type={playerContent.type}
        title={playerContent.title}
        season={playerContent.season}
        episode={playerContent.episode}
        slug={playerContent.slug}
        eventData={playerContent.eventData}
        onBack={() => setPlayerContent(null)}
      />
    )
  }

  // DETAILS PAGE
  if (detailContent) {
    return (
      <Details
        itemId={detailContent.id}
        categoryType={detailContent.type}
        onBack={() => setDetailContent(null)}
        onPlay={handlePlay}
      />
    )
  }

  return (
    <div className="cine-grain min-h-screen bg-cine-bg text-cine-cream">
      {/* HEADER */}
      <header className="relative z-50">
        <div className="sticky top-0 z-50 border-b border-cine-line/80 bg-cine-bg/85 backdrop-blur-xl">
        <div className="h-px w-full bg-gradient-to-r from-transparent via-cine-gold/50 to-transparent" />
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 md:px-8 md:py-4">
          <h1 className="flex-shrink-0 font-display text-[15px] leading-none tracking-[0.16em] md:text-lg xl:text-2xl">
            BIRIBINHA<span className="text-cine-gold"> FLIX</span>
          </h1>

          <nav className="no-scrollbar hidden min-w-0 flex-1 items-center gap-0.5 overflow-x-auto md:flex xl:gap-1">
            {[{ id: 'all', label: 'Todos', icon: MonitorPlay }, ...CATEGORIES].map(cat => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                aria-label={cat.label}
                title={cat.label}
                className={`flex items-center gap-1.5 whitespace-nowrap border-b px-2 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors xl:px-3 xl:text-[11px] xl:tracking-[0.18em] ${
                  activeCategory === cat.id
                    ? cat.id === 'doramas'
                      ? 'border-cine-rose text-cine-cream'
                      : 'border-cine-gold text-cine-cream'
                    : cat.id === 'doramas'
                      ? 'border-transparent text-cine-rose/80 hover:text-cine-cream'
                      : 'border-transparent text-cine-muted hover:text-cine-cream'
                }`}
              >
                <cat.icon size={13} className="lg:hidden" />
                <span className="hidden lg:inline">{cat.label}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 md:gap-3">
            <button
              type="button"
              onClick={() => setShowCarouselModal(true)}
              className="hidden items-center gap-2 border border-cine-gold/40 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-cine-gold transition-colors hover:bg-cine-gold/10 hover:text-cine-gold-soft 2xl:flex"
            >
              <Sparkles size={14} /> Em cartaz
            </button>

            <div className="relative hidden max-w-[170px] flex-1 lg:block xl:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-cine-dim" size={15} />
              <input
                type="text"
                placeholder="Pesquisar no acervo..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full border border-cine-line bg-transparent py-2 pl-9 pr-4 text-xs text-cine-cream outline-none transition-colors placeholder:text-cine-dim focus:border-cine-gold/60 md:text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowCarouselModal(true)}
              aria-label="Destaques em cartaz"
              className="border border-cine-gold/40 p-2 text-cine-gold 2xl:hidden"
            >
              <Sparkles size={16} />
            </button>
          </div>
        </div>

        {/* Mobile search */}
        <div className="px-4 pb-3 lg:hidden">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-cine-dim" size={15} />
            <input
              type="text"
              placeholder="Pesquisar no acervo..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full border border-cine-line bg-transparent py-2 pl-9 pr-4 text-xs text-cine-cream outline-none placeholder:text-cine-dim focus:border-cine-gold/60"
            />
          </div>
        </div>
        </div>

        {/* Mobile categories */}
        <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-cine-line/60 bg-cine-bg/95 px-4 py-2 md:hidden">
          {[{ id: 'all', label: 'Todos', icon: MonitorPlay }, ...CATEGORIES].map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`flex flex-shrink-0 items-center gap-1.5 border px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] transition-colors ${
                activeCategory === cat.id
                  ? cat.id === 'doramas'
                    ? 'border-cine-rose text-cine-rose'
                    : 'border-cine-gold text-cine-gold'
                  : cat.id === 'doramas'
                    ? 'border-cine-rose/25 text-cine-rose/80'
                    : 'border-cine-line text-cine-muted'
              }`}
            >
              <cat.icon size={12} />
              {cat.label}
            </button>
          ))}
        </div>
      </header>

      {/* LOADING */}
      {loading ? (
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-cine-gold border-t-transparent" />
            <p className="text-[9px] font-semibold uppercase tracking-[0.4em] text-cine-dim">Projetando</p>
          </div>
        </div>
      ) : searchTerm ? (
        /* SEARCH RESULTS */
        <main className="mx-auto max-w-[1600px] px-4 py-8 md:px-10 md:py-12">
          <p className="mb-2 text-[9px] font-semibold uppercase tracking-[0.4em] text-cine-gold">Acervo</p>
          <h2 className="mb-6 font-display text-2xl text-cine-cream md:text-4xl">
            Resultados para <span className="italic text-cine-gold-soft">“{searchTerm}”</span>
          </h2>

          {/* FILTRO DE BUSCA */}
          <div className="mb-8 flex items-center gap-2">
            {([{ id: 'all', label: 'Todos' }, { id: 'canais', label: 'Canais' }, { id: 'filmes-series', label: 'Filmes e Séries' }] as const).map(f => (
              <button
                key={f.id}
                onClick={() => setSearchFilter(f.id)}
                className={`border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors ${
                  searchFilter === f.id
                    ? 'border-cine-gold bg-cine-gold text-cine-bg'
                    : 'border-cine-line text-cine-muted hover:border-cine-gold/40 hover:text-cine-cream'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredHistory.length > 0 && (
            <div className="mb-10">
              <div className="mb-4 flex items-center gap-3">
                <span className="h-px w-6 bg-cine-gold/70" />
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.3em] text-cine-muted">Continuar assistindo</h3>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-4 lg:grid-cols-6">
                {filteredHistory.map(item => (
                  <div
                    key={item.id}
                    className="group cursor-pointer"
                    onClick={() => {
                      setPlayerContent({ id: item.id, type: item.type, title: item.title })
                    }}
                  >
                    <div className="relative aspect-[2/3] overflow-hidden border border-white/[0.06] bg-cine-surface transition-all duration-500 group-hover:-translate-y-1 group-hover:border-cine-gold/50 group-hover:shadow-[0_24px_60px_-18px_rgba(200,163,92,0.3)]">
                      {item.poster ? (
                        <img src={tmdbImg(item.poster)} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center px-2 text-center text-xs font-bold text-cine-dim">{item.title}</div>
                      )}
                      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/85 via-cine-gold/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-cine-gold text-black shadow-lg shadow-black/50">
                          <Play size={16} fill="currentColor" />
                        </div>
                      </div>
                    </div>
                    <p className="mt-2 truncate px-0.5 text-[10px] font-medium text-cine-muted transition-colors group-hover:text-cine-cream md:text-[11px]">{item.title}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CANAIS - busca local */}
          {searchFilter !== 'filmes-series' && (() => {
            const q = searchTerm.toLowerCase()
            const found = CHANNELS.filter(c => c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q))
            if (found.length === 0) return null
            return (
              <div className="mb-8">
                <div className="mb-4 flex items-center gap-3">
                  <span className="h-px w-6 bg-cine-gold/70" />
                  <h3 className="text-[10px] font-semibold uppercase tracking-[0.3em] text-cine-muted">Canais</h3>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-4 lg:grid-cols-6">
                  {found.map(ch => (
                    <div
                      key={ch.id}
                      className="group cursor-pointer"
                      onClick={() => setPlayerContent({ id: 0, type: 'canal', title: ch.name, slug: toSlug(ch.name) })}
                    >
                      <div className="relative aspect-[2/3] overflow-hidden border border-white/[0.06] bg-cine-surface transition-all duration-500 group-hover:-translate-y-1 group-hover:scale-[1.03] group-hover:border-cine-gold/50 group-hover:shadow-[0_24px_60px_-18px_rgba(200,163,92,0.3)]">
                        <img
                          src={`https://reidosembeds.com/img/${ch.id}.png`}
                          alt={ch.name}
                          className="h-full w-full object-contain p-2"
                          loading="lazy"
                          onError={e => {
                            const t = e.currentTarget
                            t.style.display = 'none'
                            t.parentElement!.innerHTML = `
                              <div class="w-full h-full flex flex-col items-center justify-center gap-1 bg-[#111113]">
                                <div class="w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center shadow-lg" style="background-color: ${getChannelColor(ch.name)}">
                                  <span class="text-white font-black text-sm md:text-base">${getChannelInitials(ch.name)}</span>
                                </div>
                                <span class="text-[#f3eee3] font-bold text-[10px] text-center px-1 leading-tight mt-1">${ch.name}</span>
                                <span class="text-[#c8a35c] text-[8px] font-bold tracking-widest">${ch.category}</span>
                              </div>
                            `
                          }}
                        />
                      </div>
                      <p className="mt-2 truncate px-0.5 text-[10px] font-medium text-cine-muted transition-colors group-hover:text-cine-cream md:text-[11px]">{ch.name}</p>
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}

          {/* FILMES E SÉRIES (TMDB) */}
          {searchFilter !== 'canais' && searching ? (
            <div className="flex items-center justify-center py-20">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-cine-gold border-t-transparent" />
            </div>
          ) : searchResults.length > 0 ? (
            <>
              <div className="mb-4 mt-10 flex items-center gap-3">
                <span className="h-px w-6 bg-cine-gold/70" />
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.3em] text-cine-muted">Filmes e séries</h3>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-4 lg:grid-cols-6">
                {searchResults.filter(item => item.media_type !== 'person').map(item => {
                  const title = item.title || item.name || ''
                  const isMovie = item.media_type === 'movie'
                  return (
                    <div
                      key={item.id}
                      className="group cursor-pointer"
                      onClick={() => {
                        setDetailContent({ id: item.id, type: isMovie ? 'movie' : 'tv', label: isMovie ? 'filmes' : 'series' })
                      }}
                    >
                      <div className="relative aspect-[2/3] overflow-hidden border border-white/[0.06] bg-cine-surface transition-all duration-500 group-hover:-translate-y-1 group-hover:scale-[1.03] group-hover:border-cine-gold/50 group-hover:shadow-[0_24px_60px_-18px_rgba(200,163,92,0.3)]">
                        {item.poster_path ? (
                          <img src={tmdbImg(item.poster_path)} alt="" className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center px-2 text-center text-xs font-bold text-cine-dim">{title}</div>
                        )}
                        <div className="absolute right-1.5 top-1.5 flex items-center gap-1 border border-cine-gold/20 bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-cine-gold-soft backdrop-blur-sm">
                          <Star size={7} fill="currentColor" /> {item.vote_average?.toFixed(1)}
                        </div>
                        <div className="absolute left-1.5 top-1.5 border border-white/20 bg-black/60 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.2em] text-cine-cream backdrop-blur-sm">
                          {isMovie ? 'Filme' : 'Série'}
                        </div>
                        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/85 via-cine-gold/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100">
                          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-cine-gold text-black shadow-lg shadow-black/50">
                            <Play size={16} fill="currentColor" />
                          </div>
                        </div>
                      </div>
                      <p className="mt-2 truncate px-0.5 text-[10px] font-medium text-cine-muted transition-colors group-hover:text-cine-cream md:text-[11px]">{title}</p>
                      {item.release_date || item.first_air_date ? (
                        <p className="truncate px-0.5 text-[9px] text-cine-dim">{(item.release_date || item.first_air_date || '').split('-')[0]}</p>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            </>
          ) : null}

          {(() => {
            const q = searchTerm.toLowerCase()
            const hasChannels = CHANNELS.some(c => c.name.toLowerCase().includes(q))
            const hasTmdb = searchResults.length > 0
            const showChannels = searchFilter !== 'filmes-series' && hasChannels
            const showTmdb = searchFilter !== 'canais' && hasTmdb
            if (showChannels || showTmdb) return null
            return (
              <div className="flex flex-col items-center justify-center py-20 text-cine-dim">
                <Search size={36} className="mb-4" />
                <p className="text-sm font-medium">Nenhum resultado encontrado.</p>
              </div>
            )
          })()}
        </main>
      ) : (
        /* MAIN CONTENT */
        <main>
          {/* HERO BANNER */}
          {heroData.length > 0 && (
            <section className="relative min-h-[86svh] w-full overflow-hidden bg-black md:min-h-[92vh]">
              {heroData.map((item, i) => {
                const title = item.title || item.name || ''
                const overview = item.overview || ''
                const backdrop = item.backdrop_path
                const year = (item.release_date || item.first_air_date || '').split('-')[0]
                const active = i === heroIndex
                return (
                  <div
                    key={item.id}
                    aria-hidden={!active}
                    className={`absolute inset-0 transition-opacity duration-[1200ms] ease-out ${
                      active ? 'opacity-100' : 'pointer-events-none opacity-0'
                    }`}
                  >
                    {backdrop && (
                      <img
                        src={tmdbImg(backdrop, 'original')}
                        alt=""
                        className={`h-full w-full object-cover object-top md:object-center ${active ? 'cine-kenburns' : ''}`}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-cine-bg via-cine-bg/55 to-transparent" />
                    <div className="absolute inset-0 bg-gradient-to-r from-cine-bg via-cine-bg/75 via-35% to-transparent" />
                    <div className="cine-vignette absolute inset-0" />

                    <div className="absolute inset-x-4 bottom-[12%] max-w-2xl md:inset-x-16 md:bottom-[14%]">
                      <div className="mb-4 flex items-center gap-3">
                        <span className="h-px w-8 bg-cine-gold" />
                        <span className="text-[9px] font-semibold uppercase tracking-[0.45em] text-cine-gold md:text-[10px]">
                          Sessão da noite
                        </span>
                      </div>
                      <h2 className="mb-4 font-display text-[clamp(2.2rem,6vw,4.8rem)] leading-[0.98] text-cine-cream drop-shadow-[0_8px_30px_rgba(0,0,0,0.8)]">
                        {title}
                      </h2>
                      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-medium uppercase tracking-[0.2em] text-cine-muted md:text-[11px]">
                        {year && <span>{year}</span>}
                        <span className="h-3 w-px bg-cine-line" />
                        <span className="flex items-center gap-1.5 text-cine-gold-soft">
                          <Star size={11} fill="currentColor" /> {item.vote_average?.toFixed(1)}
                        </span>
                        <span className="h-3 w-px bg-cine-line" />
                        <span>Em cartaz</span>
                      </div>
                      <p className="mb-6 line-clamp-3 max-w-lg text-xs leading-relaxed text-cine-muted md:text-sm">
                        {overview}
                      </p>
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleHeroPlay(item)}
                          className="flex items-center gap-2 bg-cine-gold px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-cine-gold-soft md:px-8 md:text-xs"
                        >
                          <Play size={15} fill="currentColor" /> Assistir
                        </button>
                        <button
                          type="button"
                          onClick={() => handleItemClick(item)}
                          className="flex items-center gap-2 border border-cine-cream/25 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-cine-cream backdrop-blur-sm transition-colors hover:border-cine-cream/60 hover:bg-white/5 md:px-7 md:text-xs"
                        >
                          <Info size={15} /> Detalhes
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}

              {/* Indicador de slide */}
              <div className="absolute bottom-6 right-4 flex items-center gap-3 md:bottom-8 md:right-10">
                <span className="font-display text-lg text-cine-gold md:text-xl">{String(heroIndex + 1).padStart(2, '0')}</span>
                <div className="flex items-center gap-1.5">
                  {heroData.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setHeroIndex(i)}
                      aria-label={`Ir para o destaque ${i + 1}`}
                      className={`h-px transition-all duration-500 ${
                        i === heroIndex ? 'w-10 bg-cine-gold' : 'w-5 bg-white/25 hover:bg-white/50'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs text-cine-dim">{String(heroData.length).padStart(2, '0')}</span>
              </div>
            </section>
          )}

          {/* CONTINUE WATCHING */}
          {history.length > 0 && (
            <section className="mb-10 mt-8 md:mt-12">
              <div className="mb-4 flex items-center gap-3 px-4 md:px-10">
                <span className="h-px w-6 bg-cine-gold/70" />
                <h2 className="text-[9px] font-semibold uppercase tracking-[0.4em] text-cine-gold md:text-[10px]">Continuar assistindo</h2>
              </div>
              <div className="flex gap-3 overflow-x-auto px-4 no-scrollbar md:gap-4 md:px-10">
                {history.map(item => (
                  <div
                    key={`hist-${item.id}`}
                    className="group w-[180px] flex-shrink-0 cursor-pointer md:w-[220px]"
                    onClick={() => {
                      setPlayerContent({ id: item.id, type: item.type, title: item.title })
                    }}
                  >
                    <div className="relative aspect-video overflow-hidden border border-white/[0.06] bg-cine-surface transition-all duration-500 group-hover:-translate-y-1 group-hover:border-cine-gold/50">
                      {item.poster ? (
                        <img src={tmdbImg(item.poster)} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center px-2 text-xs font-bold text-cine-dim">{item.title}</div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                      <div className="absolute inset-x-2 bottom-2 flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-cine-gold text-black opacity-0 transition-opacity group-hover:opacity-100">
                          <Play size={12} fill="currentColor" />
                        </div>
                        <p className="truncate text-[10px] font-medium text-cine-cream opacity-0 transition-opacity group-hover:opacity-100">
                          Retomar
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 truncate px-0.5 text-[10px] font-medium text-cine-muted transition-colors group-hover:text-cine-cream md:text-[11px]">{item.title}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ROWS */}
          {displayedRows.map(row => <Row key={row.title} {...row} />)}
          <div className="h-16 md:h-20" />
        </main>
      )}

      {/* CAROUSEL MODAL */}
      {showCarouselModal && <CarouselModal />}

      {/* FOOTER */}
      <footer className="border-t border-cine-line/70 bg-black py-14 text-center md:py-20">
        <div className="mx-auto max-w-[1600px] px-6">
          <div className="mx-auto mb-8 h-px w-24 bg-gradient-to-r from-transparent via-cine-gold/60 to-transparent" />
          <h3 className="font-display text-2xl tracking-[0.18em] text-cine-cream md:text-3xl">
            BIRIBINHA<span className="text-cine-gold"> FLIX</span>
          </h3>
          <p className="mt-3 text-[8px] font-semibold uppercase tracking-[0.5em] text-cine-dim md:text-[9px]">Cinema em casa</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[9px] font-semibold uppercase tracking-[0.28em] text-cine-muted md:text-[10px]">
            <span className="text-cine-rose">Doramas</span>
            <span className="text-cine-line">/</span>
            <span>Animes</span>
            <span className="text-cine-line">/</span>
            <span>Filmes</span>
            <span className="text-cine-line">/</span>
            <span>Séries</span>
            <span className="text-cine-line">/</span>
            <span>Canais</span>
            <span className="text-cine-line">/</span>
            <span>Eventos</span>
          </div>
          <p className="mt-10 text-[8px] font-semibold uppercase tracking-[0.35em] text-cine-dim md:text-[9px]">
            Bitsoul Technology • Biribinha Flix © {new Date().getFullYear()}
          </p>
          <p className="mt-3 text-[7px] uppercase tracking-[0.4em] text-cine-dim/60 md:text-[8px]">
            Todos os direitos reservados
          </p>
        </div>
      </footer>
    </div>
  )
}
