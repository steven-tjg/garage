export type VehicleType = 'car' | 'motorbike';
export type FuelCategory = 'gasoline' | 'diesel';
export type LogCategory = 'refuel' | 'oil' | 'tire' | 'battery' | 'service';
export type FuelType =
  | 'Pertalite (RON 90)'
  | 'Pertamax (RON 92)'
  | 'Pertamax Green (RON 95)'
  | 'Pertamax Turbo (RON 98)'
  | 'Solar (CN 48)'
  | 'Dexlite (CN 51)'
  | 'Pertamina Dex (CN 53)'
  | string;
export type ThemeMode = 'system' | 'light' | 'dark';

export interface Vehicle {
  id: string;
  type: VehicleType;
  name: string;
  licensePlate: string;
  year: number;
  currentOdometer: number;
  fuelCategory?: FuelCategory;
  defaultFuelType: FuelType;
  avatarIcon?: string;
  photoDataUrl?: string;
  stnkAnnualDueDate?: string; // YYYY-MM-DD
  stnkPlateRenewalDate?: string; // YYYY-MM-DD
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RefuelDetails {
  fuelType: FuelType;
  pricePerLiter: number; // IDR
  liters: number; // L
  previousOdometer: number; // km
  isFullTank: boolean;
  distanceDriven?: number; // km
  kmPerLiter?: number; // km/L
  litersPerKm?: number; // L/km
  costPerKm?: number; // IDR/km
}

export interface OilChangeDetails {
  brandAndViscosity: string;
  filterReplaced: boolean;
  workshopName?: string;
}

export type TireServiceType =
  | 'Nitrogen Refill'
  | 'Air Pressure Check'
  | 'Tire Rotation'
  | 'Patch/Repair'
  | 'Tire Replacement';

export interface TireDetails {
  serviceType: TireServiceType;
  frontPsi?: number;
  rearPsi?: number;
}

export type BatteryChemistry =
  | 'Maintenance Free'
  | 'Wet'
  | 'AGM / EFB'
  | 'Lithium'
  | 'Other';

export interface BatteryDetails {
  brandAndSpec: string;
  batteryType: BatteryChemistry;
  warrantyMonths?: number;
  workshopName?: string;
}

export type MaintenanceCategory =
  | 'Periodic Service'
  | 'Brakes'
  | 'AC/Electrical'
  | 'Spare Parts'
  | 'Car/Bike Wash'
  | 'Other';

export interface ServiceLineItem {
  name: string;
  cost?: number;
}

export interface ServiceDetails {
  serviceCategory: MaintenanceCategory;
  workshopName?: string;
  items?: ServiceLineItem[];
}

export interface ReminderTarget {
  nextOdometer?: number;
  nextDate?: string; // YYYY-MM-DD
  label: string;
}

export type LogDetails =
  | RefuelDetails
  | OilChangeDetails
  | TireDetails
  | BatteryDetails
  | ServiceDetails;

export interface LogEntry {
  id: string;
  vehicleId: string;
  category: LogCategory;
  date: string; // ISO YYYY-MM-DDTHH:mm
  odometer: number; // km
  totalCost: number; // IDR
  notes?: string;
  /** Legacy inline receipt data URL (still supported for backwards compatibility and JSON backups). */
  receiptPhotoDataUrl?: string;
  /** True when a receipt image is stored in the receipts subcollection or inline. */
  hasReceipt?: boolean;
  details: LogDetails;
  reminder?: ReminderTarget;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  theme: ThemeMode;
  activeVehicleId: string | null;
  sampleDataEnabled: boolean;
  lastBackupAt?: string;
  dismissedReminderIds?: string[];
  snoozedReminders?: Record<string, string>; // reminderId -> YYYY-MM-DD
}

export type ReminderStatus = 'ok' | 'due_soon' | 'overdue';

export interface ComputedReminder {
  id: string;
  vehicleId: string;
  vehicleName: string;
  vehicleType: VehicleType;
  category: LogCategory | 'stnk_annual' | 'stnk_plate';
  title: string;
  subtitle: string;
  status: ReminderStatus;
  nextOdometer?: number;
  remainingKm?: number;
  nextDate?: string;
  remainingDays?: number;
  estimatedDueDate?: string; // YYYY-MM-DD estimated from avg driving rate
  sourceLogId?: string;
}

export interface BackupPayload {
  schemaVersion: 1;
  app: 'Garage' | 'GarasiKu';
  appVersion?: string;
  exportedAt: string;
  vehicles: Vehicle[];
  logs: LogEntry[];
  preferences?: Partial<UserPreferences>;
}
