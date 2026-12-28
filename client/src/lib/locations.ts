// Static district/upazila options for the reference-clone stage — mirrors the
// Stitch reference's hardcoded map. Replaced by `GET /api/v1/locations/*` when
// the forms are wired to the API (that endpoint already serves register-form.tsx).

export const UPAZILA_MAP: Record<string, string[]> = {
    Dhaka: ["Dhanmondi", "Gulshan", "Mirpur", "Uttara", "Mohammadpur", "Shahbagh"],
    Chattogram: ["Panchlaish", "Kotwali", "Pahartali", "Halishahar", "Agrabad"],
    Sylhet: ["Zindabazar", "Beanibazar", "Golapganj", "Companiganj"],
    Rajshahi: ["Boalia", "Motihar", "Shah Makhdum", "Paba"],
    Khulna: ["Sonadanga", "Khalishpur", "Daulatpur", "Dumuria"],
    Barishal: ["Kotwali", "Babuganj", "Bakerganj", "Uzirpur"],
    Rangpur: ["Rangpur Sadar", "Gangachara", "Kaunia", "Mithapukur"],
    Mymensingh: ["Mymensingh Sadar", "Trishal", "Bhaluka", "Muktagachha"],
};

export const DISTRICTS = Object.keys(UPAZILA_MAP);
