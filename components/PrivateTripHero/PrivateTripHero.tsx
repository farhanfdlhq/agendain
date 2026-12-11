"use client";
import { fontStyleFrom } from '@/lib/font-style'
import { cmsLocalText, cmsText } from "@/lib/types/cms";
import Image from "next/image";
import { frameStyle, parseFrame } from "@/lib/image-frame";
import styles from "./PrivateTripHero.module.css";
import { Badge } from "@/components/ui/badge";
import { WhatsAppIcon } from "@/components/HomeContent/shared";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { parseGoldText } from "@/lib/utils/textFormatting";
import { generateWhatsAppLink } from "@/lib/utils";
import { waPrivateTripGeneral } from "@/lib/whatsapp-messages";

export default function PrivateTripHero({
  privatetripSettings = {},
}: {
  privatetripSettings?: Record<string, unknown>;
}) {
  const { locale } = useTranslation();
  const isEn = locale === "en";
  const getSetting = (key: string) => cmsLocalText(privatetripSettings, key, isEn);
  return (
    <div className={styles.heroSection}>
      <Image
        src={getSetting("heroImage") || "/private_trip_hero.png"}
        alt="Private Trip Europe"
        fill
        className={styles.heroBg}
        style={frameStyle(parseFrame(privatetripSettings?.heroImageFrame))}
        priority
        quality={85}
        sizes="100vw"
      />
      <div className={styles.heroOverlay} />

      <div className={styles.heroContent}>
        {/* Badge di atas judul (label pembuka), bukan di antara subjudul & tombol. */}
        <div className={styles.badges}>
          <Badge variant="outline" className={styles.badge}>
            {isEn
              ? "Indonesian Guide · Europe Expert"
              : "Guide Indonesia · Paham Eropa Luar Dalam"}
          </Badge>
          <Badge variant="outline" className={styles.badge}>
            {isEn ? "Exclusive" : "Eksklusif"}
          </Badge>
        </div>

        <h1 className={styles.title}>
          {parseGoldText(
            getSetting("heroTitle") ||
              (isEn
                ? "Exclusive Europe *Your Way*"
                : "Eropa Eksklusif *Sesuai Cara* Kamu"),
            styles,
            getSetting("heroTitleWeight"),
          )}
        </h1>

        <p
          className={styles.subtitle}
          style={{
            ...fontStyleFrom(getSetting("heroSubtitleWeight"), getSetting("heroSubtitleSize")),
          }}
        >
          {getSetting("heroSubtitle") ||
            "Itinerary fleksibel, jadwal bebas, personal guide. Cocok untuk keluarga, honeymoon, arisan, kantor, dan komunitas. Kami bantu urus semua dari A sampai Z."}
        </p>

        <div className={styles.actions}>
          <a href="#paket" className={styles.link}>
            {isEn ? "View Private Packages" : "Lihat Paket Private"} &rarr;
          </a>
          <a
            href={generateWhatsAppLink(
              cmsText(privatetripSettings, "whatsapp_number"),
              waPrivateTripGeneral(isEn),
            )}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.btnPrimary}
          >
            <WhatsAppIcon size={20} />
            {isEn ? "Chat Whatsapp Now" : "Chat Whatsapp Sekarang"}
          </a>
        </div>
      </div>
    </div>
  );
}
