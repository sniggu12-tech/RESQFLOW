export type UserRole = 'admin' | 'officer' | 'supplier' | 'driver' | 'ngo' | 'volunteer';

export type DisasterType =
  | 'flood'
  | 'earthquake'
  | 'cyclone'
  | 'landslide'
  | 'wildfire'
  | 'supply_disruption';

export type SeverityLevel = 'critical' | 'high' | 'moderate' | 'low';
export type EmergencyStatus = 'active' | 'contained' | 'resolved';

export type SupplyCategory =
  | 'food'
  | 'water'
  | 'medicine'
  | 'blankets'
  | 'shelter'
  | 'equipment';

export type RequestPriority = 'critical' | 'high' | 'medium' | 'low';
export type RequestStatus =
  | 'pending'
  | 'approved'
  | 'allocated'
  | 'in_transit'
  | 'fulfilled'
  | 'rejected';

export type InventoryStatus = 'available' | 'low_stock' | 'expired';
export type VehicleType =
  | 'heavy_truck'
  | 'ambulance'
  | '4x4_utility'
  | 'refrigerated_van'
  | 'rescue_boat';
export type VehicleStatus = 'available' | 'dispatched' | 'maintenance';

export type DeliveryStatus =
  | 'pending_approval'
  | 'authorized'
  | 'in_transit'
  | 'delivered'
  | 'cancelled';

export type ClosureSeverity = 'blocked' | 'restricted' | 'flooded';
export type NotificationChannel = 'in_app' | 'email' | 'sms';
export type NotificationSeverity = 'critical' | 'warning' | 'info' | 'success';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  organization: string;
  region: string;
  verified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateContact {
  uid: string;
  email: string;
  phone?: string;
  emailAlerts: boolean;
  smsAlerts: boolean;
  updatedAt?: unknown;
}

export interface Emergency {
  id: string;
  title: string;
  disasterType: DisasterType;
  severity: SeverityLevel;
  region: string;
  lat: number;
  lng: number;
  affectedPopulation: number;
  status: EmergencyStatus;
  description: string;
  weatherAlert?: string;
  reportedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupplyRequest {
  id: string;
  emergencyId: string;
  requesterUid: string;
  requesterName: string;
  organization: string;
  itemCategory: SupplyCategory;
  itemName: string;
  quantityNeeded: number;
  unit: string;
  priority: RequestPriority;
  status: RequestStatus;
  region: string;
  lat: number;
  lng: number;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Warehouse {
  id: string;
  name: string;
  supplierUid: string;
  supplierName: string;
  verified: boolean;
  region: string;
  address: string;
  lat: number;
  lng: number;
  capacityUnits: number;
  dispatchChannel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InventoryItem {
  id: string;
  warehouseId: string;
  warehouseName: string;
  supplierUid: string;
  category: SupplyCategory;
  name: string;
  quantity: number;
  reservedQuantity: number;
  unit: string;
  minThreshold: number;
  expiryDate?: string;
  status: InventoryStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Vehicle {
  id: string;
  driverUid: string;
  driverName: string;
  vehicleNumber: string;
  vehicleType: VehicleType;
  capacityKg: number;
  currentLat: number;
  currentLng: number;
  status: VehicleStatus;
  currentWarehouseId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Delivery {
  id: string;
  requestId: string;
  emergencyId: string;
  warehouseId: string;
  vehicleId: string;
  driverUid: string;
  driverName: string;
  itemName: string;
  quantity: number;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  routeSummary: string;
  avoidedClosuresCount: number;
  distanceKm: number;
  etaMinutes: number;
  status: DeliveryStatus;
  approvedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoadClosure {
  id: string;
  name: string;
  reason: string;
  severity: ClosureSeverity;
  lat: number;
  lng: number;
  radiusKm: number;
  reportedByUid: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AgentReport {
  agentName: string;
  role: string;
  status: 'completed' | 'warning';
  findings: string;
  handoffTo: string;
  confidenceScore: number;
}

export interface AgentRecommendation {
  requestId: string;
  itemName: string;
  quantity: number;
  warehouseId: string;
  warehouseName: string;
  vehicleId: string;
  vehicleNumber: string;
  distanceKm: number;
  etaMinutes: number;
  avoidedClosuresCount: number;
  routeSummary: string;
  priority: string;
}

export interface AgentPlan {
  id: string;
  emergencyId: string;
  triggeredByUid: string;
  orchestratorSummary: string;
  agentReports: AgentReport[];
  recommendations: AgentRecommendation[];
  status: 'awaiting_human_approval' | 'approved' | 'rejected';
  approvedByUid?: string;
  providerUsed: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationRecord {
  id: string;
  recipientUid: string;
  channel: NotificationChannel;
  title: string;
  message: string;
  severity: NotificationSeverity;
  read: boolean;
  deliveryId?: string;
  emergencyId?: string;
  createdAt?: unknown;
}

export interface RouteCalculationResult {
  directDistanceKm: number;
  safeDistanceKm: number;
  etaMinutes: number;
  avoidedClosures: string[];
  avoidedClosuresCount: number;
  waypoints: [number, number][];
  routeSummary: string;
}

// Validation limits synced with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  TITLE_MAX: 140,
  NAME_MAX: 120,
  DISPLAY_NAME_MAX: 100,
  ORG_MAX: 120,
  REGION_MAX: 100,
  DESC_MAX: 1000,
  NOTES_MAX: 500,
  WEATHER_MAX: 300,
  ROUTE_SUMMARY_MAX: 300,
  MSG_MAX: 600,
};
