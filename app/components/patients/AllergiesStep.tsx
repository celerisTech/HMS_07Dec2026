'use client';

import { useState, useEffect } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { PatientRegistrationFormData, AllergyFormData } from '@/lib/validations/patient';

interface AllergiesStepProps {
    form: UseFormReturn<PatientRegistrationFormData>;
}

export default function AllergiesStep({ form }: AllergiesStepProps) {
    const { setValue, watch, getValues } = form;
    const allergies = watch('allergies') || [];

    const [currentAllergy, setCurrentAllergy] = useState<Partial<AllergyFormData>>({
        allergyType: 'Medicine',
        allergenName: '',
        reaction: '',
        severity: undefined,
    });

    const commitCurrentAllergy = () => {
        if (currentAllergy.allergenName?.trim()) {
            const currentList = getValues('allergies') || [];
            const exists = currentList.some(
                a => a.allergenName?.trim().toLowerCase() === currentAllergy.allergenName?.trim().toLowerCase()
            );
            if (!exists) {
                setValue('allergies', [...currentList, currentAllergy as AllergyFormData]);
            }
        }
    };

    // Auto-commit typed allergy when user clicks submit or navigates away
    useEffect(() => {
        const handleFormSubmit = () => {
            commitCurrentAllergy();
        };

        const formElement = document.querySelector('form');
        formElement?.addEventListener('submit', handleFormSubmit);

        return () => {
            formElement?.removeEventListener('submit', handleFormSubmit);
            commitCurrentAllergy();
        };
    }, [currentAllergy, form]);

    const addAllergy = () => {
        if (currentAllergy.allergenName) {
            setValue('allergies', [...allergies, currentAllergy as AllergyFormData]);
            setCurrentAllergy({
                allergyType: 'Medicine',
                allergenName: '',
                reaction: '',
                severity: undefined,
            });
        }
    };

    const removeAllergy = (index: number) => {
        setValue(
            'allergies',
            allergies.filter((_, i) => i !== index)
        );
    };

    return (
        <div className="space-y-6">
            <h3 className="text-lg font-semibold text-gray-900">Allergies</h3>

            {/* Add Allergy Form */}
            <div className="bg-gray-50 p-6 rounded-none space-y-4">
                <h4 className="text-md font-medium text-gray-900">Add Allergy</h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Allergy Type
                        </label>
                        <select
                            value={currentAllergy.allergyType}
                            onChange={(e) => setCurrentAllergy({ ...currentAllergy, allergyType: e.target.value as any })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 text-black"
                        >
                            <option value="Medicine">Medicine</option>
                            <option value="Food">Food</option>
                            <option value="Environmental">Environmental</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Allergen Name
                        </label>
                        <input
                            type="text"
                            value={currentAllergy.allergenName}
                            onChange={(e) => setCurrentAllergy({ ...currentAllergy, allergenName: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 text-black"
                            placeholder="Enter allergen name"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Reaction
                        </label>
                        <input
                            type="text"
                            value={currentAllergy.reaction}
                            onChange={(e) => setCurrentAllergy({ ...currentAllergy, reaction: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 text-black"
                            placeholder="Describe the reaction"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Severity
                        </label>
                        <select
                            value={currentAllergy.severity || ''}
                            onChange={(e) => setCurrentAllergy({ ...currentAllergy, severity: e.target.value as any })}
                            className="w-full px-4 py-2 border border-gray-300 rounded-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 text-black"
                        >
                            <option value="">Select severity</option>
                            <option value="Mild">Mild</option>
                            <option value="Moderate">Moderate</option>
                            <option value="Severe">Severe</option>
                        </select>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={addAllergy}
                    className="px-4 py-2 bg-blue-600 text-white rounded-none hover:bg-blue-700 transition-colors"
                >
                    Add Allergy
                </button>
            </div>

            {/* Allergies List */}
            {allergies.length > 0 && (
                <div className="space-y-3">
                    <h4 className="text-md font-medium text-gray-900">Added Allergies</h4>
                    {allergies.map((allergy, index) => (
                        <div
                            key={index}
                            className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-none"
                        >
                            <div className="flex-1">
                                <div className="flex items-center gap-2">
                                    <span className="px-2 py-1 text-xs font-medium bg-red-100 text-red-800 rounded">
                                        {allergy.allergyType}
                                    </span>
                                    {allergy.severity && (
                                        <span className={`px-2 py-1 text-xs font-medium rounded ${allergy.severity === 'Severe' ? 'bg-red-100 text-red-800' :
                                                allergy.severity === 'Moderate' ? 'bg-yellow-100 text-yellow-800' :
                                                    'bg-green-100 text-green-800'
                                            }`}>
                                            {allergy.severity}
                                        </span>
                                    )}
                                </div>
                                <p className="font-medium text-gray-900 mt-1">{allergy.allergenName}</p>
                                {allergy.reaction && (
                                    <p className="text-sm text-gray-600">Reaction: {allergy.reaction}</p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => removeAllergy(index)}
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
