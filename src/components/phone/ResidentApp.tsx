import {
  Camera,
  Check,
  FileText,
  ListChecks,
  LocateFixed,
  MapPin,
  Recycle,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { KEMANTREN_INFO } from '../../data/kemantren';
import {
  reportDisplayName,
  type ReportCategory,
  type ReportStatus,
  useSimStore,
} from '../../sim/store';
import { PhoneFrame } from '../PhoneFrame';
import styles from './ResidentApp.module.css';

type ResidentTab = 'lapor' | 'status' | 'pemilahan';

const KEMANTREN_NAMES = KEMANTREN_INFO.map((info) => info.name).sort((a, b) =>
  a.localeCompare(b, 'id'),
);

const STATUS_STEPS: { status: ReportStatus; label: string }[] = [
  { status: 'diterima', label: 'Diterima' },
  { status: 'ditugaskan', label: 'Ditugaskan' },
  { status: 'selesai', label: 'Selesai' },
];

const STATUS_LABEL: Record<ReportStatus, string> = {
  diterima: 'Diterima',
  ditugaskan: 'Ditugaskan ke petugas',
  selesai: 'Selesai',
};

const CATEGORY_LABEL: Record<ReportCategory, string> = {
  tumpukan: 'Tumpukan sampah',
  pembuangan_liar: 'Pembuangan liar',
};

const SORTING_ROWS = [
  { name: 'Gondokusuman', organik: 58, anorganik: 27, residu: 15 },
  { name: 'Jetis', organik: 52, anorganik: 31, residu: 17 },
  { name: 'Kotagede', organik: 61, anorganik: 24, residu: 15 },
  { name: 'Umbulharjo', organik: 49, anorganik: 33, residu: 18 },
];

function ReportStepper({ status }: { status: ReportStatus }) {
  const current = STATUS_STEPS.findIndex((step) => step.status === status);
  return (
    <div className={styles.stepper} aria-label={`Status laporan: ${STATUS_LABEL[status]}`}>
      {STATUS_STEPS.map((step, index) => (
        <div
          key={step.status}
          className={styles.step}
          data-done={index < current}
          data-current={index === current}
        >
          <span className={styles.stepDot}>
            {index < current ? <Check className="h-2.5 w-2.5" aria-hidden="true" /> : index + 1}
          </span>
          <span className={styles.stepLabel}>{step.label}</span>
        </div>
      ))}
    </div>
  );
}

function PhotoPlaceholder() {
  return (
    <div className={styles.photo} aria-label="Pratinjau foto ilustrasi">
      <svg viewBox="0 0 320 124" role="img" aria-hidden="true">
        <rect width="320" height="124" fill="var(--p-accent-soft)" />
        <rect y="78" width="320" height="46" fill="var(--p-surface-2)" />
        <path d="M0 78h320" stroke="var(--p-border)" strokeWidth="2" />
        <rect x="18" y="34" width="45" height="44" rx="3" fill="var(--p-surface)" />
        <rect x="25" y="42" width="12" height="10" rx="1" fill="var(--p-accent)" opacity="0.55" />
        <rect x="43" y="42" width="12" height="10" rx="1" fill="var(--p-accent)" opacity="0.35" />
        <rect x="70" y="47" width="34" height="31" rx="3" fill="var(--p-surface)" />
        <rect x="228" y="28" width="55" height="50" rx="3" fill="var(--p-surface)" />
        <rect x="236" y="37" width="16" height="12" rx="1" fill="var(--p-accent)" opacity="0.45" />
        <rect x="257" y="37" width="16" height="12" rx="1" fill="var(--p-accent)" opacity="0.55" />
        <rect x="116" y="56" width="82" height="22" rx="3" fill="var(--p-border)" opacity="0.5" />
        <path
          d="M138 67c0-8 6-14 13-14s13 6 13 14v10h-26V67Z"
          fill="var(--p-warn)"
          opacity="0.8"
        />
        <path
          d="M166 69c0-6 5-11 11-11s11 5 11 11v8h-22v-8Z"
          fill="var(--p-warn)"
          opacity="0.65"
        />
        <path
          d="M128 62c0-5 4-9 9-9s9 4 9 9v15h-18V62Z"
          fill="var(--p-warn)"
          opacity="0.9"
        />
        <path
          d="M186 72c0-5 4-9 9-9s9 4 9 9v6h-18v-6Z"
          fill="var(--p-warn)"
          opacity="0.55"
        />
        <rect x="0" y="101" width="320" height="4" fill="var(--p-border)" opacity="0.55" />
        <path d="M28 116h264" stroke="var(--p-surface)" strokeWidth="3" strokeDasharray="13 11" />
      </svg>
      <div className={styles.photoHint}>
        <span className={styles.photoIcon}>
          <Camera className="h-5 w-5" aria-hidden="true" />
        </span>
        <span>Foto ilustrasi · kamera</span>
      </div>
    </div>
  );
}

function LaporTab({
  category,
  setCategory,
  kemantren,
  setKemantren,
  note,
  setNote,
  anonymous,
  setAnonymous,
  submittedId,
  onSubmitted,
  onClearSubmitted,
  onOpenStatus,
}: {
  category: ReportCategory;
  setCategory: (category: ReportCategory) => void;
  kemantren: string;
  setKemantren: (name: string) => void;
  note: string;
  setNote: (note: string) => void;
  anonymous: boolean;
  setAnonymous: (anonymous: boolean) => void;
  submittedId: string | null;
  onSubmitted: (id: string) => void;
  onClearSubmitted: () => void;
  onOpenStatus: () => void;
}) {
  const submitReport = useSimStore((state) => state.submitReport);
  const reports = useSimStore((state) => state.reports);
  const lastEvent = useSimStore((state) => state.lastEvent);
  const submitted = submittedId
    ? reports.find((report) => report.id === submittedId)
    : undefined;
  const submittedHighlighted =
    !!submitted && lastEvent?.type === 'report' && lastEvent.refId === submitted.id;

  if (submitted) {
    return (
      <div
        key={`${submitted.id}-${submittedHighlighted ? lastEvent?.at : 'idle'}`}
        className={`${styles.card}${submittedHighlighted ? ' phone-highlight-ring' : ''}`}
      >
        <div className={styles.successIcon}>
          <Check className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className={styles.successTitle}>Laporan terkirim</h2>
        <p className={styles.successId}>
          {submitted.id} · {STATUS_LABEL[submitted.status]}
        </p>
        <p className={styles.note}>
          {submitted.anonymous ? 'Laporan anonim' : `Pelapor: ${submitted.reporterLabel}`} ·{' '}
          {submitted.kemantren}
        </p>
        <button type="button" className={styles.primary} onClick={onOpenStatus}>
          <ListChecks className="h-4 w-4" aria-hidden="true" />
          Lihat status
        </button>
        <button type="button" className={styles.secondary} onClick={onClearSubmitted}>
          Buat laporan baru
        </button>
      </div>
    );
  }

  return (
    <form
      className={styles.card}
      onSubmit={(event) => {
        event.preventDefault();
        submitReport({
          category,
          kemantren,
          note: note.trim() || undefined,
          anonymous,
        });
        const latest = useSimStore.getState().reports[0];
        if (latest) onSubmitted(latest.id);
      }}
    >
      <div className={styles.sectionTitle}>Kategori laporan</div>
      <div className={styles.segmented} role="group" aria-label="Kategori laporan">
        <button
          type="button"
          aria-pressed={category === 'tumpukan'}
          onClick={() => setCategory('tumpukan')}
        >
          Tumpukan sampah
        </button>
        <button
          type="button"
          aria-pressed={category === 'pembuangan_liar'}
          onClick={() => setCategory('pembuangan_liar')}
        >
          Pembuangan liar
        </button>
      </div>

      <PhotoPlaceholder />

      <label className={styles.fieldLabel} htmlFor="resident-kemantren">
        <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
        Lokasi saat ini
      </label>
      <select
        id="resident-kemantren"
        className={styles.select}
        value={kemantren}
        onChange={(event) => setKemantren(event.target.value)}
      >
        {KEMANTREN_NAMES.map((name) => (
          <option key={name} value={name}>
            {name}, Kota Yogyakarta
          </option>
        ))}
      </select>

      <label className={styles.fieldLabel} htmlFor="resident-note">
        Catatan (opsional)
      </label>
      <textarea
        id="resident-note"
        className={styles.textarea}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Contoh: sampah menutup sebagian trotoar"
        maxLength={200}
      />

      <div className={styles.switchRow}>
        <div>
          <strong>Lapor anonim</strong>
          <span>Identitas pelapor disembunyikan</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={anonymous}
          aria-label="Lapor anonim"
          className={styles.switch}
          onClick={() => setAnonymous(!anonymous)}
        />
      </div>

      <button type="submit" className={styles.primary} data-testid="submit-report">
        <Send className="h-4 w-4" aria-hidden="true" />
        Kirim laporan
      </button>
      <p className={styles.note}>
        Data ilustrasi. Laporan akan tampil pada layer “Laporan” di dashboard.
      </p>
    </form>
  );
}

function StatusTab({ demoMode, onReportAgain }: { demoMode: boolean; onReportAgain: () => void }) {
  const reports = useSimStore((state) => state.reports);
  const advanceReport = useSimStore((state) => state.advanceReport);
  const lastEvent = useSimStore((state) => state.lastEvent);

  if (reports.length === 0) {
    return (
      <div className={`${styles.card} py-8 text-center`}>
        <ListChecks className="mx-auto h-7 w-7 text-[var(--p-muted)]" aria-hidden="true" />
        <p className="mt-2 text-[12px] font-semibold text-[var(--p-text)]">Belum ada laporan.</p>
        <p className={styles.note}>Laporan yang dikirim akan muncul di sini.</p>
      </div>
    );
  }

  return (
    <div>
      <div className={styles.sectionTitle}>Status laporan</div>
      <div className={styles.reportList}>
        {reports.map((report) => {
          const highlighted =
            !!lastEvent &&
            (lastEvent.type === 'report' || lastEvent.type === 'report-advance') &&
            lastEvent.refId === report.id;
          return (
          <article
            key={`${report.id}-${highlighted ? lastEvent?.at : 'idle'}`}
            className={`${styles.reportRow}${highlighted ? ' phone-highlight-ring' : ''}`}
            data-testid="report-row"
            data-report-id={report.id}
          >
            <div className={styles.rowTop}>
              <div className="min-w-0">
                <div className={styles.rowTitle}>{CATEGORY_LABEL[report.category]}</div>
                <div className={styles.rowMeta}>
                  {report.id} · {report.createdAt} · {report.kemantren}
                </div>
              </div>
              {report.anonymous && <span className={styles.anonBadge}>Anonim</span>}
            </div>
            <ReportStepper status={report.status} />
            <div className={styles.statusText}>
              <span>
                {reportDisplayName(report, 'warga')} · Data ilustrasi
              </span>
              <span className="font-bold text-[var(--p-text)]">{STATUS_LABEL[report.status]}</span>
            </div>
            {demoMode && report.status !== 'selesai' && (
              <button
                type="button"
                className={styles.devButton}
                data-testid={`advance-report-${report.id}`}
                onClick={() => advanceReport(report.id)}
              >
                Majukan status (dev)
              </button>
            )}
          </article>
          );
        })}
      </div>
      <button type="button" className={styles.secondary} onClick={onReportAgain}>
        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
        Buat laporan baru
      </button>
      <p className={styles.note}>Alur status: Diterima → Ditugaskan → Selesai.</p>
    </div>
  );
}

function PemilahanTab() {
  return (
    <div>
      <div className={styles.sectionTitle}>Pemilahan per kelurahan</div>
      <div className={styles.card}>
        {SORTING_ROWS.map((row) => (
          <div key={row.name} className={styles.pemilahanRow}>
            <div className={styles.pemilahanTop}>
              <span>{row.name}</span>
              <span>100%</span>
            </div>
            <div className={styles.bar} aria-hidden="true">
              <span style={{ width: `${row.organik}%`, background: 'var(--p-ok)' }} />
              <span style={{ width: `${row.anorganik}%`, background: 'var(--p-accent)' }} />
              <span style={{ width: `${row.residu}%`, background: 'var(--p-warn)' }} />
            </div>
            <div className={styles.legend}>
              <span>
                <i style={{ background: 'var(--p-ok)' }} />
                Organik {row.organik}%
              </span>
              <span>
                <i style={{ background: 'var(--p-accent)' }} />
                Anorganik {row.anorganik}%
              </span>
              <span>
                <i style={{ background: 'var(--p-warn)' }} />
                Residu {row.residu}%
              </span>
            </div>
          </div>
        ))}
      </div>
      <p className={styles.note}>Rekap pemilahan · Data ilustrasi</p>
    </div>
  );
}

export function ResidentApp({ demoMode }: { demoMode: boolean }) {
  const [tab, setTab] = useState<ResidentTab>('lapor');
  const [category, setCategory] = useState<ReportCategory>('tumpukan');
  const [kemantren, setKemantren] = useState('Gondokusuman');
  const [note, setNote] = useState('');
  const [anonymous, setAnonymous] = useState(true);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const tabs: { id: ResidentTab; label: string; Icon: typeof FileText }[] = [
    { id: 'lapor', label: 'Lapor', Icon: FileText },
    { id: 'status', label: 'Status', Icon: ListChecks },
    { id: 'pemilahan', label: 'Pemilahan', Icon: Recycle },
  ];

  return (
    <PhoneFrame data-testid="resident-phone">
      <div className={styles.root}>
        <header className={styles.header}>
          <div className={styles.eyebrow}>
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Jogja Smart Service
          </div>
          <h1>Lapor &amp; Pantau Sampah (prototipe)</h1>
          <div className={styles.headerMeta}>
            <MapPin className="h-3 w-3" aria-hidden="true" />
            Kota Yogyakarta
            <span className={styles.badge}>Data ilustrasi</span>
          </div>
        </header>

        <main className={styles.scroll}>
          {tab === 'lapor' && (
            <LaporTab
              category={category}
              setCategory={setCategory}
              kemantren={kemantren}
              setKemantren={setKemantren}
              note={note}
              setNote={setNote}
              anonymous={anonymous}
              setAnonymous={setAnonymous}
              submittedId={submittedId}
              onSubmitted={setSubmittedId}
              onClearSubmitted={() => setSubmittedId(null)}
              onOpenStatus={() => setTab('status')}
            />
          )}
          {tab === 'status' && (
            <StatusTab demoMode={demoMode} onReportAgain={() => setTab('lapor')} />
          )}
          {tab === 'pemilahan' && <PemilahanTab />}
        </main>

        <nav className={styles.nav} aria-label="Navigasi aplikasi warga">
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => setTab(id)}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
      </div>
    </PhoneFrame>
  );
}
