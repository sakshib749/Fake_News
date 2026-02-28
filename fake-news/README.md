# Fake News Detection Web Application

A simple fake news detection web application built with **Python**, **Flask**, **Scikit-learn**, and a **Logistic Regression** model trained on TF-IDF features from news articles.

The app lets you:

- **Paste news article text** and analyze whether it is more likely *Real* or *Fake*.
- **Provide a news article URL**, fetch the article content, and analyze it.

The model is trained using two CSV datasets: `True.csv` (real news) and `Fake.csv` (fake news).

---

## Project Structure

```text
fake-news/
├── app.py
├── requirements.txt
├── README.md
│
├── data/
│   ├── True.csv
│   └── Fake.csv
│
├── model/
│   └── model.pkl          # created automatically on first run
│
├── templates/
│   └── index.html
│
└── static/
    ├── css/
    │   └── style.css
    └── js/
        └── script.js
```

> **Note:** Make sure `True.csv` and `Fake.csv` are placed in the `data/` directory before running the app.

---

## Setup & Installation

1. **Navigate to the project folder**

```bash
cd fake-news
```

2. **(Optional but recommended) Create and activate a virtual environment**

On Windows (PowerShell):

```bash
python -m venv venv
venv\Scripts\activate
```

3. **Install dependencies**

```bash
pip install -r requirements.txt
```

4. **Ensure datasets are in place**

Place your CSV files as:

- `data/True.csv`
- `data/Fake.csv`

They must contain a `text` column with the article content.

---

## Running the Application

From the `fake-news` directory, run:

```bash
python app.py
```

You should see Flask start the development server on:

```text
http://127.0.0.1:5000
```

Open this URL in your browser.

---

## How It Works

### Backend (Flask + ML)

- On startup, `app.py`:
  - Looks for `model/model.pkl`.
  - If it exists, the app **loads** the saved TF-IDF vectorizer and Logistic Regression model.
  - If it does not exist, the app:
    - Loads `True.csv` and `Fake.csv`.
    - Labels `True` as `1` (Real) and `Fake` as `0` (Fake).
    - Cleans the text by lowercasing, removing punctuation, and removing English stopwords.
    - Fits a `TfidfVectorizer(max_features=3000)` and trains a `LogisticRegression` classifier.
    - Saves the trained model and vectorizer to `model/model.pkl`.

- Main routes:
  - `GET /`  
    Renders `index.html`.
  - `POST /predict`  
    Accepts JSON `{ "text": "..." }`, applies the same preprocessing and TF-IDF transform, runs the Logistic Regression model, and returns:

    ```json
    {
      "prediction": "Real" or "Fake",
      "confidence": 95.3
    }
    ```

  - `POST /fetch_url`  
    Accepts JSON `{ "url": "..." }`, fetches the page with `requests`, extracts article text via `BeautifulSoup`, and returns:

    ```json
    {
      "content": "extracted article text ..."
    }
    ```

  - Both routes perform validation and return clear error messages in JSON if something goes wrong.

---

## Frontend (HTML + CSS + JavaScript)

- `index.html`
  - Contains two tabs: **Text Input** and **URL Input**.
  - `textarea` with `id="text-input"` for direct text entry.
  - `input` with `id="url-input"` for entering article URLs.
  - Single `Analyze` button with `id="analyze-btn"`.
  - Result area with `id="result"` and error area with `id="error-message"`.
  - Proper Flask static links:
    - CSS: `{{ url_for('static', filename='css/style.css') }}`
    - JS: `{{ url_for('static', filename='js/script.js') }}`

- `script.js`
  - Waits for `DOMContentLoaded`.
  - Implements tab switching with an `active` class on buttons and panels.
  - On `Analyze` button click:
    - Detects which tab is active.
    - If **Text** tab:
      - Validates length (must be at least 10 characters).
      - Sends text to `/predict` via `fetch()`.
    - If **URL** tab:
      - Sends URL to `/fetch_url` to extract article text.
      - Then sends extracted text to `/predict`.
  - Uses `try/catch` and checks HTTP status codes to show clear error messages.
  - Logs to the console when:
    - JS is loaded.
    - Tabs are switched.
    - Analyze button is clicked.
    - `fetch` responses/data are received.

- `style.css`
  - Provides a clean, centered container with a modern card-style layout.
  - Stylish tab buttons and primary analyze button.
  - Colored result display:
    - Green-tinted for **Real** predictions.
    - Red-tinted for **Fake** predictions.

---

## Notes

- This app is intended as a demonstration of a basic fake news detector and should **not** be used as a definitive fact-checking tool.
- Model quality depends heavily on the dataset and preprocessing; you can experiment by adjusting preprocessing, vectorizer settings, or model type.

