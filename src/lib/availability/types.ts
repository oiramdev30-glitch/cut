export interface WorkingInterval {
  start: string;
  end: string;
}

export interface TimeRange {
  start: Date;
  end: Date;
}

export interface GetAvailableSlotsInput {
  date: string;
  timezone: string;
  workingIntervals: WorkingInterval[];
  blocks: TimeRange[];
  appointments: TimeRange[];
  serviceDurationMin: number;
  stepMin?: number;
  bufferMin?: number;
  minLeadMin?: number;
  maxAdvanceDays?: number;
  now: Date;
}

export interface BarberAvailabilityInput extends GetAvailableSlotsInput {
  barberId: string;
  order: number;
}

export interface AvailableSlot {
  start: Date;
  barberIds: string[];
}
