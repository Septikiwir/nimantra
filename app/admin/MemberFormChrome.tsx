"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useToast, type ToastType } from "../Toast";
import { adminFetch } from "@/lib/admin-client";
import { formatBytes } from "@/lib/entitlements";

/**
 * Chrome form buat/edit khusus permukaan member (/dashboard):
 * toast kanan atas menggantikan alert(), chip batas paket/tier,
 * dan meter storage akun. Di permukaan admin (/admin) komponen ini
 * tidak dirender dan notify() jatuh ke alert() lama, sehingga
 * tampilan dan perilaku dashboard admin tidak berubah sama sekali.
 */
export function useMemberFormNotify(isMember: boolean) {
  const { showToast, toastNode } = useToast();
  const notify = (type: ToastType, message: string) => {
    if (isMember) showToast(type, message);
    else alert(message);
  };
  return { notify, toastNode: isMember ? toastNode : null };
}

export type FormFeatureLock = {
  label: string;
  video: boolean;
  music: boolean;
  galleryMax: number;
} | null;

type StorageInfo = {
  planLabel: string;
  usedBytes: number;
  quotaBytes: number | null;
  remainingBytes: number | null;
  schemaMissing: boolean;
};

/**
 * Chip batas hak yang jujur di atas form member: paket/trial yang
 * berlaku, kuota galeri, kunci video/musik, dan meter storage akun
 * (dibaca dari endpoint storage milik akun/workspace sendiri).
 * Server tetap penentu akhir semua batas ini.
 */
export function MemberLimitBar({
  featureLock,
  galleryCount,
}: {
  featureLock: FormFeatureLock;
  galleryCount: number;
}) {
  const [storage, setStorage] = useState<StorageInfo | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch<StorageInfo>("/api/account/storage")
      .then((info) => {
        if (active) setStorage(info);
      })
      .catch(() => {
        if (active) setStorage(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const storagePct =
    storage && storage.quotaBytes
      ? Math.min(100, Math.round((storage.usedBytes / storage.quotaBytes) * 100))
      : null;
  const storageWarn = storagePct !== null && storagePct >= 80;

  return (
    <div className="member-limit-bar" role="note" aria-label="Batas paket akun">
      <span className="member-limit-chip member-limit-chip-strong">
        {featureLock ? featureLock.label : storage?.planLabel || "Paket akun"}
      </span>
      {featureLock && (
        <>
          <span
            className={`member-limit-chip${galleryCount >= featureLock.galleryMax ? " member-limit-chip-warn" : ""}`}
          >
            Galeri {galleryCount}/{featureLock.galleryMax} foto
          </span>
          <span
            className={`member-limit-chip${featureLock.video ? " member-limit-chip-locked" : ""}`}
          >
            {featureLock.video ? "Video terkunci" : "Video terbuka"}
          </span>
          <span
            className={`member-limit-chip${featureLock.music ? " member-limit-chip-locked" : ""}`}
          >
            {featureLock.music ? "Musik terkunci" : "Musik terbuka"}
          </span>
          {featureLock.label === "Trial" && (
            <span className="member-limit-chip member-limit-chip-warn">
              Amplop digital aktif selama trial
            </span>
          )}
        </>
      )}
      {storage && !storage.schemaMissing && storage.quotaBytes !== null && (
        <span
          className={`member-limit-chip member-limit-storage${storageWarn ? " member-limit-chip-warn" : ""}`}
        >
          Storage {formatBytes(storage.usedBytes)} dari{" "}
          {formatBytes(storage.quotaBytes)}
          <span className="member-limit-meter" aria-hidden="true">
            <span style={{ width: `${storagePct ?? 0}%` }} />
          </span>
          {storageWarn ? "hampir penuh" : `sisa ${formatBytes(storage.remainingBytes ?? 0)}`}
        </span>
      )}
      {(featureLock?.video || featureLock?.music || storageWarn) && (
        <Link href="/dashboard" className="member-limit-upgrade">
          Lihat paket &amp; upgrade
        </Link>
      )}
    </div>
  );
}

/** Tanggal hari ini WIB (YYYY-MM-DD) untuk warning tanggal lampau. */
export function todayWib(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Jam WIB HH:MM untuk status "Tersimpan HH:MM WIB". */
export function nowWibTime(): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(new Date())
    .replace(".", ":");
}
