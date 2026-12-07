'use client';

import { useState, useEffect } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { PatientRegistrationFormData, MedicationFormData } from '@/lib/validations/patient';

interface MedicationsStepProps {
    form: UseFormReturn<PatientRegistrationFormData>;
}

export default function MedicationsStep({ form }: MedicationsStepProps) {
    const { setValue, watch, getValues } = form;
    const medications = watch('medications') || [];

    const [currentMed, setCurrentMed] = useState<Partial<MedicationFormData>>({
        medicationName: '',
        dosage: '',
        frequency: '',
        reason: '',
        isActive: true,
    });

    const commitCurrentMed = () => {
        if (currentMed.medicationName?.trim()) {
            const currentList = getValues('medications') || [];
            const exists = currentList.some(
                m => m.medicationName?.trim().toLowerCase() === currentMed.medicationName?.trim().toLowerCase()
            );
            if (!exists) {
                setValue('medications', [...currentList, currentMed as MedicationFormData]);
            }
        }
    };

    // Auto-commit typed medication when user clicks submit or navigates away
    useEffect(() => {
        const handleFormSubmit = () => {
            commitCurrentMed();
        };

        const formElement = document.querySelector('form');
        formElement?.addEventListener('submit', handleFormSubmit);

        return () => {
            formElement?.removeEventListener('submit', handleFormSubmit);
            commitCurrentMed();
        };
    }, [currentMed, form]);

    const addMedication = () => {
        if (currentMed.medicationName) {
            setValue('medications', [...medications, currentMed as MedicationFormData]);
            setCurrentMed({
                medicationName: '',
                dosage: '',
                frequency: '',
                reason: '',
                isActive: true,
            });
        }
    };

    const removeMedication = (index: number) => {
        setValue(
            'medications',
            medications.filter((_, i) => i !== index)
        );
    };

    return (
        <div className="space-y-6">
            <h3 className="text-lg font-semibold text-gray-900">Regular Medications</h3>

            {/* Add Medication Form */}
            <div className="bg-gray-50 p-6 rounded-none space-y-4">
                <h4 className="text-md font-medium text-gray-900">Add Medication</h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Medication Name
                        </label>
                        <input
                            type="text"
                            value={currentMed.medicationName}
                            onChange={(e) => setCurrentMed({ ...currentMed, medicationName: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 text-black"
                            placeholder="Enter medication name"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Dosage
                        </label>
                        <input
                            type="text"
                            value={currentMed.dosage}
                            onChange={(e) => setCurrentMed({ ...currentMed, dosage: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 text-black"
                            placeholder="e.g., 500mg"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Frequency
                        </label>
                        <input
                            type="text"
                            value={currentMed.frequency}
                            onChange={(e) => setCurrentMed({ ...currentMed, frequency: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 text-black"
                            placeholder="e.g., Twice daily"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Reason
                        </label>
                        <input
                            type="text"
                            value={currentMed.reason}
                            onChange={(e) => setCurrentMed({ ...currentMed, reason: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 text-black"
                            placeholder="Reason for medication"
                        />
                    </div>
                </div>

                <button
                    type="button"
                    onClick={addMedication}
                    className="px-4 py-2 bg-blue-600 text-white rounded-none hover:bg-blue-700 transition-colors"
                >
                    Add Medication
                </button>
            </div>

            {/* Medications List */}
            {medications.length > 0 && (
                <div className="space-y-3">
                    <h4 className="text-md font-medium text-gray-900">Added Medications</h4>
                    {medications.map((med, index) => (
                        <div
                            key={index}
                            className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-none"
                        >
                            <div className="flex-1">
                                <p className="font-medium text-gray-900">{med.medicationName}</p>
                                <p className="text-sm text-gray-600">
                                    {med.dosage && `Dosage: ${med.dosage}`}
                                    {med.frequency && ` | Frequency: ${med.frequency}`}
                                    {med.reason && ` | Reason: ${med.reason}`}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => removeMedication(index)}
                                className="ml-4 px-3 py-1 text-red-600 hover:bg-red-50 rounded-none transition-colors"
                            >
                                Remove
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
