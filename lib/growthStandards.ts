// WHO Growth Standards Data and Utilities
// Based on WHO Child Growth Standards (0-5 years) and WHO Reference 2007 (5-19 years)

export interface GrowthDataPoint {
    ageMonths: number;
    p3: number;   // 3rd percentile
    p15: number;  // 15th percentile
    p50: number;  // 50th percentile (median)
    p85: number;  // 85th percentile
    p97: number;  // 97th percentile
}

// Weight-for-age data for boys (0-60 months) in kg
export const boysWeightForAge: GrowthDataPoint[] = [
    { ageMonths: 0, p3: 2.5, p15: 2.9, p50: 3.3, p85: 3.9, p97: 4.4 },
    { ageMonths: 1, p3: 3.4, p15: 3.9, p50: 4.5, p85: 5.1, p97: 5.8 },
    { ageMonths: 2, p3: 4.3, p15: 4.9, p50: 5.6, p85: 6.3, p97: 7.1 },
    { ageMonths: 3, p3: 5.0, p15: 5.7, p50: 6.4, p85: 7.2, p97: 8.0 },
    { ageMonths: 6, p3: 6.4, p15: 7.1, p50: 7.9, p85: 8.8, p97: 9.8 },
    { ageMonths: 9, p3: 7.1, p15: 8.0, p50: 8.9, p85: 9.9, p97: 10.9 },
    { ageMonths: 12, p3: 7.7, p15: 8.6, p50: 9.6, p85: 10.8, p97: 11.8 },
    { ageMonths: 18, p3: 8.4, p15: 9.4, p50: 10.9, p85: 12.2, p97: 13.5 },
    { ageMonths: 24, p3: 9.7, p15: 10.8, p50: 12.2, p85: 13.7, p97: 15.3 },
    { ageMonths: 36, p3: 11.3, p15: 12.7, p50: 14.3, p85: 16.2, p97: 18.3 },
    { ageMonths: 48, p3: 12.7, p15: 14.3, p50: 16.3, p85: 18.6, p97: 21.2 },
    { ageMonths: 60, p3: 14.1, p15: 15.9, p50: 18.3, p85: 21.1, p97: 24.2 },
    // Extended data for 5-10 years
    { ageMonths: 72, p3: 15.3, p15: 17.3, p50: 20.0, p85: 23.2, p97: 27.0 },
    { ageMonths: 84, p3: 16.5, p15: 18.7, p50: 21.8, p85: 25.5, p97: 30.0 },
    { ageMonths: 96, p3: 17.8, p15: 20.3, p50: 23.8, p85: 28.0, p97: 33.3 },
    { ageMonths: 108, p3: 19.3, p15: 22.0, p50: 26.0, p85: 30.8, p97: 37.0 },
    { ageMonths: 120, p3: 21.0, p15: 24.0, p50: 28.5, p85: 34.0, p97: 41.2 },
    // Extended data for 10-19 years
    { ageMonths: 144, p3: 25.5, p15: 29.3, p50: 35.5, p85: 43.0, p97: 52.5 },
    { ageMonths: 168, p3: 32.0, p15: 37.0, p50: 45.5, p85: 55.5, p97: 67.0 },
    { ageMonths: 192, p3: 40.0, p15: 46.5, p50: 56.5, p85: 68.0, p97: 81.0 },
    { ageMonths: 216, p3: 48.0, p15: 55.0, p50: 65.0, p85: 77.0, p97: 90.0 },
    { ageMonths: 228, p3: 51.5, p15: 59.0, p50: 69.0, p85: 81.0, p97: 94.5 },
];

// Weight-for-age data for girls (0-60 months) in kg
export const girlsWeightForAge: GrowthDataPoint[] = [
    { ageMonths: 0, p3: 2.4, p15: 2.8, p50: 3.2, p85: 3.7, p97: 4.2 },
    { ageMonths: 1, p3: 3.2, p15: 3.6, p50: 4.2, p85: 4.8, p97: 5.5 },
    { ageMonths: 2, p3: 3.9, p15: 4.5, p50: 5.1, p85: 5.8, p97: 6.6 },
    { ageMonths: 3, p3: 4.5, p15: 5.2, p50: 5.8, p85: 6.6, p97: 7.5 },
    { ageMonths: 6, p3: 5.7, p15: 6.5, p50: 7.3, p85: 8.2, p97: 9.3 },
    { ageMonths: 9, p3: 6.4, p15: 7.3, p50: 8.2, p85: 9.3, p97: 10.5 },
    { ageMonths: 12, p3: 7.0, p15: 7.9, p50: 8.9, p85: 10.1, p97: 11.3 },
    { ageMonths: 18, p3: 7.6, p15: 8.7, p50: 10.2, p85: 11.5, p97: 12.8 },
    { ageMonths: 24, p3: 9.0, p15: 10.2, p50: 11.5, p85: 13.0, p97: 14.8 },
    { ageMonths: 36, p3: 10.8, p15: 12.2, p50: 13.9, p85: 15.8, p97: 18.1 },
    { ageMonths: 48, p3: 12.3, p15: 13.9, p50: 15.9, p85: 18.2, p97: 20.9 },
    { ageMonths: 60, p3: 13.7, p15: 15.5, p50: 17.9, p85: 20.7, p97: 24.1 },
    // Extended data for 5-10 years
    { ageMonths: 72, p3: 14.9, p15: 16.9, p50: 19.5, p85: 22.7, p97: 26.5 },
    { ageMonths: 84, p3: 16.2, p15: 18.4, p50: 21.4, p85: 25.2, p97: 29.5 },
    { ageMonths: 96, p3: 17.7, p15: 20.2, p50: 23.8, p85: 28.2, p97: 33.5 },
    { ageMonths: 108, p3: 19.5, p15: 22.4, p50: 26.8, p85: 32.0, p97: 38.5 },
    { ageMonths: 120, p3: 21.8, p15: 25.2, p50: 30.5, p85: 36.8, p97: 44.5 },
    // Extended data for 10-19 years
    { ageMonths: 144, p3: 28.0, p15: 33.0, p50: 40.5, p85: 50.0, p97: 61.0 },
    { ageMonths: 168, p3: 36.5, p15: 43.0, p50: 51.5, p85: 62.5, p97: 75.0 },
    { ageMonths: 192, p3: 43.5, p15: 50.5, p50: 59.5, p85: 70.5, p97: 83.5 },
    { ageMonths: 216, p3: 46.5, p15: 53.5, p50: 62.0, p85: 72.5, p97: 85.0 },
    { ageMonths: 228, p3: 47.0, p15: 54.0, p50: 62.5, p85: 73.0, p97: 85.5 },
];

// Height-for-age data for boys (0-60 months) in cm
export const boysHeightForAge: GrowthDataPoint[] = [
    { ageMonths: 0, p3: 46.1, p15: 48.0, p50: 49.9, p85: 51.8, p97: 53.7 },
    { ageMonths: 1, p3: 50.8, p15: 52.8, p50: 54.7, p85: 56.7, p97: 58.6 },
    { ageMonths: 2, p3: 54.4, p15: 56.4, p50: 58.4, p85: 60.4, p97: 62.4 },
    { ageMonths: 3, p3: 57.3, p15: 59.4, p50: 61.4, p85: 63.5, p97: 65.5 },
    { ageMonths: 6, p3: 63.3, p15: 65.5, p50: 67.6, p85: 69.8, p97: 71.9 },
    { ageMonths: 9, p3: 67.7, p15: 70.1, p50: 72.0, p85: 74.2, p97: 76.5 },
    { ageMonths: 12, p3: 71.0, p15: 73.4, p50: 75.7, p85: 78.1, p97: 80.5 },
    { ageMonths: 18, p3: 76.9, p15: 79.6, p50: 82.3, p85: 85.0, p97: 87.7 },
    { ageMonths: 24, p3: 81.7, p15: 84.8, p50: 87.8, p85: 90.9, p97: 93.9 },
    { ageMonths: 36, p3: 88.7, p15: 92.4, p50: 96.1, p85: 99.8, p97: 103.5 },
    { ageMonths: 48, p3: 94.9, p15: 99.1, p50: 103.3, p85: 107.5, p97: 111.7 },
    { ageMonths: 60, p3: 100.7, p15: 105.3, p50: 110.0, p85: 114.6, p97: 119.2 },
    // Extended data for 5-10 years
    { ageMonths: 72, p3: 106.1, p15: 111.2, p50: 116.1, p85: 121.0, p97: 125.9 },
    { ageMonths: 84, p3: 111.2, p15: 116.7, p50: 122.0, p85: 127.3, p97: 132.6 },
    { ageMonths: 96, p3: 116.0, p15: 121.9, p50: 127.6, p85: 133.3, p97: 139.0 },
    { ageMonths: 108, p3: 120.5, p15: 126.8, p50: 133.0, p85: 139.2, p97: 145.4 },
    { ageMonths: 120, p3: 124.9, p15: 131.5, p50: 138.1, p85: 144.7, p97: 151.3 },
    // Extended data for 10-19 years
    { ageMonths: 144, p3: 133.9, p15: 141.2, p50: 148.5, p85: 155.8, p97: 163.1 },
    { ageMonths: 168, p3: 145.5, p15: 154.0, p50: 162.5, p85: 171.0, p97: 179.5 },
    { ageMonths: 192, p3: 158.0, p15: 166.5, p50: 175.0, p85: 183.5, p97: 192.0 },
    { ageMonths: 216, p3: 164.0, p15: 171.5, p50: 179.0, p85: 186.5, p97: 194.0 },
    { ageMonths: 228, p3: 165.5, p15: 172.5, p50: 179.5, p85: 186.5, p97: 193.5 },
];

// Height-for-age data for girls (0-60 months) in cm
export const girlsHeightForAge: GrowthDataPoint[] = [
    { ageMonths: 0, p3: 45.4, p15: 47.3, p50: 49.1, p85: 51.0, p97: 52.9 },
    { ageMonths: 1, p3: 49.8, p15: 51.7, p50: 53.7, p85: 55.6, p97: 57.6 },
    { ageMonths: 2, p3: 53.0, p15: 55.0, p50: 57.1, p85: 59.1, p97: 61.1 },
    { ageMonths: 3, p3: 55.6, p15: 57.7, p50: 59.8, p85: 61.9, p97: 64.0 },
    { ageMonths: 6, p3: 61.2, p15: 63.5, p50: 65.7, p85: 68.0, p97: 70.3 },
    { ageMonths: 9, p3: 65.3, p15: 67.7, p50: 70.1, p85: 72.6, p97: 75.0 },
    { ageMonths: 12, p3: 68.6, p15: 71.4, p50: 74.0, p85: 76.6, p97: 79.2 },
    { ageMonths: 18, p3: 74.5, p15: 77.5, p50: 80.7, p85: 83.7, p97: 86.7 },
    { ageMonths: 24, p3: 79.3, p15: 82.5, p50: 86.4, p85: 89.6, p97: 92.9 },
    { ageMonths: 36, p3: 87.4, p15: 91.2, p50: 95.1, p85: 99.0, p97: 102.7 },
    { ageMonths: 48, p3: 94.1, p15: 98.4, p50: 102.7, p85: 106.9, p97: 111.1 },
    { ageMonths: 60, p3: 99.9, p15: 104.7, p50: 109.4, p85: 114.2, p97: 118.9 },
    // Extended data for 5-10 years
    { ageMonths: 72, p3: 105.4, p15: 110.5, p50: 115.5, p85: 120.6, p97: 125.7 },
    { ageMonths: 84, p3: 110.5, p15: 116.0, p50: 121.4, p85: 126.9, p97: 132.3 },
    { ageMonths: 96, p3: 115.3, p15: 121.3, p50: 127.2, p85: 133.1, p97: 139.0 },
    { ageMonths: 108, p3: 120.0, p15: 126.5, p50: 133.0, p85: 139.5, p97: 146.0 },
    { ageMonths: 120, p3: 124.8, p15: 131.7, p50: 138.7, p85: 145.7, p97: 152.6 },
    // Extended data for 10-19 years
    { ageMonths: 144, p3: 134.5, p15: 142.0, p50: 149.5, p85: 157.0, p97: 164.5 },
    { ageMonths: 168, p3: 145.0, p15: 152.0, p50: 159.0, p85: 166.0, p97: 173.0 },
    { ageMonths: 192, p3: 150.5, p15: 156.5, p50: 162.5, p85: 168.5, p97: 174.5 },
    { ageMonths: 216, p3: 151.5, p15: 157.0, p50: 162.5, p85: 168.0, p97: 173.5 },
    { ageMonths: 228, p3: 151.5, p15: 157.0, p50: 162.5, p85: 168.0, p97: 173.5 },
];

// Calculate age in months from date of birth
export function calculateAgeInMonths(dateOfBirth: Date): number {
    const today = new Date();
    const years = today.getFullYear() - dateOfBirth.getFullYear();
    const months = today.getMonth() - dateOfBirth.getMonth();
    return years * 12 + months;
}

// Get growth data based on gender and measurement type
export function getGrowthData(
    gender: string,
    measurementType: 'weight' | 'height'
): GrowthDataPoint[] {
    const isMale = gender?.toLowerCase() === 'male' || gender?.toLowerCase() === 'm';

    if (measurementType === 'weight') {
        return isMale ? boysWeightForAge : girlsWeightForAge;
    } else {
        return isMale ? boysHeightForAge : girlsHeightForAge;
    }
}

// Interpolate percentile value for a given age
export function interpolatePercentile(
    data: GrowthDataPoint[],
    ageMonths: number,
    percentile: keyof Omit<GrowthDataPoint, 'ageMonths'>
): number {
    // If age is beyond data range, return the last value
    if (ageMonths >= data[data.length - 1].ageMonths) {
        return data[data.length - 1][percentile];
    }

    // If age is before data range, return the first value
    if (ageMonths <= data[0].ageMonths) {
        return data[0][percentile];
    }

    // Find the two data points to interpolate between
    for (let i = 0; i < data.length - 1; i++) {
        if (ageMonths >= data[i].ageMonths && ageMonths <= data[i + 1].ageMonths) {
            const x0 = data[i].ageMonths;
            const x1 = data[i + 1].ageMonths;
            const y0 = data[i][percentile];
            const y1 = data[i + 1][percentile];

            // Linear interpolation
            return y0 + ((y1 - y0) * (ageMonths - x0)) / (x1 - x0);
        }
    }

    return 0;
}
