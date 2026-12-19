import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { COLD_REGION_CITIES } from '../data/cities'
import { useT } from '../i18n/useT'
import { useAppContext } from '../state/AppContext'
import { playSpeech, stopPlayback } from './audio'

export const ALERT_TEMP = 6

const CITY_KEY = 'alaav:weather-city:v1'
const WEATHER_KEY = 'alaav:weather:v1'
const WEATHER_CACHE_MS = 3 * 60 * 60 * 1000
const TIP_KEYS = [
  'home.tip.1',
  'home.tip.2',
  'home.tip.3',
  'home.tip.4',
  'home.tip.5',
  'home.tip.6',
  'home.tip.7',
  'home.tip.8',
  'home.tip.9',
  'home.tip.10',
  'home.tip.11',
  'home.tip.12',
  'home.tip.13',
  'home.tip.14',
] as const

function getSavedCity() {
  try {
    const savedName = window.localStorage.getItem(CITY_KEY)
    return COLD_REGION_CITIES.find((city) => city.name.en === savedName) ?? COLD_REGION_CITIES[0]
  } catch {
    return COLD_REGION_CITIES[0]
  }
}

function readWeatherCache(cityName: string) {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(WEATHER_KEY) ?? 'null')
    if (
      value !== null &&
      typeof value === 'object' &&
      'city' in value &&
      value.city === cityName &&
      'at' in value &&
      typeof value.at === 'number' &&
      Date.now() - value.at >= 0 &&
      Date.now() - value.at < WEATHER_CACHE_MS &&
      'minTemp' in value &&
      typeof value.minTemp === 'number' &&
      Number.isFinite(value.minTemp)
    ) {
      return value.minTemp
    }
  } catch {
    return null
  }
  return null
}

function saveWeatherCache(cityName: string, minTemp: number) {
  try {
    window.localStorage.setItem(WEATHER_KEY, JSON.stringify({
      city: cityName,
      at: Date.now(),
      minTemp,
    }))
  } catch {
    // Weather remains usable when storage is disabled.
  }
}

function useOnlineStatus() {
  const [online, setOnline] = useState(() => window.navigator.onLine)

  useEffect(() => {
    const update = () => setOnline(window.navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  return online
}

function ColdBanner({ minTemp }: { minTemp: number | null }) {
  const t = useT()
  const { language } = useAppContext()
  if (minTemp === null || minTemp > ALERT_TEMP) return null

  return (
    <aside className="cold-wave-card cold-alert" role="status" aria-labelledby="cold-wave-title">
      <span className="cold-wave-mark" aria-hidden="true">✦</span>
      <div>
        <h2 id="cold-wave-title">
          {t('home.coldAlert').replace(
            '{temp}',
            new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(minTemp),
          )}
        </h2>
        <p>{t('home.coldTip')}</p>
        <p className="weather-caveat">{t('home.coldUnofficial')}</p>
        <p className="weather-caveat">
          <a href="https://mausam.imd.gov.in/" target="_blank" rel="noopener noreferrer">
            {t('home.officialWarning')}
          </a>
        </p>
        <Link to="/start">{t('home.coldFindSupport')}</Link>
      </div>
    </aside>
  )
}

function WarmthTip() {
  const t = useT()
  const { language } = useAppContext()
  const [audioState, setAudioState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle')
  const index = Math.floor(Date.now() / 86_400_000) % TIP_KEYS.length
  const tip = t(TIP_KEYS[index])

  useEffect(() => () => stopPlayback(false), [])

  async function toggleAudio() {
    if (audioState === 'playing') {
      stopPlayback()
      setAudioState('idle')
      return
    }
    if (audioState === 'loading') return

    setAudioState('loading')
    try {
      const started = await playSpeech(
        tip,
        language,
        () => setAudioState('idle'),
        () => setAudioState('error'),
      )
      setAudioState(started ? 'playing' : 'idle')
    } catch {
      setAudioState('error')
    }
  }

  return (
    <section className="warmth-tip-card" aria-labelledby="warmth-tip-title">
      <div>
        <p className="eyebrow">{t('home.tipEyebrow')}</p>
        <h2 id="warmth-tip-title">{t('home.tipTitle')}</h2>
        <p>{tip}</p>
        {audioState === 'error' && <p role="alert">{t('audio.unavailable')}</p>}
      </div>
      <button className="button button-secondary" type="button" onClick={toggleAudio}>
        {audioState === 'loading'
          ? t('audio.loading')
          : audioState === 'playing'
            ? t('audio.stop')
            : t('audio.listen')}
      </button>
    </section>
  )
}

export default function HomeUpdates() {
  const t = useT()
  const { language } = useAppContext()
  const online = useOnlineStatus()
  const [city, setCity] = useState(getSavedCity)
  const [minTemp, setMinTemp] = useState<number | null>(null)

  useEffect(() => {
    try {
      window.localStorage.setItem(CITY_KEY, city.name.en)
    } catch {
      // City selection remains available for this visit.
    }
  }, [city])

  useEffect(() => {
    let active = true
    setMinTemp(null)
    if (!online) return () => { active = false }

    const cached = readWeatherCache(city.name.en)
    if (cached !== null) {
      setMinTemp(cached)
      return () => { active = false }
    }

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
      '&daily=temperature_2m_min&timezone=auto&forecast_days=3'

    fetch(url, { signal: AbortSignal.timeout(8000), cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Weather forecast request failed.')
        return response.json() as Promise<{ daily?: { temperature_2m_min?: unknown } }>
      })
      .then((data) => {
        const values = data.daily?.temperature_2m_min
        if (!Array.isArray(values) || values.length === 0 ||
          !values.every((value) => typeof value === 'number' && Number.isFinite(value))) {
          throw new Error('Weather forecast was incomplete.')
        }
        const lowest = Math.min(...values)
        if (!active) return
        saveWeatherCache(city.name.en, lowest)
        setMinTemp(lowest)
      })
      .catch(() => {
        if (active) setMinTemp(null)
      })

    return () => { active = false }
  }, [city, online])

  return (
    <section className="home-updates" aria-label={t('home.weatherSection')}>
      <div className="city-picker">
        <label htmlFor="weather-city">{t('home.cityLabel')}</label>
        <select
          id="weather-city"
          value={city.name.en}
          onChange={(event) => {
            const selected = COLD_REGION_CITIES.find((item) => item.name.en === event.target.value)
            if (selected) setCity(selected)
          }}
        >
          {COLD_REGION_CITIES.map((item) => (
            <option key={item.name.en} value={item.name.en}>
              {item.name[language]} ({item.state[language]})
            </option>
          ))}
        </select>
      </div>
      <ColdBanner minTemp={minTemp} />
      <WarmthTip />
    </section>
  )
}
