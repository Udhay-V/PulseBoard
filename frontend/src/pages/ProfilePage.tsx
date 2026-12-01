import React, { useState } from 'react';
import { CheckCircle2, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { extractErrorMessage } from '../api/client';
import { usersApi } from '../api/users.api';
import { RoleBadge } from '../components/common/Badge';
import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const { user, updateCurrentUser, logoutAll } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [mobileNumber, setMobileNumber] = useState(user?.mobileNumber || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess('');
    setError('');
    try {
      const updated = await usersApi.updateProfile({
        name: name.trim(),
        mobileNumber: mobileNumber.trim() || undefined,
        department: department.trim(),
        bio: bio.trim(),
      });
      updateCurrentUser(updated);
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
        <h2 className="text-base font-semibold text-slate-900">
          Profile Settings
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Update your personal workspace metadata. Role assignments are managed
          by administrators.
        </p>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          {success && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              {success}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={user.email}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Mobile Number
              </label>
              <input
                type="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="+91 98401 23456"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Department
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Platform Engineering"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Bio
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell your team what you work on..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-slate-900">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            <h3 className="text-sm font-semibold">RBAC &amp; Token Security</h3>
          </div>
          <div className="mt-4 space-y-3 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span>Assigned Role</span>
              <RoleBadge role={user.role} />
            </div>
            <div className="flex items-center justify-between">
              <span>Access Token Storage</span>
              <span className="font-semibold text-emerald-700">
                RAM (In-Memory)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Refresh Token Storage</span>
              <span className="font-semibold text-emerald-700">
                HttpOnly Cookie
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Last Login</span>
              <span className="font-medium text-slate-800">
                {user.lastLoginAt
                  ? new Date(user.lastLoginAt).toLocaleString()
                  : 'Current session'}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-6">
          <div className="flex items-center gap-2 text-rose-900">
            <KeyRound className="h-5 w-5 text-rose-600" />
            <h3 className="text-sm font-semibold">Session Revocation</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-rose-700">
            Revoke all active refresh tokens stored in PostgreSQL across every
            browser and device.
          </p>
          <button
            type="button"
            onClick={logoutAll}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Revoke All Active Sessions
          </button>
        </div>
      </div>
    </div>
  );
}
