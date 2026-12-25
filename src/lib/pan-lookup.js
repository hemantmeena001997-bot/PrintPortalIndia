const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export async function lookupPanByAadhaar(env, aadhaar, customerId) {
  if (typeof aadhaar !== "string" || !/^\d{12}$/.test(aadhaar)) {
    return { status: 400, body: { error: "कृपया 12 अंकों का सही Aadhaar नंबर दर्ज करें।", code: "INVALID_AADHAAR" } };
  }
  if (env.PAN_PROVIDER_NO_OTP_AUTHORIZED !== "true") {
    return { status: 503, body: { error: "बिना OTP lookup के लिए अधिकृत provider की लिखित अनुमति और configuration आवश्यक है।", code: "PAN_NO_OTP_PROVIDER_NOT_AUTHORIZED" } };
  }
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
