// Shared identity & HTTP transport for OPPE examination services.
// Uses a lightweight guest participant profile (student_id, name, house) saved in localStorage
// when starting the OPPE exam — no Google login required for OPPE mode.
// Existing Sundarbans site authentication remains completely untouched for Lounge / Admin.

import { auth, authReady, isHead, isSuperAdmin } from '../lib/auth.js';

export const OPPE_PARTICIPANT_KEY = 'sundarbans_oppe_participant_v1';

export const IITM_HOUSES = Object.freeze([
  'Bandipur',
  'Corbett',
  'Gir',
  'Kanha',
  'Kaziranga',
  'Nallamala',
  'Namdapha',
  'Nilgiri',
  'Pichavaram',
  'Saranda',
  'Sundarbans',
  'Wayanad',
]);

function generateParticipantId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `oppe-${crypto.randomUUID()}`;
  }
  return `oppe-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getSavedOppeParticipant() {
  try {
    const raw = localStorage.getItem(OPPE_PARTICIPANT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.id || !parsed?.name?.trim() || !parsed?.house?.trim()) return null;
    return {
      id: String(parsed.id),
      name: String(parsed.name).trim(),
      house: String(parsed.house).trim(),
      email: parsed.email ? String(parsed.email).trim() : '',
      role: parsed.role === 'admin' ? 'admin' : 'student',
    };
  } catch {
    return null;
  }
}

export function saveOppeParticipant({ name, house, id = null }) {
  const cleanName = String(name || '').trim();
  const cleanHouse = String(house || '').trim();
  if (!cleanName) throw new Error('Please enter your name.');
  if (!cleanHouse) throw new Error('Please enter or select your house.');

  const existing = getSavedOppeParticipant();
  const profile = {
    id: id || existing?.id || generateParticipantId(),
    name: cleanName,
    house: cleanHouse,
    email: existing?.email || '',
    role: existing?.role || 'student',
  };
  try {
    localStorage.setItem(OPPE_PARTICIPANT_KEY, JSON.stringify(profile));
  } catch {
    /* ignore storage errors */
  }
  return profile;
}

export function clearOppeParticipant() {
  try {
    localStorage.removeItem(OPPE_PARTICIPANT_KEY);
  } catch {
    /* ignore */
  }
}

export async function getAuthenticatedOppeUser() {
  // 1. Prefer the OPPE Name + House participant stored for this browser session.
  const participant = getSavedOppeParticipant();
  if (participant) {
    // Preserve admin privilege if the browser also happens to be signed in as an admin.
    try {
      await authReady();
      if (isSuperAdmin.value || isHead.value) {
        return { ...participant, role: 'admin' };
      }
    } catch {
      /* ignore auth errors in guest mode */
    }
    return participant;
  }

  // 2. If user is already signed in via Sundarbans auth (e.g. Admin visiting OPPE Admin), allow it.
  try {
    await authReady();
    if (auth.session && auth.profile) {
      return {
        id: auth.profile.id,
        name:
          auth.profile.preferred_name?.trim() ||
          auth.profile.full_name?.trim() ||
          auth.profile.email?.split('@')[0] ||
          'Student',
        house: 'Sundarbans',
        email: auth.profile.email || '',
        role: isSuperAdmin.value || isHead.value ? 'admin' : 'student',
      };
    }
  } catch {
    /* ignore */
  }

  return null;
}

export async function oppeGet(path) {
  const res = await fetch(path, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.error || 'request_failed';
    throw err;
  }
  return data;
}

export async function oppePost(path, payload = {}) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.error || 'request_failed';
    throw err;
  }
  return data;
}
