import {
  CalendarDays,
  Clock,
  Gift,
  House,
  Megaphone,
  Palette,
  Scissors,
  Settings,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { PanelNavKey } from "@/lib/navigation";

export const PANEL_ICONS: Record<PanelNavKey, LucideIcon> = {
  inicio: House,
  agenda: CalendarDays,
  servicios: Scissors,
  barberos: Users,
  horarios: Clock,
  perfil: User,
  marca: Palette,
  avisos: Megaphone,
  promociones: Gift,
  ajustes: Settings,
};
