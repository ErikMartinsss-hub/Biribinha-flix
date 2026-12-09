const BASE = 'https://myembed.biz'

export type EmbedMediaType = 'filme' | 'serie'

/**
 * Monta a URL do player MyEmbed.
 * Aceita IDs do TMDB (ex: 550) ou IMDB (ex: tt0137523).
 */
export const getStreamUrl = (
  type: EmbedMediaType,
  id: number | string,
  season?: number,
  episode?: number,
) => {
  const mediaId = encodeURIComponent(String(id).trim())

  if (type === 'serie') {
    return `${BASE}/serie/${mediaId}/${season ?? 1}/${episode ?? 1}`
  }

  return `${BASE}/filme/${mediaId}`
}
