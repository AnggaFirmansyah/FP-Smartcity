import {
  createIncidentSnapshot,
  createInitialSimState,
  type SimState,
} from '../sim/store';

export type NarratorSlot = 'A' | 'B' | 'C';

export interface SceneMeta {
  id: string;
  number: number;
  title: string;
  narrator: NarratorSlot;
  initialSnapshot?: Partial<SimState>;
}

export const SCENES: readonly SceneMeta[] = [
  { id: 's01', number: 1, title: 'Hook masalah', narrator: 'A' },
  { id: 's02', number: 2, title: '3D: sensor node exploded view', narrator: 'A' },
  { id: 's03', number: 3, title: 'Dashboard normal', narrator: 'A' },
  {
    id: 's04',
    number: 4,
    title: 'Insiden ≥ 85%',
    narrator: 'B',
    initialSnapshot: createIncidentSnapshot(84),
  },
  {
    id: 's05',
    number: 5,
    title: 'Sisi petugas',
    narrator: 'B',
    initialSnapshot: createIncidentSnapshot(90, { withTask: true }),
  },
  {
    id: 's06',
    number: 6,
    title: 'Sisi warga',
    narrator: 'B',
    initialSnapshot: createInitialSimState(),
  },
  { id: 's07', number: 7, title: 'Skenario gagal: sensor offline', narrator: 'C' },
  { id: 's08', number: 8, title: 'Akses berjenjang', narrator: 'C' },
  { id: 's09', number: 9, title: 'Pasokan PSEL dan ekspor SIPSN', narrator: 'C' },
  { id: 's10', number: 10, title: 'Mini WDM interaktif', narrator: 'C' },
  { id: 's11', number: 11, title: 'Penutup', narrator: 'A' },
] as const;

export function getSceneById(id: string | null): SceneMeta {
  return SCENES.find((s) => s.id === id) ?? SCENES[0];
}
