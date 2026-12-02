'use client'
import { useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import styles from '../HomeContent.module.css'
import { renderHighlightedTitle } from '../shared'

// DUMMY: karakter merch Agendain belum ada. Nama, warna, dan teks di bawah hanya
// contoh tata letak untuk dibahas dengan founder; nanti diganti gambar karakter
// (PNG/WebP transparan) + nama dari CMS.
const TONES = [
  'var(--color-primary)', 'var(--color-dominant)', 'var(--color-accent-blue)',
  'var(--color-primary-disabled)', 'var(--color-dominant-hover)', 'var(--color-primary-active)',
]
const FRIENDS = Array.from({ length: 9 }, (_, i) => ({ name: `Karakter ${i + 1}`, tone: TONES[i % TONES.length] }))
const N = FRIENDS.length

/** Jarak melingkar terpendek dari karakter aktif: -N/2..N/2 (negatif = di kiri). */
function dist(i: number, active: number) {
  const d = (((i - active) % N) + N) % N
  return d > N / 2 ? d - N : d
}

/** Siluet netral pengganti gambar karakter. */
function Placeholder() {
  return (
    <svg viewBox="0 0 120 160" className={styles.friendFigure} aria-hidden="true">
      <circle cx="60" cy="46" r="30" fill="currentColor" />
      <rect x="28" y="80" width="64" height="74" rx="28" fill="currentColor" />
    </svg>
  )
}

export default function FriendsSection() {
  // Karakter aktif selalu di tengah & membesar. Berputar: setelah yang terakhir
  // kembali ke yang pertama (dan sebaliknya).
  const [pos, setPos] = useState({ active: Math.floor(N / 2), prev: Math.floor(N / 2) })
  const go = (i: number) => setPos((p) => ({ prev: p.active, active: ((i % N) + N) % N }))
  const { active, prev } = pos

  return (
    <section className={styles.friendsSection} aria-labelledby="friends-title">
      <div className={styles.container}>
        <div className={styles.whySectionHeader}>
          <span className={styles.friendsQuote}>{renderHighlightedTitle('Merchandise *Agendain*')}</span>
          <h2 id="friends-title" className={styles.whyTitleSub}>Kenalan sama teman jalan Agendain</h2>
        </div>
      </div>

      <div className={styles.friendsStage}>
        <span className={styles.friendsBackdrop} aria-hidden="true">Agendain Friends</span>
        <div className={styles.friendsViewport}>
          <ul className={styles.friendsTrack}>
            {FRIENDS.map((f, i) => {
              const d = dist(i, active)
              // Karakter yang pindah dari ujung satu ke ujung lain tidak dianimasikan
              // (kalau dianimasikan ia melintas di depan karakter lain).
              const wrapped = Math.abs(d - dist(i, prev)) > N / 2
              return (
                <li
                  key={f.name}
                  className={styles.friend}
                  style={{ '--d': d, transition: wrapped ? 'none' : undefined } as CSSProperties}
                >
                  <button
                    type="button"
                    className={d === 0 ? `${styles.friendBtn} ${styles.friendActive}` : styles.friendBtn}
                    style={{ color: f.tone }}
                    aria-current={d === 0 ? 'true' : undefined}
                    onClick={() => go(i)}
                  >
                    <Placeholder />
                    <span className={styles.friendName}>{f.name}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
        <button type="button" className={`${styles.friendsArrow} ${styles.friendsArrowPrev}`} aria-label="Karakter sebelumnya" onClick={() => go(active - 1)}>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <button type="button" className={`${styles.friendsArrow} ${styles.friendsArrowNext}`} aria-label="Karakter berikutnya" onClick={() => go(active + 1)}>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      <p className={styles.friendsNote}>Contoh tampilan. Gambar karakter, nama, dan teks menyusul.</p>
    </section>
  )
}
