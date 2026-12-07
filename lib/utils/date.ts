/**
 * Helper to dynamically calculate age from date of birth.
 */
export function calculateAge(dob: Date | string | null): number | null {
    if (!dob) return null;
    const dobDate = typeof dob === 'string' ? new Date(dob) : dob;
    if (isNaN(dobDate.getTime())) return null;
    
    const diffMs = Date.now() - dobDate.getTime();
    const ageDate = new Date(diffMs);
    return Math.abs(ageDate.getUTCFullYear() - 1970);
}
