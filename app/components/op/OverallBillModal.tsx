'use client';

import React from 'react';
import OPBillReceiptModal from './OPBillReceiptModal';

interface OverallBillModalProps {
  visit: any;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Patient Overall Bill Modal
 * Unified to always render the standard hospital OP Bill Receipt layout (Image 2)
 */
export default function OverallBillModal({ visit, isOpen, onClose }: OverallBillModalProps) {
  return (
    <OPBillReceiptModal
      isOpen={isOpen}
      onClose={onClose}
      visit={visit}
    />
  );
}
