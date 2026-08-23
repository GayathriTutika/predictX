# AURA-IIoT | Predictive Maintenance Software Prototype

A complete, software-only **Predictive Maintenance Platform** for industrial machinery. This prototype simulates live streaming sensor telemetry from historical/public datasets (`sensor_data.csv`), computes real-time failure probabilities using a Scikit-Learn `RandomForestClassifier`, serves live telemetry and inference through Flask REST APIs, and presents an interactive, dark-themed Industrial IoT dashboard with Chart.js.

---

## Key Features

1. **Software-Only Architecture**: Zero hardware or microcontroller required. Telemetry is streamed sequentially row-by-row at regular ~2-second intervals.
2. **Machine Learning Inference**: Real-time evaluation of `temperature`, `vibration`, `current`, and `pressure` using a trained `RandomForestClassifier`.
3. **Dynamic Health & Risk Scoring**:
   - **Failure Risk %**: Evaluated dynamically from ML failure probability distributions.
   - **Machine Health Score**: Inverted metric ($100\% - \text{Risk}\%$) with circular SVG radial gauge visualization.
   - **Operational States**: Seamless transitions between `NORMAL` ($<30\%$), `WARNING` ($30-70\%$), and `CRITICAL` ($>70\%$).
4. **Context-Aware Maintenance Recommendations**: Automated maintenance prescriptions tailored to identified fault signatures (Thermal Overheating, Bearing Degradation, Motor Overload, Hydraulic Overpressure).
5. **Real-Time Telemetry Graphs**: Multi-sensor Chart.js line charts tracking telemetry trends and machine health curves without full page reload.
6. **Interactive Simulation Controls**: Pause, Resume, Step Forward, and adjust playback speed (1x, 2x, 4x) directly from the UI.

---

## Project Structure

```
predictive-maintenance/
│
├── app.py                     # Flask server & REST API endpoints
├── train_model.py             # Data preprocessing, ML training & evaluation script
├── sensor_simulator.py        # Background telemetry streaming engine
├── requirements.txt           # Python dependencies
├── README.md                  # Project documentation & execution guide
│
├── data/
│   └── sensor_data.csv        # Telemetry dataset (temperature, vibration, current, pressure, failure)
│
├── models/
│   └── predictive_maintenance_model.pkl # Serialized Random Forest model & feature order
│
├── templates/
│   └── index.html             # Industrial IoT dashboard template
│
└── static/
    ├── style.css              # Industrial dark theme stylesheet with glowing state indicators
    └── script.js              # Real-time AJAX polling, Chart.js graphs, UI logic
```

---

## Quickstart Guide

### 1. Install Dependencies

Open your terminal, navigate into the project folder, and install requirements:

```bash
cd predictive-maintenance
pip install -r requirements.txt
```

### 2. Train the ML Model

Train the `RandomForestClassifier` on the sensor dataset and serialize the model artifact:

```bash
python train_model.py
```

*Output metrics:*
- **Accuracy**: $98.92\%$
- **Precision**: $0.9375$
- **Recall**: $1.0000$
- **F1-Score**: $0.9677$
- **Confusion Matrix & Feature Importances**

### 3. Run the Flask Web Application

Start the Flask server and simulator engine:

```bash
python app.py
```

Open your browser and navigate to:
```
http://127.0.0.1:5000
```

---

## REST API Documentation

| Endpoint | Method | Description | Example Response Fields |
| :--- | :--- | :--- | :--- |
| `/api/sensor-data` | `GET` | Returns the latest live sensor values. | `temperature`, `vibration`, `current`, `pressure`, `timestamp`, `machine_status` |
| `/api/prediction` | `GET` | Runs ML inference on the current telemetry. | `predicted_failure`, `failure_probability`, `failure_risk_percent`, `machine_health_score`, `machine_status`, `recommended_action` |
| `/api/machine-status` | `GET` | Consolidated health, risk %, status, recommendation, and sensor readings. | `machine_name`, `machine_health`, `failure_risk`, `current_machine_status`, `recommended_action`, `latest_sensor_data` |
| `/api/history` | `GET` | Returns the recent telemetry buffer for charts. | `count`, `history: [{temperature, vibration, current, pressure, health, risk, timestamp}]` |
| `/api/simulator/control` | `POST` | Control simulation playback. | Payload: `{"action": "pause" \| "resume" \| "step" \| "speed", "interval": 1.0}` |

---

## Replacing with Real-World Dataset

To use real machine sensor data:
1. Replace `data/sensor_data.csv` with your dataset.
2. Ensure columns exist for: `temperature`, `vibration`, `current`, `pressure`, `failure` (or update column names in `train_model.py` under the **CONFIGURATION SECTION**).
3. Re-run `python train_model.py`.
4. Re-launch `python app.py`.
