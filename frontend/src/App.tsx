import { Component, useEffect, useState, type ReactNode } from 'react'
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
} from 'react-router-dom'
import { AppProvider, useAppContext } from './state/AppContext'
import { useT } from './i18n/useT'
import IntakePage from './pages/IntakePage'
import CirclePage from './pages/CirclePage'
import KitPage from './pages/KitPage'
import PlanPage from './pages/PlanPage'
import ResultsPage from './pages/ResultsPage'
import SchemePage from './pages/SchemePage'
import StartPage from './pages/StartPage'
import HowWeDecidePage from './pages/HowWeDecidePage'
import HomeUpdates from './features/HomeUpdates'
import './App.css'
import './Flow.css'

function PlaceholderPage({ title }: { title: string }) {
  return (
    <section className="placeholder-page">
      <p className="eyebrow">{useT()('pages.comingSoon')}</p>
      <h1>{title}</h1>
    </section>
  )
}

function HomePage() {
  const t = useT()
  const steps = [
    { number: t('home.stepOne'), title: t('home.stepOneTitle'), body: t('home.stepOneBody') },
    { number: t('home.stepTwo'), title: t('home.stepTwoTitle'), body: t('home.stepTwoBody') },
    { number: t('home.stepThree'), title: t('home.stepThreeTitle'), body: t('home.stepThreeBody') },
  ]

  return (
    <div className="home-page">
      <section className="home-hero">
        <p className="eyebrow">{t('home.eyebrow')}</p>
        <h1>{t('home.title')}</h1>
        <p className="hero-description">{t('home.description')}</p>
        <Link className="button button-primary hero-button" to="/start">
          {t('home.start')}
          <span aria-hidden="true">→</span>
        </Link>
        <p className="hero-note">{t('home.freeNote')}</p>
      </section>

      <HomeUpdates />

      <section className="how-it-works" aria-labelledby="how-it-works-title">
        <p className="eyebrow">{t('home.stepsEyebrow')}</p>
        <h2 id="how-it-works-title">{t('home.stepsTitle')}</h2>
        <div className="step-grid">
          {steps.map((step) => (
            <article className="step-card" key={step.number}>
              <span className="step-number">{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}

function PrivacyPage() {
  const t = useT()
  const promises = [
    { title: t('privacy.promiseOneTitle'), body: t('privacy.promiseOneBody') },
    { title: t('privacy.promiseTwoTitle'), body: t('privacy.promiseTwoBody') },
    { title: t('privacy.promiseThreeTitle'), body: t('privacy.promiseThreeBody') },
  ]

  return (
    <section className="privacy-page">
      <p className="eyebrow">{t('privacy.eyebrow')}</p>
      <h1>{t('privacy.title')}</h1>
      <p className="page-intro">{t('privacy.intro')}</p>
      <ul className="promise-list">
        {promises.map((promise) => (
          <li className="promise-card" key={promise.title}>
            <span className="promise-check" aria-hidden="true">✓</span>
            <div>
              <h2>{promise.title}</h2>
              <p>{promise.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="privacy-disclaimer">{t('privacy.disclaimer')}</p>
    </section>
  )
}

function OfflineNotice() {
  const t = useT()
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

  return online ? null : (
    <p className="offline-banner banner" role="status">{t('offline.message')}</p>
  )
}

class ErrorBoundary extends Component<
  { children: ReactNode; fallbackMessage: string },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return <div className="error-message" role="alert">{this.props.fallbackMessage}</div>
    }
    return this.props.children
  }
}

function BottomNavigation() {
  const t = useT()
  const links = [
    { to: '/', label: t('nav.home'), end: true },
    { to: '/plan', label: t('nav.myPlan'), end: false },
    { to: '/privacy', label: t('nav.privacy'), end: false },
  ]

  return (
    <nav className="bottom-nav" aria-label={t('nav.mobile')}>
      {links.map((link) => (
        <NavLink
          end={link.end}
          key={link.to}
          to={link.to}
          className={({ isActive }) => isActive ? 'bottom-nav-link active' : 'bottom-nav-link'}
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  )
}

function AppLayout() {
  const t = useT()
  const {
    language,
    setLanguage,
    largeText,
    setLargeText,
    highContrast,
    setHighContrast,
    storageAvailable,
  } = useAppContext()

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">{t('a11y.skip')}</a>
      <header className="site-header">
        <div className="header-top">
          <Link className="wordmark" to="/" aria-label={t('brand.homeLabel')}>
            <span className="wordmark-symbol" aria-hidden="true">✦</span>
            <span>{t('brand.name')}</span>
          </Link>

          <div className="header-controls">
            <div className="language-toggle" role="group" aria-label={t('a11y.language')}>
              <button
                type="button"
                aria-pressed={language === 'en'}
                onClick={() => setLanguage('en')}
              >
                {t('a11y.english')}
              </button>
              <button
                type="button"
                aria-pressed={language === 'hi'}
                onClick={() => setLanguage('hi')}
              >
                {t('a11y.hindi')}
              </button>
            </div>
            <button
              className="setting-button"
              type="button"
              aria-label={largeText ? t('a11y.normalText') : t('a11y.largeText')}
              aria-pressed={largeText}
              onClick={() => setLargeText(!largeText)}
            >
              {largeText ? t('a11y.normalTextButton') : t('a11y.largeTextButton')}
            </button>
            <button
              className="setting-button contrast-button"
              type="button"
              aria-label={highContrast ? t('a11y.standardContrast') : t('a11y.highContrast')}
              aria-pressed={highContrast}
              onClick={() => setHighContrast(!highContrast)}
            >
              {highContrast ? t('a11y.standardContrast') : t('a11y.highContrast')}
            </button>
          </div>
        </div>

        <div className="header-bottom">
          <p className="brand-tagline">{t('brand.tagline')}</p>
          <nav className="desktop-nav" aria-label={t('nav.primary')}>
            <Link to="/start">{t('nav.start')}</Link>
            <Link to="/how-we-decide">{t('nav.howWeDecide')}</Link>
          </nav>
        </div>
      </header>

      {!storageAvailable && (
        <p className="storage-notice" role="status">{t('a11y.storageUnavailable')}</p>
      )}
      <OfflineNotice />

      <main className="main-content" id="main-content" tabIndex={-1}>
        <ErrorBoundary fallbackMessage={t('errors.app')}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/start" element={<StartPage />} />
            <Route path="/intake" element={<IntakePage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/scheme/:id" element={<SchemePage />} />
            <Route path="/plan" element={<PlanPage />} />
            <Route path="/kit" element={<KitPage />} />
            <Route path="/circle" element={<CirclePage />} />
            <Route path="/near-me" element={<PlaceholderPage title={t('pages.nearMe')} />} />
            <Route path="/how-we-decide" element={<HowWeDecidePage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </ErrorBoundary>
      </main>

      <footer className="site-footer">
        <span>{t('home.weatherAttribution')}</span>
        <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>
        <p>{t('results.disclaimer')}</p>
      </footer>

      <BottomNavigation />
    </div>
  )
}

function NotFoundPage() {
  const t = useT()
  return (
    <section className="placeholder-page">
      <p className="eyebrow">{t('errors.notFound')}</p>
      <h1>{t('errors.notFoundTitle')}</h1>
      <p>{t('errors.notFoundBody')}</p>
      <Link className="button button-primary" to="/">{t('nav.home')}</Link>
    </section>
  )
}

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppLayout />
      </BrowserRouter>
    </AppProvider>
  )
}

export default App
