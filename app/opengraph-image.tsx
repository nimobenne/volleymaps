import { renderOg, OG_SIZE } from '@/lib/og'

export const alt = 'VolleyMaps: find pickup volleyball in Toronto'
export const size = OG_SIZE
export const contentType = 'image/png'

export default function OgImage() {
  return renderOg({
    kicker: 'Toronto pickup volleyball',
    title: 'Find your next game',
    subtitle: 'Every drop-in, beach court and park game on one live map.',
    chips: ['Indoor', 'Beach', 'Grass', 'Free games'],
  })
}
