import React, { useEffect, useState } from 'react';
import { UserCheck, Shield } from 'lucide-react';
import {
  adminUpdateUserRole,
  createOrUpdateUserProfile,
  getPrivateContact,
  listTeamUsers,
} from '../lib/firestoreData.ts';
import type { UserProfile, UserRole } from '../types/resqflow.ts';

interface ProfilePanelProps {
  profile: UserProfile;
  email: string;
  onProfileUpdated: (updated: UserProfile) => void;
}

export function ProfilePanel({ profile, email, onProfileUpdated }: ProfilePanelProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [organization, setOrganization] = useState(profile.organization);
  const [region, setRegion] = useState(profile.region);
  const [phone, setPhone] = useState('');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(false);

  const [team, setTeam] = useState<UserProfile[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = profile.role === 'admin';
  const isOfficer = profile.role === 'officer' || isAdmin;

  useEffect(() => {
    getPrivateContact(profile.uid)
      .then((c) => {
        if (c) {
          setPhone(c.phone || '');
          setEmailAlerts(c.emailAlerts);
          setSmsAlerts(c.smsAlerts);
        }
      })
      .catch(() => {});

    if (isOfficer) {
      listTeamUsers()
        .then(setTeam)
        .catch(() => {});
    }
  }, [profile.uid, isOfficer]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await createOrUpdateUserProfile({
        uid: profile.uid,
        email,
        displayName,
        role: profile.role,
        organization,
        region,
        phone,
        emailAlerts,
        smsAlerts,
      });
      onProfileUpdated(updated);
      setFeedback('Responder profile and alert preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdminRoleChange = async (member: UserProfile, role: UserRole, verified: boolean) => {
    setError(null);
    try {
      await adminUpdateUserRole(member.uid, role, verified);
      setTeam((prev) =>
        prev.map((m) => (m.uid === member.uid ? { ...m, role, verified } : m)),
      );
      setFeedback(`Updated ${member.displayName} role to ${role}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <form
        onSubmit={handleSaveProfile}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-2xl space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#0B1D3A] dark:text-slate-300" />
            <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
              Responder Profile &amp; Contact Preferences
            </h3>
          </div>
          <span className="text-xs font-semibold uppercase text-red-600 dark:text-red-400">
            {profile.role}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Email (Private)
            </label>
            <input
              type="email"
              disabled
              value={email}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Organization
            </label>
            <input
              type="text"
              required
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Assigned Region
            </label>
            <input
              type="text"
              required
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              SMS Alert Phone (Private)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 555 0109"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div className="flex flex-col justify-end gap-2 pb-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={emailAlerts}
                onChange={(e) => setEmailAlerts(e.target.checked)}
              />
              <span>Receive Email Emergency Alerts</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={smsAlerts}
                onChange={(e) => setSmsAlerts(e.target.checked)}
              />
              <span>Receive SMS Dispatch Alerts</span>
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 text-sm font-semibold rounded-lg bg-[#0B1D3A] hover:bg-slate-800 dark:bg-red-600 dark:hover:bg-red-700 text-white transition-colors"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>

      {isOfficer && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <Shield className="w-4 h-4 text-red-600" />
            <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
              Responder Roster &amp; Role Access ({team.length})
            </h3>
          </div>
          <div className="overflow-x-auto mt-3">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4 font-medium">Responder</th>
                  <th className="py-2 pr-4 font-medium">Organization</th>
                  <th className="py-2 pr-4 font-medium">Region</th>
                  <th className="py-2 pr-4 font-medium">Role</th>
                  <th className="py-2 font-medium text-right">Verified</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {team.map((m) => (
                  <tr key={m.uid}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-white">
                      {m.displayName}
                    </td>
                    <td className="py-2.5 pr-4">{m.organization}</td>
                    <td className="py-2.5 pr-4">{m.region}</td>
                    <td className="py-2.5 pr-4">
                      {isAdmin ? (
                        <select
                          value={m.role}
                          onChange={(e) =>
                            handleAdminRoleChange(m, e.target.value as UserRole, m.verified)
                          }
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        >
                          <option value="admin">Admin</option>
                          <option value="officer">Officer</option>
                          <option value="supplier">Supplier</option>
                          <option value="driver">Driver</option>
                          <option value="ngo">NGO</option>
                          <option value="volunteer">Volunteer</option>
                        </select>
                      ) : (
                        <span className="capitalize">{m.role}</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={() => handleAdminRoleChange(m, m.role, !m.verified)}
                          className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                        >
                          {m.verified ? 'Verified' : 'Verify'}
                        </button>
                      ) : (
                        <span>{m.verified ? 'Verified' : 'Pending'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
