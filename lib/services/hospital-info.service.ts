import { prisma } from '@/lib/prisma';

export interface HospitalBrandingConfig {
    hospitalName: string;
    subTitle: string;
    address: string;
    phone: string;
    emergencyPhone?: string;
    email: string;
    website?: string;
    regNo?: string;
    logoUrl?: string;
    nabhStatus?: string;
}

const DEFAULT_FALLBACK_BRANDING: HospitalBrandingConfig = {
    hospitalName: 'RITHEESH HOSPITAL',
    subTitle: 'PRE-ENTRY LEVEL NABH HOSPITAL',
    address: 'No. 113/28, Mysore Trunk Road, SRN Lane, VIP Nagar, Rangasamuthiram, Sathyamangalam, Erode - 638 402',
    phone: '04295 224544, 94421 79699',
    emergencyPhone: '04295 224544 / 94421 79699',
    email: 'ritheeshhospital@gmail.com',
    website: 'www.ritheeshhospital.com',
    regNo: 'TN-MED-NABH-2023-042',
    logoUrl: '',
    nabhStatus: 'NABH Pre-Accredited Healthcare Provider'
};

/**
 * Fetch dynamic hospital branding from billing_companies or hospital_settings
 */
export async function getDynamicHospitalBranding(): Promise<HospitalBrandingConfig> {
    try {
        // 1. Check hospital_settings for custom branding override
        const settingRows = (await prisma.$queryRawUnsafe(
            `SELECT settingValue FROM hospital_settings WHERE settingKey = 'hospital_branding' LIMIT 1`
        ).catch(() => [])) as any[];

        if (settingRows && settingRows.length > 0 && settingRows[0]?.settingValue) {
            try {
                const parsed = JSON.parse(settingRows[0].settingValue);
                if (parsed.hospitalName) {
                    return {
                        ...DEFAULT_FALLBACK_BRANDING,
                        ...parsed
                    };
                }
            } catch (e) {
                console.warn('Failed to parse hospital_branding setting', e);
            }
        }

        // 2. Read from active billing_companies
        const companies = (await prisma.$queryRawUnsafe(
            `SELECT id, company_name, trade_name, address_line1, address_line2, city, state, pincode, phone, mobile, email, website, logo_url 
             FROM billing_companies 
             WHERE is_default = 1 OR is_active = 1 
             ORDER BY is_default DESC, id ASC 
             LIMIT 1`
        ).catch(() => [])) as any[];

        if (companies && companies.length > 0) {
            const comp = companies[0];
            const addressParts = [
                comp.address_line1,
                comp.address_line2,
                comp.city,
                comp.state ? (comp.pincode ? `${comp.state} - ${comp.pincode}` : comp.state) : comp.pincode
            ].filter(Boolean);

            const hospitalName = (comp.trade_name || comp.company_name || 'CELERIS HOSPITAL').toUpperCase();
            const address = addressParts.length > 0 ? addressParts.join(', ') : 'Main Road, Health City, Tamil Nadu - 600001';
            const phone = comp.phone || comp.mobile || '+91 98427 12345';
            const email = comp.email || 'care@celerishospital.com';
            const website = comp.website || '';
            const logoUrl = comp.logo_url || '';

            return {
                hospitalName,
                subTitle: comp.trade_name && comp.company_name && comp.trade_name !== comp.company_name 
                    ? comp.trade_name 
                    : 'MULTI SPECIALITY HOSPITAL & EMERGENCY CARE',
                address,
                phone,
                emergencyPhone: comp.mobile ? `${comp.mobile} / ${phone}` : phone,
                email,
                website,
                regNo: 'TN-MED-NABH-2024-089',
                logoUrl,
                nabhStatus: 'NABH Pre-Accredited Healthcare Provider'
            };
        }
    } catch (error) {
        console.error('Error fetching hospital branding:', error);
    }

    return DEFAULT_FALLBACK_BRANDING;
}
