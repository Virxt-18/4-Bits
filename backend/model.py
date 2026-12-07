import pandas as pd
import random
import os
import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB

# Load base data
current_dir = os.path.dirname(__file__)
file_path = os.path.join(current_dir, "base_sos.csv")

df = pd.read_csv(file_path)

# Variations
prefixes = ["pls", "please", "urgent", "help", "bhai", "yaar", ""]
suffixes = ["jaldi", "asap", "fast", "now", "plz", ""]
hinglish_map = {
    "someone is following me": ["koi mera peecha kar raha hai", "koi follow kar raha hai"],
    "i am bleeding badly": ["bahut khoon beh raha hai", "bleeding ho rahi hai"],
    "there is fire in building": ["building me aag lag gayi hai", "yaha aag lagi hai"],
    "area flooded completely": ["yaha baadh aa gayi hai", "paani bhar gaya hai"],
    "help me please": ["mujhe madad chahiye", "help karo please"]
}

def add_typo(text):
    if len(text) < 5:
        return text
    i = random.randint(0, len(text)-2)
    return text[:i] + text[i+1] + text[i] + text[i+2:]

def generate_variation(text):
    new_text = text
    
    # Add prefix/suffix
    new_text = f"{random.choice(prefixes)} {new_text} {random.choice(suffixes)}".strip()
    
    # Hinglish replacement
    if text in hinglish_map and random.random() > 0.5:
        new_text = random.choice(hinglish_map[text])
    
    # Add typo randomly
    if random.random() > 0.7:
        new_text = add_typo(new_text)
    
    return new_text

# Generate dataset
rows = []

for _, row in df.iterrows():
    for _ in range(50):  # 50 variations per row
        new_text = generate_variation(row['text'])
        rows.append([new_text, row['label'], row['severity']])

new_df = pd.DataFrame(rows, columns=["text", "label", "severity"])

# Save
output_path = os.path.join(current_dir, "sos_dataset_1000+.csv")
new_df.to_csv(output_path, index=False)


print("Dataset generated!")


# Load dataset
df = pd.read_csv(os.path.join(current_dir, "sos_dataset_1000+.csv"))

X = df['text']
y = df['label']

# Vectorize
vectorizer = TfidfVectorizer()
X_vec = vectorizer.fit_transform(X)

# Train model
model = MultinomialNB()
model.fit(X_vec, y)

import json

# Save files
joblib.dump(model, os.path.join(current_dir, "model.pkl"))
joblib.dump(vectorizer, os.path.join(current_dir, "vectorizer.pkl"))

# Export lightweight JSON weights so Vercel serverless runtime needs no sklearn/scipy/numpy
weights = {
    "classes": model.classes_.tolist(),
    "class_log_prior": model.class_log_prior_.tolist(),
    "feature_log_prob": model.feature_log_prob_.tolist(),
    "vocabulary": {k: int(idx) for k, idx in vectorizer.vocabulary_.items()},
    "idf": vectorizer.idf_.tolist(),
    "token_pattern": vectorizer.token_pattern,
}
with open(os.path.join(current_dir, "model_weights.json"), "w", encoding="utf-8") as f:
    json.dump(weights, f, ensure_ascii=False)

print("Model saved!")