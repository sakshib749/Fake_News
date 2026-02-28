import os
import re
import pickle
from typing import Tuple

import numpy as np
import pandas as pd
from flask import Flask, jsonify, render_template, request
from sklearn.feature_extraction.text import TfidfVectorizer, ENGLISH_STOP_WORDS
from sklearn.linear_model import LogisticRegression

import requests
from bs4 import BeautifulSoup


app = Flask(__name__)


MODEL_DIR = os.path.join(os.path.dirname(__file__), "model")
MODEL_PATH = os.path.join(MODEL_DIR, "model.pkl")
DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
TRUE_PATH = os.path.join(DATA_DIR, "True.csv")
FAKE_PATH = os.path.join(DATA_DIR, "Fake.csv")


vectorizer: TfidfVectorizer = None
model: LogisticRegression = None


def clean_text(text: str) -> str:
    if not isinstance(text, str):
        return ""
    text = text.lower()
    text = re.sub(r"[^a-zA-Z\s]", " ", text)
    tokens = text.split()
    stop_words = ENGLISH_STOP_WORDS
    tokens = [t for t in tokens if t not in stop_words]
    return " ".join(tokens)


def load_data() -> Tuple[pd.Series, pd.Series]:
    true_df = pd.read_csv(TRUE_PATH)
    fake_df = pd.read_csv(FAKE_PATH)

    true_df = true_df.copy()
    fake_df = fake_df.copy()

    true_df["label"] = 1
    fake_df["label"] = 0

    df = pd.concat([true_df, fake_df], ignore_index=True)
    df = df.sample(frac=1.0, random_state=42).reset_index(drop=True)

    if "text" not in df.columns:
        raise ValueError("Expected a 'text' column in CSV files.")

    X = df["text"].astype(str).apply(clean_text)
    y = df["label"]
    return X, y


def train_and_save_model() -> Tuple[TfidfVectorizer, LogisticRegression]:
    X, y = load_data()

    vec = TfidfVectorizer(max_features=3000)
    X_vec = vec.fit_transform(X)

    clf = LogisticRegression(max_iter=1000, solver="liblinear", random_state=42)
    clf.fit(X_vec, y)

    os.makedirs(MODEL_DIR, exist_ok=True)
    with open(MODEL_PATH, "wb") as f:
        pickle.dump({"vectorizer": vec, "model": clf}, f)

    return vec, clf


def load_or_train_model() -> Tuple[TfidfVectorizer, LogisticRegression]:
    if os.path.exists(MODEL_PATH):
        with open(MODEL_PATH, "rb") as f:
            saved = pickle.load(f)
        return saved["vectorizer"], saved["model"]
    return train_and_save_model()


vectorizer, model = load_or_train_model()


def predict_text(text: str) -> Tuple[str, float]:
    cleaned = clean_text(text)
    X_vec = vectorizer.transform([cleaned])
    proba = model.predict_proba(X_vec)[0]
    fake_prob = proba[0]
    real_prob = proba[1]
    if real_prob >= fake_prob:
        label = "Real"
        confidence = float(real_prob * 100.0)
    else:
        label = "Fake"
        confidence = float(fake_prob * 100.0)
    return label, confidence


def extract_text_from_url(url: str) -> str:
    try:
        resp = requests.get(url, timeout=10)
        resp.raise_for_status()
    except Exception as exc:
        raise ValueError(f"Failed to fetch URL: {exc}")

    soup = BeautifulSoup(resp.text, "html.parser")

    paragraphs = soup.find_all("p")
    if not paragraphs:
        text = soup.get_text(separator=" ")
    else:
        text = " ".join(p.get_text(separator=" ") for p in paragraphs)
    text = re.sub(r"\s+", " ", text).strip()
    if not text:
        raise ValueError("Could not extract meaningful text from the URL.")
    return text


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/predict", methods=["POST"])
def predict():
    try:
        data = request.get_json(force=True, silent=False)
        text = data.get("text", "") if data else ""
        if not isinstance(text, str):
            return jsonify({"error": "Invalid text payload."}), 400
        if len(text.strip()) < 10:
            return jsonify({"error": "Input text is too short. Please provide at least 10 characters."}), 400
        label, confidence = predict_text(text)
        return jsonify({"prediction": label, "confidence": round(confidence, 1)})
    except Exception as exc:
        return jsonify({"error": f"Prediction failed: {exc}"}), 500


@app.route("/fetch_url", methods=["POST"])
def fetch_url():
    try:
        data = request.get_json(force=True, silent=False)
        url = data.get("url", "") if data else ""
        if not isinstance(url, str) or not url.strip():
            return jsonify({"error": "URL is required."}), 400
        content = extract_text_from_url(url.strip())
        return jsonify({"content": content})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"Failed to fetch URL: {exc}"}), 500


if __name__ == "__main__":
    app.run(debug=True)

