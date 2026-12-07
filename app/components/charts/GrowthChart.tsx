'use client';

import { useMemo } from 'react';
import { formatDate } from '@/lib/utils/format';
import { Line } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    Filler,
} from 'chart.js';
import {
    getGrowthData,
    type GrowthDataPoint,
} from '@/lib/growthStandards';

// Register Chart.js components
ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    Filler
);

interface Visit {
    id: string;
    visitDate: string;
    weight?: string;
    height?: string;
}

interface Patient {
    dateOfBirth?: string;
    gender?: string;
    firstName: string;
    lastName: string;
}

interface GrowthChartProps {
    patient: Patient;
    visits: Visit[];
}

// Helper function to calculate age at a specific date
function calculateAgeInMonths(dateOfBirth: Date, atDate?: Date): number {
    const compareDate = atDate || new Date();
    const years = compareDate.getFullYear() - dateOfBirth.getFullYear();
    const months = compareDate.getMonth() - dateOfBirth.getMonth();
    return years * 12 + months;
}

// Helper function to interpolate percentile values
function getPercentileAtAge(data: GrowthDataPoint[], ageMonths: number, percentile: 'p3' | 'p50' | 'p97'): number {
    if (ageMonths <= data[0].ageMonths) return data[0][percentile];
    if (ageMonths >= data[data.length - 1].ageMonths) return data[data.length - 1][percentile];

    for (let i = 0; i < data.length - 1; i++) {
        if (ageMonths >= data[i].ageMonths && ageMonths <= data[i + 1].ageMonths) {
            const x0 = data[i].ageMonths;
            const x1 = data[i + 1].ageMonths;
            const y0 = data[i][percentile];
            const y1 = data[i + 1][percentile];
            return y0 + ((y1 - y0) * (ageMonths - x0)) / (x1 - x0);
        }
    }
    return data[0][percentile];
}

// Determine growth status based on percentile
function getGrowthStatus(value: number, ageMonths: number, growthData: GrowthDataPoint[]): {
    status: 'lagging' | 'normal' | 'above';
    color: string;
    message: string;
} {
    const p3 = getPercentileAtAge(growthData, ageMonths, 'p3');
    const p97 = getPercentileAtAge(growthData, ageMonths, 'p97');

    if (value < p3) {
        return {
            status: 'lagging',
            color: 'rgb(239, 68, 68)', // red
            message: 'Below normal range'
        };
    } else if (value > p97) {
        return {
            status: 'above',
            color: 'rgb(249, 115, 22)', // orange
            message: 'Above normal range'
        };
    } else {
        return {
            status: 'normal',
            color: 'rgb(34, 197, 94)', // green
            message: 'Within normal range'
        };
    }
}

export default function GrowthChart({ patient, visits }: GrowthChartProps) {
    const { dateOfBirth, gender } = patient;

    // If no DOB, can't calculate age
    if (!dateOfBirth) {
        return (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-sm text-yellow-800">
                <p className="font-medium">Growth chart unavailable</p>
                <p className="text-xs mt-1">Date of birth is required to display growth charts.</p>
            </div>
        );
    }

    const dob = new Date(dateOfBirth);
    const currentAgeMonths = calculateAgeInMonths(dob);

    // Only show charts for children and adolescents (0-19 years / 228 months)
    if (currentAgeMonths > 228) {
        return (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800">
                <p className="font-medium">Growth chart unavailable</p>
                <p className="text-xs mt-1">
                    Growth charts are currently available for children and adolescents aged 0-19 years.
                </p>
            </div>
        );
    }

    // Prepare percentile curve data
    const growthWeightData = getGrowthData(gender || 'male', 'weight');
    const growthHeightData = getGrowthData(gender || 'male', 'height');

    // Process visit data with status
    const chartData = useMemo(() => {
        const weightData: { ageMonths: number; value: number; date: string; status: ReturnType<typeof getGrowthStatus> }[] = [];
        const heightData: { ageMonths: number; value: number; date: string; status: ReturnType<typeof getGrowthStatus> }[] = [];

        visits.forEach((visit) => {
            const visitDate = new Date(visit.visitDate);
            const ageAtVisit = calculateAgeInMonths(dob, visitDate);

            if (visit.weight) {
                const weightValue = parseFloat(visit.weight);
                if (!isNaN(weightValue)) {
                    const status = getGrowthStatus(weightValue, ageAtVisit, growthWeightData);
                    weightData.push({
                        ageMonths: ageAtVisit,
                        value: weightValue,
                        date: formatDate(visitDate),
                        status,
                    });
                }
            }

            if (visit.height) {
                const heightValue = parseFloat(visit.height);
                if (!isNaN(heightValue)) {
                    const status = getGrowthStatus(heightValue, ageAtVisit, growthHeightData);
                    heightData.push({
                        ageMonths: ageAtVisit,
                        value: heightValue,
                        date: formatDate(visitDate),
                        status,
                    });
                }
            }
        });

        // Sort by age
        weightData.sort((a, b) => a.ageMonths - b.ageMonths);
        heightData.sort((a, b) => a.ageMonths - b.ageMonths);

        return { weightData, heightData };
    }, [visits, dob, growthWeightData, growthHeightData]);

    const hasWeightData = chartData.weightData.length > 0;
    const hasHeightData = chartData.heightData.length > 0;

    if (!hasWeightData && !hasHeightData) {
        return (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-sm text-gray-600">
                <p className="font-medium">No growth data available</p>
                <p className="text-xs mt-1">
                    Record weight and height measurements during OP visits to see growth trends.
                </p>
            </div>
        );
    }

    // Get latest measurements status
    const latestWeight = chartData.weightData[chartData.weightData.length - 1];
    const latestHeight = chartData.heightData[chartData.heightData.length - 1];

    // Prepare weight chart data
    const weightChartData = {
        labels: growthWeightData.map((d) => d.ageMonths),
        datasets: [
            {
                label: '3rd Percentile',
                data: growthWeightData.map((d) => d.p3),
                borderColor: 'rgb(254, 202, 202)',
                backgroundColor: 'rgba(254, 202, 202, 0.1)',
                borderWidth: 2,
                borderDash: [5, 5],
                pointRadius: 0,
                tension: 0.4,
            },
            {
                label: '50th Percentile',
                data: growthWeightData.map((d) => d.p50),
                borderColor: 'rgb(34, 197, 94)',
                backgroundColor: 'rgba(34, 197, 94, 0.1)',
                borderWidth: 2,
                pointRadius: 0,
                tension: 0.4,
            },
            {
                label: '97th Percentile',
                data: growthWeightData.map((d) => d.p97),
                borderColor: 'rgb(254, 202, 202)',
                backgroundColor: 'rgba(254, 202, 202, 0.1)',
                borderWidth: 2,
                borderDash: [5, 5],
                pointRadius: 0,
                tension: 0.4,
            },
            // @ts-ignore - Chart.js accepts point objects {x, y} for scatter data
            {
                label: 'Patient Weight',
                data: chartData.weightData.map((d) => ({ x: d.ageMonths, y: d.value })),
                borderColor: 'rgb(59, 130, 246)',
                backgroundColor: 'rgb(59, 130, 246)',
                borderWidth: 3,
                pointRadius: 6,
                pointHoverRadius: 8,
                tension: 0.4,
            },
        ],
    };

    // Prepare height chart data
    const heightChartData = {
        labels: growthHeightData.map((d) => d.ageMonths),
        datasets: [
            {
                label: '3rd Percentile',
                data: growthHeightData.map((d) => d.p3),
                borderColor: 'rgb(254, 202, 202)',
                backgroundColor: 'rgba(254, 202, 202, 0.1)',
                borderWidth: 2,
                borderDash: [5, 5],
                pointRadius: 0,
                tension: 0.4,
            },
            {
                label: '50th Percentile',
                data: growthHeightData.map((d) => d.p50),
                borderColor: 'rgb(34, 197, 94)',
                backgroundColor: 'rgba(34, 197, 94, 0.1)',
                borderWidth: 2,
                pointRadius: 0,
                tension: 0.4,
            },
            {
                label: '97th Percentile',
                data: growthHeightData.map((d) => d.p97),
                borderColor: 'rgb(254, 202, 202)',
                backgroundColor: 'rgba(254, 202, 202, 0.1)',
                borderWidth: 2,
                borderDash: [5, 5],
                pointRadius: 0,
                tension: 0.4,
            },
            // @ts-ignore - Chart.js accepts point objects {x, y} for scatter data
            {
                label: 'Patient Height',
                data: chartData.heightData.map((d) => ({ x: d.ageMonths, y: d.value })),
                borderColor: 'rgb(139, 92, 246)',
                backgroundColor: 'rgb(139, 92, 246)',
                borderWidth: 3,
                pointRadius: 6,
                pointHoverRadius: 8,
                tension: 0.4,
            },
        ],
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: 'index' as const,
            intersect: false,
        },
        plugins: {
            legend: {
                display: true,
                position: 'bottom' as const,
                labels: {
                    boxWidth: 12,
                    padding: 8,
                    font: { size: 10 },
                },
            },
            tooltip: {
                callbacks: {
                    title: function (context: any) {
                        const ageMonths = context[0].label;
                        const years = (parseFloat(ageMonths) / 12).toFixed(1);
                        return `Age: ${years}y`;
                    },
                },
            },
        },
        scales: {
            x: {
                type: 'linear' as const,
                title: {
                    display: true,
                    text: 'Age (years)',
                    font: { size: 11 },
                },
                min: 0,
                max: 228, // 19 years
                ticks: {
                    callback: function (value: any) {
                        // Convert months to years and display as "1.4y" format
                        return (value / 12).toFixed(1) + 'y';
                    },
                    font: { size: 10 },
                },
            },
            y: {
                title: {
                    display: true,
                    font: { size: 11 },
                },
                ticks: {
                    font: { size: 10 },
                },
            },
        },
    };

    return (
        <div className="space-y-6">


            {/* Charts Section - Side by Side */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {hasWeightData && (
                    <div className="bg-white border border-gray-200 rounded-lg p-4">
                        <h3 className="text-md font-semibold text-gray-900 mb-3 text-center">
                            Weight vs Age
                        </h3>
                        <div style={{ height: '280px' }}>
                            <Line
                                data={weightChartData as any}
                                options={{
                                    ...chartOptions,
                                    scales: {
                                        ...chartOptions.scales,
                                        y: {
                                            ...chartOptions.scales.y,
                                            title: {
                                                display: true,
                                                text: 'Weight (kg)',
                                                font: { size: 11 },
                                            },
                                        },
                                    },
                                }}
                            />
                        </div>
                    </div>
                )}

                {hasHeightData && (
                    <div className="bg-white border border-gray-200 rounded-lg p-4">
                        <h3 className="text-md font-semibold text-gray-900 mb-3 text-center">
                            Height vs Age
                        </h3>
                        <div style={{ height: '280px' }}>
                            <Line
                                data={heightChartData as any}
                                options={{
                                    ...chartOptions,
                                    scales: {
                                        ...chartOptions.scales,
                                        y: {
                                            ...chartOptions.scales.y,
                                            title: {
                                                display: true,
                                                text: 'Height (cm)',
                                                font: { size: 11 },
                                            },
                                        },
                                    },
                                }}
                            />
                        </div>
                    </div>
                )}
            </div>

        </div>
    );
}
