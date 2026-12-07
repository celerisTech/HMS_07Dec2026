import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';

interface PatientContext {
  age?: string | number;
  gender?: string;
  patientId?: string;
  weight?: string | number;
  bloodPressure?: string;
  saturation?: string | number;
  temperature?: string | number;
}

interface RequestBody {
  text: string;
  fieldType?: 'CHIEF_COMPLAINT' | 'DIAGNOSIS' | 'SUMMARY' | 'GENERAL';
  patientContext?: PatientContext;
  customApiKey?: string;
}

// Common Medical Abbreviation & Term Expansion Dictionary
const MEDICAL_DICTIONARY: Record<string, string> = {
  'c/o': 'complains of',
  'k/c/o': 'known case of',
  'h/o': 'history of',
  's/p': 'status post',
  'w/o': 'without',
  'b/l': 'bilateral',
  'sob': 'shortness of breath',
  'ha': 'headache',
  'htn': 'systemic hypertension',
  'dm': 'diabetes mellitus',
  'dm2': 'type 2 diabetes mellitus',
  't2dm': 'type 2 diabetes mellitus',
  't1dm': 'type 1 diabetes mellitus',
  'cad': 'coronary artery disease',
  'ckd': 'chronic kidney disease',
  'cva': 'cerebrovascular accident',
  'copd': 'chronic obstructive pulmonary disease',
  'gerd': 'gastroesophageal reflux disease',
  'uti': 'urinary tract infection',
  'uri': 'upper respiratory tract infection',
  'urti': 'upper respiratory tract infection',
  'lrti': 'lower respiratory tract infection',
  'pt': 'patient',
  'yo': 'year-old',
  'y/o': 'year-old',
  'm': 'male',
  'f': 'female',
  'rad': 'radiating to',
  'o/e': 'on examination',
  'prn': 'as needed',
  'sos': 'if required',
  'stat': 'immediately',
  'bid': 'twice daily',
  'tid': 'three times daily',
  'qid': 'four times daily',
  'od': 'once daily',
  'po': 'orally',
  'iv': 'intravenous',
  'im': 'intramuscular',
  'sc': 'subcutaneous',
  'abd': 'abdominal',
  'ruq': 'right upper quadrant',
  'luq': 'left upper quadrant',
  'rlq': 'right lower quadrant',
  'llq': 'left lower quadrant',
  'cp': 'chest pain',
  'ap': 'abdominal pain',
  'f/u': 'follow up',
  'rx': 'treatment/prescription',
  'dx': 'diagnosis',
  'hx': 'history',
  'sx': 'symptoms',
  'tx': 'treatment',
  'bp': 'blood pressure',
  'hr': 'heart rate',
  'pr': 'pulse rate',
  'rr': 'respiratory rate',
  'spo2': 'oxygen saturation',
  'temp': 'temperature',
  'wt': 'weight',
  'ht': 'height',
  'nad': 'no acute distress',
  'wnl': 'within normal limits',
};

function expandClinicalWords(phrase: string): string {
  return phrase.split(/\s+/).map(word => {
    const cleanWithSlash = word.toLowerCase();
    const clean = word.toLowerCase().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '');
    if (MEDICAL_DICTIONARY[cleanWithSlash]) return MEDICAL_DICTIONARY[cleanWithSlash];
    if (MEDICAL_DICTIONARY[clean]) return MEDICAL_DICTIONARY[clean];

    const dur = clean.match(/^(\d+)([dwmy])$/);
    if (dur) {
      const units: Record<string, string> = { d: 'days', w: 'weeks', m: 'months', y: 'years' };
      return `${dur[1]} ${units[dur[2]] || dur[2]}`;
    }
    return word;
  }).join(' ');
}

function cleanClinicalTerm(term: string): string {
  return term
    .replace(/^[\s\-\*•+–—#\d\.\)\:]+/, '') // strip leading bullets/numbers/dashes/pluses
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDuration(durStr: string): string {
  let s = durStr.trim().toLowerCase();
  // 3/7, 2/52, 1/12
  const frac = s.match(/^(\d+)\s*\/\s*(7|52|12)$/);
  if (frac) {
    const num = frac[1];
    const denom = frac[2];
    if (denom === '7') return `${num} ${num === '1' ? 'day' : 'days'}`;
    if (denom === '52') return `${num} ${num === '1' ? 'week' : 'weeks'}`;
    if (denom === '12') return `${num} ${num === '1' ? 'month' : 'months'}`;
  }
  // 3d, 2w, 1m, 2h, 1y
  const shortM = s.match(/^(\d+)\s*([dwmyh])$/i);
  if (shortM) {
    const num = shortM[1];
    const unitMap: Record<string, string> = { d: 'day', w: 'week', m: 'month', y: 'year', h: 'hour' };
    const base = unitMap[shortM[2].toLowerCase()] || 'day';
    return `${num} ${num === '1' ? base : base + 's'}`;
  }
  // e.g. 3 days, 1 day
  const fullM = s.match(/^(\d+)\s*(days?|weeks?|months?|years?|hours?)$/i);
  if (fullM) {
    const num = fullM[1];
    const base = fullM[2].toLowerCase().replace(/s$/, '');
    return `${num} ${num === '1' ? base : base + 's'}`;
  }
  return s;
}

// Smart Built-in Clinical Sentence Transformation Engine (Free Mode)
function generateFreeRuleBasedSentence(
  text: string,
  fieldType: string = 'GENERAL',
  patientContext?: PatientContext
): string {
  const raw = text.trim();
  if (!raw) return '';

  const lines = raw.split(/[\r\n]+/).map(l => l.trim()).filter(Boolean);
  const rawClauses: string[] = [];
  lines.forEach(line => {
    const sub = line.split(/(?<!\([^)]*),(?![^(]*\))/).map(s => s.trim()).filter(Boolean);
    rawClauses.push(...sub);
  });

  interface SymptomItem {
    symptom: string;
    duration: string | null;
  }

  const parsedSymptoms: SymptomItem[] = [];
  const negatives: string[] = [];
  const history: string[] = [];
  const investigations: string[] = [];
  const testStatus: string[] = [];
  const medications: string[] = [];
  const generalPhrases: string[] = [];

  const durPattern = /(?:(?:[xX*:\-–—/]|for|since|from)\s+)?(\d+\s*(?:\/\s*(?:7|52|12)|days?|weeks?|months?|hours?|years?|[dwmyh])|since\s+\w+|yesterday|today|last\s+night)(?:\s+duration)?$/i;
  const histKeywords = /^(?:h\/o|k\/c\/o|history of|known case of)\b/i;
  const invKeywords = /\b(blood test|lab|investigation|test taken|cbc|lft|kft|x-?ray|scan|ecg|usg|urine|swab)\b/i;
  const statusKeywords = /\b(normal|abnormal|reviewed|negative|positive|wnl|clear|unremarkable|elevated|borderline)\b/i;
  const medKeywords = /\b(tablet|prescribed|medicine|meds|rx|tx|syrup|injection|antibiotic|paracetamol|dosage|rest advised)\b/i;

  rawClauses.forEach(clause => {
    let cleaned = cleanClinicalTerm(clause);
    if (!cleaned) return;

    // Negatives (e.g. no fever, no vomiting)
    if (/^(no\b|denies\b|negative for\b|without\b)/i.test(cleaned)) {
      const neg = cleaned
        .replace(/^(no\s+(?:history\s+of\s+)?|denies\s+|negative\s+for\s+|without\s+)/i, '')
        .trim();
      if (neg) negatives.push(expandClinicalWords(neg));
      return;
    }

    // Past medical history
    if (histKeywords.test(cleaned) || /\b(known case of|history of diabetes|history of hypertension)\b/i.test(cleaned)) {
      history.push(expandClinicalWords(cleaned.replace(histKeywords, '').trim()));
      return;
    }

    // Investigations
    if (invKeywords.test(cleaned) && !durPattern.test(cleaned)) {
      investigations.push(cleaned);
      return;
    }

    // Status / Results
    if (statusKeywords.test(cleaned) && cleaned.length < 30) {
      testStatus.push(cleaned);
      return;
    }

    // Medications
    if (medKeywords.test(cleaned) && !durPattern.test(cleaned)) {
      medications.push(cleaned);
      return;
    }

    // Clean "c/o" prefix
    cleaned = cleaned.replace(/^(c\/o|complaints?\s+of)\s+/i, '').trim();

    // Check for duration at end: e.g. "Fever x 3 days", "cough 2d", "headache - 4 hours"
    const durMatch = cleaned.match(durPattern);
    if (durMatch) {
      const rawDur = durMatch[1];
      let sx = cleaned.substring(0, durMatch.index).trim();
      sx = sx.replace(/[\s\-\*•+–—xX:/]+$/, '').trim();
      if (sx) {
        parsedSymptoms.push({
          symptom: expandClinicalWords(sx),
          duration: normalizeDuration(rawDur)
        });
        return;
      }
    }

    // Check embedded duration: e.g. "3 days of fever"
    const embedDur = cleaned.match(/^(\d+\s*(?:days?|weeks?|months?|hours?|[dwmyh]))\s+(?:of\s+)?(.+)$/i);
    if (embedDur) {
      parsedSymptoms.push({
        symptom: expandClinicalWords(embedDur[2].trim()),
        duration: normalizeDuration(embedDur[1])
      });
      return;
    }

    // Fallback: if fieldType is CHIEF_COMPLAINT or looks like a symptom
    if (fieldType === 'CHIEF_COMPLAINT' || /\b(pain|fever|cough|cold|headache|vomit|nausea|stool|rash|ache|sob|swelling|burning|weakness|dizziness|giddiness|bleeding|injury)\b/i.test(cleaned)) {
      parsedSymptoms.push({
        symptom: expandClinicalWords(cleaned),
        duration: null
      });
    } else {
      generalPhrases.push(expandClinicalWords(cleaned));
    }
  });

  const sentences: string[] = [];

  // Subject intro
  let subject = 'Patient';
  if (patientContext?.age && patientContext?.gender) {
    const g = patientContext.gender.toLowerCase().startsWith('m') ? 'male' : (patientContext.gender.toLowerCase().startsWith('f') ? 'female' : '');
    subject = g ? `A ${patientContext.age}-year-old ${g} patient` : `A ${patientContext.age}-year-old patient`;
  } else if (patientContext?.gender) {
    const g = patientContext.gender.toLowerCase().startsWith('m') ? 'male' : (patientContext.gender.toLowerCase().startsWith('f') ? 'female' : '');
    subject = g ? `A ${g} patient` : 'Patient';
  }

  // 1. Complaints
  const withDur = parsedSymptoms.filter((i): i is SymptomItem & { duration: string } => Boolean(i.duration));
  const withoutDur = parsedSymptoms.filter(i => !i.duration);

  if (withDur.length > 0 || withoutDur.length > 0) {
    let complaintSentence = '';
    if (withDur.length > 0) {
      const durPhrases = withDur.map(item => {
        const durText = /^since|^yesterday|^today/i.test(item.duration) ? item.duration : `for the past ${item.duration}`;
        return `${item.symptom.toLowerCase()} ${durText}`;
      });

      let formattedDur = '';
      if (durPhrases.length === 1) {
        formattedDur = durPhrases[0];
      } else if (durPhrases.length === 2) {
        formattedDur = `${durPhrases[0]} and ${durPhrases[1]}`;
      } else {
        const last = durPhrases.pop();
        formattedDur = `${durPhrases.join(', ')}, and ${last}`;
      }
      complaintSentence = `${subject} presents with complaints of ${formattedDur}`;
    }

    if (withoutDur.length > 0) {
      const sxNames = withoutDur.map(i => i.symptom.toLowerCase());
      let formattedSx = '';
      if (sxNames.length === 1) {
        formattedSx = sxNames[0];
      } else if (sxNames.length === 2) {
        formattedSx = `${sxNames[0]} and ${sxNames[1]}`;
      } else {
        const last = sxNames.pop();
        formattedSx = `${sxNames.join(', ')}, and ${last}`;
      }

      if (complaintSentence) {
        complaintSentence += `, associated with ${formattedSx}.`;
      } else {
        complaintSentence = `${subject} presents with complaints of ${formattedSx}.`;
      }
    } else {
      complaintSentence += '.';
    }

    sentences.push(complaintSentence);
  }

  // 2. Negative history
  if (negatives.length > 0) {
    let negList = '';
    if (negatives.length === 1) {
      negList = negatives[0].toLowerCase();
    } else if (negatives.length === 2) {
      negList = `${negatives[0].toLowerCase()} or ${negatives[1].toLowerCase()}`;
    } else {
      const last = negatives[negatives.length - 1].toLowerCase();
      const rest = negatives.slice(0, -1).map(n => n.toLowerCase());
      negList = `${rest.join(', ')}, or ${last}`;
    }
    sentences.push(`There is no associated history of ${negList}.`);
  }

  // 3. Past Medical History
  if (history.length > 0) {
    sentences.push(`Past medical history is notable for ${history.join(', ')}.`);
  }

  // 4. Investigations
  if (investigations.length > 0 || testStatus.length > 0) {
    let invText = investigations.length > 0
      ? `Diagnostic investigations (${investigations.join(', ').toLowerCase()}) were evaluated`
      : 'Diagnostic investigation findings were evaluated';
    let resText = '';
    if (testStatus.length > 0) {
      const isNorm = testStatus.some(s => /normal|wnl|unremarkable|clear|negative/i.test(s));
      resText = isNorm ? ', reviewed and reported within normal limits' : `, showing findings of ${testStatus.join(', ').toLowerCase()}`;
    }
    sentences.push(`${invText}${resText}.`);
  }

  // 5. Medications & Treatment
  if (medications.length > 0) {
    const medDesc = medications.join(', ').toLowerCase();
    if (medDesc.includes('prescribed') || medDesc.includes('tablet')) {
      sentences.push('Appropriate oral medications have been prescribed with instructions for adherence.');
    } else {
      sentences.push(`Clinical management initiated: ${medDesc}.`);
    }
  }

  // 6. General phrases
  if (generalPhrases.length > 0) {
    sentences.push(`Additional clinical notes: ${generalPhrases.join(', ')}.`);
  }

  if (sentences.length === 0) {
    return `${subject} evaluated with clinical findings: ${expandClinicalWords(raw)}.`;
  }

  return sentences.join(' ');
}

// Call Google Gemini API
async function callGeminiApi(
  apiKey: string,
  text: string,
  fieldType: string = 'GENERAL',
  patientContext?: PatientContext
): Promise<string> {
  // Support gemini-1.5-flash and gemini-2.0-flash
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

  const contextStr = patientContext
    ? `\nPatient Demographics & Vitals:\n- Age: ${patientContext.age || 'N/A'}\n- Gender: ${patientContext.gender || 'N/A'}\n- BP: ${patientContext.bloodPressure || 'N/A'}\n- SpO2: ${patientContext.saturation || 'N/A'}%\n- Temperature: ${patientContext.temperature || 'N/A'}°F\n`
    : '';

  const prompt = `You are an expert clinical medical scribe in a hospital.
Your job is to convert raw, shorthand medical keywords, acronyms, or fragmented notes into formal, grammatically sound, cohesive clinical sentences suitable for hospital medical records (EMR/EHR).

Target Section: ${fieldType}
${contextStr}
Input Medical Keywords / Shorthand:
"${text}"

Rules:
1. Transform shorthand doctor entries, bulleted notes (e.g. "-Fever X 3 Days", "Cough X 2 Days"), and keywords into natural, complete, cohesive clinical sentences (e.g. "-Fever X 3 Days, cough x 2 days" -> "Patient presents with complaints of fever for the past 3 days and cough for the past 2 days.").
2. Handle multiplication duration notation cleanly: "X 3 Days", "x 3d", "* 3 days", "3/7" denote duration ("for the past 3 days"). Strip the multiplication signs and bullets so they never remain in the symptom text.
3. If multiple symptoms have distinct durations, combine them gracefully using proper punctuation and conjunctions.
4. Expand standard medical abbreviations (e.g., "c/o" -> "complains of", "SOB" -> "shortness of breath", "b/l" -> "bilateral", "HTN" -> "systemic hypertension", "DM2" -> "type 2 diabetes mellitus").
5. Retain all exact numbers, durations, vitals, and dosages precisely.
6. Do NOT hallucinate new symptoms, lab findings, or unmentioned diagnoses.
7. Provide ONLY the finalized clinical sentence/paragraph. Do not add markdown headers, preamble, disclaimers, or conversational pleasantries.`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 350,
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!candidateText) {
    throw new Error('No generated text received from Gemini API');
  }

  return candidateText.trim();
}

async function _hms_POST(req: NextRequest) {
  try {
    const body: RequestBody = await req.json();
    const { text, fieldType = 'GENERAL', patientContext, customApiKey } = body;

    if (!text || !text.trim()) {
      return NextResponse.json(
        { success: false, error: 'Please enter medical terms or keywords to convert.' },
        { status: 400 }
      );
    }

    const apiKey = (customApiKey && customApiKey.trim()) || process.env.GEMINI_API_KEY;

    // If an API Key is available, invoke Google Gemini API
    if (apiKey && apiKey.trim().length > 10) {
      try {
        const generatedSentence = await callGeminiApi(
          apiKey.trim(),
          text.trim(),
          fieldType,
          patientContext
        );

        return NextResponse.json({
          success: true,
          data: {
            result: generatedSentence,
            originalText: text,
            mode: 'gemini',
            model: 'Gemini 1.5 Flash',
            hasLiveKey: true,
            notice: 'Generated via Google Gemini 1.5 Flash AI.'
          }
        });
      } catch (geminiError: any) {
        console.warn('Gemini API call failed, falling back to smart clinical engine:', geminiError.message);
        
        const fallbackSentence = generateFreeRuleBasedSentence(text, fieldType, patientContext);
        return NextResponse.json({
          success: true,
          data: {
            result: fallbackSentence,
            originalText: text,
            mode: 'free_engine',
            hasLiveKey: false,
            notice: `Gemini API key error: ${geminiError.message?.slice(0, 70)}... Switched to Smart Clinical Engine.`
          }
        });
      }
    }

    // No API Key -> Use smart Free Clinical Engine
    const ruleBasedSentence = generateFreeRuleBasedSentence(text, fieldType, patientContext);

    return NextResponse.json({
      success: true,
      data: {
        result: ruleBasedSentence,
        originalText: text,
        mode: 'free_engine',
        hasLiveKey: false,
        notice: 'Generated using Smart Built-in Clinical Engine. Click "+ Add Gemini Key" to activate full Google Gemini AI.'
      }
    });

  } catch (error: any) {
    console.error('Error in clinical AI expansion API:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to expand medical terms' },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, '*');
