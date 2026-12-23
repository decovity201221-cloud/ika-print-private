import React, { useState } from 'react';
import {
  X,
  BookOpen,
  CheckCircle2,
  FileText,
  Camera,
  Database,
  ChevronRight,
  ChevronLeft,
  Lock,
} from 'lucide-react';

interface TutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({ isOpen, onClose }) => {
  const [currentStep, setCurrentStep] = useState<number>(0);

  if (!isOpen) return null;

  const steps = [
    {
      title: '1. Hitung Otomatis Ukuran Indoor & DTF (Roll Fix 120cm, 100cm, 35cm)',
      icon: <Lock className="w-6 h-6 text-amber-500" />,
      desc: 'Bahan cetak Indoor dan DTF memiliki lebar roll tetap (120 cm, 100 cm, 150 cm, atau 35 cm DTF). Sisi roll terkunci dan sisi variabel bisa diubah bebas.',
      points: [
        'Ukuran 120x100cm: Sisi 120 cm terkunci. Hanya ukuran panjang variabel 100 cm yang dapat diubah.',
        'DTF 35x100cm: Ukuran 35 cm fixed, harga mengacu pada ukuran variabel yang 100 cm (@ Rp 35.000).',
        'Harga secara otomatis mengikuti ukuran panjang variabel yang dicetak.',
        'Tersedia tombol preset instan (100cm, 150cm, 200cm) untuk kemudahan kasir.',
      ],
    },
    {
      title: '2. Membuat Lembar Faktur & Kategori Lain-Lain',
      icon: <FileText className="w-6 h-6 text-red-500" />,
      desc: 'Tersedia kategori lengkap: Document, Outdoor, Indoor, Finishing, serta Lain-Lain (Design/Edit, DTF, Gantungan Kunci, Pin Peniti, Lanyard, Nota A4/F4/A5/A6).',
      points: [
        'Klik tombol "Katalog Lengkap" atau "Pilih Cepat Produk" untuk memilih produk.',
        'Kuantitas minimal otomatis menyesuaikan keterangan PDF (misal Nota A4/F4 min 10 buku, Nota A5 min 20 buku, Nota A6 min 40 buku, Gantungan Kunci/Pin min 50 pcs).',
        'Harga grosir bertingkat otomatis dihitung saat mengubah Qty.',
      ],
    },
    {
      title: '3. Screenshot Faktur Langsung untuk WhatsApp',
      icon: <Camera className="w-6 h-6 text-emerald-500" />,
      desc: 'Ambil gambar visual nota faktur beresolusi tinggi yang siap kirim ke pelanggan melalui WhatsApp.',
      points: [
        'Klik "Salin Screenshot WA": Gambar otomatis tersalin ke clipboard. Buka WhatsApp Web lalu cukup tekan Ctrl + V (Paste)!',
        'Klik "Unduh PNG": Menyimpan gambar fisik nota ke komputer atau HP Anda.',
        'Klik "Format WA": Menyalin format teks ringkasan faktur untuk pesan chat WA.',
        'Klik "Cetak": Mencetak langsung ke printer kasir / printer A4 atau simpan sebagai PDF.',
      ],
    },
    {
      title: '4. Riwayat Database & Database Bahan Terenkripsi',
      icon: <Database className="w-6 h-6 text-purple-500" />,
      desc: 'Setiap faktur yang disimpan akan tercatat di database lokal & server riwayat secara permanen.',
      points: [
        'Buka tab "Riwayat Database" untuk melihat daftar transaksi, cari nomor faktur, dan ekspor ke Excel CSV.',
        'Buka tombol "Database Bahan & Harga" untuk mengubah harga satuan dasar atau menambahkan bahan percetakan baru.',
        'Perubahan harga otomatis tersinkronisasi ke seluruh IP/perangkat yang mengakses.',
      ],
    },
  ];

  const active = steps[currentStep];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-2xl bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex items-center justify-between px-5 py-4 bg-neutral-900 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Panduan Penggunaan PrintSheet Ika Print
              </h3>
              <p className="text-[11px] text-neutral-400">
                Fitur faktur penjualan, kalkulator indoor/DTF fixed roll &amp; screenshot WhatsApp
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan penggunaan"
            title="Tutup"
            className="p-1.5 text-neutral-400 hover:text-white rounded-md hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* STEP PROGRESS */}
        <div className="grid grid-cols-4 gap-1 p-3 bg-neutral-100 dark:bg-neutral-950 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
          {steps.map((st, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setCurrentStep(idx)}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
                currentStep === idx
                  ? 'bg-red-600 text-white shadow-xs'
                  : idx < currentStep
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                  : 'bg-white dark:bg-neutral-900 text-neutral-500'
              }`}
            >
              Step {idx + 1}
            </button>
          ))}
        </div>

        {/* STEP CONTENT */}
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0">
              {active.icon}
            </div>
            <div>
              <h4 className="text-base font-extrabold text-neutral-900 dark:text-white">
                {active.title}
              </h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {active.desc}
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            {active.points.map((pt, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700/60 flex items-start gap-2.5 text-xs"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  {pt}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* FOOTER */}
        <div className="px-5 py-3.5 bg-neutral-50 dark:bg-neutral-950 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between shrink-0">
          <button
            type="button"
            disabled={currentStep === 0}
            onClick={() => setCurrentStep((p) => Math.max(0, p - 1))}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Sebelumnya</span>
          </button>

          <div className="flex items-center gap-2">
            {currentStep < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentStep((p) => Math.min(steps.length - 1, p + 1))}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <span>Selanjutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Mulai Gunakan Aplikasi
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
