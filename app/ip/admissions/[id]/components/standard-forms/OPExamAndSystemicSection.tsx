import React from 'react';

interface ExamBlockProps {
  data: Record<string, any>;
  updateField: (key: string, value: any) => void;
}

/**
 * Shared ON EXAMINATION + VITALS (with BP/SpO2 modifiers) matching OP Case Sheet.
 */
export function OnExaminationAndVitalsSection({ data, updateField }: ExamBlockProps) {
  const renderExamCheck = (key: string, label: string) => (
    <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={Boolean(data[key])}
        onChange={(e) => updateField(key, e.target.checked)}
        className="accent-teal-700 w-3.5 h-3.5 rounded"
      />
      <span className="font-semibold text-slate-800 text-[11px]">{label}</span>
    </label>
  );

  return (
    <div className="p-3 bg-white border border-slate-200 rounded-lg shadow-2xs space-y-2.5">
      <div>
        <h4 className="font-black text-slate-900 uppercase tracking-wide text-xs mb-2">
          ON EXAMINATION :
        </h4>
        <div className="space-y-1.5 text-xs mb-2">
          <div className="grid grid-cols-3 gap-x-2">
            {renderExamCheck('conscious', 'Conscious')}
            {renderExamCheck('drowsy', 'Drowsy')}
            <div />
          </div>
          <div className="grid grid-cols-3 gap-x-2">
            {renderExamCheck('oriented', 'Oriented')}
            {renderExamCheck('disoriented', 'Disoriented')}
            <div />
          </div>
          <div className="grid grid-cols-3 gap-x-2">
            {renderExamCheck('febrile', 'Febrile')}
            {renderExamCheck('afebrile', 'Afebrile')}
            <div />
          </div>
          <div className="grid grid-cols-3 gap-x-2">
            {renderExamCheck('pallor', 'Pallor')}
            {renderExamCheck('icterus', 'Icterus')}
            {renderExamCheck('cyanosis', 'Cyanosis')}
          </div>
          <div className="grid grid-cols-3 gap-x-2">
            {renderExamCheck('clubbing', 'Clubbing')}
            {renderExamCheck('lymphadenopathy', 'Lymphadenopathy')}
            {renderExamCheck('edema', 'Edema')}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-x-2 items-center border-t border-slate-200 pt-1.5">
          <span className="font-bold text-slate-900 text-[11px]">Hydration :</span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="radio"
              checked={data.hydration === 'Fair'}
              onClick={() => updateField('hydration', data.hydration === 'Fair' ? '' : 'Fair')}
              onChange={() => {}}
              className="accent-teal-700 w-3.5 h-3.5"
            />
            <span className="font-semibold text-slate-800 text-[11px]">Fair</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="radio"
              checked={data.hydration === 'Poor'}
              onClick={() => updateField('hydration', data.hydration === 'Poor' ? '' : 'Poor')}
              onChange={() => {}}
              className="accent-teal-700 w-3.5 h-3.5"
            />
            <span className="font-semibold text-slate-800 text-[11px]">Poor</span>
          </label>
        </div>
      </div>
    </div>
  );
}

/**
 * Shared SYSTEMIC EXAMINATION block matching OP Case Sheet.
 */
export function SystemicExaminationSection({ data, updateField }: ExamBlockProps) {
  const gcsTotal = (data.gcsE || data.gcsV || data.gcsM)
    ? String((parseInt(data.gcsE, 10) || 0) + (parseInt(data.gcsV, 10) || 0) + (parseInt(data.gcsM, 10) || 0))
    : '';

  return (
    <div className="p-3 bg-white border border-slate-200 rounded-lg shadow-2xs space-y-2 text-xs">
      <h4 className="font-black text-slate-900 uppercase tracking-wide text-xs mb-1">
        SYSTEMIC EXAMINATION :
      </h4>

      <div className="flex items-center gap-2">
        <span className="w-40 font-bold text-slate-800 shrink-0">Cardiovascular System :</span>
        <input
          type="text"
          placeholder="S1, S2 Heard, No Murmurs"
          value={data.cvs ?? ''}
          onChange={(e) => updateField('cvs', e.target.value)}
          className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600 focus:outline-none"
        />
      </div>

      <div className="flex items-center gap-2">
        <span className="w-40 font-bold text-slate-800 shrink-0">Respiratory System :</span>
        <input
          type="text"
          placeholder="Bilateral Vesicular Breath Sounds"
          value={data.rs ?? ''}
          onChange={(e) => updateField('rs', e.target.value)}
          className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600 focus:outline-none"
        />
      </div>

      <div className="flex items-center gap-2">
        <span className="w-40 font-bold text-slate-800 shrink-0">Per Abdomen :</span>
        <input
          type="text"
          placeholder="Soft, Non-Tender, No Organomegaly"
          value={data.pa ?? data.abdomen ?? ''}
          onChange={(e) => {
            updateField('pa', e.target.value);
            updateField('abdomen', e.target.value);
          }}
          className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600 focus:outline-none"
        />
      </div>

      <div className="border-t border-slate-200 pt-2 space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-slate-900">Central Nervous System :</span>
          <span className="font-semibold text-slate-700">GCS :</span>
          <span>E</span>
          <input
            type="text"
            placeholder="4"
            value={data.gcsE || ''}
            onChange={(e) => updateField('gcsE', e.target.value)}
            className="w-9 px-1 py-0.5 text-center font-bold bg-white border border-slate-300 rounded text-xs"
          />
          <span>V</span>
          <input
            type="text"
            placeholder="5"
            value={data.gcsV || ''}
            onChange={(e) => updateField('gcsV', e.target.value)}
            className="w-9 px-1 py-0.5 text-center font-bold bg-white border border-slate-300 rounded text-xs"
          />
          <span>M</span>
          <input
            type="text"
            placeholder="6"
            value={data.gcsM || ''}
            onChange={(e) => updateField('gcsM', e.target.value)}
            className="w-9 px-1 py-0.5 text-center font-bold bg-white border border-slate-300 rounded text-xs"
          />
          <span>=</span>
          <span className="font-bold text-slate-800 px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded">
            {gcsTotal || '—'}
          </span>
          <span className="text-slate-600 font-medium">/15</span>
        </div>

        <div className="pl-2 space-y-2">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(data.movingAll4Limbs)}
              onChange={(e) => updateField('movingAll4Limbs', e.target.checked)}
              className="accent-teal-700 w-3.5 h-3.5"
            />
            <span className="font-bold text-slate-800">Moving All 4 Limbs</span>
          </label>

          <div className="flex items-center gap-4 flex-wrap">
            <span className="font-bold text-slate-900">Pupils :</span>
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded">
              <span className="font-bold px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[10px]">R</span>
              <input
                type="text"
                placeholder="3"
                value={data.pupilsR || ''}
                onChange={(e) => updateField('pupilsR', e.target.value)}
                className="w-9 px-1 py-0.5 text-center bg-white border border-slate-300 rounded text-xs"
              />
              <span>mm</span>
              <label className="inline-flex items-center gap-1 ml-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(data.pupilsRRtl)}
                  onChange={(e) => updateField('pupilsRRtl', e.target.checked)}
                  className="accent-teal-700"
                />
                <span className="text-[11px] font-semibold">RTL</span>
              </label>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded">
              <span className="font-bold px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[10px]">L</span>
              <input
                type="text"
                placeholder="3"
                value={data.pupilsL || ''}
                onChange={(e) => updateField('pupilsL', e.target.value)}
                className="w-9 px-1 py-0.5 text-center bg-white border border-slate-300 rounded text-xs"
              />
              <span>mm</span>
              <label className="inline-flex items-center gap-1 ml-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(data.pupilsLRtl)}
                  onChange={(e) => updateField('pupilsLRtl', e.target.checked)}
                  className="accent-teal-700"
                />
                <span className="text-[11px] font-semibold">RTL</span>
              </label>
            </div>
          </div>

          <div className="flex items-start gap-2 pt-2 border-t border-slate-200/80">
            <span className="font-bold text-slate-900 shrink-0 pt-1">Notes :</span>
            <textarea
              rows={2}
              placeholder="Additional systemic examination notes..."
              value={data.systemicNotes || ''}
              onChange={(e) => updateField('systemicNotes', e.target.value)}
              className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-teal-600 focus:border-teal-600 resize-y"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
