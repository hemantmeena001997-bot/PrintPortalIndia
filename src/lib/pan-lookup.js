const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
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
export async function lookupPanByAadhaar(env, aadhaar, customerId) {
  if (typeof aadhaar !== "string" || !/^[2-9]\d{11}$/.test(aadhaar) || !hasValidAadhaarChecksum(aadhaar)) {
    return { status: 400, body: { error: "कृपया सही 12 अंकों का Aadhaar नंबर दर्ज करें।", code: "INVALID_AADHAAR" } };
  }
  // Aadhaar OTP verification is not implemented yet. Never allow a configuration
  // flag to bypass the holder-verification requirement or send Aadhaar to a PAN API.
  return { status: 503, body: {
    error: "Aadhaar OTP सत्यापन सेवा अभी integrate नहीं हुई है। सत्यापन के बिना PAN lookup बंद है।",
    code: "AADHAAR_OTP_PROVIDER_NOT_CONFIGURED"
  } };
  if (!env.PAN_PROVIDER_URL || !env.PAN_PROVIDER_API_KEY) {
    return { status: 503, body: { error: "अधिकृत PAN डेटा प्रदाता अभी कॉन्फ़िगर नहीं है।", code: "PAN_PROVIDER_NOT_CONFIGURED" } };
  }
  let endpoint;
  try { endpoint = new URL(env.PAN_PROVIDER_URL); }
  catch { return { status: 503, body: { error: "PAN प्रदाता कॉन्फ़िगरेशन अमान्य है।", code: "PAN_PROVIDER_CONFIG_INVALID" } }; }
  if (endpoint.protocol !== "https:") {
    return { status: 503, body: { error: "PAN प्रदाता के लिए सुरक्षित HTTPS आवश्यक है।", code: "PAN_PROVIDER_HTTPS_REQUIRED" } };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(endpoint.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${env.PAN_PROVIDER_API_KEY}` },
      body: JSON.stringify({ aadhaar_number: aadhaar, customer_reference: customerId }),
      signal: controller.signal,
      redirect: "error"
    });
    if (!response.ok) return { status: 502, body: { error: "PAN प्रदाता से सत्यापित परिणाम नहीं मिला।", code: "PAN_PROVIDER_ERROR" } };
    const data = await response.json();
    if (data?.otp_required === true || data?.verification_required === true) {
      return { status: 428, body: { error: "प्रदाता इस अनुरोध के लिए OTP/verification अनिवार्य करता है। कोई bypass नहीं किया गया।", code: "PAN_PROVIDER_OTP_REQUIRED" } };
    }
    const pan = typeof data?.pan_number === "string" ? data.pan_number.toUpperCase() : "";
    if (!PAN_PATTERN.test(pan)) return { status: 404, body: { error: "प्रदाता ने मान्य PAN परिणाम नहीं दिया।", code: "PAN_RESULT_NOT_FOUND" } };
    return { status: 200, body: { found: true, pan_number: pan } };
  } catch {
    return { status: 502, body: { error: "PAN प्रदाता से सुरक्षित कनेक्शन नहीं हो सका।", code: "PAN_PROVIDER_CONNECTION_FAILED" } };
  } finally { clearTimeout(timeout); }
}
