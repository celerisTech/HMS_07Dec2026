'use client';

import { useState, useEffect } from 'react';
import { Pill, Plus, Loader2, History } from 'lucide-react';
import { toast } from 'sonner';
import PrescriptionCard from './PrescriptionCard';
import PrescriptionForm from './PrescriptionForm';
import PrescriptionHistoryModal from './PrescriptionHistoryModal';
import ConfirmDialog from '@/app/components/ConfirmDialog';

interface PrescriptionListProps {
  opVisitId: string;
  visitStatus: string;
}

export default function PrescriptionList({ opVisitId, visitStatus }: PrescriptionListProps) {
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [pastPrescriptions, setPastPrescriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [editingPrescription, setEditingPrescription] = useState<any>(null);

  const [prescriptionToDelete, setPrescriptionToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const canEdit = visitStatus !== 'COMPLETED' && visitStatus !== 'CANCELLED';

  const fetchPrescriptions = async () => {
    try {
      // Use the nested endpoint which returns all prescriptions for this patient
      const response = await fetch(`/api/op/visits/${opVisitId}/prescriptions`);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (result.success && result.data) {
        const allData = Array.isArray(result.data) ? result.data : [];
        // Separate current visit prescriptions from past visit history
        const currentVisitOnly = allData.filter((p: any) => p.opVisitId === opVisitId);
        const pastVisitsOnly = allData.filter((p: any) => p.opVisitId !== opVisitId);

        setPrescriptions(currentVisitOnly);
        setPastPrescriptions(pastVisitsOnly);
      } else {
        setPrescriptions([]);
        setPastPrescriptions([]);
        if (result.error) {
          console.error('Prescription fetch error:', result.error);
        }
      }
    } catch (error: any) {
      console.error('Error fetching prescriptions:', error);
      setPrescriptions([]);
      setPastPrescriptions([]);
      // Don't show error toast on initial load, only log it
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrescriptions();
  }, [opVisitId]);

  const handleDelete = async () => {
    if (!prescriptionToDelete) return;

    setIsDeleting(true);
    try {
      // Delete uses the global prescription ID route, not the nested visit route
      const response = await fetch(`/api/op/prescriptions/${prescriptionToDelete}`, {
        method: 'DELETE',
      });
      const result = await response.json();

      if (result.success) {
        toast.success('Prescription deleted successfully');
        fetchPrescriptions();
      } else {
        toast.error(result.error || 'Failed to delete prescription');
      }
    } catch (error) {
      console.error('Error deleting prescription:', error);
      toast.error('Failed to delete prescription');
    } finally {
      setIsDeleting(false);
      setPrescriptionToDelete(null);
    }
  };

  const handleEdit = (prescription: any) => {
    setEditingPrescription(prescription);
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setEditingPrescription(null);
    setIsModalOpen(true);
  };

  const handleReusePrescription = (pastPrescription: any, selectedItems?: any[]) => {
    const itemsToUse = (selectedItems && selectedItems.length > 0)
      ? selectedItems
      : pastPrescription.items || [];

    // Clone items into fresh objects with no database primary keys to ensure safe re-use.
    // As requested: Frequency and Duration are entered NEW for this visit.
    // If entered in the history modal, use that; otherwise blank string so doctor enters them fresh.
    const clonedItems = itemsToUse.map((item: any) => ({
      medicineName: item.medicineName || '',
      dosage: item.dosage || '',
      frequency: item.newFrequency || item.frequency || '',
      duration: item.newDuration || item.duration || '',
      quantity: item.newQuantity || undefined,
      route: item.route || 'ORAL',
      beforeAfterFood: item.beforeAfterFood || 'After food',
      instructions: item.instructions || '',
    }));

    // Create fresh initialData for a NEW prescription (no ID passed)
    setEditingPrescription({
      items: clonedItems.length > 0 ? clonedItems : [{ medicineName: '', dosage: '', frequency: '', duration: '' }],
      generalInstructions: pastPrescription.generalInstructions || '',
      imageUrl: '',
      isReuse: true,
    });

    setIsHistoryModalOpen(false);
    setIsModalOpen(true);
    toast.info(`Added ${clonedItems.length} medication(s) from history. Please enter new frequency and duration.`);
  };

  const handleSuccess = () => {
    fetchPrescriptions();
    setIsModalOpen(false);
  };

  if (loading) {
    return (
      <div className="flex justify-center p-8 text-gray-500">
        <Loader2 className="w-6 h-6 animate-spin mr-2" />
        Loading prescriptions...
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg border border-blue-300 shadow-2xs">
            <Pill className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Medical Prescriptions & Pharmacy Orders
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">Recorded medications for this visit</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Prescription History Button right before + Add Prescription */}
          <button
            type="button"
            onClick={() => setIsHistoryModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-300 hover:border-slate-400 rounded-xl text-xs font-bold shadow-2xs transition-all cursor-pointer"
            title="View past prescriptions for this patient and reuse medications"
          >
            <History className="w-3.5 h-3.5 text-blue-600" />
            <span>Prescription History</span>
            {pastPrescriptions.length > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 text-[10px] bg-blue-100 text-blue-800 font-bold rounded-full border border-blue-200">
                {pastPrescriptions.length}
              </span>
            )}
          </button>

          {canEdit && (
            <button
              onClick={handleAddNew}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span> Add Prescription</span>
            </button>
          )}
        </div>
      </div>

      {prescriptions.length === 0 ? (
        <div className="text-center py-6 bg-slate-50/60 rounded-xl border border-dashed border-slate-300">
          <p className="text-xs font-semibold text-slate-500">No Prescriptions Recorded For This Visit Yet.</p>
          <div className="mt-2.5 flex items-center justify-center gap-3">
            {canEdit && (
              <button
                onClick={handleAddNew}
                className="text-blue-700 hover:text-blue-800 font-bold text-xs cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Create First Prescription</span>
              </button>
            )}
            {pastPrescriptions.length > 0 && (
              <>
                <span className="text-slate-300 text-xs">|</span>
                <button
                  onClick={() => setIsHistoryModalOpen(true)}
                  className="text-indigo-600 hover:text-indigo-700 font-bold text-xs cursor-pointer flex items-center gap-1"
                >
                  <History className="w-3 h-3" />
                  <span>Reuse from History ({pastPrescriptions.length} past)</span>
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-2.5">
          {prescriptions.map((prescription) => (
            <PrescriptionCard
              key={prescription.id}
              prescription={prescription}
              onEdit={() => handleEdit(prescription)}
              onDelete={() => setPrescriptionToDelete(prescription.id)}
              onPrescriptionSent={fetchPrescriptions}
              canEdit={canEdit}
            />
          ))}
        </div>
      )}
      {/* Prescription Form Modal for Add / Edit / Reused Copy */}
      {isModalOpen && (
        <PrescriptionForm
          opVisitId={opVisitId}
          prescriptionId={editingPrescription?.id}
          initialData={editingPrescription}
          pastPrescriptions={pastPrescriptions}
          onSuccessAction={handleSuccess}
          onCloseAction={() => setIsModalOpen(false)}
        />
      )}

      {/* Prescription History Modal */}
      <PrescriptionHistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        pastPrescriptions={pastPrescriptions}
        onReusePrescription={handleReusePrescription}
      />

      <ConfirmDialog
        isOpen={!!prescriptionToDelete}
        title="Delete Prescription"
        message="Are you sure you want to delete this prescription? This action cannot be undone."
        onConfirm={handleDelete}
        onCancel={() => setPrescriptionToDelete(null)}
        isLoading={isDeleting}
      />
    </div>
  );
}
