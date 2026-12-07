'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { patientHubService, PatientSummary } from '@/lib/services/patient-hub.service';
import { hmsStore } from '@/lib/services/store.service';

interface UsePatientSummaryReturn {
  summary: PatientSummary | null;
  loading: boolean;
  error: string | null;
  refresh: (forceFresh?: boolean) => Promise<PatientSummary | null>;
  isPhoneMasked: boolean;
  togglePhoneMask: () => void;
  unmaskedPhone: string;
  displayedPhone: string;
}

export function usePatientSummary(patientId?: string | null): UsePatientSummaryReturn {
  // Check if we already have it in hmsStore for zero-latency initial render
  const initialData = patientId ? hmsStore.get<PatientSummary>(`patient_summary_${patientId}`) : null;

  const [summary, setSummary] = useState<PatientSummary | null>(initialData);
  const [loading, setLoading] = useState<boolean>(!initialData && !!patientId);
  const [error, setError] = useState<string | null>(null);
  const [isPhoneMasked, setIsPhoneMasked] = useState<boolean>(true);

  // Keep a ref to the current patientId to prevent race conditions
  const currentIdRef = useRef(patientId);
  currentIdRef.current = patientId;

  const fetchSummary = useCallback(async (id: string, forceFresh = false) => {
    try {
      if (!forceFresh) {
        const cached = hmsStore.get<PatientSummary>(`patient_summary_${id}`);
        if (cached) {
          setSummary(cached);
          if (!hmsStore.isStale(`patient_summary_${id}`)) {
            setLoading(false);
            return cached;
          }
        }
      }

      setLoading(true);
      setError(null);

      // Race with an 8s timeout to guarantee UI never gets stuck in loading skeleton
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Connection timed out while loading patient details. Please retry.')), 8000)
      );

      const data = await Promise.race([
        patientHubService.getPatientSummary(id, forceFresh),
        timeoutPromise
      ]);

      if (currentIdRef.current === id) {
        setSummary(data);
        setLoading(false);

        // Record in recent patients list
        if (data.patient) {
          const ageGender = [
            data.patient.age ? `${data.patient.age}Y` : '',
            data.patient.gender ? data.patient.gender.charAt(0).toUpperCase() : ''
          ].filter(Boolean).join(' / ');

          patientHubService.recordRecentPatient({
            id: data.patient.id,
            patientId: data.patient.patientId,
            name: data.patient.name,
            ageGender
          });
        }
      }
      return data;
    } catch (err: any) {
      if (currentIdRef.current === id) {
        console.error('Failed to load patient summary:', err);
        setError(err?.response?.data?.error || err.message || 'Failed to load patient summary');
        setLoading(false);
      }
      return null;
    }
  }, []);

  useEffect(() => {
    if (!patientId) {
      setSummary(null);
      setLoading(false);
      setError(null);
      return;
    }

    fetchSummary(patientId, false);
  }, [patientId, fetchSummary]);

  const refresh = useCallback(async (forceFresh = true) => {
    if (!currentIdRef.current) return null;
    return await fetchSummary(currentIdRef.current, forceFresh);
  }, [fetchSummary]);

  const togglePhoneMask = useCallback(() => {
    setIsPhoneMasked(prev => !prev);
  }, []);

  const rawPhone = summary?.patient?.phone || '';
  const maskedPhone = summary?.patient?.phoneMasked || rawPhone;
  const displayedPhone = isPhoneMasked ? maskedPhone : rawPhone;

  return {
    summary,
    loading,
    error,
    refresh,
    isPhoneMasked,
    togglePhoneMask,
    unmaskedPhone: rawPhone,
    displayedPhone
  };
}
