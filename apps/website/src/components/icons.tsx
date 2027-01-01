import { Beaker, Boxes, Dna, Droplet, FlaskConical, GraduationCap, HeartPulse, Hospital, Microscope, Pill, Stethoscope, TestTubeDiagonal, TestTubes, Timer, type LucideIcon } from 'lucide-react';
import type { CategoryId } from '@hitech/types';
import type { IndustryIcon as IndustryIconName } from '@/data/industries';

const categoryIcons: Record<CategoryId, LucideIcon> = {
  'laboratory-equipment': Microscope,
  'lab-consumables': TestTubes,
  'diagnostic-reagents': FlaskConical,
  'rapid-test-kits': Timer,
  'sample-collection': TestTubeDiagonal,
  'clinical-chemistry': Beaker,
  hematology: HeartPulse,
  urinalysis: Droplet,
  'laboratory-accessories': Boxes,
  'surgical-medical': Stethoscope,
};
const industryIcons: Record<IndustryIconName, LucideIcon> = { microscope: Microscope, hospital: Hospital, stethoscope: Stethoscope, dna: Dna, graduation: GraduationCap, pill: Pill };

export function CategoryIcon({ category, size = 20 }: { category: CategoryId; size?: number }) {
  const Icon = categoryIcons[category];
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" />;
}
export function IndustryIcon({ name, size = 20 }: { name: IndustryIconName; size?: number }) {
  const Icon = industryIcons[name];
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" />;
}
