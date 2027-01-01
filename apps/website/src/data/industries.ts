import type { CategoryId } from '@hitech/types';

export type IndustryIcon = 'microscope' | 'hospital' | 'stethoscope' | 'dna' | 'graduation' | 'pill';
export const industries: readonly { name: string; icon: IndustryIcon; text: string; category: CategoryId }[] = [
  { name: 'Diagnostic laboratories', icon: 'microscope', text: 'Source routine consumables, clinical chemistry reagents, testing supplies and sample collection products for your laboratory requirements.', category: 'clinical-chemistry' },
  { name: 'Hospitals & healthcare institutions', icon: 'hospital', text: 'Bring laboratory, collection and selected medical supply requirements together in one institutional procurement enquiry.', category: 'sample-collection' },
  { name: 'Clinics', icon: 'stethoscope', text: 'Discuss collection containers, consumables and testing supply requirements suited to your facility’s approved workflows.', category: 'rapid-test-kits' },
  { name: 'Research institutions', icon: 'dna', text: 'Enquire about laboratory instruments, pipettes, glassware and everyday consumables for research workspaces.', category: 'laboratory-equipment' },
  { name: 'Colleges & universities', icon: 'graduation', text: 'Plan laboratory equipment and consumable procurement for teaching laboratories and practical learning spaces.', category: 'lab-consumables' },
  { name: 'Pharmaceutical & life sciences', icon: 'pill', text: 'Share your laboratory consumable, reagent and accessory requirements for quotation against your approved specifications.', category: 'diagnostic-reagents' },
];
