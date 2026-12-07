import json
import math
import os
import re
from collections import Counter
from flask import Flask, request, jsonify
from flask_cors import CORS

# -------------------------
# App Setup
# -------------------------
app = Flask(__name__)

# Allow React frontend locally and on Vercel
CORS(app)

# -------------------------
# Load Model Weights (Pure-Python TF-IDF + MultinomialNB)
# -------------------------
base_dir = os.path.dirname(__file__)
weights_path = os.path.join(base_dir, "model_weights.json")

if not os.path.exists(weights_path):
    raise FileNotFoundError("❌ model_weights.json not found. Run backend/model.py first.")

with open(weights_path, "r", encoding="utf-8") as f:
    MODEL_WEIGHTS = json.load(f)

CLASSES = MODEL_WEIGHTS["classes"]
CLASS_LOG_PRIOR = MODEL_WEIGHTS["class_log_prior"]
FEATURE_LOG_PROB = MODEL_WEIGHTS["feature_log_prob"]
VOCABULARY = MODEL_WEIGHTS["vocabulary"]
IDF = MODEL_WEIGHTS["idf"]
TOKEN_RE = re.compile(MODEL_WEIGHTS.get("token_pattern", r"(?u)\b\w\w+\b"))

print("✅ Model weights loaded successfully")


def predict_category(msg):
    """Predict SOS category using TF-IDF + MultinomialNB without numpy/sklearn."""
    counts = Counter(TOKEN_RE.findall(msg))
    tfidf = {}
    for token, count in counts.items():
        idx = VOCABULARY.get(token)
        if idx is not None:
            tfidf[idx] = count * IDF[idx]

    norm = math.sqrt(sum(val * val for val in tfidf.values()))
    if norm > 0.0:
        for idx in tfidf:
            tfidf[idx] /= norm

    best_idx = 0
    best_score = None
    for class_idx in range(len(CLASSES)):
        log_probs = FEATURE_LOG_PROB[class_idx]
        score = CLASS_LOG_PRIOR[class_idx] + sum(
            val * log_probs[idx] for idx, val in tfidf.items()
        )
        if best_score is None or score > best_score:
            best_score = score
            best_idx = class_idx

    return CLASSES[best_idx]


# -------------------------
# Classification Function
# -------------------------
def classify(message):
    msg = message.lower()
    category = predict_category(msg)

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