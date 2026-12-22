import { leave } from '../../app/nav'
import { useText } from '../../app/text'
import { Button, IconButton } from '../../ui/controls'
import { BackIcon } from '../../ui/icons'
import { About } from './About'
import { Ai } from './Ai'
import { Data } from './Data'
import { install, useInstall } from './install'
import { Look } from './Look'
import styles from './settings.module.css'
import { words } from './text'

export default function Settings() {
  const t = useText(words)
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <IconButton label={t.back} onClick={() => leave()}>
          <BackIcon />
        </IconButton>
        <h1>{t.title}</h1>
      </header>
      <div className={styles.columns}>
        <div>
          <Look />
          <Ai />
        </div>
        <div>
          <Data />
          <Install />
          <About />
        </div>
      </div>
    </div>
  )
}

function Install() {
  const t = useText(words)
  const state = useInstall()
  if (state === 'installed') return null
  return (
    <section className="band" aria-label={t.install}>
      <h2 className="band-title">{t.install}</h2>
      <p className={styles.lead}>{t.installWhy}</p>
      {state === 'offer' ? (
        <Button className={styles.install} onClick={() => void install()}>
          {t.installButton}
        </Button>
      ) : (
        <ol className={styles.howTo}>
          {t.installSteps[state].map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {state === 'iphone' && <p className={styles.under}>{t.installIphone}</p>}
    </section>
  )
}
