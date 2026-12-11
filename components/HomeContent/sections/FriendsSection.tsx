'use client'
import { useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import styles from '../HomeContent.module.css'
import { renderHighlightedTitle } from '../shared'
import Image from 'next/image'

// Karakter merch Agendain (gambar dari tim, 4 Des 2026). Nama masih nama kerja,
// menunggu nama resmi + copy dari founder; nanti dipindah ke CMS.
const CHARACTERS = [
  { name: 'Lemon', src: '/merch/lemon.webp', w: 480 },
  { name: 'Gondolier', src: '/merch/gondolier.webp', w: 468 },
  { name: 'Ravioli', src: '/merch/ravioli.webp', w: 526 },
  { name: 'Gladiator', src: '/merch/gladiator.webp', w: 287 },
]
// Diulang agar lintasan penuh di layar lebar (4 karakter terlalu sedikit untuk berputar).
const FRIENDS = Array.from({ length: 12 }, (_, i) => CHARACTERS[i % CHARACTERS.length])
const N = FRIENDS.length

/** Jarak melingkar terpendek dari karakter aktif: -N/2..N/2 (negatif = di kiri). */
function dist(i: number, active: number) {
  const d = (((i - active) % N) + N) % N
  return d > N / 2 ? d - N : d
}

export default function FriendsSection() {
  // Karakter aktif selalu di tengah & membesar. Berputar: setelah yang terakhir
  // kembali ke yang pertama (dan sebaliknya).
  const [pos, setPos] = useState({ active: Math.floor(N / 2), prev: Math.floor(N / 2) })
  const go = (i: number) => setPos((p) => ({ prev: p.active, active: ((i % N) + N) % N }))
  const { active, prev } = pos
  // Swipe di layar sentuh: geser > 40px ke kiri = karakter berikutnya, ke kanan = sebelumnya.
  const touchX = useRef<number | null>(null)
  const onTouchEnd = (x: number) => {
    const start = touchX.current
    touchX.current = null
    if (start === null || Math.abs(x - start) < 40) return
    go(active + (x < start ? 1 : -1))
  }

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
        <div
          className={styles.friendsViewport}
          onTouchStart={(e) => { touchX.current = e.touches[0].clientX }}
          onTouchEnd={(e) => onTouchEnd(e.changedTouches[0].clientX)}
        >
          <ul className={styles.friendsTrack}>
            {FRIENDS.map((f, i) => {
              const d = dist(i, active)
              // Karakter yang pindah dari ujung satu ke ujung lain tidak dianimasikan
              // (kalau dianimasikan ia melintas di depan karakter lain).
              const wrapped = Math.abs(d - dist(i, prev)) > N / 2
              return (
                <li
                  key={i}
                  className={styles.friend}
                  style={{ '--d': d, transition: wrapped ? 'none' : undefined } as CSSProperties}
                >
                  <button
                    type="button"
                    className={d === 0 ? `${styles.friendBtn} ${styles.friendActive}` : styles.friendBtn}
                    aria-current={d === 0 ? 'true' : undefined}
                    onClick={() => go(i)}
                  >
                    <Image src={f.src} alt="" width={f.w} height={640} sizes="(max-width: 768px) 130px, 260px" className={styles.friendFigure} />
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
    </section>
  )
}
