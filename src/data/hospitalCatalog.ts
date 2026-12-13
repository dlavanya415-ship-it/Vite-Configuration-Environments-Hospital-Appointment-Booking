export type DepartmentId = 'DEPT-CARD' | 'DEPT-NEUR' | 'DEPT-ORTH' | 'DEPT-PEDI';

export interface Department {
  id: DepartmentId;
  name: string;
  wing: string;
  summary: string;
}

export interface Physician {
  id: string;
  name: string;
  credentials: string;
  departmentId: DepartmentId;
  departmentName: string;
  specialty: string;
  room: string;
  yearsExperience: number;
  languages: string[];
  available: boolean;
  slots: string[];
}

export const HOSPITAL_DEPARTMENTS: readonly Department[] = [
  {
    id: 'DEPT-CARD',
    name: 'Cardiology',
    wing: 'Wing B · Floor 4',
    summary: 'Non-invasive diagnostics, preventive cardiovascular care, and arrhythmia clinics.',
  },
  {
    id: 'DEPT-NEUR',
    name: 'Neurology',
    wing: 'Wing A · Floor 3',
    summary: 'Clinical neurodiagnostics, headache medicine, and cerebrovascular follow-up.',
  },
  {
    id: 'DEPT-ORTH',
    name: 'Orthopedics',
    wing: 'Wing C · Floor 2',
    summary: 'Joint preservation, sports medicine evaluations, and post-operative recovery.',
  },
  {
    id: 'DEPT-PEDI',
    name: 'Pediatrics & Internal Medicine',
    wing: 'Wing A · Floor 1',
    summary: 'Preventive primary care, immunizations, and acute family consultations.',
  },
] as const;

export const HOSPITAL_PHYSICIANS: readonly Physician[] = [
  {
    id: 'DOC-CARD01',
    name: 'Dr. Sarah Chen',
    credentials: 'MD, FACC',
    departmentId: 'DEPT-CARD',
    departmentName: 'Cardiology',
    specialty: 'Clinical Cardiology & Echocardiography',
    room: 'Suite 408-B',
    yearsExperience: 18,
    languages: ['English', 'Mandarin'],
    available: true,
    slots: ['08:30', '09:30', '10:30', '11:30', '14:00', '15:30', '16:30'],
  },
  {
    id: 'DOC-NEUR02',
    name: 'Dr. Alexander Finch',
    credentials: 'MD, PhD',
    departmentId: 'DEPT-NEUR',
    departmentName: 'Neurology',
    specialty: 'Clinical Neurodiagnostics & Migraine Care',
    room: 'Suite 312-A',
    yearsExperience: 21,
    languages: ['English', 'German'],
    available: true,
    slots: ['09:00', '10:00', '11:00', '13:30', '14:30', '16:00'],
  },
  {
    id: 'DOC-ORTH03',
    name: 'Dr. Samantha Jenkins',
    credentials: 'MD, FAAOS',
    departmentId: 'DEPT-ORTH',
    departmentName: 'Orthopedics',
    specialty: 'Sports Medicine & Joint Reconstruction',
    room: 'Suite 204-C',
    yearsExperience: 14,
    languages: ['English', 'Spanish'],
    available: true,
    slots: ['08:00', '09:00', '10:30', '13:00', '14:30', '15:30', '17:00'],
  },
  {
    id: 'DOC-PEDI04',
    name: 'Dr. Michael Chen',
    credentials: 'MD, FAAP',
    departmentId: 'DEPT-PEDI',
    departmentName: 'Pediatrics & Internal Medicine',
    specialty: 'Adolescent & Family Internal Medicine',
    room: 'Suite 115-A',
    yearsExperience: 12,
    languages: ['English', 'Cantonese'],
    available: true,
    slots: ['08:30', '09:30', '11:00', '13:30', '15:00', '16:00', '17:00'],
  },
] as const;

export function findPhysicianById(doctorId: string): Physician | undefined {
  return HOSPITAL_PHYSICIANS.find((doc) => doc.id === doctorId);
}
