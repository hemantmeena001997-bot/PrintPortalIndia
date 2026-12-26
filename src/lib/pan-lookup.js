const VERHOEFF_D = [
  [0,1,2,3,4,5,6,7,8,9], [1,2,3,4,0,6,7,8,9,5],
  [2,3,4,0,1,7,8,9,5,6], [3,4,0,1,2,8,9,5,6,7],
  [4,0,1,2,3,9,5,6,7,8], [5,9,8,7,6,0,4,3,2,1],
  [6,5,9,8,7,1,0,4,3,2], [7,6,5,9,8,2,1,0,4,3],
  [8,7,6,5,9,3,2,1,0,4], [9,8,7,6,5,4,3,2,1,0]
];
const VERHOEFF_P = [
  [0,1,2,3,4,5,6,7,8,9], [1,5,7,6,2,8,3,0,9,4],
  [5,8,0,3,7,9,6,1,4,2], [8,9,1,6,0,4,3,5,2,7],
  [9,4,5,3,1,2,6,8,7,0], [4,2,8,6,5,7,3,9,0,1],
  [2,7,9,3,8,0,6,4,1,5], [7,0,4,6,9,1,3,2,5,8]
];

function hasValidAadhaarChecksum(value) {
  let checksum = 0;
  for (let i = 0; i < value.length; i++) {
    const digit = Number(value[value.length - 1 - i]);
    checksum = VERHOEFF_D[checksum][VERHOEFF_P[(i + 1) % 8][digit]];
  }
  return checksum === 0;
}

/**
 * PAN lookup remains deliberately unavailable until a documented,
 * legally authorized Aadhaar-holder authentication flow and PAN provider
 * have both been reviewed and implemented. Never forward raw Aadhaar data
 * to a PAN provider based only on portal login or checkbox consent.
 */
export async function lookupPanByAadhaar(_env, aadhaar, _customerId) {
  if (typeof aadhaar !== "string" || !/^[2-9][0-9]{11}$/.test(aadhaar) || !hasValidAadhaarChecksum(aadhaar)) {
    return {
      status: 400,
      body: {
        error: "कृपया सही 12 अंकों का Aadhaar नंबर दर्ज करें।",
        code: "INVALID_AADHAAR"
      }
    };
  }

  return {
    status: 503,
    body: {
      error: "Aadhaar OTP सत्यापन और अधिकृत PAN provider अभी integrate नहीं हैं। सत्यापन के बिना PAN lookup बंद है।",
      code: "AADHAAR_OTP_PROVIDER_NOT_CONFIGURED"
    }
  };
}
