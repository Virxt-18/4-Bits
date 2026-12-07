import os
import joblib
from flask import Flask, request, jsonify
from flask_cors import CORS

# -------------------------
# App Setup
# -------------------------
app = Flask(__name__)

# Allow React frontend locally and on Vercel
CORS(app)

# -------------------------
# Load Model + Vectorizer
# -------------------------
base_dir = os.path.dirname(__file__)

model_path = os.path.join(base_dir, "model.pkl")
vectorizer_path = os.path.join(base_dir, "vectorizer.pkl")

# Safety check
if not os.path.exists(model_path) or not os.path.exists(vectorizer_path):
    raise FileNotFoundError("❌ model.pkl or vectorizer.pkl not found. Run training first.")

model = joblib.load(model_path)
vectorizer = joblib.load(vectorizer_path)

print("✅ Model and vectorizer loaded successfully")

# -------------------------
# Classification Function
# -------------------------
def classify(message):
    msg = message.lower()

    vec = vectorizer.transform([msg])
    category = model.predict(vec)[0]

    # 🔥 Simple severity logic (you can upgrade later)
    if any(word in msg for word in ["bleeding", "fire", "attack", "accident", "help urgently"]):
        severity = "high"
    elif any(word in msg for word in ["help", "unsafe", "problem"]):
        severity = "medium"
    else:
        severity = "low"

    return category, severity

# -------------------------
# Routes
# -------------------------

@app.route("/")
@app.route("/api")
@app.route("/api/")
def home():
    return "🚀 SOS ML Backend Running"

@app.route("/sos", methods=["POST"])
@app.route("/api/sos", methods=["POST"])
def sos():
    try:
        data = request.get_json()

        if not data or "message" not in data:
            return jsonify({"error": "Message is required"}), 400

        message = data["message"]

        category, severity = classify(message)

        return jsonify({
            "category": category,
            "severity": severity
        })

    except Exception as e:
        print("❌ Error:", str(e))
        return jsonify({"error": str(e)}), 500

# -------------------------
# Run Server
# -------------------------
if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    use_reloader = os.environ.get("FLASK_USE_RELOADER", "0") == "1"
    app.run(debug=True, use_reloader=use_reloader, host="0.0.0.0", port=port)