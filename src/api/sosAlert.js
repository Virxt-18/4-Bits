import { db } from "../firebase";
import { collection, addDoc } from "firebase/firestore";

export const sendSOSAlert = async (alertData) => {
  try {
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
