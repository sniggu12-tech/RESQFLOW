# RESQFLOW AI Security Specification

## 1. Data Invariants
1. A user cannot self-assign `admin` or `officer` roles or set `verified: true` upon registration; only verified Admins (`sniggu12@gmail.com` or `/admins/{uid}`) may promote roles or verify suppliers.
2. User PII (`email`, `phone`) is isolated in `/users/{uid}/private/contact` and is readable/writable strictly by the owning user or an Admin.
3. A `SupplyRequest` cannot exist without an existing parent `Emergency` (`exists(/databases/$(database)/documents/emergencies/$(incoming().emergencyId))`) and must originate in `status: "pending"` with `requesterUid == request.auth.uid`.
4. An `InventoryItem` cannot exist without an existing parent `Warehouse`, and `supplierUid` must match `request.auth.uid` (or Admin).
5. A `Delivery` starts in `status: "pending_approval"` unless created by an Admin/Officer, and transitioning to `"authorized"` or `"in_transit"` requires Admin/Officer authorization (`approvedByUid == request.auth.uid`) or Driver progression after authorization.
6. Terminal statuses (`emergencies: resolved`, `requests: fulfilled/rejected`, `deliveries: delivered/cancelled`, `agentPlans: approved/rejected`) are locked against non-admin mutations.
7. All `createdAt` and `updatedAt` timestamps must equal `request.time`, and immutable fields (`uid`, `owner`/`reportedByUid`, `createdAt`) cannot be altered after creation.

## 2. The "Dirty Dozen" Payloads (All Must Yield PERMISSION_DENIED)
1. **Privilege Escalation on Create**: Unprivileged user writes `/users/{uid}` with `{ role: "admin", verified: true }`.
2. **Self-Verify Bypass on Update**: Supplier updates `/users/{uid}` changing `verified` from `false` to `true`.
3. **Cross-User PII Read**: Non-admin user attempts `get` on `/users/{otherUid}/private/contact`.
4. **Shadow Ghost Field**: User creates `/emergencies/em1` with extra unexpected key `{ isApproved: true }`.
5. **Orphaned Supply Request**: User creates `/requests/req1` referencing nonexistent `emergencyId: "fake_id"`.
6. **Forged Timestamp**: User creates `/emergencies/em2` with backdated `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **Unauthorized Delivery Approval**: Volunteer updates `/deliveries/del1` to `{ status: "authorized", approvedByUid: "spoof" }`.
8. **Terminal State Re-Open**: Non-admin updates `/deliveries/del_done` where existing `status == "delivered"` back to `"in_transit"`.
9. **Resource Poisoning (1MB ID)**: Attacker writes `/emergencies/${"a".repeat(200)}` violating `isValidId()` (`<= 128` chars & regex).
10. **Unverified Email Spoof**: User with `email_verified: false` attempts write to `/emergencies/em3` even if email string matches admin.
11. **Notification Scraping**: Non-admin runs `list` on `/notifications` without `recipientUid == request.auth.uid`.
12. **Unbounded Array Injection**: User writes `/agentPlans/plan1` with `agentReports` exceeding 8 entries or non-map elements.
