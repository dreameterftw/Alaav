import { Link } from 'react-router-dom'
import { useT } from '../i18n/useT'

export default function StartPage() {
  const t = useT()

  return (
    <section className="start-page flow-page">
      <p className="eyebrow">{t('pages.startEyebrow')}</p>
      <h1>{t('pages.startTitle')}</h1>
      <p className="page-intro">{t('pages.startDescription')}</p>
      <ul className="start-promises">
        <li>{t('pages.startPromiseOne')}</li>
        <li>{t('pages.startPromiseTwo')}</li>
        <li>{t('pages.startPromiseThree')}</li>
      </ul>
      <Link className="button button-primary" to="/intake">{t('pages.startButton')}</Link>
    </section>
  )
}
