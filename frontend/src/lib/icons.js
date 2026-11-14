import { Cpu, Wrench, Settings, Headset, Globe, HardDrive } from "lucide-react";

export const ICONS = { Cpu, Wrench, Settings, Headset, Globe, HardDrive };

export function getIcon(name) {
  return ICONS[name] || Cpu;
}
