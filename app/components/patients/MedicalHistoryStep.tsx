'use client';

import { UseFormReturn } from 'react-hook-form';
import { PatientRegistrationFormData } from '@/lib/validations/patient';

interface MedicalHistoryStepProps {
    form: UseFormReturn<PatientRegistrationFormData>;
}

export default function MedicalHistoryStep({ form }: MedicalHistoryStepProps) {
    const { register, watch, setValue } = form;
    const hasPastSurgeries = watch('medicalHistory.hasPastSurgeries');

    return (
        <div className="space-y-6">
            <h3 className="text-lg font-semibold text-gray-900">Medical History</h3>

            <div className="space-y-6">
                {/* Pre-existing Diseases */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Pre-existing Diseases
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                        {[
                            'Diabetes',
                            'Hypertension',
                            'Bronchial asthma (for child)',
                            'Coronary artery disease',
                            'Epilepsy',
                            'Smoking',
                            'Tobacco chewer',
                            'Alcoholic'
                        ].map((disease) => {
                            const currentDiseases = watch('medicalHistory.preExistingDiseases') || '';
                            const isChecked = currentDiseases.split(', ').includes(disease);

                            return (
                                <label key={disease} className="inline-flex items-center space-x-2">
                                    <input
                                        type="checkbox"
                                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                        checked={isChecked}
                                        onChange={(e) => {
                                            const currentList = currentDiseases ? currentDiseases.split(', ') : [];
                                            let newList;
                                            if (e.target.checked) {
                                                newList = [...currentList, disease];
                                            } else {
                                                newList = currentList.filter((d: string) => d !== disease);
                                            }
                                            setValue('medicalHistory.preExistingDiseases', newList.join(', '));
                                        }}
                                    />
                                    <span className="text-gray-700">{disease}</span>
                                </label>
                            );
                        })}
                    </div>
                    <input
                        type="text"
                        placeholder="Other (please specify)"
                        className="w-full px-4 py-2 border border-gray-300 rounded-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 text-black"
                        value={(watch('medicalHistory.preExistingDiseases') || '')
                            .split(', ')
                            .filter((d: string) => ![
                                'Diabetes', 'Hypertension', 'Bronchial asthma (for child)',
                                'Coronary artery disease', 'Epilepsy', 'Smoking',
                                'Tobacco chewer', 'Alcoholic'
                            ].includes(d))
                            .join(', ')}
                        onChange={(e) => {
                            const predefined = (watch('medicalHistory.preExistingDiseases') || '')
                                .split(', ')
                                .filter((d: string) => [
                                    'Diabetes', 'Hypertension', 'Bronchial asthma (for child)',
                                    'Coronary artery disease', 'Epilepsy', 'Smoking',
                                    'Tobacco chewer', 'Alcoholic'
                                ].includes(d));

                            const otherText = e.target.value;
                            const newList = otherText ? [...predefined, otherText] : predefined;
                            setValue('medicalHistory.preExistingDiseases', newList.join(', '));
                        }}
                    />
                </div>

                {/* Past Surgeries */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Past Surgeries
                    </label>
                    <div className="flex items-center space-x-4 mb-4">
                        <label className="inline-flex items-center">
                            <input
                                type="radio"
                                className="form-radio h-4 w-4 text-blue-600"
                                name="hasPastSurgeries"
                                onChange={() => {
                                    setValue('medicalHistory.hasPastSurgeries', true);
                                }}
                                checked={hasPastSurgeries === true}
                            />
                            <span className="ml-2 text-gray-700">Yes</span>
                        </label>
                        <label className="inline-flex items-center">
                            <input
                                type="radio"
                                className="form-radio h-4 w-4 text-blue-600"
                                name="hasPastSurgeries"
                                onChange={() => {
                                    setValue('medicalHistory.hasPastSurgeries', false);
                                    setValue('medicalHistory.pastSurgeries', '');
                                }}
                                checked={hasPastSurgeries === false}
                            />
                            <span className="ml-2 text-gray-700">No</span>
                        </label>
                    </div>

                    {hasPastSurgeries && (
                        <div>
                            <input
                                {...register('medicalHistory.pastSurgeries')}
                                className="w-full px-4 py-2 border border-gray-300 rounded-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 text-black"
                                placeholder="Enter surgery details"
                            />
                        </div>
                    )}
                </div>

                {/* Family Medical History */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Family Medical History
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                        {[
                            'Diabetes',
                            'Hypertension',
                            'Bronchial asthma (for child)',
                            'Coronary artery disease',
                            'Epilepsy',
                            'Smoking',
                            'Tobacco chewer',
                            'Alcoholic'
                        ].map((disease) => {
                            const currentHistory = watch('medicalHistory.familyMedicalHistory') || '';
                            const isChecked = currentHistory.split(', ').includes(disease);

                            return (
                                <label key={disease} className="inline-flex items-center space-x-2">
                                    <input
                                        type="checkbox"
                                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                        checked={isChecked}
                                        onChange={(e) => {
                                            const currentList = currentHistory ? currentHistory.split(', ') : [];
                                            let newList;
                                            if (e.target.checked) {
                                                newList = [...currentList, disease];
                                            } else {
                                                newList = currentList.filter((d: string) => d !== disease);
                                            }
                                            setValue('medicalHistory.familyMedicalHistory', newList.join(', '));
                                        }}
                                    />
                                    <span className="text-gray-700">{disease}</span>
                                </label>
                            );
                        })}
                    </div>
                    <input
                        type="text"
                        placeholder="Other (please specify)"
                        className="w-full px-4 py-2 border border-gray-300 rounded-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 text-black"
                        value={(watch('medicalHistory.familyMedicalHistory') || '')
                            .split(', ')
                            .filter((d: string) => ![
                                'Diabetes', 'Hypertension', 'Bronchial asthma (for child)',
                                'Coronary artery disease', 'Epilepsy', 'Smoking',
                                'Tobacco chewer', 'Alcoholic'
                            ].includes(d))
                            .join(', ')}
                        onChange={(e) => {
                            const predefined = (watch('medicalHistory.familyMedicalHistory') || '')
                                .split(', ')
                                .filter((d: string) => [
                                    'Diabetes', 'Hypertension', 'Bronchial asthma (for child)',
                                    'Coronary artery disease', 'Epilepsy', 'Smoking',
                                    'Tobacco chewer', 'Alcoholic'
                                ].includes(d));

                            const otherText = e.target.value;
                            const newList = otherText ? [...predefined, otherText] : predefined;
                            setValue('medicalHistory.familyMedicalHistory', newList.join(', '));
                        }}
                    />
                </div>
            </div>
        </div>
    );
}
