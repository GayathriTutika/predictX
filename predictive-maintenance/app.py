import os
import joblib
import threading
import pandas as pd
import numpy as np
from flask import Flask, render_template, jsonify, request
from sensor_simulator import simulator
import stt_engine
import ai_assistant

app = Flask(__name__)

MODEL_PATH = os.path.join(
    os.path.dirname(__file__),
    "models",
    "predictive_maintenance_model.pkl"
)

MACHINE_NAME = "Industrial CNC Milling Spindle Unit #4"

model_artifact = None
ml_model = None
feature_names = []


def load_ml_model():
    global model_artifact, ml_model, feature_names

    if os.path.exists(MODEL_PATH):
        try:
            model_artifact = joblib.load(MODEL_PATH)
            ml_model = model_artifact.get("model")
            feature_names = model_artifact.get(
                "feature_names",
                ["temperature", "vibration", "current", "pressure"]
            )

            print(f"[ML ENGINE] Model successfully loaded from '{MODEL_PATH}'.")
            print(f"[ML ENGINE] Expected features: {feature_names}")

        except Exception as e:
            print(f"[ML ENGINE ERROR] Failed to load model: {e}")

    else:
        print(f"[ML ENGINE WARNING] Model file not found at '{MODEL_PATH}'.")
        print("[ML ENGINE WARNING] Run 'python train_model.py' to generate the ML model.")


def get_ml_prediction(sensor_dict):
    temp = float(sensor_dict.get("temperature", 50.0))
    vib = float(sensor_dict.get("vibration", 1.0))
    curr = float(sensor_dict.get("current", 10.0))
    pres = float(sensor_dict.get("pressure", 4.0))
    failure_type_hint = sensor_dict.get("failure_type", "None")

    if ml_model is not None and feature_names:
        input_data = pd.DataFrame(
            [[temp, vib, curr, pres]],
            columns=feature_names
        )

        try:
            predicted_class = int(ml_model.predict(input_data)[0])

            if hasattr(ml_model, "predict_proba"):
                probs = ml_model.predict_proba(input_data)[0]
                failure_prob = (
                    float(probs[1])
                    if len(probs) > 1
                    else float(probs[0])
                )
            else:
                failure_prob = 1.0 if predicted_class == 1 else 0.0

        except Exception as e:
            print(f"[ML PREDICTION ERROR] Inference error: {e}")

            failure_prob = (
                0.85
                if (temp > 80 or vib > 4.0)
                else 0.15
            )

            predicted_class = 1 if failure_prob > 0.5 else 0

    else:
        risk_score = 0.0

        if temp > 80:
            risk_score += 0.4
        elif temp > 65:
            risk_score += 0.2

        if vib > 4.0:
            risk_score += 0.4
        elif vib > 2.5:
            risk_score += 0.2

        if curr > 22.0:
            risk_score += 0.2

        failure_prob = min(0.99, max(0.05, risk_score))
        predicted_class = 1 if failure_prob > 0.45 else 0

    failure_risk_pct = round(failure_prob * 100.0, 1)

    health_score = round(
        max(
            5.0,
            min(
                100.0,
                100.0 - (failure_prob * 90.0)
            )
        ),
        1
    )

    if failure_prob < 0.30:
        machine_status = "NORMAL"
        rec_action = "Machine operating normally. Continue regular monitoring."

    elif failure_prob < 0.65:
        machine_status = "WARNING"

        if failure_type_hint and failure_type_hint != "None":
            rec_action = (
                f"Schedule preventive maintenance for "
                f"{failure_type_hint} and closely monitor sensor values."
            )
        else:
            rec_action = (
                "Schedule preventive maintenance and closely monitor "
                "sensor values."
            )

    else:
        machine_status = "CRITICAL"

        if failure_type_hint and failure_type_hint != "None":
            rec_action = (
                f"Maintenance required immediately! Possible "
                f"{failure_type_hint} fault detected. "
                "Shut down spindle for inspection."
            )
        else:
            rec_action = (
                "Maintenance required immediately. Inspect the machine "
                "for possible component failure."
            )

    return {
        "predicted_failure": predicted_class,
        "failure_probability": round(failure_prob, 4),
        "failure_risk_percent": failure_risk_pct,
        "machine_health_score": health_score,
        "machine_status": machine_status,
        "recommended_action": rec_action,
        "failure_type": failure_type_hint,
        "alert_triggered": machine_status in ["WARNING", "CRITICAL"],
        "features_evaluated": {
            "temperature": temp,
            "vibration": vib,
            "current": curr,
            "pressure": pres
        }
    }


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/experiments", methods=["GET"])
def get_experiments():
    exp_list = (
        simulator.available_experiments
        or [f"Exp_{i:02d}" for i in range(1, 19)]
    )

    return jsonify({
        "status": "success",
        "active_experiment": simulator.active_experiment_id,
        "experiments": exp_list,
        "is_paused": simulator.is_paused,
        "is_completed": simulator.is_completed
    })


@app.route("/api/simulator/experiment", methods=["POST"])
def set_experiment():
    data = request.get_json() or {}
    exp_id = data.get("experiment_id", "Exp_01")
    result = simulator.select_experiment(exp_id)
    return jsonify(result)


@app.route("/api/simulator/start", methods=["POST"])
def start_experiment_test():
    result = simulator.start_test()
    return jsonify(result)


@app.route("/api/simulator/stop", methods=["POST"])
def stop_experiment_test():
    result = simulator.stop_test()
    return jsonify(result)


@app.route("/api/simulator/reset", methods=["POST"])
def reset_experiment_test():
    result = simulator.reset_test()
    return jsonify(result)


@app.route("/api/voice-transcribe", methods=["POST"])
def voice_transcribe():
    if "file" not in request.files and "audio" not in request.files:
        return jsonify({
            "status": "error",
            "message": "No audio file payload found in request."
        }), 400

    audio_file = request.files.get("file") or request.files.get("audio")

    language = (
        request.form.get("language")
        or request.args.get("language")
        or "auto"
    )

    try:
        audio_bytes = audio_file.read()

        if not audio_bytes or len(audio_bytes) < 100:
            return jsonify({
                "status": "warning",
                "message": "Recording audio was too short or empty. Please speak into your microphone.",
                "text": ""
            })

        result = stt_engine.transcribe_speech(
            audio_bytes,
            language=language
        )

        return jsonify(result)

    except Exception as e:
        print(f"[VOICE TRANSCRIBE API ERROR]: {e}")

        return jsonify({
            "status": "error",
            "message": "Speech recognition could not process the audio recording. Please try again."
        }), 500


@app.route("/api/ai/query", methods=["POST"])
def ai_query():
    data = request.get_json() or {}

    user_query = data.get("query", "").strip()
    language = data.get("language", "en").strip()

    if not user_query:
        return jsonify({
            "status": "error",
            "message": "Query string cannot be empty."
        }), 400

    reading = simulator.get_latest_reading() or {}

    pred = (
        get_ml_prediction(reading)
        if reading
        else {}
    )

    telemetry_context = {
        "temperature": reading.get("temperature", 45.0),
        "vibration": reading.get("vibration", 1.8),
        "current": reading.get("current", 8.0),
        "pressure": reading.get("pressure", 4.0),
        "machine_health": pred.get("machine_health_score", 90.0),
        "failure_risk": pred.get("failure_risk_percent", 15.0),
        "machine_status": pred.get("machine_status", "NORMAL"),
        "tool_condition": reading.get("tool_condition", "unworn"),
        "experiment_id": reading.get(
            "experiment_id",
            simulator.active_experiment_id
        ),
        "machining_process": reading.get(
            "machining_process",
            "Layer 1 Up"
        ),
        "failure_type": pred.get("failure_type", "None"),
        "clamp_pressure": reading.get("clamp_pressure", 4.0),
        "feedrate": reading.get("feedrate", 6.0)
    }

    result = ai_assistant.ask_openai_assistant(
        user_query,
        language,
        telemetry_context
    )

    return jsonify(result)


@app.route("/api/settings/openai-key", methods=["POST"])
def set_openai_key():
    data = request.get_json() or {}

    api_key = data.get("api_key", "").strip()
    action = data.get("action", "save")

    if action == "test":
        test_result = ai_assistant.test_openai_connection(api_key)
        return jsonify(test_result)

    if not api_key:
        ai_assistant.save_api_key("")

        return jsonify({
            "status": "success",
            "message": "OpenAI API key cleared. Using local rule-based diagnostic engine."
        })

    test_result = ai_assistant.test_openai_connection(api_key)

    if test_result.get("status") == "success":
        ai_assistant.save_api_key(api_key)

        return jsonify({
            "status": "success",
            "message": "OpenAI API key activated successfully!"
        })

    ai_assistant.save_api_key(api_key)

    return jsonify({
        "status": "warning",
        "message": f"API key saved. Note: {test_result.get('message')}"
    })


@app.route("/api/settings/openai-status", methods=["GET"])
def get_openai_status():
    stored_key = ai_assistant.get_stored_api_key()

    has_key = bool(
        stored_key and len(stored_key) > 8
    )

    masked_key = (
        stored_key[:6] + "..." + stored_key[-4:]
        if has_key
        else ""
    )

    return jsonify({
        "status": "success",
        "has_api_key": has_key,
        "masked_key": masked_key,
        "model": "gpt-4o-mini",
        "openai_active": has_key
    })


@app.route("/api/sensor-data", methods=["GET"])
def get_sensor_data():
    reading = simulator.get_latest_reading()

    if not reading:
        return jsonify({
            "status": "error",
            "message": "No sensor telemetry available. Please check dataset."
        }), 503

    return jsonify({
        "status": "success",
        "timestamp": reading.get("timestamp"),
        "temperature": reading.get("temperature"),
        "vibration": reading.get("vibration"),
        "current": reading.get("current"),
        "pressure": reading.get("pressure"),
        "machine_status": reading.get("machine_status"),
        "failure": reading.get("failure"),
        "failure_type": reading.get("failure_type"),
        "experiment_id": reading.get(
            "experiment_id",
            simulator.active_experiment_id
        ),
        "machining_process": reading.get(
            "machining_process",
            "Layer 1 Up"
        ),
        "tool_condition": reading.get(
            "tool_condition",
            "unworn"
        ),
        "clamp_pressure": reading.get(
            "clamp_pressure",
            4.0
        ),
        "feedrate": reading.get(
            "feedrate",
            6.0
        ),
        "row_index": reading.get(
            "row_index",
            1
        ),
        "total_rows": reading.get(
            "total_rows",
            simulator.total_rows
        ),
        "is_completed": reading.get(
            "is_completed",
            simulator.is_completed
        ),
        "is_paused": simulator.is_paused
    })


@app.route("/api/prediction", methods=["GET"])
def get_prediction():
    reading = simulator.get_latest_reading()

    if not reading:
        return jsonify({
            "status": "error",
            "message": "No sensor telemetry available to evaluate."
        }), 503

    pred_result = get_ml_prediction(reading)

    return jsonify({
        "status": "success",
        "timestamp": reading.get("timestamp"),
        "predicted_failure": pred_result["predicted_failure"],
        "failure_probability": pred_result["failure_probability"],
        "failure_risk_percent": pred_result["failure_risk_percent"],
        "machine_health_score": pred_result["machine_health_score"],
        "machine_status": pred_result["machine_status"],
        "recommended_action": pred_result["recommended_action"],
        "failure_type": pred_result["failure_type"],
        "alert_triggered": pred_result["alert_triggered"],
        "experiment_id": reading.get(
            "experiment_id",
            simulator.active_experiment_id
        ),
        "machining_process": reading.get(
            "machining_process",
            "Layer 1 Up"
        ),
        "row_index": reading.get(
            "row_index",
            1
        ),
        "total_rows": reading.get(
            "total_rows",
            simulator.total_rows
        ),
        "is_completed": reading.get(
            "is_completed",
            simulator.is_completed
        ),
        "features_evaluated": pred_result[
            "features_evaluated"
        ]
    })


@app.route("/api/history", methods=["GET"])
def get_history():
    limit = request.args.get(
        "limit",
        default=25,
        type=int
    )

    history_records = simulator.get_history(
        limit=limit
    )

    augmented_history = []

    for item in history_records:
        pred = get_ml_prediction(item)

        augmented_history.append({
            "timestamp": item.get("timestamp"),
            "simulated_at": item.get("simulated_at"),
            "temperature": item.get("temperature"),
            "vibration": item.get("vibration"),
            "current": item.get("current"),
            "pressure": item.get("pressure"),
            "experiment_id": item.get(
                "experiment_id",
                simulator.active_experiment_id
            ),
            "machining_process": item.get(
                "machining_process",
                "Layer 1 Up"
            ),
            "row_index": item.get(
                "row_index",
                1
            ),
            "failure_risk_percent": pred[
                "failure_risk_percent"
            ],
            "machine_health_score": pred[
                "machine_health_score"
            ],
            "machine_status": pred[
                "machine_status"
            ],
            "failure": item.get("failure")
        })

    return jsonify({
        "status": "success",
        "count": len(augmented_history),
        "experiment_id": simulator.active_experiment_id,
        "history": augmented_history
    })


@app.route("/api/machine-status", methods=["GET"])
def get_machine_status():
    reading = simulator.get_latest_reading()

    if not reading:
        return jsonify({
            "status": "error",
            "message": "Simulator offline or dataset missing."
        }), 503

    pred = get_ml_prediction(reading)

    return jsonify({
        "status": "success",
        "machine_name": MACHINE_NAME,
        "timestamp": reading.get("timestamp"),
        "machine_health": pred["machine_health_score"],
        "failure_risk": pred["failure_risk_percent"],
        "current_machine_status": pred["machine_status"],
        "recommended_action": pred["recommended_action"],
        "failure_type": pred["failure_type"],
        "alert_triggered": pred["alert_triggered"],
        "experiment_id": reading.get(
            "experiment_id",
            simulator.active_experiment_id
        ),
        "machining_process": reading.get(
            "machining_process",
            "Layer 1 Up"
        ),
        "tool_condition": reading.get(
            "tool_condition",
            "unworn"
        ),
        "clamp_pressure": reading.get(
            "clamp_pressure",
            4.0
        ),
        "feedrate": reading.get(
            "feedrate",
            6.0
        ),
        "row_index": reading.get(
            "row_index",
            1
        ),
        "total_rows": reading.get(
            "total_rows",
            simulator.total_rows
        ),
        "is_completed": reading.get(
            "is_completed",
            simulator.is_completed
        ),
        "latest_sensor_data": {
            "temperature": reading.get(
                "temperature"
            ),
            "vibration": reading.get(
                "vibration"
            ),
            "current": reading.get(
                "current"
            ),
            "pressure": reading.get(
                "pressure"
            )
        },
        "simulation_info": {
            "row_index": reading.get(
                "row_index",
                1
            ),
            "total_rows": reading.get(
                "total_rows",
                simulator.total_rows
            ),
            "is_paused": simulator.is_paused,
            "is_completed": simulator.is_completed,
            "interval_seconds": simulator.interval_seconds
        },
        "model_loaded": model_artifact is not None,
        "openai_active": bool(
            ai_assistant.get_stored_api_key()
        )
    })


@app.route("/api/simulator/control", methods=["POST"])
def control_simulator():
    data = request.get_json() or {}
    action = data.get("action")

    if action in ["pause", "stop"]:
        simulator.pause()

    elif action in ["resume", "start"]:
        simulator.start_test()

    elif action == "step":
        simulator.step_next()

    elif action == "reset":
        simulator.reset_test()

    elif action == "speed":
        interval = float(
            data.get("interval", 2.0)
        )
        simulator.set_interval(interval)

    else:
        return jsonify({
            "status": "error",
            "message": f"Unknown action '{action}'"
        }), 400

    return jsonify({
        "status": "success",
        "action": action,
        "is_paused": simulator.is_paused,
        "is_completed": simulator.is_completed,
        "interval_seconds": simulator.interval_seconds
    })


@app.route("/api/model-info", methods=["GET"])
def get_model_info():
    if not model_artifact:
        return jsonify({
            "status": "warning",
            "model_loaded": False,
            "message": "Model not loaded. Run 'python train_model.py' to train and save the model."
        })

    return jsonify({
        "status": "success",
        "model_loaded": True,
        "model_type": model_artifact.get(
            "model_type",
            "RandomForestClassifier"
        ),
        "feature_names": model_artifact.get(
            "feature_names",
            []
        ),
        "metrics": model_artifact.get(
            "metrics",
            {}
        ),
        "description": model_artifact.get(
            "description",
            ""
        )
    })


load_ml_model()

simulator.start()

threading.Thread(
    target=stt_engine.load_whisper_pipeline,
    daemon=True,
    name="WhisperLoaderThread"
).start()


if __name__ == "__main__":
    print("\n" + "=" * 60)
    print("  PREDICTX INDUSTRIAL IOT PREDICTIVE MAINTENANCE PLATFORM")
    print("=" * 60)
    print(" * Dashboard URL: http://127.0.0.1:5000")
    print(" * Live AI Query API: http://127.0.0.1:5000/api/ai/query")
    print(" * Whisper STT API: http://127.0.0.1:5000/api/voice-transcribe")
    print(" * Experiments API: http://127.0.0.1:5000/api/experiments")
    print(" * Sensor Telemetry API: http://127.0.0.1:5000/api/sensor-data")
    print(" * ML Prediction API: http://127.0.0.1:5000/api/prediction")
    print(" * Machine Status API: http://127.0.0.1:5000/api/machine-status")
    print(" * History API: http://127.0.0.1:5000/api/history")
    print("=" * 60 + "\n")

    app.run(
        host="0.0.0.0",
        port=5000,
        debug=False,
        use_reloader=False
    )