import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase.ts';
import { handleFirestoreError, OperationType } from './firestoreErrors.ts';
import {
  FIELD_LIMITS,
  type AgentPlan,
  type Delivery,
  type DeliveryStatus,
  type Emergency,
  type EmergencyStatus,
  type InventoryItem,
  type InventoryStatus,
  type NotificationChannel,
  type NotificationRecord,
  type NotificationSeverity,
  type RequestStatus,
  type RoadClosure,
  type SupplyRequest,
  type UserPrivateContact,
  type UserProfile,
  type UserRole,
  type Vehicle,
  type VehicleStatus,
  type Warehouse,
} from '../types/resqflow.ts';

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function computeInventoryStatus(quantity: number, minThreshold: number, expiryDate?: string): InventoryStatus {
  if (expiryDate) {
    const exp = new Date(expiryDate);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
      return 'expired';
    }
  }
  if (quantity <= minThreshold) {
    return 'low_stock';
  }
  return 'available';
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getPrivateContact(uid: string): Promise<UserPrivateContact | null> {
  const path = `users/${uid}/private/contact`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'contact'));
    if (!snap.exists()) return null;
    return snap.data() as UserPrivateContact;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createOrUpdateUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  organization: string;
  region: string;
  phone?: string;
  emailAlerts?: boolean;
  smsAlerts?: boolean;
  isNew?: boolean;
}): Promise<UserProfile> {
  const userPath = `users/${params.uid}`;
  const contactPath = `users/${params.uid}/private/contact`;
  const isBootstrappedAdmin = params.email.toLowerCase() === 'sniggu12@gmail.com';
  const safeRole: UserRole = isBootstrappedAdmin
    ? 'admin'
    : ['volunteer', 'ngo', 'supplier', 'driver'].includes(params.role)
      ? params.role
      : 'volunteer';

  try {
    const existing = await getDoc(doc(db, 'users', params.uid));
    if (!existing.exists()) {
      const profilePayload: UserProfile = {
        uid: params.uid,
        displayName: clampStr(params.displayName || 'Responder', FIELD_LIMITS.DISPLAY_NAME_MAX),
        role: safeRole,
        organization: clampStr(params.organization || 'Regional Relief Corps', FIELD_LIMITS.ORG_MAX),
        region: clampStr(params.region || 'Coastal Basin Sector', FIELD_LIMITS.REGION_MAX),
        verified: isBootstrappedAdmin,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'users', params.uid), profilePayload);
    } else {
      await updateDoc(doc(db, 'users', params.uid), {
        displayName: clampStr(params.displayName || 'Responder', FIELD_LIMITS.DISPLAY_NAME_MAX),
        organization: clampStr(params.organization || 'Regional Relief Corps', FIELD_LIMITS.ORG_MAX),
        region: clampStr(params.region || 'Coastal Basin Sector', FIELD_LIMITS.REGION_MAX),
        updatedAt: serverTimestamp(),
      });
    }

    const contactSnap = await getDoc(doc(db, 'users', params.uid, 'private', 'contact'));
    const contactPayload: UserPrivateContact = {
      uid: params.uid,
      email: clampStr(params.email, 180),
      phone: clampStr(params.phone || '', 32),
      emailAlerts: params.emailAlerts ?? true,
      smsAlerts: params.smsAlerts ?? false,
      updatedAt: serverTimestamp(),
    };
    if (!contactSnap.exists()) {
      await setDoc(doc(db, 'users', params.uid, 'private', 'contact'), contactPayload);
    } else {
      await updateDoc(doc(db, 'users', params.uid, 'private', 'contact'), {
        email: contactPayload.email,
        phone: contactPayload.phone,
        emailAlerts: contactPayload.emailAlerts,
        smsAlerts: contactPayload.smsAlerts,
        updatedAt: serverTimestamp(),
      });
    }

    const fresh = await getDoc(doc(db, 'users', params.uid));
    return fresh.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} / ${contactPath}`);
  }
}

export async function adminUpdateUserRole(
  targetUid: string,
  role: UserRole,
  verified: boolean,
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role,
      verified,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listTeamUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Subscriptions aligned with Firestore Security Rules (Query Enforcer)
export function subscribeEmergencies(
  cb: (items: Emergency[]) => void,
  onErr: (err: Error) => void,
): Unsubscribe {
  const path = 'emergencies';
  const q = query(
    collection(db, 'emergencies'),
    where('status', 'in', ['active', 'contained', 'resolved']),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Emergency, 'id'>) })));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onErr(wrapped as Error);
      }
    },
  );
}

export function subscribeRequests(
  cb: (items: SupplyRequest[]) => void,
  onErr: (err: Error) => void,
): Unsubscribe {
  const path = 'requests';
  const q = query(collection(db, 'requests'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupplyRequest, 'id'>) })));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onErr(wrapped as Error);
      }
    },
  );
}

export function subscribeWarehouses(
  isOfficerOrAdmin: boolean,
  cb: (items: Warehouse[]) => void,
  onErr: (err: Error) => void,
): Unsubscribe {
  const path = 'warehouses';
  const q = isOfficerOrAdmin
    ? query(collection(db, 'warehouses'), limit(50))
    : query(collection(db, 'warehouses'), where('verified', '==', true), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Warehouse, 'id'>) })));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onErr(wrapped as Error);
      }
    },
  );
}

export function subscribeInventory(
  cb: (items: InventoryItem[]) => void,
  onErr: (err: Error) => void,
): Unsubscribe {
  const path = 'inventory';
  const q = query(collection(db, 'inventory'), where('quantity', '>=', 0), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InventoryItem, 'id'>) })));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onErr(wrapped as Error);
      }
    },
  );
}

export function subscribeVehicles(
  cb: (items: Vehicle[]) => void,
  onErr: (err: Error) => void,
): Unsubscribe {
  const path = 'vehicles';
  const q = query(
    collection(db, 'vehicles'),
    where('status', 'in', ['available', 'dispatched', 'maintenance']),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) })));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onErr(wrapped as Error);
      }
    },
  );
}

export function subscribeDeliveries(
  cb: (items: Delivery[]) => void,
  onErr: (err: Error) => void,
): Unsubscribe {
  const path = 'deliveries';
  const q = query(
    collection(db, 'deliveries'),
    where('status', 'in', ['pending_approval', 'authorized', 'in_transit', 'delivered', 'cancelled']),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Delivery, 'id'>) })));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onErr(wrapped as Error);
      }
    },
  );
}

export function subscribeRoadClosures(
  cb: (items: RoadClosure[]) => void,
  onErr: (err: Error) => void,
): Unsubscribe {
  const path = 'roadClosures';
  const q = query(
    collection(db, 'roadClosures'),
    where('severity', 'in', ['blocked', 'restricted', 'flooded']),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RoadClosure, 'id'>) })));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onErr(wrapped as Error);
      }
    },
  );
}

export function subscribeAgentPlans(
  cb: (items: AgentPlan[]) => void,
  onErr: (err: Error) => void,
): Unsubscribe {
  const path = 'agentPlans';
  const q = query(
    collection(db, 'agentPlans'),
    where('status', 'in', ['awaiting_human_approval', 'approved', 'rejected']),
    limit(30),
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AgentPlan, 'id'>) })));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onErr(wrapped as Error);
      }
    },
  );
}

export function subscribeNotifications(
  uid: string,
  cb: (items: NotificationRecord[]) => void,
  onErr: (err: Error) => void,
): Unsubscribe {
  const path = 'notifications';
  const q = query(
    collection(db, 'notifications'),
    where('recipientUid', '==', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) })));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onErr(wrapped as Error);
      }
    },
  );
}

// Mutations
export async function createEmergency(
  input: Omit<Emergency, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = makeSafeId('em');
  const path = `emergencies/${id}`;
  try {
    await setDoc(doc(db, 'emergencies', id), {
      title: clampStr(input.title, FIELD_LIMITS.TITLE_MAX),
      disasterType: input.disasterType,
      severity: input.severity,
      region: clampStr(input.region, FIELD_LIMITS.REGION_MAX),
      lat: Number(input.lat),
      lng: Number(input.lng),
      affectedPopulation: Math.max(0, Math.round(Number(input.affectedPopulation))),
      status: input.status,
      description: clampStr(input.description, FIELD_LIMITS.DESC_MAX),
      weatherAlert: clampStr(input.weatherAlert || '', FIELD_LIMITS.WEATHER_MAX),
      reportedByUid: input.reportedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEmergencyStatus(
  id: string,
  status: EmergencyStatus,
): Promise<void> {
  const path = `emergencies/${id}`;
  try {
    await updateDoc(doc(db, 'emergencies', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createSupplyRequest(
  input: Omit<SupplyRequest, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = makeSafeId('req');
  const path = `requests/${id}`;
  try {
    await setDoc(doc(db, 'requests', id), {
      emergencyId: input.emergencyId,
      requesterUid: input.requesterUid,
      requesterName: clampStr(input.requesterName, FIELD_LIMITS.DISPLAY_NAME_MAX),
      organization: clampStr(input.organization, FIELD_LIMITS.ORG_MAX),
      itemCategory: input.itemCategory,
      itemName: clampStr(input.itemName, FIELD_LIMITS.NAME_MAX),
      quantityNeeded: Math.max(1, Math.round(Number(input.quantityNeeded))),
      unit: clampStr(input.unit || 'units', 32),
      priority: input.priority,
      status: 'pending',
      region: clampStr(input.region, FIELD_LIMITS.REGION_MAX),
      lat: Number(input.lat),
      lng: Number(input.lng),
      notes: clampStr(input.notes || '', FIELD_LIMITS.NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSupplyRequestStatus(
  id: string,
  status: RequestStatus,
): Promise<void> {
  const path = `requests/${id}`;
  try {
    await updateDoc(doc(db, 'requests', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createWarehouse(
  input: Omit<Warehouse, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = makeSafeId('wh');
  const path = `warehouses/${id}`;
  try {
    await setDoc(doc(db, 'warehouses', id), {
      name: clampStr(input.name, FIELD_LIMITS.NAME_MAX),
      supplierUid: input.supplierUid,
      supplierName: clampStr(input.supplierName, FIELD_LIMITS.DISPLAY_NAME_MAX),
      verified: Boolean(input.verified),
      region: clampStr(input.region, FIELD_LIMITS.REGION_MAX),
      address: clampStr(input.address, 200),
      lat: Number(input.lat),
      lng: Number(input.lng),
      capacityUnits: Math.max(1, Math.round(Number(input.capacityUnits))),
      dispatchChannel: clampStr(input.dispatchChannel, 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function verifyWarehouse(id: string, verified: boolean): Promise<void> {
  const path = `warehouses/${id}`;
  try {
    await updateDoc(doc(db, 'warehouses', id), {
      verified,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createInventoryItem(
  input: Omit<InventoryItem, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = makeSafeId('inv');
  const path = `inventory/${id}`;
  const status = computeInventoryStatus(input.quantity, input.minThreshold, input.expiryDate);
  try {
    await setDoc(doc(db, 'inventory', id), {
      warehouseId: input.warehouseId,
      warehouseName: clampStr(input.warehouseName, FIELD_LIMITS.NAME_MAX),
      supplierUid: input.supplierUid,
      category: input.category,
      name: clampStr(input.name, FIELD_LIMITS.NAME_MAX),
      quantity: Math.max(0, Math.round(Number(input.quantity))),
      reservedQuantity: Math.max(0, Math.round(Number(input.reservedQuantity))),
      unit: clampStr(input.unit || 'units', 32),
      minThreshold: Math.max(0, Math.round(Number(input.minThreshold))),
      expiryDate: clampStr(input.expiryDate || '', 20),
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInventoryQuantity(
  item: InventoryItem,
  newQuantity: number,
): Promise<void> {
  const path = `inventory/${item.id}`;
  const safeQty = Math.max(0, Math.round(newQuantity));
  const status = computeInventoryStatus(safeQty, item.minThreshold, item.expiryDate);
  try {
    await updateDoc(doc(db, 'inventory', item.id), {
      quantity: safeQty,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createVehicle(
  input: Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = makeSafeId('veh');
  const path = `vehicles/${id}`;
  try {
    await setDoc(doc(db, 'vehicles', id), {
      driverUid: input.driverUid,
      driverName: clampStr(input.driverName, FIELD_LIMITS.DISPLAY_NAME_MAX),
      vehicleNumber: clampStr(input.vehicleNumber, 40),
      vehicleType: input.vehicleType,
      capacityKg: Math.max(100, Math.round(Number(input.capacityKg))),
      currentLat: Number(input.currentLat),
      currentLng: Number(input.currentLng),
      status: input.status,
      currentWarehouseId: input.currentWarehouseId || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVehicleTelemetry(
  id: string,
  lat: number,
  lng: number,
  status: VehicleStatus,
): Promise<void> {
  const path = `vehicles/${id}`;
  try {
    await updateDoc(doc(db, 'vehicles', id), {
      currentLat: Number(lat),
      currentLng: Number(lng),
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createDeliveryTask(
  input: Omit<Delivery, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = makeSafeId('del');
  const path = `deliveries/${id}`;
  try {
    await setDoc(doc(db, 'deliveries', id), {
      requestId: input.requestId,
      emergencyId: input.emergencyId,
      warehouseId: input.warehouseId,
      vehicleId: input.vehicleId,
      driverUid: input.driverUid,
      driverName: clampStr(input.driverName, FIELD_LIMITS.DISPLAY_NAME_MAX),
      itemName: clampStr(input.itemName, FIELD_LIMITS.NAME_MAX),
      quantity: Math.max(1, Math.round(Number(input.quantity))),
      originLat: Number(input.originLat),
      originLng: Number(input.originLng),
      destLat: Number(input.destLat),
      destLng: Number(input.destLng),
      routeSummary: clampStr(input.routeSummary, FIELD_LIMITS.ROUTE_SUMMARY_MAX),
      avoidedClosuresCount: Math.max(0, Math.round(Number(input.avoidedClosuresCount))),
      distanceKm: Number(input.distanceKm),
      etaMinutes: Math.max(0, Math.round(Number(input.etaMinutes))),
      status: input.status,
      approvedByUid: input.approvedByUid || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDeliveryStatus(
  id: string,
  status: DeliveryStatus,
  approvedByUid?: string,
): Promise<void> {
  const path = `deliveries/${id}`;
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (approvedByUid) {
    payload.approvedByUid = approvedByUid;
  }
  try {
    await updateDoc(doc(db, 'deliveries', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createRoadClosure(
  input: Omit<RoadClosure, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = makeSafeId('rc');
  const path = `roadClosures/${id}`;
  try {
    await setDoc(doc(db, 'roadClosures', id), {
      name: clampStr(input.name, FIELD_LIMITS.NAME_MAX),
      reason: clampStr(input.reason, 240),
      severity: input.severity,
      lat: Number(input.lat),
      lng: Number(input.lng),
      radiusKm: Math.min(200, Math.max(0.5, Number(input.radiusKm))),
      reportedByUid: input.reportedByUid,
      active: input.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleRoadClosure(id: string, active: boolean): Promise<void> {
  const path = `roadClosures/${id}`;
  try {
    await updateDoc(doc(db, 'roadClosures', id), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveAgentPlan(
  input: Omit<AgentPlan, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const id = makeSafeId('plan');
  const path = `agentPlans/${id}`;
  try {
    await setDoc(doc(db, 'agentPlans', id), {
      emergencyId: input.emergencyId,
      triggeredByUid: input.triggeredByUid,
      orchestratorSummary: clampStr(input.orchestratorSummary, 1200),
      agentReports: input.agentReports.slice(0, 8),
      recommendations: input.recommendations.slice(0, 20),
      status: 'awaiting_human_approval',
      approvedByUid: '',
      providerUsed: clampStr(input.providerUsed, 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function decideAgentPlan(
  id: string,
  status: 'approved' | 'rejected',
  approvedByUid: string,
): Promise<void> {
  const path = `agentPlans/${id}`;
  try {
    await updateDoc(doc(db, 'agentPlans', id), {
      status,
      approvedByUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createNotification(input: {
  recipientUid: string;
  channel: NotificationChannel;
  title: string;
  message: string;
  severity: NotificationSeverity;
  deliveryId?: string;
  emergencyId?: string;
}): Promise<string> {
  const id = makeSafeId('notif');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      recipientUid: input.recipientUid,
      channel: input.channel,
      title: clampStr(input.title, FIELD_LIMITS.TITLE_MAX),
      message: clampStr(input.message, FIELD_LIMITS.MSG_MAX),
      severity: input.severity,
      read: false,
      deliveryId: input.deliveryId || '',
      emergencyId: input.emergencyId || '',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  const path = `notifications/${id}`;
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Explicit Demo Scenario Seeder (runs ONLY on explicit user button click, <= 10 docs/collection)
export async function seedOperationalDemoData(
  uid: string,
  displayName: string,
  role: UserRole = 'admin',
): Promise<void> {
  const batch = writeBatch(db);
  const ts = serverTimestamp();

  const em1Id = 'demo_em_coastal_flood';
  const em2Id = 'demo_em_cyclone_ridge';
  const wh1Id = 'demo_wh_north_hub';
  const wh2Id = 'demo_wh_central_med';
  const req1Id = 'demo_req_water_pallets';
  const req2Id = 'demo_req_trauma_kits';
  const veh1Id = 'demo_veh_truck_04';
  const veh2Id = 'demo_veh_4x4_09';
  const rc1Id = 'demo_rc_river_bridge';

  const isPrivileged = role === 'admin' || role === 'officer';

  batch.set(doc(db, 'emergencies', em1Id), {
    title: 'Coastal Basin Flash Flooding — Sector 4',
    disasterType: 'flood',
    severity: 'critical',
    region: 'Coastal Basin',
    lat: 19.076,
    lng: 72.8777,
    affectedPopulation: 14800,
    status: 'active',
    description:
      'Severe tidal surge combined with upstream dam release has inundated low-lying access corridors. Shelters require potable water and thermal blankets.',
    weatherAlert: 'Red Flood Warning: 185mm rainfall forecast over next 18 hours.',
    reportedByUid: uid,
    createdAt: ts,
    updatedAt: ts,
  });

  batch.set(doc(db, 'emergencies', em2Id), {
    title: 'Eastern Ridge Cyclone Disruption',
    disasterType: 'cyclone',
    severity: 'high',
    region: 'Eastern Ridge',
    lat: 19.2183,
    lng: 72.9781,
    affectedPopulation: 6200,
    status: 'active',
    description:
      'High-wind damage across regional clinics and power substations. Urgent cold-chain insulin and emergency trauma kits needed.',
    weatherAlert: 'Cyclone Gust Advisory: 110 km/h sustained winds.',
    reportedByUid: uid,
    createdAt: ts,
    updatedAt: ts,
  });

  if (isPrivileged || role === 'supplier') {
    batch.set(doc(db, 'warehouses', wh1Id), {
      name: 'North Metro Relief Depot',
      supplierUid: uid,
      supplierName: displayName || 'Metro Logistics',
      verified: isPrivileged,
      region: 'North Metro',
      address: '42 Industrial Logistics Park, Gate 3',
      lat: 19.1663,
      lng: 72.8526,
      capacityUnits: 45000,
      dispatchChannel: 'VHF-CH-04 / OPS-NORTH',
      createdAt: ts,
      updatedAt: ts,
    });

    batch.set(doc(db, 'warehouses', wh2Id), {
      name: 'Central Cold-Chain Medical Hub',
      supplierUid: uid,
      supplierName: displayName || 'MedAid Supply',
      verified: isPrivileged,
      region: 'Central District',
      address: '18 Harbor Freight Terminal',
      lat: 19.0176,
      lng: 72.8562,
      capacityUnits: 18000,
      dispatchChannel: 'OPS-MED-02',
      createdAt: ts,
      updatedAt: ts,
    });

    batch.set(doc(db, 'inventory', 'demo_inv_water_01'), {
      warehouseId: wh1Id,
      warehouseName: 'North Metro Relief Depot',
      supplierUid: uid,
      category: 'water',
      name: 'Purified Drinking Water (20L Jerrycans)',
      quantity: 2400,
      reservedQuantity: 300,
      unit: 'cans',
      minThreshold: 500,
      expiryDate: '2027-09-30',
      status: 'available',
      createdAt: ts,
      updatedAt: ts,
    });

    batch.set(doc(db, 'inventory', 'demo_inv_food_02'), {
      warehouseId: wh1Id,
      warehouseName: 'North Metro Relief Depot',
      supplierUid: uid,
      category: 'food',
      name: 'High-Energy MRE Ration Packs',
      quantity: 320,
      reservedQuantity: 50,
      unit: 'boxes',
      minThreshold: 400,
      expiryDate: '2027-04-15',
      status: 'low_stock',
      createdAt: ts,
      updatedAt: ts,
    });

    batch.set(doc(db, 'inventory', 'demo_inv_med_03'), {
      warehouseId: wh2Id,
      warehouseName: 'Central Cold-Chain Medical Hub',
      supplierUid: uid,
      category: 'medicine',
      name: 'Field Trauma & First-Aid Kits',
      quantity: 680,
      reservedQuantity: 40,
      unit: 'kits',
      minThreshold: 150,
      expiryDate: '2027-11-20',
      status: 'available',
      createdAt: ts,
      updatedAt: ts,
    });

    batch.set(doc(db, 'inventory', 'demo_inv_blankets_04'), {
      warehouseId: wh1Id,
      warehouseName: 'North Metro Relief Depot',
      supplierUid: uid,
      category: 'blankets',
      name: 'Thermal Emergency Blankets',
      quantity: 1200,
      reservedQuantity: 100,
      unit: 'packs',
      minThreshold: 250,
      expiryDate: '',
      status: 'available',
      createdAt: ts,
      updatedAt: ts,
    });
  }

  batch.set(doc(db, 'requests', req1Id), {
    emergencyId: em1Id,
    requesterUid: uid,
    requesterName: displayName || 'Sector Coordinator',
    organization: 'Coastal Shelter Network',
    itemCategory: 'water',
    itemName: 'Purified Drinking Water (20L Jerrycans)',
    quantityNeeded: 600,
    unit: 'cans',
    priority: 'critical',
    status: 'pending',
    region: 'Coastal Basin',
    lat: 19.076,
    lng: 72.8777,
    notes: 'Demo data: Shelter Zone B & C potable water reserve depleted.',
    createdAt: ts,
    updatedAt: ts,
  });

  batch.set(doc(db, 'requests', req2Id), {
    emergencyId: em2Id,
    requesterUid: uid,
    requesterName: displayName || 'Field Medical Lead',
    organization: 'Eastern Ridge Clinic',
    itemCategory: 'medicine',
    itemName: 'Field Trauma & First-Aid Kits',
    quantityNeeded: 180,
    unit: 'kits',
    priority: 'high',
    status: 'pending',
    region: 'Eastern Ridge',
    lat: 19.2183,
    lng: 72.9781,
    notes: 'Demo data: Needed before nightfall at triage station.',
    createdAt: ts,
    updatedAt: ts,
  });

  if (isPrivileged || role === 'driver') {
    batch.set(doc(db, 'vehicles', veh1Id), {
      driverUid: uid,
      driverName: 'Arjun Nair',
      vehicleNumber: 'RQ-HV-104',
      vehicleType: 'heavy_truck',
      capacityKg: 12000,
      currentLat: 19.1663,
      currentLng: 72.8526,
      status: 'available',
      currentWarehouseId: wh1Id,
      createdAt: ts,
      updatedAt: ts,
    });

    batch.set(doc(db, 'vehicles', veh2Id), {
      driverUid: uid,
      driverName: 'Elena Vance',
      vehicleNumber: 'RQ-4X-209',
      vehicleType: '4x4_utility',
      capacityKg: 2800,
      currentLat: 19.0176,
      currentLng: 72.8562,
      status: 'available',
      currentWarehouseId: wh2Id,
      createdAt: ts,
      updatedAt: ts,
    });
  }

  batch.set(doc(db, 'roadClosures', rc1Id), {
    name: 'Mithi River Causeway Bridge',
    reason: 'Water level 1.4m above deck; structural inspection pending.',
    severity: 'flooded',
    lat: 19.115,
    lng: 72.868,
    radiusKm: 2.8,
    reportedByUid: uid,
    active: true,
    createdAt: ts,
    updatedAt: ts,
  });

  batch.set(doc(db, 'notifications', 'demo_notif_welcome'), {
    recipientUid: uid,
    channel: 'in_app',
    title: 'Sample Operational Scenario Loaded',
    message:
      'Demo data initialized for active emergency monitoring, supply matching, and route planning.',
    severity: 'info',
    read: false,
    emergencyId: em1Id,
    createdAt: ts,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demo_batch_seed');
  }
}
