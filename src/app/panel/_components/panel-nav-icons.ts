import {
  CalendarDays,
  Clock,
  House,
  Megaphone,
  Palette,
  Scissors,
  Settings,
  Store,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { PanelNavGroupKey, PanelNavKey } from "@/lib/navigation";

export const PANEL_ICONS: Record<PanelNavKey, LucideIcon> = {
  inicio: House,
  agenda: CalendarDays,
  servicios: Scissors,
  barberos: Users,
  horarios: Clock,
  perfil: User,
  marca: Palette,
  avisos: Megaphone,
  ajustes: Settings,
};

export const PANEL_GROUP_ICONS: Record<PanelNavGroupKey, LucideIcon> = {
  operacion: CalendarDays,
  tu_negocio: Store,
  cuenta: User,
};
