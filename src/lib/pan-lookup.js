const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export async function lookupPanByAadhaar(env, aadhaar) {
  if (!/^\d{12}$/.test(aadhaar)) {
    return { status: 400, body: { error: "कृपया 12 अंकों का सही Aadhaar नंबर दर्ज करें।" } };
  }

  // Fail closed: never fabricate a PAN or query an unconfigured source.
  if (!env.PAN_PROVIDER_URL || !env.PAN_PROVIDER_API_KEY) {
    return {
      status: 503,
      body: {
        error: "अधिकृत PAN डेटा प्रदाता अभी कॉन्फ़िगर नहीं है।",
        code: "PAN_PROVIDER_NOT_CONFIGURED"
      }
    };
  }

  let endpoint;
  try {
    endpoint = new URL(env.PAN_PROVIDER_URL);
  } catch {
    return { status: 503, body: { error: "PAN प्रदाता कॉन्फ़िगरेशन अमान्य है।" } };
  }
  if (endpoint.protocol !== "https:") {
    return { status: 503, body: { error: "PAN प्रदाता के लिए सुरक्षित HTTPS आवश्यक है।" } };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(endpoint.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${env.PAN_PROVIDER_API_KEY}`
      },
      body: JSON.stringify({ aadhaar_number: aadhaar }),
      signal: controller.signal,
      redirect: "error"
    });
    if (!response.ok) {
      return { status: 502, body: { error: "PAN प्रदाता से सत्यापित परिणाम नहीं मिला।" } };
    }
    const data = await response.json();
    const pan = typeof data.pan_number === "string" ? data.pan_number.toUpperCase() : "";
    if (!PAN_PATTERN.test(pan)) {
      return { status: 404, body: { error: "प्रदाता ने मान्य PAN परिणाम नहीं दिया।" } };
    }
    return { status: 200, body: { found: true, pan_number: pan } };
  } catch {
    return { status: 502, body: { error: "PAN प्रदाता से सुरक्षित कनेक्शन नहीं हो सका।" } };
  } finally {
    clearTimeout(timeout);
  }
}
