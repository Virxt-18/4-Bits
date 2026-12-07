import { db } from "../firebase";
import { collection, addDoc } from "firebase/firestore";

function hasValidLatLon(latlon) {
  if (typeof latlon !== "string" || !latlon.includes(":")) return false;
  const parts = latlon.split(":");
  if (parts.length !== 2) return false;
  const [lat, lon] = parts.map(Number);
  return Number.isFinite(lat) && Number.isFinite(lon);
}

export const sendSOSAlert = async (alertData) => {
  try {
    if (!hasValidLatLon(alertData?.latlon)) {
      throw new Error(
        "Location access is required. Please enable location services and allow access before sending SOS."
      );
    }

    // 🔥 STEP 1: Send to ML backend
    const mlRes = await fetch("/api/sos", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: alertData.message,
      }),
    });

    const mlData = await mlRes.json();
    if (!mlRes.ok) {
      throw new Error(mlData.error || `ML backend error (${mlRes.status})`);
    }

    console.log("ML RESPONSE:", mlData);

    // 🔥 STEP 2: Add ML results to alert
    const enrichedData = {
      ...alertData,
      category: mlData.category,
      severity: mlData.severity,
      timestamp: new Date(),
    };

    // 🔥 STEP 3: Save to Firebase
    const sosRef = collection(db, "location");
    const docRef = await addDoc(sosRef, enrichedData);

    return { success: true, docRef };
  } catch (error) {
    console.error("Error:", error);
    return { success: false, error: error.message };
  }
};
