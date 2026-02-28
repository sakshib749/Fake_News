document.addEventListener("DOMContentLoaded", () => {
    console.log("JS Loaded");

    const tabButtons = document.querySelectorAll(".tab-button");
    const tabPanels = document.querySelectorAll(".tab-panel");
    const analyzeBtn = document.getElementById("analyze-btn");
    const textInput = document.getElementById("text-input");
    const urlInput = document.getElementById("url-input");
    const resultBox = document.getElementById("result");
    const resultTitle = resultBox ? resultBox.querySelector(".result-title") : null;
    const resultBody = resultBox ? resultBox.querySelector(".result-body") : null;

    /* ---------- Tab handling ---------- */
    function setActiveTab(tabName) {
        if (!tabName) return;
        tabButtons.forEach((btn) => {
            const isActive = btn.getAttribute("data-tab") === tabName;
            btn.classList.toggle("active", isActive);
        });
        tabPanels.forEach((panel) => {
            const isActive = panel.getAttribute("data-panel") === tabName;
            panel.classList.toggle("active", isActive);
        });
        console.log("Active tab set to:", tabName);
    }

    tabButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            const tabName = btn.getAttribute("data-tab");
            console.log("Tab clicked:", tabName);
            setActiveTab(tabName);
        });
    });

    /* ---------- Utility functions ---------- */

    function setLoading(isLoading) {
        if (!analyzeBtn) return;
        analyzeBtn.disabled = isLoading;
        analyzeBtn.classList.toggle("loading", isLoading);
    }

    function clearResultClasses() {
        if (resultBox) resultBox.classList.remove("real-result", "fake-result");
    }

    function showError(message) {
        clearResultClasses();
        if (resultTitle) resultTitle.textContent = "Error";
        if (resultBody) resultBody.textContent = message || "An unexpected error occurred.";
    }

    function showInfo(message) {
        clearResultClasses();
        if (resultTitle) resultTitle.textContent = "Status";
        if (resultBody) resultBody.textContent = message;
    }

    function showPrediction(prediction, confidence) {
        clearResultClasses();
        const safeConfidence =
            typeof confidence === "number" && isFinite(confidence)
                ? confidence.toFixed(1)
                : "–";

        if (prediction === "Real") {
            if (resultBox) resultBox.classList.add("real-result");
            if (resultTitle) resultTitle.textContent = "Result";
            if (resultBody) resultBody.textContent =
                "🟢 REAL NEWS\n\nConfidence: " + safeConfidence + "%";
        } else if (prediction === "Fake") {
            if (resultBox) resultBox.classList.add("fake-result");
            if (resultTitle) resultTitle.textContent = "Result";
            if (resultBody) resultBody.textContent =
                "🔴 FAKE NEWS\n\nConfidence: " + safeConfidence + "%";
        } else {
            if (resultTitle) resultTitle.textContent = "Result";
            if (resultBody) resultBody.textContent =
                "Prediction: " + (prediction || "Unknown") + "\n\nConfidence: " + safeConfidence + "%";
        }
    }

    /* ---------- Network helpers ---------- */

    async function postJson(url, payload) {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        let data;
        try {
            data = await response.json();
        } catch (e) {
            throw new Error("Server returned an invalid response.");
        }

        if (!response.ok || (data && data.error)) {
            throw new Error(data && data.error ? data.error : "Request failed.");
        }

        return data;
    }

    /* ---------- Analyze handler ---------- */

    async function handleAnalyzeClick() {
        console.log("Analyze button clicked");

        try {
            const activePanel = document.querySelector(".tab-panel.active");
            if (!activePanel) {
                showError("No active tab selected.");
                return;
            }

            const tabName = activePanel.getAttribute("data-panel");
            setLoading(true);
            showInfo("Analyzing article. Please wait...");

            if (tabName === "text" || !tabName) {
                const text = (textInput && textInput.value ? textInput.value : "").trim();
                if (text.length < 10) {
                    showError("Please enter at least 10 characters of text.");
                    setLoading(false);
                    return;
                }

                try {
                    const data = await postJson("/predict", { text });
                    console.log("Predict response:", data);
                    showPrediction(data.prediction, data.confidence);
                } catch (err) {
                    console.error("Predict error:", err);
                    showError(err.message);
                }
            } else if (tabName === "url") {
                const urlValue = (urlInput && urlInput.value ? urlInput.value : "").trim();
                if (!urlValue) {
                    showError("Please enter a URL to analyze.");
                    setLoading(false);
                    return;
                }

                try {
                    const fetchData = await postJson("/fetch_url", { url: urlValue });
                    console.log("Fetch_url response:", fetchData);

                    const content = (fetchData.content || "").trim();
                    if (content.length < 10) {
                        showError("Extracted article content is too short to analyze.");
                        return;
                    }

                    const predictData = await postJson("/predict", { text: content });
                    console.log("Predict after URL response:", predictData);
                    showPrediction(predictData.prediction, predictData.confidence);
                } catch (err) {
                    console.error("URL analyze error:", err);
                    showError(err.message);
                }
            } else {
                showError("Unknown tab selected.");
            }
        } catch (outerErr) {
            console.error("Unexpected analyze error:", outerErr);
            showError("An unexpected error occurred. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    if (analyzeBtn) {
        analyzeBtn.addEventListener("click", () => {
            try {
                handleAnalyzeClick();
            } catch (err) {
                console.error("Handler crash:", err);
                showError("An unexpected error occurred. Please try again.");
                setLoading(false);
            }
        });
    } else {
        console.error("Analyze button not found in DOM.");
    }
});