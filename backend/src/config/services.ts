export const SUPPORTED_ORGANS = ["retina", "kidney", "brain", "heart"] as const;
export type Organ = (typeof SUPPORTED_ORGANS)[number];

export interface OrganRegistryEntry {
  id: Organ;
  label: string;
  enabled: boolean;
  status: "ready" | "coming_soon";
  envVar: string;
  task: string;
  inputHint: string;
}

export interface ServiceDefinition {
  label: string;
  url: string;
  apiKey: string;
}

export const ORGAN_REGISTRY: OrganRegistryEntry[] = [
  { id: "retina", label: "Retina", enabled: true, status: "ready", envVar: "RETINA_API", task: "vessel segmentation", inputHint: "Colour fundus photo (PNG/JPG)" },
  { id: "kidney", label: "Kidney", enabled: true, status: "ready", envVar: "KIDNEY_API", task: "kidney / tumor / cyst segmentation", inputHint: "One axial CT slice, already windowed to soft tissue (about -100 to 300 HU), PNG/JPG. Not DICOM." },
  { id: "brain", label: "Brain", enabled: true, status: "ready", envVar: "BRAIN_API", task: "to be confirmed by the brain developer", inputHint: "to be confirmed" },
  { id: "heart", label: "Heart", enabled: false, status: "coming_soon", envVar: "HEART_API", task: "not built yet", inputHint: "not defined yet" },
];

export const SERVICES: Record<Organ, ServiceDefinition> = {
  retina: { label: "Retina", url: process.env.RETINA_API?.trim() ?? "", apiKey: process.env.RETINA_API_KEY?.trim() ?? "" },
  kidney: { label: "Kidney", url: process.env.KIDNEY_API?.trim() ?? "", apiKey: process.env.KIDNEY_API_KEY?.trim() ?? "" },
  brain: { label: "Brain", url: process.env.BRAIN_API?.trim() ?? "", apiKey: process.env.BRAIN_API_KEY?.trim() ?? "" },
  heart: { label: "Heart", url: process.env.HEART_API?.trim() ?? "", apiKey: process.env.HEART_API_KEY?.trim() ?? "" },
};

export function isOrgan(value: string): value is Organ {
  return SUPPORTED_ORGANS.includes(value as Organ);
}
